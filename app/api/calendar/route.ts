import { hasKey, searchCalendar } from "@/lib/server/serpapi";
import { bad, calendarRequest, readJson } from "@/lib/server/validate";

export const maxDuration = 60;

export async function POST(request: Request) {
  const wanted = calendarRequest(await readJson(request));
  if (!wanted) return bad("Check the airports and dates. Returns can be up to about 11 months ahead.");
  if (!hasKey()) return bad("Live prices aren't set up yet.", 503);
  return Response.json(await searchCalendar(wanted));
}
