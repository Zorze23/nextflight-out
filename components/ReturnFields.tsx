"use client";

import { useState } from "react";
import { addDays, formatDate } from "@/lib/time";
import { MAX_STAY_SPAN } from "@/lib/trips";
import type { Query } from "@/lib/types";

const DAYS = Array.from({ length: 60 }, (_, i) => i + 1);

export function ReturnFields({ query: q, set }: { query: Query; set: (part: Partial<Query>) => void }) {
  const [range, setRange] = useState(q.returnFrom !== q.returnTo);
  const earliest = q.departFrom ? addDays(q.departFrom, 1) : undefined;
  const span = q.minDays === q.maxDays ? `${q.minDays} day${q.minDays === 1 ? "" : "s"}` : `${q.minDays} to ${q.maxDays} days`;

  function chooseDates() {
    // Start from dates that make sense for the departure already picked.
    const ok = q.returnFrom && q.departTo && q.returnFrom > q.departTo;
    const back = q.departTo ? addDays(q.departTo, q.minDays) : q.returnFrom;
    set(ok ? { stay: "dates" } : { stay: "dates", returnFrom: back, returnTo: back });
    if (!ok) setRange(false);
  }

  return (
    <fieldset>
      <legend className="mb-2 font-bold">Return</legend>
      <div className="mb-3 flex gap-2">
        <label className="choice"><input type="radio" className="sr-only" checked={q.stay === "length"} onChange={() => set({ stay: "length" })} />Trip length</label>
        <label className="choice"><input type="radio" className="sr-only" checked={q.stay === "dates"} onChange={chooseDates} />Return dates</label>
      </div>

      {q.stay === "length" ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <select className="field w-24 lg:max-xl:w-18" aria-label="Shortest trip in days" value={q.minDays}
              onChange={(e) => {
                const min = Number(e.target.value);
                set({ minDays: min, maxDays: Math.min(Math.max(q.maxDays, min), min + MAX_STAY_SPAN - 1) });
              }}>
              {DAYS.map((d) => <option key={d}>{d}</option>)}
            </select>
            to
            <select className="field w-24 lg:max-xl:w-18" aria-label="Longest trip in days" value={q.maxDays} onChange={(e) => set({ maxDays: Number(e.target.value) })}>
              {DAYS.filter((d) => d >= q.minDays && d < q.minDays + MAX_STAY_SPAN).map((d) => <option key={d}>{d}</option>)}
            </select>
            days away
          </div>
          {q.departFrom && (
            <p className="mt-2 text-sm text-soft">
              Leaving {formatDate(q.departFrom)} for {span} means returning {formatDate(addDays(q.departFrom, q.minDays))}
              {q.minDays !== q.maxDays && ` to ${formatDate(addDays(q.departFrom, q.maxDays))}`}. An overnight flight uses one of those days.
            </p>
          )}
        </>
      ) : (
        <>
          <div className="mb-3 flex gap-2">
            <label className="choice text-sm"><input type="radio" className="sr-only" checked={!range} onChange={() => { setRange(false); set({ returnTo: q.returnFrom }); }} />One date</label>
            <label className="choice text-sm"><input type="radio" className="sr-only" checked={range} onChange={() => setRange(true)} />Date range</label>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:max-xl:gap-2 lg:max-xl:*:px-2">
            <input type="date" className="field" aria-label={range ? "First return date" : "Return date"} min={earliest} value={q.returnFrom}
              onChange={(e) => {
                const d = e.target.value;
                const keep = range && d && q.returnTo >= d && q.returnTo <= addDays(d, 6);
                set({ returnFrom: d, returnTo: keep ? q.returnTo : d });
              }} />
            {range && <input type="date" className="field" aria-label="Last return date" min={q.returnFrom} max={q.returnFrom ? addDays(q.returnFrom, 6) : undefined}
              value={q.returnTo} onChange={(e) => set({ returnTo: e.target.value })} />}
          </div>
        </>
      )}
    </fieldset>
  );
}
