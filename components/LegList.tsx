"use client";

import { useState } from "react";
import { arrivesDaysLater, companyLabel, sortFlights, stopsLabel, stopsOf, type SortKey } from "@/lib/flights";
import { formatDate, formatMinutes, formatTime } from "@/lib/time";
import { isGroup, totalOf, travellersOf } from "@/lib/travellers";
import type { Flight, Query } from "@/lib/types";
import { bagNote, LayoverTag, Price } from "./FlightParts";

const SORTS: [SortKey, string][] = [["price", "Price"], ["departure", "Departure"], ["duration", "Total time"]];

export function FlightSummary({ flight: f, query, hidePrice = false, wide = false }: {
  flight: Flight; query: Query; hidePrice?: boolean;
  /** One line per flight on a computer */
  wide?: boolean;
}) {
  const later = arrivesDaysLater(f);
  const note = bagNote(f, query);
  return (
    <div className={`flex items-start justify-between gap-3 ${wide ? "md:flex-1 md:items-center md:gap-6" : ""}`}>
      <div className={`min-w-0 ${wide ? "md:grid md:flex-1 md:grid-cols-[1.5fr_1fr_1.1fr] md:items-center md:gap-x-6 lg:max-xl:gap-x-4" : ""}`}>
        <div>
        <b className="block text-lg leading-tight">{formatTime(f.depart.time)} → {formatTime(f.arrive.time)}
          {later !== 0 && <span className="text-sm font-semibold"> {later > 0 ? "+" : ""}{later} day{Math.abs(later) === 1 ? "" : "s"}</span>}</b>
        <span className="block text-sm text-soft">{formatDate(f.depart.date)}, {f.depart.place.iata} → {f.arrive.place.iata}, {formatMinutes(f.totalMinutes)}</span>
        </div>
        <span className="block text-sm">{companyLabel(f)}</span>
        <span className="mt-1 flex flex-wrap items-center gap-1.5 text-sm">{stopsLabel(f)}{f.layovers.map((l, i) => <LayoverTag key={i} layover={l} />)}</span>
        {note && <span className="block text-sm font-semibold md:col-span-full">{note}</span>}
      </div>
      {!hidePrice && <div className="flex-none text-right"><Price flight={f} travellers={travellersOf(query)} /></div>}
    </div>
  );
}

/** Flights for one direction of a round trip */
export function LegList({ flights, query, children }: {
  flights: Flight[]; query: Query; children: (f: Flight) => React.ReactNode;
}) {
  const [sort, setSort] = useState<SortKey>("price");
  const [all, setAll] = useState(false);
  const fits = (f: Flight) => {
    if (query.maxStops !== null && stopsOf(f) > query.maxStops) return false;
    return query.budget === null || f.price === null || f.price <= query.budget;
  };
  const kept = flights.filter(fits);
  const shown = sortFlights(all ? flights : kept, { key: sort, desc: false });
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 px-4 py-2">
        <span className="text-sm text-soft">Sort by</span>
        {SORTS.map(([k, label]) => (
          <label key={k} className="choice text-sm"><input type="radio" className="sr-only" checked={sort === k} onChange={() => setSort(k)} />{label}</label>
        ))}
      </div>
      {kept.length < flights.length && (
        <p className="px-4 text-sm">
          {all ? `Showing all ${flights.length} flights.` : `${flights.length - kept.length} hidden by your stops or budget.`}{" "}
          <button type="button" className="min-h-11 font-bold text-link underline" onClick={() => setAll(!all)}>{all ? "Use my limits" : "Show them"}</button>
        </p>
      )}
      <ul className="border-t border-line">
        {shown.map((f) => (
          <li key={f.id} className="space-y-2 border-b border-line px-4 py-3 lg:flex lg:items-center lg:gap-6 lg:space-y-0 lg:py-4"><FlightSummary flight={f} query={query} wide /><div className="lg:w-72 lg:flex-none">{children(f)}</div></li>
        ))}
      </ul>
      {!shown.length && !flights.length && <p className="p-4">No flights came back for these dates. Try another price{isGroup(travellersOf(query)) && `, or fewer travellers. There may not be ${totalOf(travellersOf(query))} seats left together`}.</p>}
    </div>
  );
}
