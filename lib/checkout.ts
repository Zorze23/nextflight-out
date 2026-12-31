import { useSyncExternalStore } from "react";
import { post } from "./client";
import { refreshQuota } from "./quota";
import { checkout } from "./store";
import type { Booking, Checkout } from "./types";

// The lookup runs outside any page, so it keeps going while the booking page opens.
let looking = false;
const listeners = new Set<() => void>();
const setLooking = (v: boolean) => { looking = v; listeners.forEach((l) => l()); };
export const useLooking = () => useSyncExternalStore(
  (l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => looking, () => false,
);

/** Asks for the sellers of the current trip. Uses one search. */
export async function findSellers() {
  const trip = checkout.read();
  if (!trip?.request || looking) return;
  setLooking(true);
  let part: Pick<Checkout, "booking" | "error">;
  try { part = { booking: await post<Booking>("/api/booking", trip.request), error: null }; }
  catch (e) { part = { booking: null, error: e instanceof TypeError ? "You seem to be offline." : (e as Error).message }; }
  // Only fill in the trip we asked about, in case another was chosen meanwhile.
  if (checkout.read() === trip) checkout.set({ ...trip, ...part });
  setLooking(false);
  void refreshQuota();
}

export function startCheckout(trip: Omit<Checkout, "booking" | "error">) {
  checkout.set({ ...trip, booking: null, error: null });
  void findSellers();
}
