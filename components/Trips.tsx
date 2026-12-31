"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { startCheckout } from "@/lib/checkout";
import { fetchCalendar, fetchTrip } from "@/lib/client";
import { stayText, tripLines, tripsPlainText, tripsWhatsappText } from "@/lib/export";
import { googleTripUrl, money, toCad } from "@/lib/flights";
import { refreshQuota } from "@/lib/quota";
import { updateTrips, useTrips } from "@/lib/store";
import { formatAge, formatCheckedAt, formatDate } from "@/lib/time";
import { buildGrid, routesOf } from "@/lib/trips";
import { eachPrice, isGroup, travellersLabel, travellersOf } from "@/lib/travellers";
import type { Currency, Flight, Trip, TripCell, TripFlights, TripSet } from "@/lib/types";
import { ExportBar } from "./ExportBar";
import { FlightSummary, LegList } from "./LegList";
import { PriceGrid } from "./PriceGrid";
import { SearchesLeft } from "./SearchesLeft";
import { TripChoice } from "./TripChoice";

export const LINK = "min-h-11 font-bold text-link underline";

export function Trips() {
  const trips = useTrips();
  if (trips === undefined) return <p className="p-4 text-soft">Loading…</p>;
  if (!trips) {
    return (
      <div className="space-y-4 p-4">
        <p>No round trips here yet.</p>
        <Link href="/" className="btn btn-dark">Search flights</Link>
      </div>
    );
  }
  return <Loaded trips={trips} />;
}

function Loaded({ trips }: { trips: TripSet }) {
  const { query: q, rate, calendars, cell, going, chosen, back } = trips;
  const who = travellersOf(q);
  const update = (part: Partial<TripSet>) => updateTrips(q, part);
  const [busy, setBusy] = useState<string | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const router = useRouter();
  const tick = (id: string) => setPicked((old) => {
    const next = new Set(old);
    if (!next.delete(id)) next.add(id);
    return next;
  });

  async function run(name: string, work: () => Promise<Partial<TripSet>>) {
    setBusy(name);
    update(await work());
    setBusy(null);
    void refreshQuota();
  }

  const loadGoing = (c: TripCell) => run("going", async () => ({ going: await fetchTrip(c.from, c.to, c.out, c.back, null, who) }));
  const loadBack = (c: TripCell, f: Flight) => run("back", async () => ({ back: await fetchTrip(c.from, c.to, c.out, c.back, f.departureToken ?? null, who) }));

  function choose(f: Flight) {
    setPicked(new Set());
    update({ chosen: f, back: null });
    window.scrollTo(0, 0);
    void loadBack(cell!, f);
  }

  const heading = cell ? `${cell.from} → ${cell.to}` : `${q.from.join(", ")} → ${q.to.join(", ")}`;
  const dates = cell ? `${formatDate(cell.out)} to ${formatDate(cell.back)}`
    : q.departFrom === q.departTo ? `Leaving ${formatDate(q.departFrom)}` : `Leaving ${formatDate(q.departFrom)} to ${formatDate(q.departTo)}`;
  const url = cell ? googleTripUrl(cell.from, cell.to, cell.out, cell.back, who) : "";
  const step = !cell ? 1 : !chosen ? 2 : 3;
  const checks = [...(step === 1 ? calendars : []), step === 2 ? going : null, step === 3 ? back : null].map((x) => x?.checkedAt).filter((t) => !!t).sort();

  return (
    <div className="mx-auto max-w-3xl pb-44">
      <div className="px-4 pt-5 pb-3">
        <h1 className="text-xl leading-snug font-extrabold">{heading}</h1>
        <p>Round trip. {dates}</p>
        {isGroup(who) && <p>{travellersLabel(who)}. Prices are for everyone together.</p>}
        <p className="text-sm text-soft">{checks[0] ? `Prices checked at ${formatCheckedAt(checks[0])}.` : ""}{rate === null && " The CAD rate isn't available right now."}</p>
        <SearchesLeft className="mt-1 text-sm" />
      </div>

      {step === 1 && <PriceStep trips={trips} busy={busy} run={run} onSee={(c) => { update({ cell: c }); window.scrollTo(0, 0); void loadGoing(c); }} />}

      {step > 1 && (
        <p className="px-4"><button type="button" className={LINK} disabled={busy !== null}
          onClick={() => { setPicked(new Set()); update(step === 3 ? { chosen: null, back: null } : { cell: null, going: null }); }}>
          {step === 3 ? "Change the flight going" : "Back to prices"}
        </button></p>
      )}

      {step === 2 && (
        <>
          <h2 className="px-4 pt-2 text-lg font-extrabold">1. Pick your flight going</h2>
          <p className="px-4 text-sm text-soft">Prices are for the whole round trip, with the cheapest flight back.</p>
          <Leg state={going} url={url} loading={busy === "going"} onRetry={() => loadGoing(cell!)}>
            {(flights) => (
              <LegList flights={flights} query={q} rate={rate}>
                {(f) => f.departureToken
                  ? <button type="button" className="btn w-full text-sm" disabled={busy !== null} onClick={() => choose(f)}>Choose and see flights back (1 search)</button>
                  : <p className="text-sm">Google didn&apos;t share flights back for this one. <a className="font-bold text-link underline" target="_blank" rel="noreferrer" href={url}>Open Google Flights</a></p>}
              </LegList>
            )}
          </Leg>
        </>
      )}

      {step === 3 && chosen && (
        <>
          <div className="mx-4 rounded-md bg-brand-soft p-3">
            <h2 className="mb-1 font-extrabold">Going</h2>
            <FlightSummary flight={chosen} rate={rate} query={q} hidePrice />
          </div>
          <h2 className="px-4 pt-5 text-lg font-extrabold">2. Pick your flight back</h2>
          <p className="px-4 text-sm text-soft">Prices are the total for both flights.</p>
          <Leg state={back} url={url} loading={busy === "back"} onRetry={() => loadBack(cell!, chosen)}>
            {(flights) => {
              const trip = (f: Flight): Trip => ({ going: chosen, back: f, priceUsd: f.priceUsd });
              const ticked = flights.filter((f) => picked.has(f.id)).map(trip);
              const info = { rate, checkedAt: back?.checkedAt ?? null, sample: false, travellers: who };
              const book = (f: Flight) => {
                startCheckout({
                  kind: "round", query: q, rate, flights: [chosen, f], priceUsd: f.priceUsd, checkedAt: info.checkedAt,
                  request: f.bookingToken ? { token: f.bookingToken, from: cell!.from, to: cell!.to, date: cell!.out, back: cell!.back, travellers: who } : null,
                });
                router.push("/book");
              };
              return (
                <>
                  <LegList flights={flights} query={q} rate={rate}>
                    {(f) => <TripChoice nights={stayText(chosen, f)} canBook={!!f.bookingToken} ticked={picked.has(f.id)} onTick={() => tick(f.id)} onChoose={() => book(f)} />}
                  </LegList>
                  {ticked.length > 0 && (
                    <ExportBar count={ticked.length} noun="trip" picked={ticked.length} hidden={0} info={info} onClear={() => setPicked(new Set())}
                      whatsapp={() => tripsWhatsappText(ticked, info)} plain={() => tripsPlainText(ticked, info)} lines={() => tripLines(ticked, who)} />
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

/** Loading, trouble and results for one direction */
export function Leg({ state, url, loading, onRetry, children }: {
  state: TripFlights | null; url: string; loading: boolean; onRetry: () => void; children: (flights: Flight[]) => React.ReactNode;
}) {
  if (loading) return <p className="p-4" role="status">Finding flights… This can take up to a minute.</p>;
  if (!state) return <p className="p-4"><button type="button" className="btn" onClick={onRetry}>See flights (1 search)</button></p>;
  return (
    <>
      {state.message && (
        <div role="alert" className="mx-4 my-3 rounded-md border-2 border-ink p-3">
          <p>{state.message} {state.state === "old" && state.checkedAt && `Showing saved prices from ${formatAge(state.checkedAt)}.`}</p>
          <div className="flex flex-wrap items-center gap-x-5">
            <button type="button" className={LINK} onClick={onRetry}>Try again (1 search)</button>
            <a className={`${LINK} inline-flex items-center`} target="_blank" rel="noreferrer" href={url}>Open Google Flights</a>
          </div>
        </div>
      )}
      {state.state !== "failed" && children(state.flights)}
    </>
  );
}

function PriceStep({ trips, busy, run, onSee }: {
  trips: TripSet; busy: string | null;
  run: (name: string, work: () => Promise<Partial<TripSet>>) => Promise<void>; onSee: (c: TripCell) => void;
}) {
  const { query: q, rate, calendars } = trips;
  const [route, setRoute] = useState<string | null>(null);
  const [currency, setCurrency] = useState<Currency>(q.currency === "CAD" && rate === null ? "USD" : q.currency);
  const [cell, setCell] = useState<TripCell | null>(null);
  const routes = routesOf(q).map((r) => `${r.from}-${r.to}`);
  const grid = buildGrid(q, calendars, route);
  const failed = calendars.filter((c) => c.state === "failed");
  const old = calendars.filter((c) => c.state === "old");
  const again = [...failed, ...old];
  const price = (c: TripCell) => {
    const cad = toCad(c.priceUsd, rate), each = eachPrice(c.priceUsd, travellersOf(q));
    return `${money(c.priceUsd)} USD${cad === null ? "" : ` (~${money(cad)} CAD)`}${each ? `, ${each}` : ""}`;
  };

  const retry = () => run("grid", async () => {
    const fresh = await Promise.all(again.map((c) => fetchCalendar(c.request)));
    return { calendars: calendars.map((c) => { const i = again.indexOf(c); return i < 0 ? c : fresh[i]; }) };
  });

  return (
    <>
      {again.length > 0 && (
        <div role="alert" className="mx-4 mb-3 rounded-md border-2 border-ink p-3">
          <p>{again[0].message} {failed.length > 0 ? `${failed.length} of ${calendars.length} price checks didn't load.` : "Showing older saved prices."}</p>
          <button type="button" className={LINK} disabled={busy !== null} onClick={retry}>
            {busy === "grid" ? "Trying…" : `Try again (${again.length} search${again.length === 1 ? "" : "es"})`}
          </button>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2 border-y border-line px-4 py-2">
        {routes.length > 1 && [null, ...routes].map((r) => (
          <label key={r ?? "all"} className="choice text-sm">
            <input type="radio" name="route" className="sr-only" checked={route === r} onChange={() => { setRoute(r); setCell(null); }} />{r ? r.replace("-", " → ") : "Cheapest"}
          </label>
        ))}
        {rate !== null && (
          <button type="button" className="btn ml-auto text-sm" onClick={() => setCurrency(currency === "USD" ? "CAD" : "USD")}
            aria-label={`Prices in ${currency}. Switch to ${currency === "USD" ? "CAD" : "USD"}`}>{currency} ⇄</button>
        )}
      </div>
      <div className="px-4 py-3">
        <h2 className="text-lg font-extrabold">Tap a price</h2>
        <p className="text-sm text-soft">The cheapest round trip for each pair of dates{currency === "CAD" ? ", in approximate CAD" : ""}. Green is the lowest.</p>
      </div>
      {grid.cheapest === null
        ? <p className="px-4 pb-4">{failed.length < calendars.length && "Google had no prices for these dates. "}<Link href="/" className="font-bold text-link underline">Change the search</Link></p>
        : <PriceGrid grid={grid} currency={currency} rate={rate} showRoute={routes.length > 1 && !route} budget={q.currency === currency ? q.budget : null} picked={cell} onPick={setCell} />}
      {q.maxStops !== null && <p className="px-4 pt-3 text-sm text-soft">These prices include flights with any number of stops. Your stops limit applies once you see the flights.</p>}

      {cell && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t-2 border-ink bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto max-w-3xl space-y-2" aria-live="polite">
            <p><b>{formatDate(cell.out)} to {formatDate(cell.back)}</b>, {cell.from} → {cell.to}, from {price(cell)}</p>
            <button type="button" className="btn btn-dark w-full" disabled={busy !== null} onClick={() => onSee(cell)}>See flights (1 search)</button>
          </div>
        </div>
      )}
    </>
  );
}
