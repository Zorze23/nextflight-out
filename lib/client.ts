import { googleFlightsUrl } from "./flights";
import type { CalendarRequest, CalendarResult, DayResult, MultiLeg, Travellers, TripFlights } from "./types";

export async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => null);
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  if (res.status === 401 && path !== "/api/login") window.location.assign("/login");
  if (!res.ok || !data) throw new Error(data?.error ?? "Something went wrong. Try again.");
  return data as T;
}

const problem = (e: unknown) => (e instanceof TypeError ? "You seem to be offline." : (e as Error).message);

/** Never throws, so one failed date can't take the others down with it. */
export async function fetchDay(from: string[], to: string[], date: string, travellers: Travellers): Promise<DayResult> {
  try {
    return await post<DayResult>("/api/flights", { from, to, date, travellers });
  } catch (e) {
    return { date, state: "failed", flights: [], checkedAt: null, message: problem(e), googleUrl: googleFlightsUrl(from, to, date, travellers) };
  }
}

export async function fetchCalendar(request: CalendarRequest): Promise<CalendarResult> {
  try { return await post<CalendarResult>("/api/calendar", request); }
  catch (e) { return { request, state: "failed", prices: [], checkedAt: null, message: problem(e) }; }
}

export async function fetchTrip(from: string, to: string, out: string, back: string, token: string | null, travellers: Travellers): Promise<TripFlights> {
  try { return await post<TripFlights>("/api/trip", { from, to, out, back, token, travellers }); }
  catch (e) { return { state: "failed", flights: [], checkedAt: null, message: problem(e) }; }
}

export async function fetchMulti(legs: MultiLeg[], token: string | null, travellers: Travellers): Promise<TripFlights> {
  try { return await post<TripFlights>("/api/multi", { legs, token, travellers }); }
  catch (e) { return { state: "failed", flights: [], checkedAt: null, message: problem(e) }; }
}

export async function fetchRate(): Promise<number | null> {
  try { return (await (await fetch("/api/rate")).json()).rate ?? null; } catch { return null; }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const box = document.createElement("textarea");
    box.value = text;
    box.style.position = "fixed";
    box.style.opacity = "0";
    document.body.append(box);
    box.select();
    const ok = document.execCommand("copy");
    box.remove();
    return ok;
  }
}
