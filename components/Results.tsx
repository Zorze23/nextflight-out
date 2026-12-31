"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { fetchDay } from "@/lib/client";
import { flightLines, plainText, whatsappText } from "@/lib/export";
import {
  allFlights, countFilters, filterFlights, filtersFromQuery, NO_FILTERS, oldestCheck, sortFlights,
  type Filters, type Sort, type SortKey,
} from "@/lib/flights";
import { refreshQuota } from "@/lib/quota";
import { setResults, useResults } from "@/lib/store";
import { formatAge, formatCheckedAt, formatDate } from "@/lib/time";
import { isGroup, seatsOf, totalOf, travellersLabel, travellersOf } from "@/lib/travellers";
import type { ResultSet } from "@/lib/types";
import { ExportBar } from "./ExportBar";
import { FilterPanel } from "./FilterPanel";
import { PhoneTable, WideTable } from "./FlightTable";
import { SearchesLeft } from "./SearchesLeft";

export function Results() {
  const results = useResults();
  if (results === undefined) return <p className="p-4 text-soft">Loading…</p>;
  if (!results) {
    return (
      <div className="space-y-4 p-4">
        <p>No results here yet.</p>
        <Link href="/" className="btn btn-dark">Search flights</Link>
      </div>
    );
  }
  return <Loaded results={results} />;
}

function Loaded({ results }: { results: ResultSet }) {
  const { query, rate, sample } = results;
  const who = travellersOf(query);
  const [sort, setSort] = useState<Sort>({ key: "departure", desc: false });
  const [filters, setFilters] = useState<Filters>(() => filtersFromQuery(query));
  const [showFilters, setShowFilters] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [retrying, setRetrying] = useState<string | null>(null);

  const all = useMemo(() => sortFlights(allFlights(results), sort), [results, sort]);
  const shown = useMemo(() => filterFlights(all, filters, rate), [all, filters, rate]);
  const chosen = all.filter((f) => picked.has(f.id));
  const shownIds = new Set(shown.map((f) => f.id));
  const checkedAt = oldestCheck(results);
  const active = countFilters(filters);
  const troubled = results.days.filter((d) => d.state === "failed" || d.state === "old");
  const allPicked = shown.length > 0 && shown.every((f) => picked.has(f.id));

  const onSort = (key: SortKey) => setSort((s) => ({ key, desc: s.key === key ? !s.desc : false }));
  const onPick = (id: string) => setPicked((old) => {
    const next = new Set(old);
    if (!next.delete(id)) next.add(id);
    return next;
  });
  const onPickAll = () => setPicked((old) => {
    const next = new Set(old);
    shown.forEach((f) => (allPicked ? next.delete(f.id) : next.add(f.id)));
    return next;
  });

  async function retry(date: string) {
    setRetrying(date);
    const day = await fetchDay(query.from, query.to, date, who);
    setResults({ ...results, days: results.days.map((d) => (d.date === date ? day : d)) });
    setRetrying(null);
    void refreshQuota();
  }

  const sending = chosen.length ? chosen : shown;
  const info = { rate, checkedAt, sample, travellers: who };
  const table = { flights: shown, rate, query, sort, onSort, picked, onPick, onPickAll, allPicked };

  return (
    <div className="mx-auto max-w-[90rem] pb-40">
      <div className="px-4 pt-5 pb-3">
        <h1 className="text-xl leading-snug font-extrabold">{query.from.join(", ")} → {query.to.join(", ")}</h1>
        <p>{query.departFrom === query.departTo ? formatDate(query.departFrom) : `${formatDate(query.departFrom)} to ${formatDate(query.departTo)}`}</p>
        {isGroup(who) && <p>{travellersLabel(who)}. Prices are for everyone together.</p>}
        <p className="text-sm text-soft">
          {sample ? "Sample flights for 1 adult, not live prices." : checkedAt ? `Prices checked at ${formatCheckedAt(checkedAt)}.` : "No prices yet."}
          {!sample && rate === null && " The CAD rate isn't available right now."}
        </p>
        {!sample && <SearchesLeft className="mt-1 text-sm" />}
      </div>

      {troubled.map((d) => (
        <div key={d.date} role="alert" className="mx-4 mb-3 rounded-md border-2 border-ink p-3">
          <p><b>{formatDate(d.date)}:</b> {d.message} {d.state === "old" && d.checkedAt && `Showing saved prices from ${formatAge(d.checkedAt)}.`}</p>
          <div className="flex flex-wrap gap-x-5">
            <button type="button" className="min-h-11 font-bold text-link underline" disabled={retrying !== null} onClick={() => retry(d.date)}>
              {retrying === d.date ? "Trying…" : "Try again (1 search)"}
            </button>
            <a href={d.googleUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-bold text-link underline">Open Google Flights</a>
          </div>
        </div>
      ))}

      <div className="flex items-center justify-between gap-3 border-y border-line px-4 py-2">
        <span>{shown.length === all.length ? `${all.length} flight${all.length === 1 ? "" : "s"}` : `${shown.length} of ${all.length} flights`}</span>
        <button type="button" className="btn text-sm" aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)}>
          {showFilters ? "Hide filters" : `Filters${active ? ` (${active})` : ""}`}
        </button>
      </div>
      {showFilters && <FilterPanel flights={all} filters={filters} onChange={setFilters} rate={rate} seats={seatsOf(who)} />}

      {shown.length > 0 ? (
        <>
          <div className="lg:hidden"><PhoneTable {...table} /></div>
          <div className="hidden px-2 lg:block"><WideTable {...table} /></div>
        </>
      ) : (
        <div className="space-y-3 p-4">
          {all.length ? (
            <>
              <p>No flights match your filters.</p>
              <button type="button" className="btn" onClick={() => setFilters({ ...NO_FILTERS, currency: filters.currency })}>Clear filters</button>
            </>
          ) : troubled.length < results.days.length && <p>No flights came back for these airports and dates. Try nearby airports or another day{isGroup(who) && `, or fewer travellers. There may not be ${totalOf(who)} seats left together`}.</p>}
          <p><Link href="/" className="font-bold text-link underline">Change the search</Link></p>
        </div>
      )}

      {all.length > 0 && (
        <ExportBar count={sending.length} noun="flight" whatsapp={() => whatsappText(sending, info)} plain={() => plainText(sending, info)} lines={() => flightLines(sending, who)} picked={chosen.length} hidden={chosen.filter((f) => !shownIds.has(f.id)).length}
          info={info} onClear={() => setPicked(new Set())} />
      )}
    </div>
  );
}
