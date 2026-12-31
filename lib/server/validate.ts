import "server-only";
import { MAX_AIRPORTS } from "@/lib/airports";
import { addDays, daysBetween, isDate } from "@/lib/time";
import type { CalendarRequest, MultiLeg } from "@/lib/types";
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

export function calendarRequest(v: unknown): CalendarRequest | null {
  const r = (v ?? {}) as Record<string, unknown>;
  const { from, to, start, end, days, oneWay } = r;
  if (!isAirport(from) || !isAirport(to) || from === to || !searchableDate(start) || !searchableDate(end)) return null;
  const span = daysBetween(start, end);
  if (span < (days === null ? 1 : 0) || span > 100) return null;
  if (days !== null && !(Number.isInteger(days) && (days as number) >= 1 && (days as number) <= 90)) return null;
  if (oneWay !== undefined && (oneWay !== true || days !== null)) return null;
  return { from, to, start, end, days: days as number | null, ...(oneWay ? { oneWay } : {}) };
}

/** 2 to 5 flights, each leaving on or after the day of the one before */
export function multiLegs(v: unknown): MultiLeg[] | null {
  if (!Array.isArray(v) || v.length < 2 || v.length > 5) return null;
  const legs = v.map((x) => ({ from: x?.from, to: x?.to, date: x?.date }));
  const ok = legs.every((l, i) => isAirport(l.from) && isAirport(l.to) && l.from !== l.to && searchableDate(l.date) && (i === 0 || l.date >= legs[i - 1].date));
  return ok ? legs as MultiLeg[] : null;
}

export const bad = (error: string, status = 400) => Response.json({ error }, { status });
