import type { MaxStops } from "@/lib/types";

const OPTIONS: [MaxStops, string][] = [[0, "Nonstop"], [1, "1 stop"], [null, "2+ stops"]];

export function StopsChoice({ value, onChange }: { value: MaxStops; onChange: (v: MaxStops) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 font-bold">Most stops</legend>
      <div className="flex flex-wrap gap-2">
        {OPTIONS.map(([v, label]) => (
          <label key={label} className="choice">
            <input type="radio" className="sr-only" checked={value === v} onChange={() => onChange(v)} />{label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
