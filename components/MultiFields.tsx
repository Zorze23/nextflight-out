"use client";

import { MAX_STOPS } from "@/lib/multi";
import { MAX_STAY_SPAN } from "@/lib/trips";
import type { Query, Stay } from "@/lib/types";
import { AirportPicker } from "./AirportPicker";

const DAYS = Array.from({ length: 30 }, (_, i) => i + 1);

/** Start, cities in order with the days at each, and end */
export function MultiFields({ query: q, set }: { query: Query; set: (part: Partial<Query>) => void }) {
  const stops = q.path.slice(1, -1);
  const last = q.path.length - 1;
  const setAirport = (i: number, v: string[]) => {
    const path = q.path.with(i, v[0] ?? "");
    // Most trips end where they started, so fill that in until it is changed.
    if (i === 0 && (q.path[last] === "" || q.path[last] === q.path[0])) path[last] = path[0];
    set({ path });
  };
  const setStay = (i: number, s: Stay) => set({ stays: q.stays.with(i, s) });
  const picker = (i: number, label: string) =>
    <AirportPicker label={label} max={1} value={q.path[i] ? [q.path[i]] : []} onChange={(v) => setAirport(i, v)} />;

  /** Swaps city n with the one before it, days included */
  function moveUp(n: number) {
    set({
      path: q.path.with(n, q.path[n - 1]).with(n - 1, q.path[n]),
      stays: q.stays.with(n - 1, q.stays[n - 2]).with(n - 2, q.stays[n - 1]),
    });
  }

  return (
    <section className="space-y-3">
      {picker(0, "Start")}
      {stops.map((_, i) => {
        const s = q.stays[i];
        const n = i + 1;
        return (
          <div key={i} className="ml-2 space-y-2 border-l-4 border-brand-soft pl-3">
            {picker(n, `City ${n}`)}
            <div className="flex flex-wrap items-center gap-2 text-sm">
              Stay
              <select className="field w-18" aria-label={`City ${n}, fewest days`} value={s.min}
                onChange={(e) => { const min = Number(e.target.value); setStay(i, { min, max: Math.min(Math.max(s.max, min), min + MAX_STAY_SPAN - 1) }); }}>
                {DAYS.map((d) => <option key={d}>{d}</option>)}
              </select>
              to
              <select className="field w-18" aria-label={`City ${n}, most days`} value={s.max} onChange={(e) => setStay(i, { ...s, max: Number(e.target.value) })}>
                {DAYS.filter((d) => d >= s.min && d < s.min + MAX_STAY_SPAN).map((d) => <option key={d}>{d}</option>)}
              </select>
              days
              <span className="ml-auto flex gap-1">
                {i > 0 && <button type="button" className="min-h-11 px-2 font-bold text-link underline" onClick={() => moveUp(n)} aria-label={`Move city ${n} up`}>Move up</button>}
                {stops.length > 1 && <button type="button" className="min-h-11 px-2 font-bold text-link underline" aria-label={`Remove city ${n}`}
                  onClick={() => set({ path: q.path.toSpliced(n, 1), stays: q.stays.toSpliced(i, 1) })}>Remove</button>}
              </span>
            </div>
          </div>
        );
      })}
      {stops.length < MAX_STOPS && (
        <button type="button" className="min-h-11 font-bold text-link underline"
          onClick={() => set({ path: q.path.toSpliced(last, 0, ""), stays: [...q.stays, { min: 3, max: 4 }] })}>Add a city</button>
      )}
      {picker(last, "End")}
      <p className="text-sm text-soft">Days run from one flight to the next, so an overnight flight uses one of them.</p>
    </section>
  );
}
