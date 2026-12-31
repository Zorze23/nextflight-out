import { hasKey, searchDay } from "@/lib/server/serpapi";
import { airportList, bad, BAD_GROUP, readJson, searchableDate, travellerList } from "@/lib/server/validate";

export const maxDuration = 60;

export async function POST(request: Request) {
  const body = await readJson(request);
  const from = airportList(body.from);
  const to = airportList(body.to);
  if (!from || !to) return bad("Pick 1 to 7 airports on each side.");
  if (!searchableDate(body.date)) return bad("Pick a date from today to about 11 months ahead.");
  const who = travellerList(body.travellers);
  if (!who) return bad(BAD_GROUP);
  if (!hasKey()) return bad("Live prices aren't set up yet.", 503);
  return Response.json(await searchDay(from, to, body.date, who));
}
