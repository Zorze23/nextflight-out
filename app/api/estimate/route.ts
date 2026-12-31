import { countCalendars, countNeeded, getQuota, hasKey } from "@/lib/server/serpapi";
import { airportList, bad, calendarRequest, readJson, searchableDate } from "@/lib/server/validate";

/** How many searches this would use, and how many are left. Costs nothing. */
export async function POST(request: Request) {
  const body = await readJson(request);
  if (!hasKey()) return Response.json({ live: false, needed: 0, quota: null });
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
