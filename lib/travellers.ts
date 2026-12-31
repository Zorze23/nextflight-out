import { money } from "./flights";
import type { Query, Travellers } from "./types";

export const MAX_TRAVELLERS = 9;
export const ONE_ADULT: Travellers = { adults: 1, children: 0, seatInfants: 0, lapInfants: 0 };

export const totalOf = (t: Travellers) => t.adults + t.children + t.seatInfants + t.lapInfants;
/** Everyone who pays for a seat of their own */
export const seatsOf = (t: Travellers) => t.adults + t.children + t.seatInfants;
export const isGroup = (t: Travellers) => totalOf(t) > 1;

/** Searches saved before travellers existed were all for one adult. */
export const travellersOf = (q: { travellers?: Travellers }): Travellers => q.travellers ?? ONE_ADULT;
/** Left out for one adult, so those searches look the same as they always have */
export const groupOnly = (q: Pick<Query, "travellers">) => (isGroup(travellersOf(q)) ? { travellers: travellersOf(q) } : {});

/** The same limits Google Flights and most airlines use */
export function travellersProblem(t: Travellers): string | null {
  if (t.adults < 1) return "At least one adult has to travel.";
  if (totalOf(t) > MAX_TRAVELLERS) return `You can search for up to ${MAX_TRAVELLERS} travellers. For a bigger group, contact the airline.`;
  if (t.lapInfants > t.adults) return "Each adult can hold one baby. Give the others a seat, or add an adult.";
  if (t.seatInfants + t.lapInfants > 2 * t.adults) return "Each adult can travel with two babies at most.";
  return null;
}

const count = (n: number, one: string, many: string) => (n ? [`${n} ${n === 1 ? one : many}`] : []);

/** "2 adults, 1 child" */
export const travellersLabel = (t: Travellers) => [
  ...count(t.adults, "adult", "adults"),
  ...count(t.children, "child", "children"),
  ...count(t.seatInfants, "baby in a seat", "babies in seats"),
  ...count(t.lapInfants, "lap baby", "lap babies"),
].join(", ");

/** An average, because children and babies can pay less than adults. Null when only one person pays. */
export function eachPrice(total: number | null, t: Travellers): string | null {
  const seats = seatsOf(t);
  return total === null || seats < 2 ? null : `~${money(total / seats)} ${t.lapInfants ? "a seat" : "each"}`;
}

/** Keeps the budget the same per seat when people are added or removed */
export const scaleBudget = (budget: number | null, from: Travellers, to: Travellers) =>
  budget === null ? null : Math.round((budget / seatsOf(from)) * seatsOf(to));
