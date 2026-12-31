"use client";

import { useState } from "react";
import { arrivesDaysLater, companyLabel, stopsLabel, type Sort, type SortKey } from "@/lib/flights";
import { formatDate, formatMinutes, formatTime } from "@/lib/time";
import { travellersOf } from "@/lib/travellers";
import type { Flight, Query, Stop } from "@/lib/types";
import { bagNote, BookingLinks, LayoverTag, Price } from "./FlightParts";

interface Props {
  flights: Flight[]; rate: number | null; query: Query; sort: Sort; onSort: (key: SortKey) => void;
  picked: Set<string>; onPick: (id: string) => void; onPickAll: () => void; allPicked: boolean;
}

const Arrow = ({ sort, k }: { sort: Sort; k: SortKey }) =>
  <span aria-hidden="true" className="inline-block w-3">{sort.key === k ? (sort.desc ? "↓" : "↑") : ""}</span>;

const placeText = (s: Stop) => [s.place.city ?? s.place.airport, s.place.province, s.place.country].filter(Boolean).join(", ") || "Check airline";

/** Phones: six columns laid out as three on top of three. Tapping a row shows the rest. */
export function PhoneTable({ flights, rate, query, sort, onSort, picked, onPick, onPickAll, allPicked }: Props) {
  const [open, setOpen] = useState<string | null>(null);
  const heads: [SortKey, string][] = [
    ["departure", "Departs"], ["arrival", "Arrives"], ["price", "Price"],
    ["route", "Route"], ["company", "Company"], ["stops", "Stops"],
  ];
  return (
    <div>
      <div className="sticky top-0 z-10 flex border-b-2 border-ink bg-white">
        <label className="flex w-12 flex-none items-center justify-center">
          <input type="checkbox" checked={allPicked} onChange={onPickAll} aria-label="Pick all flights shown" />
        </label>
        <div className="grid flex-1 grid-cols-[1fr_1.15fr_1fr] pr-2">
          {heads.map(([k, label]) => (
            <button key={k} type="button" onClick={() => onSort(k)} aria-pressed={sort.key === k}
              aria-label={`Sort by ${label.toLowerCase()}`}
              className="min-h-10 text-left text-sm font-semibold text-soft aria-pressed:font-extrabold aria-pressed:text-ink">
              {label} <Arrow sort={sort} k={k} />
            </button>
          ))}
        </div>
      </div>
      <ul>
        {flights.map((f) => {
          const isOpen = open === f.id;
          const later = arrivesDaysLater(f);
          const note = bagNote(f, query);
          const name = `${companyLabel(f)}, ${f.depart.place.iata} to ${f.arrive.place.iata}, ${formatTime(f.depart.time)}`;
          return (
            <li key={f.id} className={`border-b border-line ${picked.has(f.id) ? "bg-brand-soft/50" : ""}`}>
              <div className="flex">
                <label className="flex w-12 flex-none justify-center pt-4">
                  <input type="checkbox" checked={picked.has(f.id)} onChange={() => onPick(f.id)} aria-label={`Pick ${name}`} />
                </label>
                <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : f.id)}
                  className="grid flex-1 grid-cols-[1fr_1.15fr_1fr] gap-y-2 py-3 pr-2 text-left leading-tight">
                  <span><b className="block text-lg leading-tight whitespace-nowrap">{formatTime(f.depart.time)}</b><span className="text-sm text-soft">{formatDate(f.depart.date)}</span></span>
                  <span><b className="block text-lg leading-tight whitespace-nowrap">{formatTime(f.arrive.time)}</b>
                    <span className="text-sm text-soft">{later ? formatDate(f.arrive.date) : "Same day"}</span></span>
                  <span><Price flight={f} rate={rate} travellers={travellersOf(query)} /></span>
                  <span className="text-sm font-bold whitespace-nowrap">{f.depart.place.iata} → {f.arrive.place.iata}</span>
                  <span className="pr-2 text-sm">{companyLabel(f)}</span>
                  <span className="space-y-1 text-sm">
                    <span className="block">{stopsLabel(f)}</span>
                    {f.layovers.map((l, i) => <LayoverTag key={i} layover={l} />)}
                  </span>
                  {note && <span className="col-span-3 text-sm font-semibold">{note}</span>}
                </button>
              </div>
              {isOpen && (
                <div className="pr-4 pb-4 pl-12">
                  <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm [&_dt]:text-soft">
                    <dt>From</dt><dd>{placeText(f.depart)}</dd>
                    <dt>To</dt><dd>{placeText(f.arrive)}</dd>
                    <dt>Total time</dt><dd>{formatMinutes(f.totalMinutes)}</dd>
                    <dt>Flights</dt><dd>{f.segments.length}</dd>
                    <dt>Carry-on</dt><dd>{f.carryOn}</dd>
                    <dt>Checked bag</dt><dd>{f.checkedBag}</dd>
                  </dl>
                  <BookingLinks flight={f} query={query} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function StopCell({ stop }: { stop: Stop }) {
  return (
    <td className="px-3 py-3">
      <b className="block text-base whitespace-nowrap">{formatTime(stop.time)}</b>
      <span className="block whitespace-nowrap">{formatDate(stop.date)}</span>
      <span className="block"><b>{stop.place.iata}</b> {stop.place.city}</span>
      <span className="block text-soft">{[stop.place.province, stop.place.country].filter(Boolean).join(", ") || "Check airline"}</span>
    </td>
  );
}

export function WideTable({ flights, rate, query, sort, onSort, picked, onPick, onPickAll, allPicked }: Props) {
  const heads: [SortKey, string][] = [
    ["departure", "Departure"], ["arrival", "Arrival"], ["duration", "Total time"], ["flights", "Flights"],
    ["company", "Companies"], ["stops", "Layovers"], ["carryOn", "Carry-on"], ["price", "Price"],
  ];
  return (
    <table className="w-full border-collapse text-sm">
      <thead className="sticky top-0 z-10 bg-white shadow-[0_2px_0_var(--color-ink)]">
        <tr>
          <th className="w-12 text-center"><input type="checkbox" className="align-middle" checked={allPicked} onChange={onPickAll} aria-label="Pick all flights shown" /></th>
          {heads.map(([k, label]) => (
            <th key={k} className="text-left" aria-sort={sort.key === k ? (sort.desc ? "descending" : "ascending") : undefined}>
              <button type="button" onClick={() => onSort(k)} className="min-h-11 px-3 font-bold whitespace-nowrap">{label} <Arrow sort={sort} k={k} /></button>
            </th>
          ))}
          <th className="px-3 text-left">Booking link</th>
        </tr>
      </thead>
      <tbody>
        {flights.map((f) => {
          const note = bagNote(f, query);
          return (
            
              <tr key={f.id} className={`border-b border-line align-top ${picked.has(f.id) ? "bg-brand-soft/50" : ""}`}>
                <td className="pt-3.5 text-center"><input type="checkbox" checked={picked.has(f.id)} onChange={() => onPick(f.id)}
                  aria-label={`Pick ${companyLabel(f)}, ${f.depart.place.iata} to ${f.arrive.place.iata}, ${formatTime(f.depart.time)}`} /></td>
                <StopCell stop={f.depart} /><StopCell stop={f.arrive} />
                <td className="px-3 py-3 whitespace-nowrap">{formatMinutes(f.totalMinutes)}</td>
                <td className="px-3 py-3">{f.segments.length}</td>
                <td className="px-3 py-3 font-semibold">{companyLabel(f)}</td>
                <td className="px-3 py-3">{f.layovers.length ? <span className="flex flex-col items-start gap-1">{f.layovers.map((l, i) => <LayoverTag key={i} layover={l} />)}</span> : "Nonstop"}</td>
                <td className="px-3 py-3">{f.carryOn}{note && <span className="mt-1 block font-semibold">{note}</span>}</td>
                <td className="px-3 py-3"><Price flight={f} rate={rate} travellers={travellersOf(query)} /></td>
                <td className="px-3 py-1"><BookingLinks flight={f} query={query} /></td>
              </tr>
          );
        })}
      </tbody>
    </table>
  );
}
