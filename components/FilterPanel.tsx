"use client";

import { cityOf, companiesOf, type Filters } from "@/lib/flights";
import { formatDate } from "@/lib/time";
import type { Flight, Place } from "@/lib/types";
import { BudgetSlider } from "./BudgetSlider";
import { StopsChoice } from "./StopsChoice";

const unique = (list: string[]) => [...new Set(list)].sort((a, b) => a.localeCompare(b));

function Group({ title, options, value, onChange }: {
  title: string; options: string[]; value: string[]; onChange: (v: string[]) => void;
}) {
  if (options.length < 2 && !value.length) return null;
  return (
    <fieldset>
      <legend className="mb-2 font-bold">{title}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o} className="choice">
            <input type="checkbox" className="sr-only" checked={value.includes(o)}
              onChange={() => onChange(value.includes(o) ? value.filter((v) => v !== o) : [...value, o])} />{o}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function FilterPanel({ flights, filters: f, onChange, rate }: {
  flights: Flight[]; filters: Filters; onChange: (f: Filters) => void; rate: number | null;
}) {
  const set = (part: Partial<Filters>) => onChange({ ...f, ...part });
  const list = (side: "depart" | "arrive", get: (p: Place) => string) => unique(flights.map((x) => get(x[side].place)));
  return (
    <div className="grid gap-6 border-b border-line px-4 py-5 md:grid-cols-2 xl:grid-cols-4">
      <Group title="From city" options={list("depart", cityOf)} value={f.fromCities} onChange={(fromCities) => set({ fromCities })} />
      <Group title="From airport" options={list("depart", (p) => p.iata)} value={f.fromAirports} onChange={(fromAirports) => set({ fromAirports })} />
      <Group title="To city" options={list("arrive", cityOf)} value={f.toCities} onChange={(toCities) => set({ toCities })} />
      <Group title="To airport" options={list("arrive", (p) => p.iata)} value={f.toAirports} onChange={(toAirports) => set({ toAirports })} />
      <Group title="Company" options={unique(flights.flatMap(companiesOf))} value={f.companies} onChange={(companies) => set({ companies })} />
      <StopsChoice value={f.maxStops} onChange={(maxStops) => set({ maxStops })} />
      <div>
        <BudgetSlider budget={f.budget} currency={f.currency} cadAvailable={rate !== null} onChange={(budget, currency) => set({ budget, currency })} />
        {rate === null && f.currency === "CAD" && f.budget !== null && <p className="text-sm">The CAD rate isn&apos;t available, so this budget isn&apos;t applied. Switch to USD to use it.</p>}
      </div>
      {f.arriveFrom && f.arriveTo && (
        <div>
          <p className="font-bold">Arrival</p>
          <p>{f.arriveFrom === f.arriveTo ? formatDate(f.arriveFrom) : `${formatDate(f.arriveFrom)} to ${formatDate(f.arriveTo)}`}</p>
          <button type="button" className="min-h-11 font-bold text-link underline" onClick={() => set({ arriveFrom: null, arriveTo: null })}>Any arrival date</button>
        </div>
      )}
    </div>
  );
}
