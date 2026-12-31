import { addDays, dateRange, daysBetween } from "./time";
import { groupOnly } from "./travellers";
import type { CalendarRequest, CalendarResult, Query, Trip, TripCell } from "./types";

export const MAX_ROUTES = 3;
export const MAX_STAY_SPAN = 7;

/** With trip lengths, one price check covers a whole month of departures, so a longer range is fine. */
export const maxDepartureDays = (q: Query) => (q.trip === "multi" || (q.trip === "round" && q.stay === "length") ? 31 : 7);

export const routesOf = (q: Query) => q.from.flatMap((from) => q.to.map((to) => ({ from, to })));

export function returnsFor(q: Query, out: string): string[] {
  return q.stay === "length"
    ? dateRange(addDays(out, q.minDays), addDays(out, q.maxDays))
    : dateRange(q.returnFrom, q.returnTo).filter((back) => back > out);
}

/**
 * The fewest price checks that cover every date pair. Each one covers either one
 * trip length for all departures, or one departure for all returns.
 */
export function planCalendar(q: Query): CalendarRequest[] {
  const departures = dateRange(q.departFrom, q.departTo).filter((d) => returnsFor(q, d).length);
  const lengths = q.maxDays - q.minDays + 1;
  return routesOf(q).flatMap(({ from, to }): CalendarRequest[] =>
    q.stay === "length" && lengths < departures.length
      ? Array.from({ length: lengths }, (_, i) => ({ from, to, start: q.departFrom, end: q.departTo, days: q.minDays + i, ...groupOnly(q) }))
      : departures.map((start) => ({ from, to, start, end: returnsFor(q, start).at(-1)!, days: null, ...groupOnly(q) })),
  );
}

export interface Grid {
  departures: string[];
  /** Trip lengths in days, or return dates */
  columns: (number | string)[];
  cell: (out: string, column: number | string) => TripCell | null;
  cheapest: number | null;
}

/** The cheapest price for each date pair, across all routes or just one of them */
export function buildGrid(q: Query, results: CalendarResult[], route: string | null): Grid {
  const best = new Map<string, TripCell>();
  for (const { request: r, prices } of results) {
    if (route && route !== `${r.from}-${r.to}`) continue;
    for (const p of prices) {
      if (!returnsFor(q, p.out).includes(p.back)) continue;
      const key = `${p.out}>${p.back}`;
      const known = best.get(key);
      if (!known || p.priceUsd < known.priceUsd) best.set(key, { ...p, from: r.from, to: r.to });
    }
  }
  const columns = q.stay === "length"
    ? Array.from({ length: q.maxDays - q.minDays + 1 }, (_, i) => q.minDays + i)
    : dateRange(q.returnFrom, q.returnTo);
  const all = [...best.values()].map((c) => c.priceUsd);
  return {
    departures: dateRange(q.departFrom, q.departTo),
    columns,
    cell: (out, c) => best.get(`${out}>${typeof c === "number" ? addDays(out, c) : c}`) ?? null,
    cheapest: all.length ? Math.min(...all) : null,
  };
}

/** Nights at the destination, which an overnight flight makes shorter than the trip */
export const nightsThere = (t: Pick<Trip, "going" | "back">) => daysBetween(t.going.arrive.date, t.back.depart.date);
