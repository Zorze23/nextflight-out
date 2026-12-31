import { findBooking, hasKey, publicMessage } from "@/lib/server/serpapi";
import { isAirport } from "@/lib/server/places";
import { bad, readJson, searchableDate } from "@/lib/server/validate";

export const maxDuration = 60;

export async function POST(request: Request) {
  const { token, from, to, date } = await readJson(request);
  if (typeof token !== "string" || !token || token.length > 8000) return bad("Search again to get a booking link.");
  if (!isAirport(from) || !isAirport(to) || !searchableDate(date)) return bad("Search again to get a booking link.");
  if (!hasKey()) return bad("Live prices aren't set up yet.", 503);
  try {
    return Response.json(await findBooking(token, from, to, date));
  } catch (e) {
    return bad(publicMessage(e), 502);
  }
}
