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
  /** Round trips only: used to look up the flights back */
  departureToken?: string | null;
}

export type Currency = "USD" | "CAD";
export type MaxStops = 0 | 1 | null;

export interface Travellers {
  adults: number;
  children: number;
  /** Babies with their own seat */
  seatInfants: number;
  /** Babies held by an adult */
  lapInfants: number;
}

export interface Stay { min: number; max: number }

export interface Query {
  from: string[];
  to: string[];
  departFrom: string;
  departTo: string;
  trip: "oneway" | "round" | "multi";
  /** How the return is chosen: a number of days away, or dates */
  stay: "length" | "dates";
  minDays: number;
  maxDays: number;
  returnFrom: string;
  returnTo: string;
  /** Multi-city: the airports in order, start and end included. "" means not chosen yet. */
  path: string[];
  /** Multi-city: days between flights at each stop, so one fewer than there are flights */
  stays: Stay[];
  travellers: Travellers;
  /** For everyone together. null means any price. */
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

/** One price check: a single route, and either one trip length or one departure day */
export interface CalendarRequest {
  from: string;
  to: string;
  start: string;
  end: string;
  /** Days between leaving and returning. null means leave on `start` and price every return day up to `end`. */
  days: number | null;
  /** One-way prices for every day from start to end. Then `days` is null. */
  oneWay?: boolean;
  /** Left out for one adult */
  travellers?: Travellers;
}
export interface DatePrice { out: string; back: string; priceUsd: number }
export interface CalendarResult {
  request: CalendarRequest;
  state: "live" | "saved" | "old" | "failed";
  prices: DatePrice[];
  checkedAt: string | null;
  message: string | null;
}

export interface TripCell extends DatePrice { from: string; to: string }
/** Flights for one direction. Prices are what Google shows for the whole round trip. */
export interface TripFlights {
  state: "live" | "saved" | "old" | "failed";
  flights: Flight[];
  checkedAt: string | null;
  message: string | null;
  /** Google's own page for this search, when SerpApi gives one */
  googleUrl?: string | null;
}
export interface TripSet {
  query: Query;
  rate: number | null;
  calendars: CalendarResult[];
  cell: TripCell | null;
  going: TripFlights | null;
  chosen: Flight | null;
  back: TripFlights | null;
}
/** A finished choice: both flights and one total */
export interface Trip { going: Flight; back: Flight; priceUsd: number | null }

export interface MultiLeg { from: string; to: string; date: string }
export interface MultiSet {
  query: Query;
  rate: number | null;
  /** One per flight, in order. Empty when the dates were fixed. */
  calendars: CalendarResult[];
  dates: string[] | null;
  /** Flights picked so far, in order */
  chosen: Flight[];
  /** Options for the next flight */
  options: TripFlights | null;
}
export interface MultiTrip { flights: Flight[]; priceUsd: number | null; url: string }

export interface BookingLink {
  /** Which flight this is for, when each has its own ticket */
  label: string | null;
  seller: string;
  priceUsd: number | null;
  url: string | null;
  /** Google's link has to be opened by sending these fields with it */
  fields: [string, string][];
  phone: string | null;
}
/** One way to buy the trip: a single link, or one per ticket */
export interface BookingOption { title: string | null; priceUsd: number | null; links: BookingLink[] }
export interface Booking { options: BookingOption[]; bags: string[] }

/** The trip on the booking page */
export interface Checkout {
  kind: "round" | "multi";
  query: Query;
  rate: number | null;
  flights: Flight[];
  priceUsd: number | null;
  checkedAt: string | null;
  /** What /api/booking needs, or null if Google gave no way to look up sellers */
  request: Record<string, unknown> | null;
  booking: Booking | null;
  error: string | null;
}
