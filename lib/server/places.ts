import "server-only";
import raw from "@/data/airports.json";
import { expand, type Airport, type AirportData } from "@/lib/airports";
import type { Place } from "@/lib/types";

const byCode = new Map<string, Airport>(expand(raw as unknown as AirportData).map((a) => [a.iata, a]));

export const isAirport = (code: unknown): code is string => typeof code === "string" && byCode.has(code);

export function placeFor(iata: string, fallbackName: string | null): Place {
  const a = byCode.get(iata);
  return {
    iata, airport: a?.name || fallbackName, // OurAirports adds details like "Paris (Roissy-en-France, Val-d'Oise)"
    city: a?.city.replace(/\s*\(.*\)\s*$/, "") || null,
    province: a?.region || null, country: a?.country || null,
  };
}
