"use client";

import { money } from "@/lib/flights";
import type { Currency } from "@/lib/types";

const MIN = 50, MAX = 1500, STEP = 25;

/** The far right of the slider means any price. */
export function BudgetSlider({ budget, currency, onChange, cadAvailable = true }: {
  budget: number | null; currency: Currency; cadAvailable?: boolean;
  onChange: (budget: number | null, currency: Currency) => void;
}) {
  const label = budget === null ? "Any price" : `Up to ${money(budget)} ${currency}`;
  return (
    <fieldset>
      <div className="flex items-center justify-between gap-3">
        <legend className="float-left font-bold">Budget</legend>
        <div className="flex gap-1">
          {(["USD", "CAD"] as const).map((c) => (
            <label key={c} className="choice text-sm">
              <input type="radio" className="sr-only" checked={currency === c} disabled={c === "CAD" && !cadAvailable} onChange={() => onChange(budget, c)} />{c}
            </label>
          ))}
        </div>
      </div>
      <input type="range" min={MIN} max={MAX + STEP} step={STEP} value={budget ?? MAX + STEP} aria-label="Highest price" aria-valuetext={label}
        className="my-1 h-11 w-full" onChange={(e) => { const n = Number(e.target.value); onChange(n > MAX ? null : n, currency); }} />
      <div className="flex min-h-11 items-center justify-between">
        <span>{label}</span>
        {budget !== null && <button type="button" className="min-h-11 font-bold text-link underline" onClick={() => onChange(null, currency)}>Any price</button>}
      </div>
    </fieldset>
  );
}
