import { useSyncExternalStore } from "react";
import type { Checkout, MultiSet, Query, ResultSet, TripSet } from "./types";

const QUERY = "nfo-query";

// Results live in this tab. Refreshing or going back to them never runs another search.
function tabStore<T>(key: string) {
  let current: T | null = null;
  let loaded = false;
  const listeners = new Set<() => void>();
  const read = (): T | null => {
    if (!loaded) {
      loaded = true;
      try { current = JSON.parse(sessionStorage.getItem(key) ?? "null"); } catch { current = null; }
    }
    return current;
  };
  return {
    read,
    set(next: T | null) {
      current = next;
      loaded = true;
      try {
        if (next) sessionStorage.setItem(key, JSON.stringify(next));
        else sessionStorage.removeItem(key);
      } catch { /* storage full or blocked: memory still works */ }
      listeners.forEach((l) => l());
    },
    subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; },
  };
}

const results = tabStore<ResultSet>("nfo-results-cad");
const trips = tabStore<TripSet>("nfo-trips-cad");
const multi = tabStore<MultiSet>("nfo-multi-cad");
export const checkout = tabStore<Checkout>("nfo-checkout-cad");

// Only the latest search is kept, so "Results" always means one thing.
export function setResults(next: ResultSet) { trips.set(null); multi.set(null); results.set(next); }
export function setTrips(next: TripSet) { results.set(null); multi.set(null); trips.set(next); }
export function setMulti(next: MultiSet) { results.set(null); trips.set(null); multi.set(next); }
export function updateMulti(query: Query, part: Partial<MultiSet>) {
  const now = multi.read();
  if (now && now.query === query) multi.set({ ...now, ...part });
}
/** Changes part of the current round trip, unless a different search has replaced it */
export function updateTrips(query: Query, part: Partial<TripSet>) {
  const now = trips.read();
  if (now && now.query === query) trips.set({ ...now, ...part });
}

/** undefined while the page is loading, null when there are no results yet */
export const useResults = () => useSyncExternalStore<ResultSet | null | undefined>(results.subscribe, results.read, () => undefined);
export const useTrips = () => useSyncExternalStore<TripSet | null | undefined>(trips.subscribe, trips.read, () => undefined);
export const useMulti = () => useSyncExternalStore<MultiSet | null | undefined>(multi.subscribe, multi.read, () => undefined);
export const useCheckout = () => useSyncExternalStore<Checkout | null | undefined>(checkout.subscribe, checkout.read, () => undefined);

export function saveQuery(q: Query) {
  try { localStorage.setItem(QUERY, JSON.stringify(q)); } catch { /* fine without it */ }
}
export function loadQuery(): Partial<Query> | null {
  try {
    const saved = JSON.parse(localStorage.getItem(QUERY) ?? "null");
    // Budgets saved before prices moved to CAD could be in USD, so those start again.
    if (saved?.currency === "USD") saved.budget = null;
    if (saved) delete saved.currency;
    return saved;
  } catch { return null; }
}

// Goes up each time the search is reset, so the form knows to start again with nothing filled in.
let fresh = 0;
const freshListeners = new Set<() => void>();
export function resetQuery() {
  try { localStorage.removeItem(QUERY); } catch { /* nothing was saved */ }
  fresh++;
  freshListeners.forEach((l) => l());
}
export const useFresh = () => useSyncExternalStore((l) => { freshListeners.add(l); return () => { freshListeners.delete(l); }; }, () => fresh, () => 0);
