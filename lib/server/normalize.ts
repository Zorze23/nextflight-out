import type { BagStatus, Flight, Place } from "@/lib/types";

// The parts of SerpApi's reply that we read. Everything is optional because
// Google leaves things out, and a missing piece must not break the page.
interface RawAirport { name?: string; id?: string; time?: string }
export interface RawItinerary {
  flights?: { departure_airport?: RawAirport; arrival_airport?: RawAirport; airline?: string; flight_number?: string; extensions?: unknown }[];
  layovers?: { duration?: number; name?: string; id?: string }[];
  total_duration?: number;
  price?: number;
  extensions?: unknown;
  booking_token?: string;
  departure_token?: string;
}

const texts = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x) => typeof x === "string") : []);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);

/** Reads a bag rule only when Google states one. Otherwise "Check airline". */
export function bagStatus(notes: string[], bag: "carry-on" | "checked"): BagStatus {
  const about = bag === "carry-on" ? /carry[- ]?on|overhead bin/i : /checked bag/i;
  const note = notes.find((n) => about.test(n));
  if (!note) return "Check airline";
  if (/no (extra |additional )?(fee|charge|cost)/i.test(note)) return "Yes";
  if (/\bfees?\b|extra|charge|\$|paid/i.test(note)) return "Extra fee";
  if (/not (included|allowed|permitted|available)|\bno\b|without/i.test(note)) return "No";
  if (/included|free/i.test(note)) return "Yes";
  return "Check airline";
}

const airlineName = (name: string | undefined) => (name ?? "Unknown airline").replace(/^(Porter|Flair) Airlines$/, "$1");
const flightNumber = (n: string | undefined) => (n ?? "").replace(/^[A-Z0-9]{2}\s+/, "").trim() || "(number unknown)";

function moment(time: string | undefined) {
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{1,2}):(\d{2})/.exec(time ?? "");
  return m ? { date: m[1], time: `${m[2].padStart(2, "0")}:${m[3]}` } : null;
}

export function normalize(raw: RawItinerary, placeFor: (iata: string, name: string | null) => Place): Flight | null {
  const legs = raw.flights ?? [];
  const first = legs[0]?.departure_airport;
  const last = legs.at(-1)?.arrival_airport;
  const depart = moment(first?.time);
  const arrive = moment(last?.time);
  // Without a route and times there is no flight to show.
  if (!first?.id || !last?.id || !depart || !arrive) return null;

  const segments = legs.map((l) => ({ airline: airlineName(l.airline), number: flightNumber(l.flight_number) }));
  const layovers = legs.slice(1).map((leg, i) => {
    const l = raw.layovers?.[i];
    return { iata: l?.id ?? leg.departure_airport?.id ?? "?", name: l?.name ?? leg.departure_airport?.name ?? null, minutes: num(l?.duration) };
  });
  const notes = [...texts(raw.extensions), ...legs.flatMap((l) => texts(l.extensions))];
  const price = num(raw.price);

  return {
    id: [first.id, last.id, depart.date, depart.time, ...segments.map((s) => `${s.airline}${s.number}`)].join("-"),
    depart: { ...depart, place: placeFor(first.id, first.name ?? null) },
    arrive: { ...arrive, place: placeFor(last.id, last.name ?? null) },
    totalMinutes: num(raw.total_duration),
    segments, layovers,
    carryOn: bagStatus(notes, "carry-on"),
    checkedBag: bagStatus(notes, "checked"),
    priceUsd: price === 0 ? null : price,
    bookingToken: typeof raw.booking_token === "string" ? raw.booking_token : null,
    departureToken: typeof raw.departure_token === "string" ? raw.departure_token : null,
  };
}
