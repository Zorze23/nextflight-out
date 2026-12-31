import { addDays, dateRange } from "./time";
import { groupOnly } from "./travellers";
import type { CalendarRequest, CalendarResult, MultiLeg, Query } from "./types";

export const MAX_STOPS = 4;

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

/** One price check per flight, each covering every day that flight could leave */
export function planMulti(q: Query): CalendarRequest[] {
  if (fixedDates(q)) return [];
  return windows(q).map(({ start, end }, i) => ({
    from: q.path[i], to: q.path[i + 1], start,
    // Always ask for at least two days, since a range of one may not be accepted.
    end: end > start ? end : addDays(start, 1),
    days: null, oneWay: true, ...groupOnly(q),
  }));
}

export const legsFor = (q: Query, dates: string[]): MultiLeg[] =>
  dates.map((date, i) => ({ from: q.path[i], to: q.path[i + 1], date }));

/** Every set of dates that has a price for each flight, cheapest first */
export function rankDates(q: Query, calendars: CalendarResult[]): DateSet[] {
  const prices = calendars.map((c) => new Map(c.prices.map((p) => [p.out, p.priceUsd])));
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
