import type { BookingOption } from "./types";

// Large, long-running travel sites, in the order to prefer them when prices are the same.
const KNOWN = ["expedia", "booking.com", "priceline", "travelocity", "orbitz", "trip.com"];

/** Lower is better: the airline itself, then the big travel sites, then everyone else */
function trust(o: BookingOption): number {
  if (o.links.every((l) => l.airline)) return 0;
  const ranks = o.links.map((l) => KNOWN.findIndex((k) => l.seller.toLowerCase().includes(k)));
  return ranks.includes(-1) ? KNOWN.length + 1 : 1 + Math.max(...ranks);
}

/** The one seller to show: the cheapest. For the same price, one ticket beats two, then the most trusted wins. */
export function bestSeller(options: BookingOption[]): BookingOption | null {
  // A seller with a website beats one that only takes phone calls.
  const online = options.filter((o) => o.links.every((l) => l.url));
  const price = (o: BookingOption) => (o.price === null ? Infinity : Math.round(o.price));
  return [...(online.length ? online : options)].sort((a, b) =>
    // Two unknown prices subtract to NaN, which moves on to the next rule.
    (price(a) - price(b)) || (a.links.length - b.links.length) || (trust(a) - trust(b)))[0] ?? null;
}
