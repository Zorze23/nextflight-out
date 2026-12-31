import { useSyncExternalStore } from "react";
import type { Query, ResultSet } from "./types";

// The current results live in this tab. Refreshing or going back to them
// never runs another search.
const RESULTS = "nfo-results";
const QUERY = "nfo-query";

let current: ResultSet | null = null;
let loaded = false;
const listeners = new Set<() => void>();

function snapshot(): ResultSet | null {
  if (!loaded) {
    loaded = true;
    try { current = JSON.parse(sessionStorage.getItem(RESULTS) ?? "null"); } catch { current = null; }
  }
  return current;
}

export function setResults(next: ResultSet) {
  current = next;
  loaded = true;
  try { sessionStorage.setItem(RESULTS, JSON.stringify(next)); } catch { /* storage full or blocked: memory still works */ }
  listeners.forEach((l) => l());
}

/** undefined while the page is loading, null when there are no results yet */
export function useResults(): ResultSet | null | undefined {
  return useSyncExternalStore<ResultSet | null | undefined>(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    snapshot,
    () => undefined,
  );
}

export function saveQuery(q: Query) {
  try { localStorage.setItem(QUERY, JSON.stringify(q)); } catch { /* fine without it */ }
}
export function loadQuery(): Query | null {
  try { return JSON.parse(localStorage.getItem(QUERY) ?? "null"); } catch { return null; }
}
