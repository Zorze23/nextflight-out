import { googleFlightsUrl } from "./flights";
import type { BagStatus, Flight, Layover, Place, Query, ResultSet } from "./types";

const DATE = "2026-12-31";
const P = (iata: string, airport: string, city: string, province: string, country: string): Place =>
  ({ iata, airport, city, province, country });

const PLACES: Record<string, Place> = {
  FLL: P("FLL", "Fort Lauderdale Hollywood International Airport", "Fort Lauderdale", "Florida", "United States"),
  MIA: P("MIA", "Miami International Airport", "Miami", "Florida", "United States"),
  YYZ: P("YYZ", "Toronto Pearson International Airport", "Toronto", "Ontario", "Canada"),
  YTZ: P("YTZ", "Billy Bishop Toronto City Airport", "Toronto", "Ontario", "Canada"),
  YOW: P("YOW", "Ottawa Macdonald-Cartier International Airport", "Ottawa", "Ontario", "Canada"),
  YUL: P("YUL", "Montreal / Pierre Elliott Trudeau International Airport", "Montréal", "Quebec", "Canada"),
};

type Row = [string, string, string, string, string, string[], [string, number] | null, number, BagStatus];
const ROWS: Row[] = [
  ["MIA", "YYZ", "06:50", "11:50", "American", ["750", "5665"], ["DCA", 30], 133, "Yes"],
  ["FLL", "YYZ", "07:23", "15:49", "American", ["496", "4556"], ["LGA", 202], 172, "Yes"],
  ["MIA", "YOW", "07:25", "13:10", "Air Canada", ["1211", "450"], ["YYZ", 81], 192, "Yes"],
  ["MIA", "YUL", "07:30", "15:28", "American", ["1497", "6023"], ["PHL", 183], 197, "Yes"],
  ["FLL", "YYZ", "08:00", "11:05", "Air Canada", ["1621"], null, 516, "Yes"],
  ["FLL", "YTZ", "12:55", "21:22", "Porter", ["572", "2486"], ["YUL", 203], 124, "No"],
  ["MIA", "YOW", "14:00", "17:35", "Porter", ["548"], null, 193, "No"],
  ["FLL", "YYZ", "14:25", "21:15", "United", ["1851", "2496"], ["ORD", 77], 143, "No"],
  ["FLL", "YYZ", "20:35", "23:55", "Flair", ["1601"], null, 115, "Extra fee"],
];

const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

export const SAMPLE_FLIGHTS: Flight[] = ROWS.map(([from, to, dep, arr, airline, numbers, stop, priceUsd, carryOn]) => ({
  id: `sample-${from}-${to}-${numbers.join("-")}`,
  depart: { date: DATE, time: dep, place: PLACES[from] },
  arrive: { date: DATE, time: arr, place: PLACES[to] },
  // Florida, Ontario and Quebec share a time zone, so plain subtraction is right here.
  totalMinutes: minutes(arr) - minutes(dep),
  segments: numbers.map((number) => ({ airline, number })),
  layovers: stop ? [{ iata: stop[0], name: null, minutes: stop[1] } satisfies Layover] : [],
  carryOn,
  checkedBag: "Check airline",
  priceUsd,
  bookingToken: null,
}));

const FROM = ["FLL", "MIA"];
const TO = ["YYZ", "YTZ", "YOW", "YUL"];

export const SAMPLE_QUERY: Query = {
  from: FROM, to: TO, departFrom: DATE, departTo: DATE,
  trip: "oneway", stay: "length", minDays: 7, maxDays: 7, returnFrom: DATE, returnTo: DATE, path: [], stays: [],
  travellers: { adults: 1, children: 0, seatInfants: 0, lapInfants: 0 }, budget: null, currency: "USD", carryOn: false, checkedBag: false, maxStops: null,
};

export const SAMPLE_RESULT: ResultSet = {
  query: SAMPLE_QUERY,
  // A fixed rate that matches the sample prices, not today's rate.
  rate: 1.395,
  sample: true,
  days: [{
    date: DATE, state: "sample", flights: SAMPLE_FLIGHTS, checkedAt: null, message: null,
    googleUrl: googleFlightsUrl(FROM, TO, DATE),
  }],
};
