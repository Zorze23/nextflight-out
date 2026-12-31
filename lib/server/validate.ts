import "server-only";
import { MAX_AIRPORTS } from "@/lib/airports";
import { addDays, isDate } from "@/lib/time";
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

export const bad = (error: string, status = 400) => Response.json({ error }, { status });
