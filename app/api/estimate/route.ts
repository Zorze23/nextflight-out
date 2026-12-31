import { countCalendars, countMulti, countNeeded, getQuota, hasKey } from "@/lib/server/serpapi";
import { airportList, bad, calendarRequest, multiLegs, readJson, searchableDate } from "@/lib/server/validate";

/** How many searches this would use, and how many are left. Costs nothing. */
export async function POST(request: Request) {
  const body = await readJson(request);
  if (!hasKey()) return Response.json({ live: false, needed: 0, quota: null });
  if (body.legs) {
    const legs = multiLegs(body.legs);
    if (!legs) return bad("Check the airports and dates.");
    const [needed, quota] = await Promise.all([countMulti(legs), getQuota()]);
    return Response.json({ live: true, needed, quota });
  }
  if (Array.isArray(body.calendars)) {
    const wanted = body.calendars.map(calendarRequest);
    if (!wanted.length || wanted.length > 21 || wanted.includes(null)) return bad("Check the airports and dates.");
    const [needed, quota] = await Promise.all([countCalendars(wanted.filter((r) => r !== null)), getQuota()]);
    return Response.json({ live: true, needed, quota });
  }
  const from = airportList(body.from);
  const to = airportList(body.to);
  const dates = body.dates;
  if (!from || !to || !Array.isArray(dates) || !dates.length || dates.length > 7 || !dates.every(searchableDate)) {
    return bad("Check the airports and dates.");
  }
  const [needed, quota] = await Promise.all([countNeeded(from, to, dates), getQuota()]);
  return Response.json({ live: true, needed, quota });
}
