import "server-only";
import { createHash } from "node:crypto";
import { CURRENCY, googleFlightsUrl } from "@/lib/flights";
import { isDate } from "@/lib/time";
import { isGroup, ONE_ADULT, travellersOf } from "@/lib/travellers";
import type { Booking, BookingLink, BookingOption, CalendarRequest, CalendarResult, DatePrice, DayResult, Flight, MultiLeg, Quota, Travellers, TripFlights } from "@/lib/types";
import { cacheGet, cacheSet } from "./cache";
import { normalize, type RawItinerary } from "./normalize";
import { placeFor } from "./places";

const BASE = process.env.SERPAPI_BASE_URL ?? "https://serpapi.com";
const FRESH_MS = 30 * 60 * 1000;
const KEEP_SECONDS = 7 * 24 * 3600;

const apiKey = () => process.env.SERPAPI_API_KEY?.trim() ?? "";
export const hasKey = () => !!apiKey();

class SearchError extends Error {}
const OUT_OF_SEARCHES = "This month's searches have run out.";

async function call(path: string, params: Record<string, string>) {
  const query = new URLSearchParams({ ...params, api_key: apiKey() });
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}?${query}`, { signal: AbortSignal.timeout(55_000), cache: "no-store" });
  } catch (e) {
    // Never log the address: it contains the key.
    console.error("SerpApi request failed:", (e as Error).name);
    throw new SearchError((e as Error).name === "TimeoutError" ? "The search took too long." : "Couldn't reach the flight search.");
  }
  const body = await res.json().catch(() => null);
  const problem = typeof body?.error === "string" ? body.error : null;
  if (problem && /hasn't returned any results|no results/i.test(problem)) return { ...body, error: undefined };
  if (problem && /run out of searches/i.test(problem)) throw new SearchError(OUT_OF_SEARCHES);
  if (res.status === 429) throw new SearchError("Too many searches right now, or this month's searches have run out.");
  if (res.status === 401) throw new SearchError("The SerpApi key isn't working.");
  if (!res.ok || !body || problem) {
    console.error("SerpApi error:", res.status, problem);
    throw new SearchError("The flight search had a problem.");
  }
  return body;
}

interface Saved { flights: Flight[]; checkedAt: string; googleUrl: string }

const people = (t: Travellers) => ({
  adults: String(t.adults), children: String(t.children), infants_in_seat: String(t.seatInfants), infants_on_lap: String(t.lapInfants),
});
/** Goes at the end of every saved copy's name, so a price for one person is never shown to a group */
const groupKey = (t: Travellers) => (isGroup(t) ? `:p${t.adults}-${t.children}-${t.seatInfants}-${t.lapInfants}` : "");

const dayKey = (from: string[], to: string[], date: string, who: Travellers) =>
  `day:${CURRENCY}:${[...from].sort().join(",")}>${[...to].sort().join(",")}:${date}${groupKey(who)}`;
const isFresh = (s: { checkedAt: string }) => Date.now() - Date.parse(s.checkedAt) < FRESH_MS;

function readFlights(body: { best_flights?: RawItinerary[]; other_flights?: RawItinerary[] }): Flight[] {
  const flights = new Map<string, Flight>();
  for (const r of [...(body.best_flights ?? []), ...(body.other_flights ?? [])]) {
    const f = normalize(r, placeFor);
    if (f && !flights.has(f.id)) flights.set(f.id, f);
  }
  return [...flights.values()];
}

function failure(e: unknown): string {
  if (e instanceof SearchError) return e.message;
  console.error("Search failed:", (e as Error).message);
  return "The flight search had a problem.";
}

/** Runs a search unless a copy under 30 minutes old exists. If it fails, returns the older copy, or null. */
async function reuse<T extends object>(key: string, search: () => Promise<T>) {
  const saved = await cacheGet<T & { checkedAt: string }>(key);
  if (saved && isFresh(saved)) return { state: "saved" as const, message: null, data: saved };
  try {
    const data = { ...(await search()), checkedAt: new Date().toISOString() };
    await cacheSet(key, data, KEEP_SECONDS);
    return { state: "live" as const, message: null, data };
  } catch (e) {
    const message = failure(e);
    return saved ? { state: "old" as const, message, data: saved } : { state: "failed" as const, message, data: null };
  }
}

const calendarKey = (r: CalendarRequest) => `cal:${CURRENCY}:${r.from}>${r.to}:${r.start}:${r.end}:${r.oneWay ? "oneway" : r.days ?? "any"}${groupKey(travellersOf(r))}`;

export async function countCalendars(requests: CalendarRequest[]): Promise<number> {
  const saved = await Promise.all(requests.map((r) => cacheGet<{ checkedAt: string }>(calendarKey(r))));
  return saved.filter((s) => !s || !isFresh(s)).length;
}

/** Round-trip prices for many date pairs on one route. Uses one search. */
export async function searchCalendar(request: CalendarRequest): Promise<CalendarResult> {
  const r = await reuse(calendarKey(request), async () => {
    const body = await call("/search.json", {
      engine: "google_flights_calendar", type: request.oneWay ? "2" : "1", departure_id: request.from, arrival_id: request.to,
      date_range_start: request.start, date_range_end: request.end,
      ...(request.oneWay ? {} : request.days === null ? { fixed_outbound_date: "true" } : { round_trip_days: String(request.days) }),
      ...people(travellersOf(request)), currency: CURRENCY, hl: "en", gl: "us", no_cache: "true",
    });
    const prices: DatePrice[] = (Array.isArray(body.prices) ? body.prices : []).flatMap(
      (p: { outbound_date?: unknown; return_date?: unknown; price?: unknown }) =>
        isDate(p.outbound_date) && (request.oneWay || isDate(p.return_date)) && typeof p.price === "number" && p.price > 0
          ? [{ out: p.outbound_date, back: request.oneWay ? p.outbound_date : p.return_date as string, price: p.price }] : [],
    );
    return { prices };
  });
  return { request, state: r.state, message: r.message, prices: r.data?.prices ?? [], checkedAt: r.data?.checkedAt ?? null };
}

/** The flights going, or, with the chosen flight's token, the flights back. Uses one search. */
export async function searchTrip(from: string, to: string, out: string, back: string, token: string | null, who: Travellers = ONE_ADULT): Promise<TripFlights> {
  const id = token ? createHash("sha256").update(token).digest("hex") : "going";
  const r = await reuse(`trip:${CURRENCY}:${from}>${to}:${out}:${back}:${id}${groupKey(who)}`, async () => ({
    flights: readFlights(await call("/search.json", {
      engine: "google_flights", type: "1", departure_id: from, arrival_id: to, outbound_date: out, return_date: back,
      ...people(who), currency: CURRENCY, hl: "en", gl: "us", show_hidden: "true", deep_search: "true", no_cache: "true",
      ...(token ? { departure_token: token } : {}),
    })),
  }));
  return { state: r.state, message: r.message, flights: r.data?.flights ?? [], checkedAt: r.data?.checkedAt ?? null };
}

const hash = (text: string) => createHash("sha256").update(text).digest("hex");
const multiKey = (legs: MultiLeg[], token: string | null, who: Travellers) => `multi:${CURRENCY}:${hash(JSON.stringify([legs.map((l) => [l.from, l.to, l.date]), token]))}${groupKey(who)}`;
const multiJson = (legs: MultiLeg[]) => JSON.stringify(legs.map((l) => ({ departure_id: l.from, arrival_id: l.to, date: l.date })));

export async function countMulti(legs: MultiLeg[], who: Travellers = ONE_ADULT): Promise<number> {
  const saved = await cacheGet<{ checkedAt: string }>(multiKey(legs, null, who));
  return saved && isFresh(saved) ? 0 : 1;
}

/** Options for one flight of a multi-city trip. The token of the flight before it moves on to the next. Uses one search. */
export async function searchMulti(legs: MultiLeg[], token: string | null, who: Travellers = ONE_ADULT): Promise<TripFlights> {
  const r = await reuse(multiKey(legs, token, who), async () => {
    const body = await call("/search.json", {
      engine: "google_flights", type: "3", multi_city_json: multiJson(legs),
      ...people(who), currency: CURRENCY, hl: "en", gl: "us", show_hidden: "true", deep_search: "true", no_cache: "true",
      ...(token ? { departure_token: token } : {}),
    });
    const url = body.search_metadata?.google_flights_url;
    return { flights: readFlights(body), googleUrl: typeof url === "string" && url.startsWith("https://www.google.com/") ? url : null };
  });
  return {
    state: r.state, message: r.message, flights: r.data?.flights ?? [],
    checkedAt: r.data?.checkedAt ?? null, googleUrl: r.data?.googleUrl ?? null,
  };
}

export async function countNeeded(from: string[], to: string[], dates: string[], who: Travellers = ONE_ADULT): Promise<number> {
  const saved = await Promise.all(dates.map((d) => cacheGet<Saved>(dayKey(from, to, d, who))));
  return saved.filter((s) => !s || !isFresh(s)).length;
}

export async function searchDay(from: string[], to: string[], date: string, who: Travellers = ONE_ADULT): Promise<DayResult> {
  const key = dayKey(from, to, date, who);
  const fallbackUrl = googleFlightsUrl(from, to, date, who);
  const saved = await cacheGet<Saved>(key);
  if (saved && isFresh(saved)) return { date, state: "saved", message: null, ...saved };

  try {
    const body = await call("/search.json", {
      engine: "google_flights", type: "2",
      departure_id: [...from].sort().join(","), arrival_id: [...to].sort().join(","),
      outbound_date: date, ...people(who), currency: CURRENCY, hl: "en", gl: "us",
      // Ask for everything Google would show, and never an older SerpApi copy.
      show_hidden: "true", deep_search: "true", no_cache: "true",
    });
    const url = body.search_metadata?.google_flights_url;
    const fresh: Saved = {
      flights: readFlights(body),
      checkedAt: new Date().toISOString(),
      googleUrl: typeof url === "string" && url.startsWith("https://www.google.com/") ? url : fallbackUrl,
    };
    await cacheSet(key, fresh, KEEP_SECONDS);
    return { date, state: "live", message: null, ...fresh };
  } catch (e) {
    const message = failure(e);
    if (saved) return { date, state: "old", message, ...saved };
    return { date, state: "failed", message, flights: [], checkedAt: null, googleUrl: fallbackUrl };
  }
}

/** What's left on the SerpApi plan. Asking is free. Anything it doesn't tell us stays null. */
export async function getQuota(): Promise<Quota | null> {
  try {
    const a = await call("/account.json", {});
    if (typeof a?.total_searches_left !== "number") return null;
    return {
      left: a.total_searches_left,
      monthly: typeof a.searches_per_month === "number" ? a.searches_per_month : null,
      renews: isDate(a.plan_renewal_date) ? a.plan_renewal_date : null,
    };
  } catch { return null; }
}

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x) => typeof x === "string") : []);

interface RawTicket {
  book_with?: string; airline?: boolean; price?: number; option_title?: string; booking_phone?: string;
  booking_request?: { url?: string; post_data?: string };
}

function readTicket(t: RawTicket | undefined, label: string | null): BookingLink | null {
  if (!t) return null;
  const { url, post_data } = t.booking_request ?? {};
  return {
    label, seller: t.book_with ?? "Unknown seller", airline: t.airline === true,
    price: typeof t.price === "number" ? t.price : null,
    url: url?.startsWith("https://") ? url : null,
    fields: post_data ? [...new URLSearchParams(post_data)] : [],
    phone: typeof t.booking_phone === "string" ? t.booking_phone : null,
  };
}

/** One link for everything when the seller has one, or one link per ticket when they are sold separately */
export function readOption(o: { together?: RawTicket; departing?: RawTicket; returning?: RawTicket }): BookingOption | null {
  const whole = readTicket(o.together, null);
  const title = o.together?.option_title ?? null;
  if (whole && (whole.url || whole.phone)) return { title, price: whole.price, links: [whole] };
  const parts = [readTicket(o.departing, "Flight going"), readTicket(o.returning, "Flight back")].filter((t) => t !== null);
  if (!parts.length) return whole && { title, price: whole.price, links: [whole] };
  const sum = parts.reduce<number | null>((n, t) => (n === null || t.price === null ? null : n + t.price), 0);
  return { title, price: whole?.price ?? sum, links: parts };
}

export async function findBooking(token: string, route: MultiLeg & { back: string | null } | MultiLeg[], who: Travellers = ONE_ADULT): Promise<Booking> {
  const key = `book:${CURRENCY}:${createHash("sha256").update(token).digest("hex")}${groupKey(who)}`;
  const saved = await cacheGet<Booking>(key);
  if (saved) return saved;
  const body = await call("/search.json", {
    engine: "google_flights",
    ...(Array.isArray(route) ? { type: "3", multi_city_json: multiJson(route) } : {
      type: route.back ? "1" : "2", departure_id: route.from, arrival_id: route.to, outbound_date: route.date,
      ...(route.back ? { return_date: route.back } : {}),
    }),
    ...people(who), currency: CURRENCY, hl: "en", gl: "us", booking_token: token,
  });
  const options = (Array.isArray(body.booking_options) ? body.booking_options : []).map(readOption).filter((o: BookingOption | null) => o !== null);
  const bags = body.baggage_prices ?? {};
  const booking: Booking = { options, bags: [...new Set([bags.together, bags.departing, bags.returning].flatMap(strings))] };
  await cacheSet(key, booking, FRESH_MS / 1000);
  return booking;
}

export const publicMessage = (e: unknown) => (e instanceof SearchError ? e.message : "Something went wrong.");
