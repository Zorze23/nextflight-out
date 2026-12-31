import { hasKey, searchMulti } from "@/lib/server/serpapi";
import { bad, BAD_GROUP, isToken, multiLegs, readJson, travellerList } from "@/lib/server/validate";

export const maxDuration = 60;

export async function POST(request: Request) {
  const { legs: raw, token = null, travellers } = await readJson(request);
  const legs = multiLegs(raw);
  if (!legs) return bad("Check the airports and dates.");
  if (token !== null && !isToken(token)) return bad("Pick the last flight again.");
  const who = travellerList(travellers);
  if (!who) return bad(BAD_GROUP);
  if (!hasKey()) return bad("Live prices aren't set up yet.", 503);
  return Response.json(await searchMulti(legs, token, who));
}
