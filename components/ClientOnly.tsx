"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

/** For parts that depend on the visitor's own date or saved choices */
export function ClientOnly({ children, fallback }: { children: React.ReactNode; fallback: React.ReactNode }) {
  return useSyncExternalStore(never, () => true, () => false) ? children : fallback;
}
