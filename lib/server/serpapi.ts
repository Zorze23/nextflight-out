import "server-only";
import { createHash } from "node:crypto";
import { googleFlightsUrl } from "@/lib/flights";
import { isDate } from "@/lib/time";
import type { DayResult, Flight, Quota } from "@/lib/types";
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

const dayKey = (from: string[], to: string[], date: string) =>
  `day:v1:${[...from].sort().join(",")}>${[...to].sort().join(",")}:${date}`;
const isFresh = (s: Saved) => Date.now() - Date.parse(s.checkedAt) < FRESH_MS;

export async function countNeeded(from: string[], to: string[], dates: string[]): Promise<number> {
  const saved = await Promise.all(dates.map((d) => cacheGet<Saved>(dayKey(from, to, d))));
  return saved.filter((s) => !s || !isFresh(s)).length;
}

export async function searchDay(from: string[], to: string[], date: string): Promise<DayResult> {
  const key = dayKey(from, to, date);
  const fallbackUrl = googleFlightsUrl(from, to, date);
  const saved = await cacheGet<Saved>(key);
  if (saved && isFresh(saved)) return { date, state: "saved", message: null, ...saved };

  try {
    const body = await call("/search.json", {
      engine: "google_flights", type: "2",
      departure_id: [...from].sort().join(","), arrival_id: [...to].sort().join(","),
      outbound_date: date, currency: "USD", hl: "en", gl: "us",
      // Ask for everything Google would show, and never an older SerpApi copy.
      show_hidden: "true", deep_search: "true", no_cache: "true",
    });
    const raw: RawItinerary[] = [...(body.best_flights ?? []), ...(body.other_flights ?? [])];
    const flights = new Map<string, Flight>();
    for (const r of raw) {
      const f = normalize(r, placeFor);
      if (f && !flights.has(f.id)) flights.set(f.id, f);
    }
    const url = body.search_metadata?.google_flights_url;
    const fresh: Saved = {
      flights: [...flights.values()],
      checkedAt: new Date().toISOString(),
      googleUrl: typeof url === "string" && url.startsWith("https://www.google.com/") ? url : fallbackUrl,
    };
    await cacheSet(key, fresh, KEEP_SECONDS);
    return { date, state: "live", message: null, ...fresh };
  } catch (e) {
    const message = e instanceof SearchError ? e.message : "The flight search had a problem.";
    if (!(e instanceof SearchError)) console.error("Search failed:", (e as Error).message);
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

export interface BookingOption {
  seller: string;
  priceUsd: number | null;
  url: string | null;
  /** Google's link has to be opened by sending these fields with it */
  fields: [string, string][];
  phone: string | null;
}
export interface Booking { options: BookingOption[]; bags: string[] }

export async function findBooking(token: string, from: string, to: string, date: string): Promise<Booking> {
  const key = `book:v1:${createHash("sha256").update(token).digest("hex")}`;
  const saved = await cacheGet<Booking>(key);
  if (saved) return saved;
  const body = await call("/search.json", {
    engine: "google_flights", type: "2", departure_id: from, arrival_id: to, outbound_date: date,
    currency: "USD", hl: "en", gl: "us", booking_token: token,
  });
  const options: BookingOption[] = (body.booking_options ?? []).flatMap((o: Record<string, never>) => {
    const t = o.together as Record<string, never> | undefined;
    if (!t) return [];
    const request = t.booking_request as { url?: string; post_data?: string } | undefined;
    return [{
      seller: String(t.book_with ?? "Unknown seller"),
      priceUsd: typeof t.price === "number" ? t.price : null,
      url: request?.url?.startsWith("https://") ? request.url : null,
      fields: request?.post_data ? [...new URLSearchParams(request.post_data)] : [],
      phone: typeof t.booking_phone === "string" ? t.booking_phone : null,
    }];
  });
  const bags = body.baggage_prices?.together;
  const booking = { options, bags: Array.isArray(bags) ? bags.filter((b: unknown) => typeof b === "string") : [] };
  await cacheSet(key, booking, FRESH_MS / 1000);
  return booking;
}

export const publicMessage = (e: unknown) => (e instanceof SearchError ? e.message : "Something went wrong.");
