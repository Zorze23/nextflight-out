import { arrivesDaysLater, companyLabel, googleFlightsUrl, money, stopsLabel, toCad } from "./flights";
import { formatCheckedAt, formatDate, formatMinutes, formatTime } from "./time";
import type { Flight, Stop } from "./types";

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

const UNKNOWN = "Check airline";
const stopCells = (s: Stop) => [s.date, formatTime(s.time), s.place.country ?? UNKNOWN, s.place.province ?? UNKNOWN, s.place.iata];

/** The same columns as the Excel file, for pasting into Google Sheets or Numbers */
export function sheetRows(flights: Flight[], info: ExportInfo): string[][] {
  const note = footer(info);
  return [
    ["Departure date", "Departure time", "Departure country", "Departure province/state", "Departure airport",
      "Arrival date", "Arrival time", "Arrival country", "Arrival province/state", "Arrival airport",
      "Total trip time", "Number of flights", "Companies and flight numbers", "Layovers", "Carry-on",
      "Price (USD)", "Approx. CAD", "Booking link"],
    ...flights.map((f) => [
      ...stopCells(f.depart), ...stopCells(f.arrive),
      formatMinutes(f.totalMinutes), String(f.segments.length), companyLabel(f),
      f.layovers.length ? f.layovers.map((l) => `${l.iata} ${formatMinutes(l.minutes)}`).join(", ") : "Nonstop",
      f.carryOn, f.priceUsd === null ? UNKNOWN : String(f.priceUsd),
      f.priceUsd === null ? UNKNOWN : String(toCad(f.priceUsd, info.rate) ?? "Rate unavailable"),
      googleFlightsUrl([f.depart.place.iata], [f.arrive.place.iata], f.depart.date),
    ]),
    ...(note ? [[], [note]] : []),
  ];
}

/** Tabs between columns and one line per row, which every spreadsheet can paste */
export const sheetText = (flights: Flight[], info: ExportInfo) =>
  sheetRows(flights, info).map((r) => r.map((c) => c.replace(/[\t\r\n]+/g, " ")).join("\t")).join("\n");
