import { findBooking, hasKey, publicMessage } from "@/lib/server/serpapi";
import { isAirport } from "@/lib/server/places";
import { bad, BAD_GROUP, isToken, multiLegs, readJson, searchableDate, travellerList } from "@/lib/server/validate";

export const maxDuration = 60;

export async function POST(request: Request) {
  const { token, from, to, date, back = null, legs: raw, travellers } = await readJson(request);
  const again = "Search again to get a booking link.";
  if (!isToken(token)) return bad(again);
  const who = travellerList(travellers);
  if (!who) return bad(BAD_GROUP);
  let route: Parameters<typeof findBooking>[1];
  if (raw) {
    const legs = multiLegs(raw);
    if (!legs) return bad(again);
    route = legs;
  } else {
    if (!isAirport(from) || !isAirport(to) || !searchableDate(date) || (back !== null && !searchableDate(back))) return bad(again);
    route = { from, to, date, back };
  }
  if (!hasKey()) return bad("Live prices aren't set up yet.", 503);
  try {
    return Response.json(await findBooking(token, route, who));
  } catch (e) {
    return bad(publicMessage(e), 502);
  }
}
