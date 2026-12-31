import { useSyncExternalStore } from "react";
import type { Quota } from "./types";

// One shared count, so every page shows the same number after a search is used.
let quota: Quota | null = null;
const listeners = new Set<() => void>();

export function setQuota(next: Quota | null) {
  // Keep the last known count if SerpApi didn't answer this time.
  if (!next) return;
  quota = next;
  listeners.forEach((l) => l());
}

export async function refreshQuota() {
  if (process.env.NEXT_PUBLIC_NO_SERVER === "1") return;
  try { setQuota((await (await fetch("/api/quota")).json()).quota ?? null); } catch { /* the count is a nice extra */ }
}

export const useQuota = () => useSyncExternalStore(
  (l) => { listeners.add(l); return () => listeners.delete(l); }, () => quota, () => null,
);
