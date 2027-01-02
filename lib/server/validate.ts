import "server-only";
import { MAX_AIRPORTS } from "@/lib/airports";
import { addDays, daysBetween, isDate } from "@/lib/time";
import { isGroup, ONE_ADULT, travellersProblem } from "@/lib/travellers";
import type { CalendarRequest, MultiLeg, Travellers } from "@/lib/types";
import { isAirport } from "./places";

export const readJson = async (r: Request): Promise<Record<string, unknown>> => {
  const body = await r.json().catch(() => null);
  return body && typeof body === "object" ? body : {};
};

export function airportList(v: unknown): string[] | null {
  if (!Array.isArray(v) || !v.length || v.length > MAX_AIRPORTS || !v.every(isAirport)) return null;
  return [...new Set(v)];
}

/** Allows yesterday, because the server's clock can be a day ahead of the visitor's. */
export function searchableDate(v: unknown): v is string {
  if (!isDate(v)) return false;
  const now = new Date().toISOString().slice(0, 10);
  return v >= addDays(now, -1) && v <= addDays(now, 340);
}

/** SerpApi tokens are long, but not endless */
export const isToken = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 8000;

/** One adult when nothing is sent. Null when the group breaks a rule. */
export function travellerList(v: unknown): Travellers | null {
  if (v === undefined || v === null) return ONE_ADULT;
  const { adults, children, seatInfants, lapInfants } = v as Record<string, unknown>;
  const all = [adults, children, seatInfants, lapInfants];
  if (!all.every((n) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 9)) return null;
  const t = { adults, children, seatInfants, lapInfants } as Travellers;
  return travellersProblem(t) ? null : t;
}
export const BAD_GROUP = "Check the number of travellers.";

export function calendarRequest(v: unknown): CalendarRequest | null {
  const r = (v ?? {}) as Record<string, unknown>;
  const { from, to, start, end, days, oneWay } = r;
  if (!isAirport(from) || !isAirport(to) || from === to || !searchableDate(start) || !searchableDate(end)) return null;
  const span = daysBetween(start, end);
  if (span < (days === null ? 1 : 0) || span > 100) return null;
  if (days !== null && !(Number.isInteger(days) && (days as number) >= 1 && (days as number) <= 90)) return null;
  if (oneWay !== undefined && (oneWay !== true || days !== null)) return null;
  const travellers = travellerList(r.travellers);
  if (!travellers) return null;
  return { from, to, start, end, days: days as number | null, ...(oneWay ? { oneWay } : {}), ...(isGroup(travellers) ? { travellers } : {}) };
}

/** 2 to 5 flights, each leaving on or after the day of the one before */
export function multiLegs(v: unknown): MultiLeg[] | null {
  if (!Array.isArray(v) || v.length < 2 || v.length > 5) return null;
  const legs = v.map((x) => ({ from: x?.from, to: x?.to, date: x?.date }));
  const codes = (place: unknown) => airportList(typeof place === "string" ? place.split(",") : null);
  const apart = (l: { from: unknown; to: unknown }) => { const from = codes(l.from), to = codes(l.to); return !!from && !!to && !from.some((a) => to.includes(a)); };
  const ok = legs.every((l, i) => apart(l) && searchableDate(l.date) && (i === 0 || l.date >= legs[i - 1].date));
  return ok ? legs as MultiLeg[] : null;
}

export const bad = (error: string, status = 400) => Response.json({ error }, { status });
