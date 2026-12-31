"use client";

import { useState } from "react";
import { post } from "@/lib/client";
import { googleFlightsUrl, googleTripUrl, layoverTone, money, toCad, type LayoverTone } from "@/lib/flights";
import type { Booking } from "@/lib/server/serpapi";
import { refreshQuota } from "@/lib/quota";
import { formatMinutes } from "@/lib/time";
import type { Flight, Layover, MultiLeg, Query } from "@/lib/types";

const TONE: Record<LayoverTone, string> = {
  red: "bg-lay-red", yellow: "bg-lay-yellow", green: "bg-lay-green", blue: "bg-lay-blue",
};

export function LayoverTag({ layover: l }: { layover: Layover }) {
  const tone = layoverTone(l.minutes);
  return (
    <span className={`inline-block rounded px-1.5 py-0.5 text-sm font-semibold whitespace-nowrap ${tone ? TONE[tone] : "bg-wash"}`}>
      {l.iata} {formatMinutes(l.minutes)}
    </span>
  );
}

export function Price({ flight, rate }: { flight: Flight; rate: number | null }) {
  if (flight.priceUsd === null) return <span className="text-sm font-semibold">Check airline</span>;
  const cad = toCad(flight.priceUsd, rate);
  return (
    <>
      <span className="block text-lg leading-tight font-extrabold">{money(flight.priceUsd)}</span>
      <span className="block text-sm text-soft">{cad === null ? "USD" : `~${money(cad)} CAD`}</span>
    </>
  );
}

/** Points out bags the visitor is bringing that the price may not cover */
export function bagNote(f: Flight, q: Query): string | null {
  const notes = [];
  if (q.carryOn && f.carryOn !== "Yes") notes.push(`Carry-on: ${f.carryOn}`);
  if (q.checkedBag && f.checkedBag !== "Yes") notes.push(`Checked bag: ${f.checkedBag}`);
  return notes.join(" · ") || null;
}

/** For round trips, `flight` is the flight back and `going` the one there. For multi-city it is the last flight. Google books the whole trip together. */
export function BookingLinks({ flight: f, going, multi }: {
  flight: Flight; going?: Flight; multi?: { legs: MultiLeg[]; url: string };
}) {
  const [state, setState] = useState<Booking | "loading" | { error: string } | null>(null);
  const first = going ?? f;
  const from = first.depart.place.iata, to = first.arrive.place.iata, back = going ? f.depart.date : null;

  async function find() {
    setState("loading");
    try {
      setState(await post<Booking>("/api/booking", { token: f.bookingToken, ...(multi ? { legs: multi.legs } : { from, to, date: first.depart.date, back }) }));
    } catch (e) {
      setState({ error: (e as Error).message });
    }
    void refreshQuota();
  }

  return (
    <div className="space-y-2">
      <a className="inline-flex min-h-11 items-center font-bold text-link underline" target="_blank" rel="noreferrer"
        href={multi ? multi.url : back ? googleTripUrl(from, to, first.depart.date, back) : googleFlightsUrl([from], [to], f.depart.date)}>Open in Google Flights</a>
      {f.bookingToken && (state === null || state === "loading") && (
        <button type="button" className="btn block text-sm" disabled={state === "loading"} onClick={find}>
          {state === "loading" ? "Finding links…" : "Get booking links (1 search)"}
        </button>
      )}
      {state && typeof state === "object" && "error" in state && (
        <p className="text-sm" role="alert">{state.error} <button type="button" className="min-h-11 font-bold text-link underline" onClick={find}>Try again</button></p>
      )}
      {state && typeof state === "object" && "options" in state && (
        <div className="space-y-2">
          {!state.options.length && <p className="text-sm">No booking links came back. Use Google Flights instead.</p>}
          {state.options.map((o, i) => (
            <div key={i}>
              {o.url ? (
                <form action={o.url} method="POST" target="_blank" rel="noopener">
                  {o.fields.map(([k, v], j) => <input key={j} type="hidden" name={k} value={v} />)}
                  <button className="btn text-sm">{o.seller}{o.priceUsd !== null && `, ${money(o.priceUsd)} USD`}</button>
                </form>
              ) : <p className="text-sm">{o.seller}: {o.phone ? `call ${o.phone}` : "Check airline"}</p>}
            </div>
          ))}
          {state.bags.length > 0 && <p className="text-sm">Bags: {state.bags.join(", ")}</p>}
        </div>
      )}
    </div>
  );
}
