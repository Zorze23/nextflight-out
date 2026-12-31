export type BagStatus = "Yes" | "No" | "Extra fee" | "Check airline";

/** Anything we don't know is null. The page shows "Check airline" for it. */
export interface Place {
  iata: string;
  airport: string | null;
  city: string | null;
  province: string | null;
  country: string | null;
}

export interface Stop {
  /** Local date at that airport, YYYY-MM-DD */
  date: string;
  /** Local 24h time at that airport, HH:MM */
  time: string;
  place: Place;
}

export interface Layover {
  iata: string;
  name: string | null;
  minutes: number | null;
}

export interface Flight {
  id: string;
  depart: Stop;
  arrive: Stop;
  totalMinutes: number | null;
  segments: { airline: string; number: string }[];
  layovers: Layover[];
  carryOn: BagStatus;
  checkedBag: BagStatus;
  priceUsd: number | null;
  /** Used to look up the airline's own booking link */
  bookingToken: string | null;
}

export type Currency = "USD" | "CAD";
export type MaxStops = 0 | 1 | null;

export interface Query {
  from: string[];
  to: string[];
  departFrom: string;
  departTo: string;
  /** null means any price */
  budget: number | null;
  currency: Currency;
  carryOn: boolean;
  checkedBag: boolean;
  maxStops: MaxStops;
}

export interface DayResult {
  date: string;
  /** live: just checked. saved: under 30 minutes old. old: an older copy, shown because the live search failed. */
  state: "live" | "saved" | "old" | "failed" | "sample";
  flights: Flight[];
  checkedAt: string | null;
  message: string | null;
  googleUrl: string;
}

export interface ResultSet {
  query: Query;
  days: DayResult[];
  /** CAD per 1 USD, or null if the Bank of Canada rate is unavailable */
  rate: number | null;
  sample: boolean;
}

/** Searches left on the shared SerpApi plan */
export interface Quota {
  left: number;
  monthly: number | null;
  /** The day the plan renews and the count starts again, YYYY-MM-DD */
  renews: string | null;
}
