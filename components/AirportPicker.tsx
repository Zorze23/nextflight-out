"use client";

import { useMemo, useRef, useState } from "react";
import { expand, MAX_AIRPORTS, searchAirports, type Airport, type AirportData } from "@/lib/airports";

let cached: Airport[] | null = null;
const loadAirports = async () =>
  (cached ??= expand((await import("@/data/airports.json")).default as unknown as AirportData));

type Tree = [code: string, name: string, regions: [code: string, name: string, airports: Airport[]][]][];

function buildTree(list: Airport[]): Tree {
  const countries = new Map<string, { name: string; regions: Map<string, { name: string; airports: Airport[] }> }>();
  for (const a of list) {
    if (!countries.has(a.countryCode)) countries.set(a.countryCode, { name: a.country, regions: new Map() });
    const { regions } = countries.get(a.countryCode)!;
    if (!regions.has(a.regionCode)) regions.set(a.regionCode, { name: a.region || "Other", airports: [] });
    regions.get(a.regionCode)!.airports.push(a);
  }
  const first = (c: string) => (c === "CA" ? 0 : c === "US" ? 1 : 2);
  return [...countries]
    .sort(([a, x], [b, y]) => first(a) - first(b) || x.name.localeCompare(y.name))
    .map(([code, c]) => [code, c.name, [...c.regions]
      .sort(([, x], [, y]) => x.name.localeCompare(y.name))
      .map(([rc, r]) => [rc, r.name, r.airports])]);
}

export function AirportPicker({ label, value, onChange, max = MAX_AIRPORTS }: {
  label: string; value: string[]; onChange: (v: string[]) => void; max?: number;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [list, setList] = useState<Airport[] | null>(cached);
  const [failed, setFailed] = useState(false);
  const [text, setText] = useState("");
  const [country, setCountry] = useState<string | null>(null);
  const [region, setRegion] = useState<string | null>(null);
  const tree = useMemo(() => (list ? buildTree(list) : []), [list]);
  const found = useMemo(() => (list ? searchAirports(list, text) : []), [list, text]);
  const single = max === 1;
  const full = !single && value.length >= max;

  function open() {
    dialog.current?.showModal();
    setFailed(false);
    loadAirports().then(setList, () => setFailed(true));
  }
  const toggle = (code: string) => {
    if (single) {
      onChange(value.includes(code) ? [] : [code]);
      if (!value.includes(code)) dialog.current?.close();
      return;
    }
    onChange(value.includes(code) ? value.filter((c) => c !== code) : full ? value : [...value, code]);
  };

  const row = (a: Airport, where: boolean) => (
    <li key={a.iata}>
      <label className="flex min-h-12 items-center gap-3 py-1.5 has-disabled:opacity-45">
        <input type="checkbox" checked={value.includes(a.iata)} disabled={full && !value.includes(a.iata)} onChange={() => toggle(a.iata)} />
        <b className="w-10">{a.iata}</b>
        <span className="min-w-0 leading-tight">
          {a.city || a.name}
          <span className="block text-sm text-soft">{where ? [a.name, a.region, a.country].filter(Boolean).join(", ") : a.name}</span>
        </span>
      </label>
    </li>
  );

  return (
    <div>
      <button type="button" onClick={open} className="field flex items-center justify-between gap-3 text-left" aria-label={`${label}: ${value.join(", ") || "choose airports"}`}>
        <span className="font-bold">{label}</span>
        <span className={`min-w-0 text-right ${value.length ? "font-bold" : "text-soft"}`}>{value.join(", ") || (single ? "Choose an airport" : "Choose airports")}</span>
      </button>

      <dialog ref={dialog} aria-label={`${label} airports`} onClose={() => setText("")}
        className="m-0 h-dvh max-h-none w-full max-w-none bg-white backdrop:bg-ink/50 sm:m-auto sm:h-[85dvh] sm:max-w-lg sm:rounded-lg">
        <div className="flex h-full flex-col">
          <div className="border-b border-line p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-extrabold">{label}</h2>
              <button type="button" className="btn btn-dark" onClick={() => dialog.current?.close()}>Done</button>
            </div>
            <input type="search" className="field mt-3" placeholder="City, airport or code" aria-label="Search airports"
              value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" />
            <div className="mt-3 flex min-h-11 flex-wrap items-center gap-2">
              {value.map((c) => (
                <button key={c} type="button" onClick={() => toggle(c)} aria-label={`Remove ${c}`}
                  className="min-h-11 rounded-md bg-brand-soft px-3 font-bold">{c} ×</button>
              ))}
              <span className="text-sm text-soft">
                {full ? `That's the most Google allows (${max}).` : value.length ? "" : single ? "Pick one." : `Pick up to ${max}.`}
              </span>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-8">
            {failed && <p className="py-4">The airport list didn&apos;t load. Close this and try again.</p>}
            {!list && !failed && <p className="py-4 text-soft">Loading airports…</p>}
            {list && text.trim() !== "" && (
              found.length ? <ul className="divide-y divide-line">{found.map((a) => row(a, true))}</ul>
                : <p className="py-4">No airport matches “{text}”.</p>
            )}
            {list && text.trim() === "" && tree.map(([cc, cName, regions]) => (
              <div key={cc} className="border-b border-line">
                <button type="button" aria-expanded={country === cc} className="flex min-h-12 w-full items-center justify-between font-bold"
                  onClick={() => { setCountry(country === cc ? null : cc); setRegion(null); }}>
                  {cName}<span aria-hidden="true">{country === cc ? "−" : "+"}</span>
                </button>
                {country === cc && regions.map(([rc, rName, airports]) => {
                  const missing = airports.filter((a) => !value.includes(a.iata)).map((a) => a.iata);
                  return (
                    <div key={rc} className="ml-3 border-l-2 border-line pl-3">
                      <button type="button" aria-expanded={region === rc} className="flex min-h-11 w-full items-center justify-between text-left"
                        onClick={() => setRegion(region === rc ? null : rc)}>
                        {rName}<span className="text-sm text-soft">{airports.length}</span>
                      </button>
                      {region === rc && (
                        <>
                          {airports.length > 1 && missing.length > 0 && !single && value.length + missing.length <= max && (
                            <button type="button" className="min-h-11 font-bold text-link underline" onClick={() => onChange([...value, ...missing])}>
                              Select all {airports.length}
                            </button>
                          )}
                          <ul>{airports.map((a) => row(a, false))}</ul>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </dialog>
    </div>
  );
}
