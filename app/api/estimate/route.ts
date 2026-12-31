import { countNeeded, hasKey, searchesLeft } from "@/lib/server/serpapi";
import { airportList, bad, readJson, searchableDate } from "@/lib/server/validate";

/** How many searches this would use, and how many are left. Costs nothing. */
export async function POST(request: Request) {
  const body = await readJson(request);
  if (!hasKey()) return Response.json({ live: false, needed: 0, left: null });
  const from = airportList(body.from);
  const to = airportList(body.to);
  const dates = body.dates;
  if (!from || !to || !Array.isArray(dates) || !dates.length || dates.length > 7 || !dates.every(searchableDate)) {
    return bad("Check the airports and dates.");
  }
  const [needed, left] = await Promise.all([countNeeded(from, to, dates), searchesLeft()]);
  return Response.json({ live: true, needed, left });
}
