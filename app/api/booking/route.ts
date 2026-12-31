import { findBooking, hasKey, publicMessage } from "@/lib/server/serpapi";
import { isAirport } from "@/lib/server/places";
import { bad, isToken, readJson, searchableDate } from "@/lib/server/validate";

export const maxDuration = 60;

export async function POST(request: Request) {
  const { token, from, to, date, back = null } = await readJson(request);
  if (!isToken(token) || (back !== null && !searchableDate(back))) return bad("Search again to get a booking link.");
  if (!isAirport(from) || !isAirport(to) || !searchableDate(date)) return bad("Search again to get a booking link.");
  if (!hasKey()) return bad("Live prices aren't set up yet.", 503);
  try {
    return Response.json(await findBooking(token, from, to, date, back));
  } catch (e) {
    return bad(publicMessage(e), 502);
  }
}
