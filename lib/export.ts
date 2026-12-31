import { arrivesDaysLater, companyLabel, money, stopsLabel, toCad } from "./flights";
import { formatCheckedAt, formatDate, formatMinutes, formatTime } from "./time";
import type { Flight } from "./types";

export interface ExportInfo { rate: number | null; checkedAt: string | null; sample: boolean }

function times(f: Flight): string {
  const later = arrivesDaysLater(f);
  const suffix = later === 0 ? "" : ` (${later > 0 ? "+" : ""}${later} day${Math.abs(later) === 1 ? "" : "s"})`;
  return `${formatDate(f.depart.date)} | ${formatTime(f.depart.time)} → ${formatTime(f.arrive.time)}${suffix}`;
}

function stops(f: Flight): string {
  if (!f.layovers.length) return stopsLabel(f);
  return `${stopsLabel(f)}: ${f.layovers.map((l) => `${l.iata} (${formatMinutes(l.minutes)})`).join(", ")}`;
}

function price(f: Flight, rate: number | null, bold: boolean): string {
  const b = bold ? "*" : "";
  if (f.priceUsd === null) return `${b}Price: Check airline${b}`;
  const cad = toCad(f.priceUsd, rate);
  return `${b}${money(f.priceUsd)} USD${b}${cad === null ? "" : ` (~${money(cad)} CAD)`}`;
}

export function footer({ checkedAt, sample }: ExportInfo): string {
  if (sample) return "Sample data, not live prices";
  return checkedAt ? `Prices checked ${formatCheckedAt(checkedAt)}` : "";
}

const join = (blocks: string[], info: ExportInfo) => [...blocks, footer(info)].filter(Boolean).join("\n\n");

export function whatsappText(flights: Flight[], info: ExportInfo): string {
  return join(
    flights.map((f) =>
      [
        `*${times(f)}*`,
        `${f.depart.place.iata} → ${f.arrive.place.iata} | ${companyLabel(f)}`,
        stops(f),
        price(f, info.rate, true),
      ].join("\n"),
    ),
    info,
  );
}

export function plainText(flights: Flight[], info: ExportInfo): string {
  return join(
    flights.map((f) =>
      [
        times(f),
        `${f.depart.place.iata} → ${f.arrive.place.iata} | ${companyLabel(f)}`,
        `${stops(f)} | Total ${formatMinutes(f.totalMinutes)}`,
        `Carry-on: ${f.carryOn}`,
        price(f, info.rate, false),
      ].join("\n"),
    ),
    info,
  );
}
