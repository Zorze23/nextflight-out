import { daysBetween } from "./time";
import type { Currency, Flight, MaxStops, Query, ResultSet } from "./types";

export type SortKey =
  | "departure" | "arrival" | "route" | "duration" | "flights" | "company" | "stops" | "carryOn" | "price";

export interface Sort { key: SortKey; desc: boolean }

export type LayoverTone = "red" | "yellow" | "green" | "blue";

export function layoverTone(minutes: number | null): LayoverTone | null {
  if (minutes === null) return null;
  if (minutes < 60) return "red";
  if (minutes < 90) return "yellow";
  if (minutes <= 240) return "green";
  return "blue";
}

export const stopsOf = (f: Flight) => f.segments.length - 1;
export const companiesOf = (f: Flight) => [...new Set(f.segments.map((s) => s.airline))];
export const toCad = (usd: number | null, rate: number | null) =>
  usd === null || rate === null ? null : Math.round(usd * rate);
export const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
export const arrivesDaysLater = (f: Flight) => daysBetween(f.depart.date, f.arrive.date);

export function stopsLabel(f: Flight): string {
  const n = stopsOf(f);
  return n === 0 ? "Nonstop" : `${n} stop${n === 1 ? "" : "s"}`;
}

/** "American 496 + 4556", or "American 496 + Porter 22" when companies differ */
export function companyLabel(f: Flight): string {
  return f.segments
    .map((s, i) => (i > 0 && f.segments[i - 1].airline === s.airline ? s.number : `${s.airline} ${s.number}`))
    .join(" + ");
}

function sortValue(f: Flight, key: SortKey): string | number | null {
  switch (key) {
    case "departure": return `${f.depart.date} ${f.depart.time}`;
    case "arrival": return `${f.arrive.date} ${f.arrive.time}`;
    case "route": return `${f.depart.place.iata} ${f.arrive.place.iata}`;
    case "duration": return f.totalMinutes;
    case "flights":
    case "stops": return stopsOf(f);
    case "company": return companyLabel(f);
    case "carryOn": return { Yes: 0, "Extra fee": 1, No: 2, "Check airline": null }[f.carryOn];
    case "price": return f.priceUsd;
  }
}

/** Missing values always go last. Ties fall back to departure time. */
export function sortFlights(flights: Flight[], { key, desc }: Sort): Flight[] {
  const compare = (a: string | number, b: string | number) => (a < b ? -1 : a > b ? 1 : 0);
  return [...flights].sort((a, b) => {
    const x = sortValue(a, key);
    const y = sortValue(b, key);
    if (x === null || y === null) {
      if (x !== y) return x === null ? 1 : -1;
    } else {
      const c = compare(x, y);
      if (c) return desc ? -c : c;
    }
    return compare(sortValue(a, "departure")!, sortValue(b, "departure")!);
  });
}

export interface Filters {
  fromCities: string[];
  toCities: string[];
  fromAirports: string[];
  toAirports: string[];
  companies: string[];
  maxStops: MaxStops;
  budget: number | null;
  currency: Currency;
  arriveFrom: string | null;
  arriveTo: string | null;
}

export function filtersFromQuery(q: Query): Filters {
  return {
    ...NO_FILTERS,
    maxStops: q.maxStops,
    budget: q.budget,
    currency: q.currency,
    arriveFrom: q.arriveFrom,
    arriveTo: q.arriveTo,
  };
}

export const NO_FILTERS: Filters = {
  fromCities: [], toCities: [], fromAirports: [], toAirports: [], companies: [],
  maxStops: null, budget: null, currency: "USD", arriveFrom: null, arriveTo: null,
};

/** The city used for filtering. Falls back to the airport code when the city is unknown. */
export const cityOf = (p: { city: string | null; iata: string }) => p.city ?? p.iata;

const allows = (list: string[], value: string) => list.length === 0 || list.includes(value);

export function filterFlights(flights: Flight[], f: Filters, rate: number | null): Flight[] {
  return flights.filter((x) => {
    if (!allows(f.fromCities, cityOf(x.depart.place)) || !allows(f.toCities, cityOf(x.arrive.place))) return false;
    if (!allows(f.fromAirports, x.depart.place.iata) || !allows(f.toAirports, x.arrive.place.iata)) return false;
    if (f.companies.length && !companiesOf(x).some((c) => f.companies.includes(c))) return false;
    if (f.maxStops !== null && stopsOf(x) > f.maxStops) return false;
    if (f.arriveFrom && x.arrive.date < f.arriveFrom) return false;
    if (f.arriveTo && x.arrive.date > f.arriveTo) return false;
    if (f.budget !== null) {
      const price = f.currency === "USD" ? x.priceUsd : toCad(x.priceUsd, rate);
      // An unknown price is kept and shown as "Check airline", never dropped.
      if (price !== null && price > f.budget) return false;
    }
    return true;
  });
}

export function countFilters(f: Filters): number {
  return (
    [f.fromCities, f.toCities, f.fromAirports, f.toAirports, f.companies].filter((l) => l.length).length +
    (f.maxStops !== null ? 1 : 0) + (f.budget !== null ? 1 : 0) + (f.arriveFrom || f.arriveTo ? 1 : 0)
  );
}

export const allFlights = (r: ResultSet) => r.days.flatMap((d) => d.flights);

/** One time for the whole search: the oldest check */
export function oldestCheck(r: ResultSet): string | null {
  return r.days.map((d) => d.checkedAt).filter((t): t is string => t !== null).sort()[0] ?? null;
}

export function googleFlightsUrl(from: string[], to: string[], date: string): string {
  const q = `One way flights from ${from.join(", ")} to ${to.join(", ")} on ${date}`;
  return `https://www.google.com/travel/flights?q=${encodeURIComponent(q)}`;
}
