import { hasKey, searchMulti } from "@/lib/server/serpapi";
import { bad, isToken, multiLegs, readJson } from "@/lib/server/validate";

export const maxDuration = 60;

export async function POST(request: Request) {
  const { legs: raw, token = null } = await readJson(request);
  const legs = multiLegs(raw);
  if (!legs) return bad("Check the airports and dates.");
  if (token !== null && !isToken(token)) return bad("Pick the last flight again.");
  if (!hasKey()) return bad("Live prices aren't set up yet.", 503);
  return Response.json(await searchMulti(legs, token));
}
