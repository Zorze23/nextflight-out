import { addDays, dateRange } from "./time";
import { groupOnly } from "./travellers";
import type { CalendarRequest, CalendarResult, MultiLeg, Query } from "./types";

export const MAX_STOPS = 4;

// Start and end can have several airports, kept as one "FLL,MIA" text because that is how Google Flights takes them.
export const codesOf = (place: string) => (place ? place.split(",") : []);
/** "FLL/MIA", or "LHR/CDG +5" when there are many */
export const placeText = (place: string) => {
  const codes = codesOf(place);
  return codes.length > 3 ? `${codes.slice(0, 2).join("/")} +${codes.length - 2}` : codes.join("/");
};

export interface DateSet { dates: string[]; prices: number[]; total: number }

const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0);

/** The days each flight could leave on, given the leaving dates and the stays before it */
export function windows(q: Query): { start: string; end: string }[] {
  return q.path.slice(1).map((_, i) => ({
    start: addDays(q.departFrom, sum(q.stays.slice(0, i).map((s) => s.min))),
    end: addDays(q.departTo, sum(q.stays.slice(0, i).map((s) => s.max))),
  }));
}

/** The dates, if there is only one possible set. Then there is nothing to compare. */
export function fixedDates(q: Query): string[] | null {
  const w = windows(q);
  return w.every((x) => x.start === x.end) ? w.map((x) => x.start) : null;
}

/** One price check per flight and pair of airports, each covering every day that flight could leave */
export function planMulti(q: Query): CalendarRequest[] {
  if (fixedDates(q)) return [];
  return windows(q).flatMap(({ start, end }, i) => codesOf(q.path[i]).flatMap((from) => codesOf(q.path[i + 1]).map((to) => ({
    from, to, start,
    // Always ask for at least two days, since a range of one may not be accepted.
    end: end > start ? end : addDays(start, 1),
    days: null, oneWay: true as const, ...groupOnly(q),
  }))));
}

export const legsFor = (q: Query, dates: string[]): MultiLeg[] =>
  dates.map((date, i) => ({ from: q.path[i], to: q.path[i + 1], date }));

/** The price checks for each flight, in the order planMulti asked for them */
export function byFlight(q: Query, calendars: CalendarResult[]): CalendarResult[][] {
  let at = 0;
  return q.path.slice(1).map((to, i) => calendars.slice(at, at += codesOf(q.path[i]).length * codesOf(to).length));
}

/** Every set of dates that has a price for each flight, cheapest first */
export function rankDates(q: Query, calendars: CalendarResult[]): DateSet[] {
  // Dearest first, so the cheapest airports are what stays in the map for each day
  const prices = byFlight(q, calendars).map((cs) => new Map(cs.flatMap((c) => c.prices).sort((a, b) => b.price - a.price).map((p) => [p.out, p.price])));
  const found: DateSet[] = [];
  const walk = (dates: string[], paid: number[]) => {
    const price = prices[dates.length - 1]?.get(dates.at(-1)!);
    if (price === undefined) return;
    const soFar = [...paid, price];
    if (dates.length === q.path.length - 1) { found.push({ dates, prices: soFar, total: sum(soFar) }); return; }
    const { min, max } = q.stays[dates.length - 1];
    for (let d = min; d <= max; d++) walk([...dates, addDays(dates.at(-1)!, d)], soFar);
  };
  for (const start of dateRange(q.departFrom, q.departTo)) walk([start], []);
  return found.sort((a, b) => a.total - b.total || a.dates.join().localeCompare(b.dates.join()));
}
