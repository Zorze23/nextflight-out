"use client";

import { amount } from "@/lib/flights";

// For one person. Groups get the same slider, multiplied by how many seats they need.
const MIN = 50, MAX = 2000, STEP = 25;

/** The far right of the slider means any price. */
export function BudgetSlider({ budget, onChange, seats = 1 }: {
  budget: number | null; seats?: number; onChange: (budget: number | null) => void;
}) {
  const min = MIN * seats, max = MAX * seats, step = STEP * seats;
  const label = budget === null ? "Any price" : `Up to ${amount(budget)}${seats > 1 ? " for everyone" : ""}`;
  return (
    <fieldset>
      <legend className="font-bold">Budget</legend>
      <input type="range" min={min} max={max + step} step={step} value={budget ?? max + step} aria-label="Highest price" aria-valuetext={label}
        className="my-1 h-11 w-full" onChange={(e) => { const n = Number(e.target.value); onChange(n > max ? null : n); }} />
      <div className="flex min-h-11 items-center justify-between">
        <span>{label}</span>
        {budget !== null && <button type="button" className="min-h-11 font-bold text-link underline" onClick={() => onChange(null)}>Any price</button>}
      </div>
    </fieldset>
  );
}
