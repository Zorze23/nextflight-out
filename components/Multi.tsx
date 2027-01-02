"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { startCheckout } from "@/lib/checkout";
import { fetchCalendar, fetchMulti } from "@/lib/client";
import { multiLines, multiPlainText, multiWhatsappText, stayText } from "@/lib/export";
import { CURRENCY, googleSearchUrl, money } from "@/lib/flights";
import { byFlight, codesOf, legsFor, placeText, rankDates, windows } from "@/lib/multi";
import { refreshQuota } from "@/lib/quota";
import { updateMulti, useMulti } from "@/lib/store";
import { formatCheckedAt, formatDate } from "@/lib/time";
import { eachPrice, isGroup, travellersLabel, travellersOf } from "@/lib/travellers";
import type { Flight, MultiSet, MultiTrip } from "@/lib/types";
import { ExportBar } from "./ExportBar";
import { FlightSummary, LegList } from "./LegList";
import { SearchesLeft } from "./SearchesLeft";
import { TripChoice } from "./TripChoice";
import { Leg, LINK } from "./Trips";

export function Multi() {
  const trip = useMulti();
  if (trip === undefined) return <p className="p-4 text-soft">Loading…</p>;
  if (!trip) {
    return (
      <div className="space-y-4 p-4">
        <p>No multi-city trip here yet.</p>
        <Link href="/" className="btn btn-dark">Search flights</Link>
      </div>
    );
  }
  return <Loaded trip={trip} />;
}

function Loaded({ trip }: { trip: MultiSet }) {
  const { query: q, calendars, dates, chosen, options } = trip;
  const who = travellersOf(q);
  const update = (part: Partial<MultiSet>) => updateMulti(q, part);
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const router = useRouter();
  const tick = (id: string) => setPicked((old) => {
    const next = new Set(old);
    if (!next.delete(id)) next.add(id);
    return next;
  });

  const legs = dates ? legsFor(q, dates) : [];
  const step = chosen.length;
  const isLast = step === legs.length - 1;
  const url = googleSearchUrl(legs.map((l) => ({ from: codesOf(l.from), to: codesOf(l.to), date: l.date })), "multi", who);
  const checks = (dates ? [options] : calendars).map((x) => x?.checkedAt).filter((t) => !!t).sort();

  async function run(work: () => Promise<Partial<MultiSet>>) {
    setBusy(true);
    update(await work());
    setBusy(false);
    void refreshQuota();
  }
  const load = (forDates: string[], before: Flight[]) =>
    run(async () => ({ options: await fetchMulti(legsFor(q, forDates), before.at(-1)?.departureToken ?? null, who) }));

  function go(part: { dates: string[]; chosen: Flight[] }) {
    setPicked(new Set());
    update({ ...part, options: null });
    window.scrollTo(0, 0);
    void load(part.dates, part.chosen);
  }

  return (
    <div className="mx-auto max-w-6xl pb-44 md:pt-4">
      <div className="px-4 pt-5 pb-3">
        <h1 className="text-xl leading-snug font-extrabold">{q.path.map(placeText).join(" → ")}</h1>
        <p>Multi-city, {q.path.length - 1} flights{dates && `, ${formatDate(dates[0])} to ${formatDate(dates.at(-1)!)}`}</p>
        {isGroup(who) && <p>{travellersLabel(who)}. Prices are for everyone together.</p>}
        <p className="text-sm text-soft">{checks[0] ? `Prices checked at ${formatCheckedAt(checks[0])}.` : ""}</p>
        <SearchesLeft className="mt-1 text-sm" />
      </div>

      {!dates ? <DateStep trip={trip} busy={busy} run={run} onPick={(d) => go({ dates: d, chosen: [] })} /> : (
        <>
          {calendars.length > 0 && step === 0 && (
            <p className="px-4"><button type="button" className={LINK} disabled={busy} onClick={() => update({ dates: null, options: null })}>Back to dates</button></p>
          )}
          {chosen.length > 0 && (
            <ol className="mx-4 space-y-2">
              {chosen.map((f, i) => (
                <li key={f.id} className="rounded-md bg-brand-soft p-3">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="font-extrabold">Flight {i + 1}</h2>
                    <button type="button" className={LINK} disabled={busy} aria-label={`Change flight ${i + 1}`} onClick={() => go({ dates, chosen: chosen.slice(0, i) })}>Change (1 search)</button>
                  </div>
                  <FlightSummary flight={f} query={q} hidePrice wide />
                </li>
              ))}
            </ol>
          )}
          <h2 className="px-4 pt-5 text-lg font-extrabold">Pick flight {step + 1} of {legs.length}: {placeText(legs[step].from)} → {placeText(legs[step].to)}</h2>
          <p className="px-4 text-sm text-soft">{isLast ? "Prices are Google's total for the whole trip." : "Prices are Google's total for the whole trip, with the cheapest flights after this one."}</p>
          <Leg state={options} url={url} loading={busy} onRetry={() => load(dates, chosen)}>
            {(flights) => {
              const whole = (f: Flight): MultiTrip => ({ flights: [...chosen, f], price: f.price, url });
              const ticked = flights.filter((f) => picked.has(f.id)).map(whole);
              const info = { checkedAt: options?.checkedAt ?? null, sample: false, travellers: who };
              const book = (f: Flight) => {
                startCheckout({
                  kind: "multi", query: q, flights: [...chosen, f], price: f.price, checkedAt: info.checkedAt,
                  request: f.bookingToken ? { token: f.bookingToken, legs, travellers: who } : null,
                });
                router.push("/book");
              };
              return (
                <>
                  <LegList key={step} flights={flights} query={q}>
                    {(f) => !isLast ? (f.departureToken
                      ? <button type="button" className="btn w-full text-sm" disabled={busy} onClick={() => go({ dates, chosen: [...chosen, f] })}>Choose and see flight {step + 2} (1 search)</button>
                      : <p className="text-sm">Google didn&apos;t share the next flights for this one. <a className="font-bold text-link underline" target="_blank" rel="noreferrer" href={url}>Open Google Flights</a></p>
                    ) : <TripChoice nights={stayText(chosen.at(-1)!, f)} canBook={!!f.bookingToken} ticked={picked.has(f.id)} onTick={() => tick(f.id)} onChoose={() => book(f)} />}
                  </LegList>
                  {isLast && ticked.length > 0 && (
                    <ExportBar count={ticked.length} noun="trip" picked={ticked.length} hidden={0} info={info} onClear={() => setPicked(new Set())}
                      whatsapp={() => multiWhatsappText(ticked, info)} plain={() => multiPlainText(ticked, info)} lines={() => multiLines(ticked)} />
                  )}
                </>
              );
            }}
          </Leg>
        </>
      )}
    </div>
  );
}

function DateStep({ trip, busy, run, onPick }: {
  trip: MultiSet; busy: boolean; run: (work: () => Promise<Partial<MultiSet>>) => Promise<void>; onPick: (dates: string[]) => void;
}) {
  const { query: q, calendars } = trip;
  const [count, setCount] = useState(5);
  const sets = useMemo(() => rankDates(q, calendars), [q, calendars]);
  const again = calendars.filter((c) => c.state === "failed" || c.state === "old");
  const empty = byFlight(q, calendars).flatMap((cs, i) => (cs.every((c) => c.state !== "failed" && !c.prices.length) ? [`flight ${i + 1} (${placeText(q.path[i])} → ${placeText(q.path[i + 1])})`] : []));

  const retry = () => run(async () => {
    const fresh = await Promise.all(again.map((c) => fetchCalendar(c.request)));
    return { calendars: calendars.map((c) => { const i = again.indexOf(c); return i < 0 ? c : fresh[i]; }) };
  });

  return (
    <>
      {again.length > 0 && (
        <div role="alert" className="mx-4 mb-3 rounded-md border-2 border-ink p-3">
          <p>{again[0].message} {sets.length ? "Some prices are missing or older." : "Some prices didn't load, so the dates can't be compared yet."}</p>
          <button type="button" className={LINK} disabled={busy} onClick={retry}>{busy ? "Trying…" : `Try again (${again.length} search${again.length === 1 ? "" : "es"})`}</button>
        </div>
      )}
      {sets.length > 0 ? (
        <>
          <div className="px-4 pb-3">
            <h2 className="text-lg font-extrabold">Cheapest dates</h2>
            <p className="text-sm text-soft">Estimates that add up separate one-way tickets. The real price can be higher or lower, and you see it in the next step.</p>
          </div>
          <ol className="border-t border-line">
            {sets.slice(0, count).map((s) => (
              <li key={s.dates.join()} className="space-y-2 border-b border-line px-4 py-3 lg:flex lg:items-center lg:gap-8 lg:space-y-0 lg:py-4">
                <div className="flex items-start justify-between gap-3 lg:flex-1 lg:items-center">
                  <ul className="text-sm lg:flex lg:flex-wrap lg:gap-x-8">
                    {s.dates.map((d, i) => (
                      <li key={i}><b>{formatDate(d)}</b> {placeText(q.path[i])} → {placeText(q.path[i + 1])} <span className="text-soft">{money(s.prices[i])}</span></li>
                    ))}
                  </ul>
                  <p className="flex-none text-right"><b className="block text-lg leading-tight">{money(s.total)}</b><span className="text-sm text-soft">{CURRENCY}</span>{eachPrice(s.total, travellersOf(q)) && <span className="block text-sm">{eachPrice(s.total, travellersOf(q))}</span>}</p>
                </div>
                <button type="button" className="btn w-full text-sm lg:w-64" disabled={busy} onClick={() => onPick(s.dates)}>See flights (1 search)</button>
              </li>
            ))}
          </ol>
          {sets.length > count && <p className="px-4"><button type="button" className={LINK} onClick={() => setCount(count + 10)}>Show more dates</button></p>}
        </>
      ) : again.length === 0 && (
        <div className="space-y-3 px-4">
          <p>{empty.length ? `Google had no prices for ${empty.join(" and ")} on these days.` : "No set of dates has a price for every flight."}</p>
          <button type="button" className="btn" disabled={busy} onClick={() => onPick(windows(q).map((w) => w.start))}>Look at the earliest dates anyway (1 search)</button>
          <p><Link href="/" className="font-bold text-link underline">Change the search</Link></p>
        </div>
      )}
    </>
  );
}
