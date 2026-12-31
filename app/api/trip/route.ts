import { isAirport } from "@/lib/server/places";
import { hasKey, searchTrip } from "@/lib/server/serpapi";
import { bad, isToken, readJson, searchableDate } from "@/lib/server/validate";

export const maxDuration = 60;

export async function POST(request: Request) {
  const { from, to, out, back, token = null } = await readJson(request);
  if (!isAirport(from) || !isAirport(to) || !searchableDate(out) || !searchableDate(back) || back < out) {
    return bad("Check the airports and dates.");
  }
  if (token !== null && !isToken(token)) return bad("Pick the first flight again.");
  if (!hasKey()) return bad("Live prices aren't set up yet.", 503);
  return Response.json(await searchTrip(from, to, out, back, token));
}
