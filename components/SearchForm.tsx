"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { fetchDay, fetchRate, post } from "@/lib/client";
import { googleFlightsUrl } from "@/lib/flights";
import { SAMPLE_RESULT } from "@/lib/sample";
import { loadQuery, saveQuery, setResults } from "@/lib/store";
import { addDays, dateRange, formatDate, today } from "@/lib/time";
import type { Query } from "@/lib/types";
import { AirportPicker } from "./AirportPicker";
import { BudgetSlider } from "./BudgetSlider";
import { StopsChoice } from "./StopsChoice";

/** True on GitHub Pages, where live search is not possible */
const NO_SERVER = process.env.NEXT_PUBLIC_NO_SERVER === "1";

interface Estimate { live: boolean; needed: number; left: number | null }

function startQuery(): Query {
  const now = today();
  const blank: Query = {
    from: [], to: [], departFrom: now, departTo: now, arriveFrom: null, arriveTo: null,
    budget: null, currency: "USD", carryOn: false, checkedBag: false, maxStops: null,
  };
  const last = { ...blank, ...loadQuery() };
  // Bring back last time's choices, but not dates that have passed.
  return last.departFrom < now ? { ...last, departFrom: now, departTo: now, arriveFrom: null, arriveTo: null } : last;
}

export function SearchForm() {
  const router = useRouter();
  const [q, setQ] = useState<Query>(startQuery);
  const [range, setRange] = useState(q.departFrom !== q.departTo);
  const [arrival, setArrival] = useState<"any" | "one" | "range">(!q.arriveFrom ? "any" : q.arriveFrom === q.arriveTo ? "one" : "range");
  const [found, setFound] = useState<{ key: string; estimate: Estimate | null } | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const set = (part: Partial<Query>) => setQ((old) => ({ ...old, ...part }));

  const now = today();
  const dates = q.departFrom && q.departTo ? dateRange(q.departFrom, q.departTo) : [];
  const overlap = q.from.filter((c) => q.to.includes(c));
  const problem =
    !q.from.length ? "Choose where you're leaving from."
    : !q.to.length ? "Choose where you're going."
    : overlap.length ? `${overlap.join(", ")} is in both From and To.`
    : !dates.length || q.departFrom < now ? "Choose a departure date from today on."
    : dates.length > 7 ? "Departure can cover 7 days at most."
    : arrival !== "any" && (!q.arriveFrom || !q.arriveTo || q.arriveTo < q.arriveFrom) ? "Check the arrival dates."
    : null;

  const key = problem ? "" : JSON.stringify({ from: q.from, to: q.to, dates });
  useEffect(() => {
    if (!key) return;
    let current = true;
    const timer = setTimeout(async () => {
      const estimate = NO_SERVER ? { live: false, needed: 0, left: null }
        : await post<Estimate>("/api/estimate", JSON.parse(key)).catch(() => null);
      if (current) setFound({ key, estimate });
    }, 350);
    return () => { current = false; clearTimeout(timer); };
  }, [key]);
  const checked = found !== null && found.key === key;
  const estimate = checked ? found.estimate : null;

  const sampleOnly = NO_SERVER || (estimate !== null && !estimate.live);

  function showSample() {
    setResults(SAMPLE_RESULT);
    router.push("/results");
  }

  async function search(e: React.FormEvent) {
    e.preventDefault();
    if (sampleOnly) return showSample();
    if (problem || progress) return;
    saveQuery(q);
    setProgress({ done: 0, total: dates.length });
    const [rate, ...days] = await Promise.all([
      fetchRate(),
      ...dates.map(async (d) => {
        const day = await fetchDay(q.from, q.to, d);
        setProgress((p) => p && { ...p, done: p.done + 1 });
        return day;
      }),
    ]);
    setResults({ query: q, days, rate, sample: false });
    router.push("/results");
  }

  const s = (n: number) => `${n} search${n === 1 ? "" : "es"}`;
  const cost =
    !checked ? "Checking how many searches this uses…"
    : !estimate ? "Couldn't check how many searches are left."
    : !estimate.live ? "Live prices aren't set up yet, so this shows sample flights."
    : `${estimate.needed ? `Uses ${s(estimate.needed)}` : "Uses no searches: these results are saved"}.${estimate.left === null ? "" : ` ${estimate.left} left this month.`}`;

  return (
    <form onSubmit={search} className="space-y-7">
      <section className="space-y-3">
        <AirportPicker label="From" value={q.from} onChange={(from) => set({ from })} />
        <AirportPicker label="To" value={q.to} onChange={(to) => set({ to })} />
        {!q.from.length && !q.to.length && (
          <button type="button" className="min-h-11 text-left font-bold text-link underline"
            onClick={() => set({ from: ["FLL", "MIA"], to: ["YYZ", "YTZ", "YOW", "YUL"] })}>
            Use South Florida to Toronto, Ottawa and Montréal
          </button>
        )}
      </section>

      <fieldset>
        <legend className="mb-2 font-bold">Departure</legend>
        <div className="mb-3 flex gap-2">
          <label className="choice"><input type="radio" className="sr-only" checked={!range} onChange={() => { setRange(false); set({ departTo: q.departFrom }); }} />One date</label>
          <label className="choice"><input type="radio" className="sr-only" checked={range} onChange={() => setRange(true)} />Date range</label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <input type="date" className="field" aria-label={range ? "First departure date" : "Departure date"} min={now} value={q.departFrom}
            onChange={(e) => {
              const d = e.target.value;
              const keep = range && d && q.departTo >= d && q.departTo <= addDays(d, 6);
              set({ departFrom: d, departTo: keep ? q.departTo : d });
            }} />
          {range && <input type="date" className="field" aria-label="Last departure date" min={q.departFrom} max={q.departFrom ? addDays(q.departFrom, 6) : undefined}
            value={q.departTo} onChange={(e) => set({ departTo: e.target.value })} />}
        </div>
        {range && <p className="mt-2 text-sm text-soft">Up to 7 days. Each day uses one search.</p>}
      </fieldset>

      <fieldset>
        <legend className="mb-2 font-bold">Arrival <span className="font-normal text-soft">(optional)</span></legend>
        <div className="flex flex-wrap gap-2">
          {([["any", "Any date"], ["one", "One date"], ["range", "Date range"]] as const).map(([v, label]) => (
            <label key={v} className="choice">
              <input type="radio" className="sr-only" checked={arrival === v} onChange={() => {
                setArrival(v);
                const start = q.arriveFrom ?? q.departFrom;
                set(v === "any" ? { arriveFrom: null, arriveTo: null }
                  : { arriveFrom: start, arriveTo: v === "one" ? start : (q.arriveTo ?? q.departTo) });
              }} />{label}
            </label>
          ))}
        </div>
        {arrival !== "any" && (
          <div className="mt-3 grid grid-cols-2 gap-3">
            <input type="date" className="field" aria-label={arrival === "one" ? "Arrival date" : "First arrival date"} min={q.departFrom} value={q.arriveFrom ?? ""}
              onChange={(e) => set({ arriveFrom: e.target.value || null, ...(arrival === "one" ? { arriveTo: e.target.value || null } : {}) })} />
            {arrival === "range" && <input type="date" className="field" aria-label="Last arrival date" min={q.arriveFrom ?? q.departFrom} value={q.arriveTo ?? ""}
              onChange={(e) => set({ arriveTo: e.target.value || null })} />}
          </div>
        )}
      </fieldset>

      <BudgetSlider budget={q.budget} currency={q.currency} onChange={(budget, currency) => set({ budget, currency })} />
      <StopsChoice value={q.maxStops} onChange={(maxStops) => set({ maxStops })} />

      <fieldset>
        <legend className="mb-2 font-bold">Bags you&apos;re bringing</legend>
        <div className="flex flex-wrap gap-x-6">
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked disabled />Personal item</label>
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={q.carryOn} onChange={(e) => set({ carryOn: e.target.checked })} />Carry-on</label>
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={q.checkedBag} onChange={(e) => set({ checkedBag: e.target.checked })} />Checked bag</label>
        </div>
        {(q.carryOn || q.checkedBag) && <p className="text-sm text-soft">Flights stay in the list, with a note when the price may not cover your bags.</p>}
      </fieldset>

      <div className="space-y-2 border-t border-line pt-5">
        <button type="submit" className="btn btn-dark min-h-14 w-full text-lg" disabled={(!!problem && !sampleOnly) || !!progress}>
          {progress ? `Checking prices, ${progress.done} of ${progress.total} ${progress.total === 1 ? "date" : "dates"} done…`
            : dates.length > 1 && !sampleOnly ? `Search ${formatDate(q.departFrom)} to ${formatDate(q.departTo)}` : sampleOnly ? "Show sample flights" : "Search flights"}
        </button>
        <p className="text-center text-sm text-soft" aria-live="polite">{progress ? "This can take up to a minute." : NO_SERVER ? "This version shows sample flights. Pick airports and dates to get live Google Flights links." : problem ?? cost}</p>
        {!sampleOnly ? (
          <button type="button" className="min-h-11 w-full font-bold text-link underline" onClick={showSample}>Try it with sample flights</button>
        ) : !problem && (
          <div className="flex flex-col items-center">
            {dates.map((d) => (
              <a key={d} href={googleFlightsUrl(q.from, q.to, d)} target="_blank" rel="noreferrer"
                className="inline-flex min-h-11 items-center font-bold text-link underline">See {formatDate(d)} live in Google Flights</a>
            ))}
          </div>
        )}
      </div>
    </form>
  );
}
