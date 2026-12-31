"use client";

import { useState } from "react";
import { travellersLabel, travellersProblem } from "@/lib/travellers";
import type { Travellers } from "@/lib/types";

const ROWS: { key: keyof Travellers; label: string; age: string; one: string }[] = [
  { key: "adults", label: "Adults", age: "12 or older", one: "adult" },
  { key: "children", label: "Children", age: "2 to 11", one: "child" },
  { key: "seatInfants", label: "Babies in a seat", age: "Under 2", one: "baby in a seat" },
  { key: "lapInfants", label: "Babies on a lap", age: "Under 2", one: "baby on a lap" },
];

export function TravellersPicker({ value, onChange }: { value: Travellers; onChange: (t: Travellers) => void }) {
  const [open, setOpen] = useState(false);
  const step = (key: keyof Travellers, by: number) => ({ ...value, [key]: value[key] + by });
  const blocked = (key: keyof Travellers, by: number) => (value[key] + by < 0 ? "" : travellersProblem(step(key, by)));
  // Say why a button is off, except the obvious case of needing one adult.
  const reasons = [...new Set([
    ...ROWS.map((r) => blocked(r.key, 1)), value.adults > 1 ? blocked("adults", -1) : null,
  ].filter((r) => !!r))];

  return (
    <fieldset>
      <legend className="mb-2 font-bold">Travellers</legend>
      <button type="button" className="field flex items-center justify-between gap-3 text-left" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>{travellersLabel(value)}</span><span className="font-bold text-link">{open ? "Done" : "Change"}</span>
      </button>
      {open && (
        <div className="mt-2 rounded-md border border-line px-3 py-1">
          <ul className="divide-y divide-line">
            {ROWS.map(({ key, label, age, one }) => (
              <li key={key} className="flex items-center justify-between gap-3 py-2">
                <span><span className="block font-semibold">{label}</span><span className="text-sm text-soft">{age}</span></span>
                <span className="flex flex-none items-center gap-1">
                  <button type="button" className="btn w-11 px-0 text-xl" aria-label={`Remove one ${one}`} disabled={blocked(key, -1) !== null} onClick={() => onChange(step(key, -1))}>−</button>
                  <output className="w-8 text-center text-lg font-bold" aria-label={label}>{value[key]}</output>
                  <button type="button" className="btn w-11 px-0 text-xl" aria-label={`Add one ${one}`} disabled={blocked(key, 1) !== null} onClick={() => onChange(step(key, 1))}>+</button>
                </span>
              </li>
            ))}
          </ul>
          <div aria-live="polite">{reasons.map((r) => <p key={r} className="border-t border-line py-2 text-sm">{r}</p>)}</div>
        </div>
      )}
      <p className="mt-2 text-sm text-soft">Use their ages on the day you fly. A group uses the same number of searches as one person.</p>
    </fieldset>
  );
}
