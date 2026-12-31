"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { fetchCalendar, fetchDay, fetchRate, post } from "@/lib/client";
import { googleFlightsUrl } from "@/lib/flights";
import { setQuota } from "@/lib/quota";
import { SAMPLE_RESULT } from "@/lib/sample";
import { loadQuery, saveQuery, setResults, setTrips } from "@/lib/store";
import { addDays, dateRange, formatDate, today } from "@/lib/time";
import { MAX_ROUTES, MAX_STAY_SPAN, maxDepartureDays, planCalendar, routesOf } from "@/lib/trips";
import type { Query, Quota } from "@/lib/types";
import { AirportPicker } from "./AirportPicker";
import { BudgetSlider } from "./BudgetSlider";
import { ReturnFields } from "./ReturnFields";
import { StopsChoice } from "./StopsChoice";

/** True on GitHub Pages, where live search is not possible */
const NO_SERVER = process.env.NEXT_PUBLIC_NO_SERVER === "1";

interface Estimate { live: boolean; needed: number; quota: Quota | null }

function startQuery(): Query {
  const now = today();
  const blank: Query = {
    from: [], to: [], departFrom: now, departTo: now,
    trip: "oneway", stay: "length", minDays: 6, maxDays: 8, returnFrom: addDays(now, 7), returnTo: addDays(now, 7),
    budget: null, currency: "USD", carryOn: false, checkedBag: false, maxStops: null,
  };
  const last = { ...blank, ...loadQuery() };
  // Bring back last time's choices, but not dates that have passed.
  if (last.departFrom < now) return { ...last, departFrom: now, departTo: now, returnFrom: blank.returnFrom, returnTo: blank.returnTo };
  return NO_SERVER ? { ...last, trip: "oneway" } : last;
}

export function SearchForm() {
  const router = useRouter();
  const [q, setQ] = useState<Query>(startQuery);
  const [range, setRange] = useState(q.departFrom !== q.departTo);
  const [found, setFound] = useState<{ key: string; estimate: Estimate | null } | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const set = (part: Partial<Query>) => setQ((old) => ({ ...old, ...part }));

  const now = today();
  const dates = q.departFrom && q.departTo ? dateRange(q.departFrom, q.departTo) : [];
  const overlap = q.from.filter((c) => q.to.includes(c));
  const round = q.trip === "round";
  const maxDates = maxDepartureDays(q);
  const routes = routesOf(q).length;
  const lastReturn = q.stay === "length" ? (q.departTo ? addDays(q.departTo, q.maxDays) : "") : q.returnTo;
  const problem =
    !q.from.length ? "Choose where you're leaving from."
    : !q.to.length ? "Choose where you're going."
    : overlap.length ? `${overlap.join(", ")} is in both From and To.`
    : !dates.length || q.departFrom < now ? "Choose a departure date from today on."
    : dates.length > maxDates ? `Departure can cover ${maxDates} days at most.`
    : round && routes > MAX_ROUTES ? `Round trips compare up to ${MAX_ROUTES} routes, and this is ${routes} (${q.from.length} from × ${q.to.length} to). Remove some airports.`
    : round && q.stay === "length" && q.maxDays < q.minDays ? "Check the trip length."
    : round && q.stay === "length" && q.maxDays - q.minDays >= MAX_STAY_SPAN ? `Trip length can cover ${MAX_STAY_SPAN} different lengths at most.`
    : round && q.stay === "dates" && (!q.returnFrom || !q.returnTo || q.returnTo < q.returnFrom) ? "Check the return dates."
    : round && q.stay === "dates" && dateRange(q.returnFrom, q.returnTo).length > 7 ? "Return can cover 7 days at most."
    : round && q.stay === "dates" && q.returnTo <= q.departFrom ? "The return has to be after the departure."
    : round && lastReturn > addDays(now, 330) ? "Airlines only sell about 11 months ahead. Pick an earlier return."
    : null;

  const plan = round && !problem ? planCalendar(q) : [];
  const uses = round ? plan.length : dates.length;
  const key = problem ? "" : JSON.stringify(round ? { calendars: plan } : { from: q.from, to: q.to, dates });
  useEffect(() => {
    if (!key) return;
    let current = true;
    const timer = setTimeout(async () => {
      const estimate = NO_SERVER ? { live: false, needed: 0, quota: null }
        : await post<Estimate>("/api/estimate", JSON.parse(key)).catch(() => null);
      if (!current) return;
      setFound({ key, estimate });
      setQuota(estimate?.quota ?? null);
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
    setProgress({ done: 0, total: uses });
    if (round) {
      const [rate, ...calendars] = await Promise.all([
        fetchRate(),
        ...plan.map(async (p) => {
          const done = await fetchCalendar(p);
          setProgress((x) => x && { ...x, done: x.done + 1 });
          return done;
        }),
      ]);
      setTrips({ query: q, rate, calendars, cell: null, going: null, chosen: null, back: null });
      router.push("/trips");
      return;
    }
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
  const until = estimate?.quota?.renews ? ` until ${formatDate(estimate.quota.renews)}` : "";
  const cost =
    !checked ? "Checking how many searches this uses…"
    : !estimate ? `Uses up to ${s(uses)}${round ? ` now, ${uses + 2} if you pick a flight` : ""}.`
    : round ? `Uses ${estimate.needed ? s(estimate.needed) : "no searches"} now, ${estimate.needed + 2} if you pick a flight.`
    : estimate.needed ? `Uses ${s(estimate.needed)}.`
    : "Uses no searches. These results are saved.";
  const left = !checked ? null
    : !estimate?.quota ? "Couldn't check how many you have left."
    : `You have ${estimate.quota.left} left${until}.`;
  const have = estimate?.quota?.left ?? Infinity;
  const short = !estimate?.needed || estimate.needed <= have ? null
    : have <= 0 ? `You have no searches left${until}. Only saved prices can load.`
    : `This needs ${s(estimate.needed)}, but you have ${have} left${until}. Some prices may not load.`;

  const maxDate = q.departFrom ? addDays(q.departFrom, maxDates - 1) : undefined;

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

      {!NO_SERVER && (
        <fieldset>
          <legend className="sr-only">Trip type</legend>
          <div className="grid grid-cols-2 gap-2">
            {([["oneway", "One way"], ["round", "Round trip"]] as const).map(([v, label]) => (
              <label key={v} className="choice justify-center">
                <input type="radio" className="sr-only" checked={q.trip === v} onChange={() => set({ trip: v })} />{label}
              </label>
            ))}
          </div>
        </fieldset>
      )}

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
              const keep = range && d && q.departTo >= d && q.departTo <= addDays(d, maxDates - 1);
              set({ departFrom: d, departTo: keep ? q.departTo : d });
            }} />
          {range && <input type="date" className="field" aria-label="Last departure date" min={q.departFrom} max={maxDate}
            value={q.departTo} onChange={(e) => set({ departTo: e.target.value })} />}
        </div>
        {round ? range && <p className="mt-2 text-sm text-soft">Up to {maxDates} days.</p> : !NO_SERVER && dates.length > 0 && dates.length <= 7 && (
          <p className="mt-2 text-sm text-soft">{range && "Up to 7 days. "}{dates.length === 1 ? "1 day uses 1 search." : `${dates.length} days use ${dates.length} searches.`}</p>
        )}
      </fieldset>

      {round && <ReturnFields query={q} set={set} />}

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
        {!progress && !sampleOnly && !problem && (
          <p className={`rounded-md px-3 py-2 text-center font-semibold text-balance ${short ? "bg-lay-red" : "bg-brand-soft"}`} aria-live="polite">{short ?? cost}
            {!short && left && <span className="block text-sm font-normal">{left}</span>}
          </p>
        )}
        <button type="submit" className="btn btn-dark min-h-14 w-full text-lg" disabled={(!!problem && !sampleOnly) || !!progress}>
          {progress ? `Checking prices, ${progress.done} of ${progress.total}${round ? "" : progress.total === 1 ? " date" : " dates"} done…`
            : dates.length > 1 && !sampleOnly && !round ? `Search ${formatDate(q.departFrom)} to ${formatDate(q.departTo)}` : sampleOnly ? "Show sample flights" : round ? "Compare trip prices" : "Search flights"}
        </button>
        <p className="text-center text-sm text-soft" aria-live="polite">{progress ? "This can take up to a minute." : NO_SERVER ? "This version shows sample flights. Pick airports and dates to get live Google Flights links." : problem ?? (sampleOnly ? cost : "")}</p>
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
