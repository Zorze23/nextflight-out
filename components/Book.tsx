"use client";

import Link from "next/link";
import { findSellers, useLooking } from "@/lib/checkout";
import { multiLines, multiPlainText, multiWhatsappText, stayText, tripLines, tripsPlainText, tripsWhatsappText } from "@/lib/export";
import { googleFlightsUrl, googleUrlFor, money, toCad } from "@/lib/flights";
import { useCheckout } from "@/lib/store";
import { formatCheckedAt, formatDate } from "@/lib/time";
import { eachPrice, travellersLabel, travellersOf } from "@/lib/travellers";
import type { BookingOption, Checkout } from "@/lib/types";
import { ExportBar } from "./ExportBar";
import { SellerButton } from "./FlightParts";
import { FlightSummary } from "./LegList";
import { LINK } from "./Trips";

export function Book() {
  const trip = useCheckout();
  if (trip === undefined) return <p className="p-4 text-soft">Loading…</p>;
  if (!trip) {
    return (
      <div className="space-y-4 p-4">
        <p>No trip chosen yet.</p>
        <Link href="/" className="btn btn-dark">Search flights</Link>
      </div>
    );
  }
  return <Loaded trip={trip} />;
}

const priceOrder = (a: BookingOption, b: BookingOption) => (a.priceUsd ?? Infinity) - (b.priceUsd ?? Infinity);

function Loaded({ trip }: { trip: Checkout }) {
  const { flights, priceUsd, rate, booking, error, query } = trip;
  const who = travellersOf(query);
  const googleUrl = googleUrlFor(flights, trip.kind, who);
  const looking = useLooking();
  const round = trip.kind === "round";
  const names = flights.map((_, i) => (round ? ["Flight going", "Flight back"][i] : `Flight ${i + 1}`));
  const all = round ? "both flights" : `all ${flights.length} flights`;
  const options = [...(booking?.options ?? [])].sort(priceOrder);
  const best = options[0]?.priceUsd ?? null;
  const cad = (usd: number | null) => { const c = toCad(usd, rate); return c === null ? "" : `~${money(c)} CAD`; };

  const info = { rate, checkedAt: trip.checkedAt, sample: false, travellers: who };
  const share = round
    ? (() => { const t = [{ going: flights[0], back: flights[1], priceUsd }]; return { whatsapp: () => tripsWhatsappText(t, info), plain: () => tripsPlainText(t, info), lines: () => tripLines(t, who) }; })()
    : (() => { const t = [{ flights, priceUsd, url: googleUrl }]; return { whatsapp: () => multiWhatsappText(t, info), plain: () => multiPlainText(t, info), lines: () => multiLines(t) }; })();

  return (
    <div className="mx-auto max-w-lg space-y-6 px-4 pt-5 pb-12">
      <div>
        <Link href={round ? "/trips" : "/multi"} className={`${LINK} inline-flex items-center`}>Back to flights</Link>
        <h1 className="text-2xl font-extrabold">Review and book</h1>
      </div>

      <section aria-label="Your trip" className="rounded-lg border-2 border-ink">
        <ol>
          {flights.map((f, i) => (
            <li key={i}>
              {i > 0 && <p className="border-y border-dashed border-ink/40 bg-brand-soft px-4 py-2 text-sm font-semibold">{stayText(flights[i - 1], f)}</p>}
              <div className="space-y-1 px-4 py-3">
                <h2 className="text-sm font-bold text-soft">{names[i]}</h2>
                <FlightSummary flight={f} rate={rate} query={query} hidePrice />
              </div>
            </li>
          ))}
        </ol>
        <div className="flex items-end justify-between gap-3 border-t-2 border-ink px-4 py-3">
          <div>
            <p className="font-extrabold">Total</p>
            <p className="text-sm text-soft">{travellersLabel(who)}{trip.checkedAt && `, checked ${formatCheckedAt(trip.checkedAt)}`}</p>
          </div>
          <p className="text-right">
            <b className="block text-2xl leading-tight font-extrabold whitespace-nowrap">{priceUsd === null ? "Check airline" : `${money(priceUsd)} USD`}</b>
            <span className="text-sm text-soft">{cad(priceUsd)}</span>
            {eachPrice(priceUsd, who) && <span className="block text-sm">{eachPrice(priceUsd, who)}</span>}
          </p>
        </div>
      </section>

      <section className="space-y-3" aria-live="polite">
        <h2 className="text-lg font-extrabold">Book {all}</h2>
        {looking && <p>Finding sellers… This can take up to a minute.</p>}
        {!looking && error && <p role="alert">{error}</p>}
        {!looking && !booking && trip.request && (
          <button type="button" className="btn btn-dark w-full" onClick={() => void findSellers()}>{error ? "Try again" : "Get booking links"} (1 search)</button>
        )}
        {!looking && (!trip.request || (booking && !options.length)) && <p>Google didn&apos;t give a booking link for this trip. Use the links below.</p>}
        {!looking && best !== null && priceUsd !== null && best !== priceUsd && (
          <p className="rounded-md bg-lay-yellow px-3 py-2 font-semibold">The lowest price from sellers is {money(best)} USD, not {money(priceUsd)}.</p>
        )}
        {!looking && options.length > 0 && (
          <>
            <p className="text-sm text-soft">You pay on the seller&apos;s site, not here. Check the dates, names, bags and final price there.</p>
            <ul className="space-y-3">
              {options.map((o, i) => (
                <li key={i} className="space-y-2 rounded-md border border-line p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <b>{[...new Set(o.links.map((l) => l.seller))].join(" + ")}</b>
                      {o.title && <span className="block text-sm text-soft">{o.title}</span>}
                      {o.links.length > 1 && <span className="block text-sm font-semibold">{o.links.length} separate tickets. Book each one.</span>}
                    </div>
                    <p className="flex-none text-right"><b className="block">{o.priceUsd === null ? "Check airline" : `${money(o.priceUsd)} USD`}</b><span className="text-sm text-soft">{cad(o.priceUsd)}</span></p>
                  </div>
                  {o.links.map((l, k) => (
                    <SellerButton key={k} link={l} main={i === 0}
                      name={l.label ? `${l.label}: ${l.seller}${l.priceUsd === null ? "" : `, ${money(l.priceUsd)}`}` : `Book ${all} with ${l.seller}`} />
                  ))}
                </li>
              ))}
            </ul>
            {booking!.bags.length > 0 && <p className="text-sm">Bags: {booking!.bags.join(", ")}</p>}
          </>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-extrabold">Or look up each flight</h2>
        <p className="text-sm text-soft">These open Google Flights. Buying flights separately can change the price, and if one is delayed, the other airline may not help.</p>
        <ul>
          {flights.map((f, i) => (
            <li key={i}><a className={`${LINK} inline-flex items-center`} target="_blank" rel="noreferrer"
              href={googleFlightsUrl([f.depart.place.iata], [f.arrive.place.iata], f.depart.date, who)}>{names[i]}: {f.depart.place.iata} → {f.arrive.place.iata}, {formatDate(f.depart.date)}</a></li>
          ))}
          <li><a className={`${LINK} inline-flex items-center`} target="_blank" rel="noreferrer" href={googleUrl}>The whole trip on Google Flights</a></li>
        </ul>
      </section>

      <ExportBar count={1} noun="trip" picked={0} hidden={0} info={info} {...share} />
    </div>
  );
}
