"use client";

import Link from "next/link";
import { findSellers, useLooking } from "@/lib/checkout";
import { multiLines, multiPlainText, multiWhatsappText, stayText, tripLines, tripsPlainText, tripsWhatsappText } from "@/lib/export";
import { amount, googleFlightsUrl, googleUrlFor } from "@/lib/flights";
import { bestSeller } from "@/lib/sellers";
import { useCheckout } from "@/lib/store";
import { formatCheckedAt, formatDate } from "@/lib/time";
import { eachPrice, travellersLabel, travellersOf } from "@/lib/travellers";
import type { Checkout } from "@/lib/types";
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

function Loaded({ trip }: { trip: Checkout }) {
  const { flights, price, booking, error, query } = trip;
  const who = travellersOf(query);
  const googleUrl = googleUrlFor(flights, trip.kind, who);
  const looking = useLooking();
  const round = trip.kind === "round";
  const names = flights.map((_, i) => (round ? ["Flight going", "Flight back"][i] : `Flight ${i + 1}`));
  const all = round ? "both flights" : `all ${flights.length} flights`;
  const best = bestSeller(booking?.options ?? []);
  // We can't check that Google's page opened, so without a seller's site the single flights stay as a backup.
  const backup = !looking && !best?.links.every((l) => l.url);

  const info = { checkedAt: trip.checkedAt, sample: false, travellers: who };
  const share = round
    ? (() => { const t = [{ going: flights[0], back: flights[1], price }]; return { whatsapp: () => tripsWhatsappText(t, info), plain: () => tripsPlainText(t, info), lines: () => tripLines(t, who) }; })()
    : (() => { const t = [{ flights, price, url: googleUrl }]; return { whatsapp: () => multiWhatsappText(t, info), plain: () => multiPlainText(t, info), lines: () => multiLines(t) }; })();

  return (
    <div className="mx-auto max-w-lg space-y-6 px-4 pt-5 pb-12 md:grid md:max-w-5xl md:grid-cols-2 md:items-start md:gap-x-8 md:space-y-0 md:gap-y-6 md:pt-10 lg:gap-x-12">
      <div className="md:col-span-2">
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
                <FlightSummary flight={f} query={query} hidePrice />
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
            <b className="block text-2xl leading-tight font-extrabold whitespace-nowrap">{price === null ? "Check airline" : amount(price)}</b>
            {eachPrice(price, who) && <span className="block text-sm">{eachPrice(price, who)}</span>}
          </p>
        </div>
      </section>

      <div className="space-y-6">
      <section className="space-y-3" aria-live="polite">
        <h2 className="text-lg font-extrabold">Book {all}</h2>
        {looking && <p>Finding the cheapest seller… This can take up to a minute.</p>}
        {!looking && error && <p role="alert">{error}</p>}
        {!looking && !booking && trip.request && (
          <button type="button" className="btn btn-dark w-full" onClick={() => void findSellers()}>{error ? "Try again" : "Find the cheapest seller"} (1 search)</button>
        )}
        {!looking && (!trip.request || (booking && !best)) && <p>Google didn&apos;t give a booking link for this trip. Use the links below.</p>}
        {!looking && best && (
          <>
            {best.price !== null && price !== null && Math.round(best.price) !== Math.round(price) && (
              <p className="rounded-md bg-lay-yellow px-3 py-2 font-semibold">The cheapest seller has this trip for {amount(best.price)}, not {amount(price)}.</p>
            )}
            <div className="space-y-2 rounded-md border border-line p-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="block text-sm text-soft">Cheapest seller</span>
                  <b>{[...new Set(best.links.map((l) => l.seller))].join(" + ")}</b>
                  {best.title && <span className="block text-sm text-soft">{best.title}</span>}
                  {best.links.length > 1 && <span className="block text-sm font-semibold">{best.links.length} separate tickets. Book each one.</span>}
                </div>
                <b className="flex-none text-right">{best.price === null ? "Check airline" : amount(best.price)}</b>
              </div>
              {best.links.map((l, k) => (
                <SellerButton key={k} link={l} main
                  name={l.label ? `${l.label}: ${l.seller}${l.price === null ? "" : `, ${amount(l.price)}`}` : `Book ${all} with ${l.seller}`} />
              ))}
            </div>
            <p className="text-sm text-soft">You pay on the seller&apos;s site, not here. Check the dates, names, bags and final price there.</p>
            {booking!.bags.length > 0 && <p className="text-sm">Bags: {booking!.bags.join(", ")}</p>}
          </>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-extrabold">Or use Google Flights</h2>
        {backup && <p className="text-sm text-soft">Buying flights separately can change the price, and if one is delayed, the other airline may not help.</p>}
        <ul>
          <li><a className={`${LINK} inline-flex items-center`} target="_blank" rel="noreferrer" href={googleUrl}>{round ? "Both flights together" : `All ${flights.length} flights together`}</a></li>
          {backup && flights.map((f, i) => (
            <li key={i}><a className={`${LINK} inline-flex items-center`} target="_blank" rel="noreferrer"
              href={googleFlightsUrl([f.depart.place.iata], [f.arrive.place.iata], f.depart.date, who)}>{names[i]}: {f.depart.place.iata} → {f.arrive.place.iata}, {formatDate(f.depart.date)}</a></li>
          ))}
        </ul>
      </section>

      <ExportBar count={1} noun="trip" picked={0} hidden={0} info={info} {...share} />
      </div>
    </div>
  );
}
