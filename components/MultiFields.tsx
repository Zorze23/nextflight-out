"use client";

import { MAX_AIRPORTS } from "@/lib/airports";
import { codesOf, MAX_STOPS } from "@/lib/multi";
import { MAX_STAY_SPAN } from "@/lib/trips";
import type { Query, Stay } from "@/lib/types";
import { AirportPicker } from "./AirportPicker";

const DAYS = Array.from({ length: 30 }, (_, i) => i + 1);

/** Start and end, then the cities in order with the days at each */
export function MultiFields({ query: q, set }: { query: Query; set: (part: Partial<Query>) => void }) {
  const stops = q.path.slice(1, -1);
  const last = q.path.length - 1;
  const setAirport = (i: number, v: string[]) => {
    const path = q.path.with(i, v.join(","));
    // Most trips end where they started, so fill that in until it is changed.
    if (i === 0 && (q.path[last] === "" || q.path[last] === q.path[0])) path[last] = path[0];
    set({ path });
  };
  const setStay = (i: number, s: Stay) => set({ stays: q.stays.with(i, s) });
  const picker = (i: number, label: string) =>
    <AirportPicker label={label} max={i === 0 || i === last ? MAX_AIRPORTS : 1} value={codesOf(q.path[i])} onChange={(v) => setAirport(i, v)} />;

  /** Swaps city n with the one before it, days included */
  function moveUp(n: number) {
    set({
      path: q.path.with(n, q.path[n - 1]).with(n - 1, q.path[n]),
      stays: q.stays.with(n - 1, q.stays[n - 2]).with(n - 2, q.stays[n - 1]),
    });
  }

  const icon = "flex min-h-11 w-11 items-center justify-center rounded-md text-xl text-soft hover:bg-wash";
  return (
    <section className="space-y-6">
      <div className="space-y-3 md:grid md:grid-cols-2 md:gap-x-6 md:space-y-0 xl:gap-x-10">
        {picker(0, "Start")}
        {picker(last, "End")}
      </div>

      <div>
        <h2 className="mb-2 font-bold">Cities to visit, in order</h2>
        <ol className="divide-y divide-line border-y border-line">
          {stops.map((_, i) => {
            const s = q.stays[i];
            const n = i + 1;
            return (
              <li key={i} className="space-y-2 py-3 md:flex md:items-center md:gap-6 md:space-y-0">
                <div className="md:flex-1">{picker(n, `City ${n}`)}</div>
                <div className="flex items-center gap-2">
                  Stay
                  <select className="field w-16 px-2" aria-label={`City ${n}, fewest days`} value={s.min}
                    onChange={(e) => { const min = Number(e.target.value); setStay(i, { min, max: Math.min(Math.max(s.max, min), min + MAX_STAY_SPAN - 1) }); }}>
                    {DAYS.map((d) => <option key={d}>{d}</option>)}
                  </select>
                  to
                  <select className="field w-16 px-2" aria-label={`City ${n}, most days`} value={s.max} onChange={(e) => setStay(i, { ...s, max: Number(e.target.value) })}>
                    {DAYS.filter((d) => d >= s.min && d < s.min + MAX_STAY_SPAN).map((d) => <option key={d}>{d}</option>)}
                  </select>
                  days
                  {stops.length > 1 && (
                    <span className="ml-auto flex md:ml-4">
                      <button type="button" className={`${icon} ${i === 0 ? "invisible" : ""}`} onClick={() => moveUp(n)} aria-label={`Move city ${n} up`} title="Move up">↑</button>
                      <button type="button" className={icon} aria-label={`Remove city ${n}`} title="Remove"
                        onClick={() => set({ path: q.path.toSpliced(n, 1), stays: q.stays.toSpliced(i, 1) })}>×</button>
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
        {stops.length < MAX_STOPS && (
          <button type="button" className="mt-1 min-h-11 font-bold text-link underline"
            onClick={() => set({ path: q.path.toSpliced(last, 0, ""), stays: [...q.stays, { min: 3, max: 4 }] })}>Add a city</button>
        )}
        <p className="text-sm text-soft">Days run from one flight to the next, so an overnight flight uses one of them.</p>
      </div>
    </section>
  );
}
