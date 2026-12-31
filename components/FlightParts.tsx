"use client";

import { useState } from "react";
import { post } from "@/lib/client";
import { googleFlightsUrl, layoverTone, money, toCad, type LayoverTone } from "@/lib/flights";
import { refreshQuota } from "@/lib/quota";
import { formatMinutes } from "@/lib/time";
import { eachPrice, travellersOf } from "@/lib/travellers";
import type { Booking, BookingLink, Flight, Layover, Query, Travellers } from "@/lib/types";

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

export function Price({ flight, rate, travellers }: { flight: Flight; rate: number | null; travellers: Travellers }) {
  if (flight.priceUsd === null) return <span className="text-sm font-semibold">Check airline</span>;
  const cad = toCad(flight.priceUsd, rate);
  const each = eachPrice(flight.priceUsd, travellers);
  return (
    <>
      <span className="block text-lg leading-tight font-extrabold">{money(flight.priceUsd)}</span>
      <span className="block text-sm text-soft">{cad === null ? "USD" : `~${money(cad)} CAD`}</span>
      {each && <span className="block text-sm whitespace-nowrap">{each}</span>}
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

/** One ticket: a button that opens the seller, or how to reach them */
export function SellerButton({ link: l, main = false, name }: { link: BookingLink; main?: boolean; name: string }) {
  if (l.url) {
    return (
      <form action={l.url} method="POST" target="_blank" rel="noopener">
        {l.fields.map(([k, v], i) => <input key={i} type="hidden" name={k} value={v} />)}
        <button className={`btn w-full ${main ? "btn-dark" : ""}`}>{name}</button>
      </form>
    );
  }
  return l.phone
    ? <a className="btn w-full" href={`tel:${l.phone.replace(/[^+\d]/g, "")}`}>Call {l.seller}: {l.phone}</a>
    : <p className="text-sm">{l.seller}: Check airline</p>;
}

/** Booking links for a one-way flight, shown in the list */
export function BookingLinks({ flight: f, query }: { flight: Flight; query: Query }) {
  const [state, setState] = useState<Booking | "loading" | { error: string } | null>(null);
  const travellers = travellersOf(query);
  const from = f.depart.place.iata, to = f.arrive.place.iata;

  async function find() {
    setState("loading");
    try {
      setState(await post<Booking>("/api/booking", { token: f.bookingToken, from, to, date: f.depart.date, travellers }));
    } catch (e) {
      setState({ error: (e as Error).message });
    }
    void refreshQuota();
  }

  return (
    <div className="space-y-2">
      <a className="inline-flex min-h-11 items-center font-bold text-link underline" target="_blank" rel="noreferrer"
        href={googleFlightsUrl([from], [to], f.depart.date, travellers)}>Open in Google Flights</a>
      {f.bookingToken && (state === null || state === "loading") && (
        <button type="button" className="btn block text-sm" disabled={state === "loading"} onClick={find}>
          {state === "loading" ? "Finding links…" : "Get booking links (1 search)"}
        </button>
      )}
      {state && typeof state === "object" && "error" in state && (
        <p className="text-sm" role="alert">{state.error} <button type="button" className="min-h-11 font-bold text-link underline" onClick={find}>Try again</button></p>
      )}
      {state && typeof state === "object" && "options" in state && (
        <div className="space-y-2 text-sm">
          {!state.options.length && <p>No booking links came back. Use Google Flights instead.</p>}
          {state.options.flatMap((o) => o.links).map((l, i) => (
            <SellerButton key={i} link={l} name={`${l.seller}${l.priceUsd === null ? "" : `, ${money(l.priceUsd)} USD`}`} />
          ))}
          {state.bags.length > 0 && <p>Bags: {state.bags.join(", ")}</p>}
        </div>
      )}
    </div>
  );
}
