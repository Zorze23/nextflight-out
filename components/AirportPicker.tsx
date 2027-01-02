"use client";

import { useMemo, useRef, useState } from "react";
import { expand, groupAirports, MAX_AIRPORTS, searchAirports, searchGroups, toggleGroup, type Airport, type AirportData, type Group } from "@/lib/airports";

let cached: Airport[] | null = null;
const loadAirports = async () =>
  (cached ??= expand((await import("@/data/airports.json")).default as unknown as AirportData));

/** A checkbox that can also show "some of these" */
function GroupTick({ some, ...props }: { some: boolean } & React.ComponentProps<"input">) {
  return <input type="checkbox" ref={(el) => { if (el) el.indeterminate = some; }} {...props} />;
}

export function AirportPicker({ label, value, onChange, max = MAX_AIRPORTS, groupMax = max }: {
  label: string; value: string[]; onChange: (v: string[]) => void; max?: number;
  /** The most airports that ticking a group may bring the list to */
  groupMax?: number;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [list, setList] = useState<Airport[] | null>(cached);
  const [failed, setFailed] = useState(false);
  const [text, setText] = useState("");
  /** The open continent, then the open country in it, then the open region */
  const [opened, setOpened] = useState<string[]>([]);
  const tree = useMemo(() => (list ? groupAirports(list) : []), [list]);
  const found = useMemo(() => (list ? searchAirports(list, text) : []), [list, text]);
  const places = useMemo(() => searchGroups(tree, text), [tree, text]);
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

  const nameOf = (g: Group) => {
    const n = g.airports.length;
    return (
      <span className="min-w-0 leading-tight font-bold">
        {g.name}
        <span className="block text-sm font-normal text-soft">
          {n === 1 ? "1 airport" : single ? `${n} airports` : n > groupMax ? `Busiest ${groupMax === 1 ? "one" : groupMax} of ${n}` : `All ${n} airports`}
        </span>
      </span>
    );
  };
  const tick = (g: Group) => {
    const some = g.airports.some((a) => value.includes(a.iata));
    const on = g.airports.slice(0, groupMax).every((a) => value.includes(a.iata));
    return (
      <label className="flex min-h-12 min-w-0 flex-1 items-center gap-3 py-1.5 has-disabled:opacity-45">
        <GroupTick checked={on} some={some && !on} disabled={!some && value.length >= groupMax} onChange={() => onChange(toggleGroup(value, g, groupMax))} />
        {nameOf(g)}
      </label>
    );
  };

  const branch = (g: Group, depth: number): React.ReactNode => {
    const shown = opened[depth] === g.id;
    return (
      <li key={g.id} className={depth ? "ml-3 border-l-2 border-line pl-3" : "border-b border-line"}>
        <div className="flex items-center">
          {!single && tick(g)}
          <button type="button" aria-expanded={shown} aria-label={`${shown ? "Close" : "Open"} ${g.name}`}
            className={`flex min-h-12 items-center ${single ? "flex-1 justify-between text-left" : "w-12 justify-end"}`}
            onClick={() => setOpened([...opened.slice(0, depth), ...(shown ? [] : [g.id])])}>
            {single && nameOf(g)}<span aria-hidden="true" className="px-1 text-xl font-bold">{shown ? "−" : "+"}</span>
          </button>
        </div>
        {shown && <ul className={g.groups.length ? "" : "ml-3 border-l-2 border-line pl-3"}>{g.groups.length ? g.groups.map((x) => branch(x, depth + 1)) : g.airports.map((a) => row(a, false))}</ul>}
      </li>
    );
  };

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
            <input type="search" className="field mt-3" placeholder={single ? "City, airport or code" : "City, country, airport or code"} aria-label="Search airports"
              value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" />
            <div className="mt-3 flex min-h-11 flex-wrap items-center gap-2">
              {value.map((c) => (
                <button key={c} type="button" onClick={() => toggle(c)} aria-label={`Remove ${c}`}
                  className="min-h-11 rounded-md bg-brand-soft px-3 font-bold">{c} ×</button>
              ))}
              {value.length > 1 && <button type="button" className="min-h-11 px-1 font-bold text-link underline" onClick={() => onChange([])}>Clear</button>}
              <span className="text-sm text-soft">
                {full ? `That's the most Google allows (${max}).` : value.length ? "" : single ? "Pick one." : `Pick up to ${max}. Ticking a big place picks its busiest airports.`}
              </span>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-8">
            {failed && <p className="py-4">The airport list didn&apos;t load. Close this and try again.</p>}
            {!list && !failed && <p className="py-4 text-soft">Loading airports…</p>}
            {list && text.trim() !== "" && (
              <>
                {!single && places.length > 0 && <ul className="divide-y divide-line border-b-2 border-line">{places.map((g) => <li key={g.id} className="flex">{tick(g)}</li>)}</ul>}
                {found.length ? <ul className="divide-y divide-line">{found.map((a) => row(a, true))}</ul>
                  : !places.length && <p className="py-4">No airport matches “{text}”.</p>}
              </>
            )}
            {list && text.trim() === "" && <ul>{tree.map((g) => branch(g, 0))}</ul>}
          </div>
        </div>
      </dialog>
    </div>
  );
}
