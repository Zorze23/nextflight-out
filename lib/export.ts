import { arrivesDaysLater, companyLabel, googleFlightsUrl, googleTripUrl, money, stopsLabel, toCad } from "./flights";
import { daysBetween, formatCheckedAt, formatDate, formatMinutes, formatTime } from "./time";
import { nightsThere } from "./trips";
import { isGroup, ONE_ADULT, totalOf, travellersLabel } from "./travellers";
import type { Flight, MultiTrip, Stop, Travellers, Trip } from "./types";

export interface ExportInfo { rate: number | null; checkedAt: string | null; sample: boolean; travellers?: Travellers }

function times(f: Flight): string {
  const later = arrivesDaysLater(f);
  const suffix = later === 0 ? "" : ` (${later > 0 ? "+" : ""}${later} day${Math.abs(later) === 1 ? "" : "s"})`;
  return `${formatDate(f.depart.date)} | ${formatTime(f.depart.time)} → ${formatTime(f.arrive.time)}${suffix}`;
}

function stops(f: Flight): string {
  if (!f.layovers.length) return stopsLabel(f);
  return `${stopsLabel(f)}: ${f.layovers.map((l) => `${l.iata} (${formatMinutes(l.minutes)})`).join(", ")}`;
}

function price(f: { priceUsd: number | null }, { rate, travellers }: ExportInfo, bold: boolean): string {
  const b = bold ? "*" : "";
  if (f.priceUsd === null) return `${b}Price: Check airline${b}`;
  const cad = toCad(f.priceUsd, rate);
  return `${b}${money(f.priceUsd)} USD${b}${cad === null ? "" : ` (~${money(cad)} CAD)`}${travellers && isGroup(travellers) ? ` total for ${travellersLabel(travellers)}` : ""}`;
}

/** Says who the price covers when it is more than one person */
export const priceHeading = ({ travellers = ONE_ADULT }: ExportInfo, round: boolean) =>
  `${round ? "Trip price" : "Price"}${isGroup(travellers) ? ` for ${totalOf(travellers)} travellers` : ""} (USD)`;

export function footer({ checkedAt, sample }: ExportInfo): string {
  if (sample) return "Sample data, not live prices";
  return checkedAt ? `Prices checked ${formatCheckedAt(checkedAt)}` : "";
}

const join = (blocks: string[], info: ExportInfo) => [...blocks, footer(info)].filter(Boolean).join("\n\n");

const legText = (f: Flight, bold: string) => [
  `${bold}${times(f)}${bold}`,
  `${f.depart.place.iata} → ${f.arrive.place.iata} | ${companyLabel(f)}`,
  stops(f),
];
const nightsText = (t: Trip) => { const n = nightsThere(t); return `${n} night${n === 1 ? "" : "s"} there`; };

/** Both flights as one block, with one total */
export function tripsWhatsappText(trips: Trip[], info: ExportInfo): string {
  return join(trips.map((t) =>
    [...legText(t.going, "*"), ...legText(t.back, "*"), nightsText(t), `Round trip: ${price(t, info, true)}`].join("\n")), info);
}

export function tripsPlainText(trips: Trip[], info: ExportInfo): string {
  return join(trips.map((t) =>
    ["Going", ...legText(t.going, ""), `Carry-on: ${t.going.carryOn}`, "Coming back", ...legText(t.back, ""), `Carry-on: ${t.back.carryOn}`,
      nightsText(t), `Round trip: ${price(t, info, false)}`].join("\n")), info);
}

/** "4 nights in Paris" between two flights */
export function stayText(before: Flight, after: Flight): string {
  const n = daysBetween(before.arrive.date, after.depart.date);
  return `${n} night${n === 1 ? "" : "s"} in ${before.arrive.place.city ?? before.arrive.place.iata}`;
}

const multiBlock = (t: MultiTrip, info: ExportInfo, bold: string) => [
  ...t.flights.flatMap((f, i) => [
    ...(i ? [stayText(t.flights[i - 1], f)] : []),
    ...(bold ? [] : [`Flight ${i + 1}`]), ...legText(f, bold), ...(bold ? [] : [`Carry-on: ${f.carryOn}`]),
  ]),
  `Whole trip: ${price(t, info, !!bold)}`,
].join("\n");
export const multiWhatsappText = (trips: MultiTrip[], info: ExportInfo) => join(trips.map((t) => multiBlock(t, info, "*")), info);
export const multiPlainText = (trips: MultiTrip[], info: ExportInfo) => join(trips.map((t) => multiBlock(t, info, "")), info);

export function whatsappText(flights: Flight[], info: ExportInfo): string {
  return join(
    flights.map((f) =>
      [
        `*${times(f)}*`,
        `${f.depart.place.iata} → ${f.arrive.place.iata} | ${companyLabel(f)}`,
        stops(f),
        price(f, info, true),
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
        price(f, info, false),
      ].join("\n"),
    ),
    info,
  );
}

const UNKNOWN = "Check airline";
const stopCells = (s: Stop) => [s.date, formatTime(s.time), s.place.country ?? UNKNOWN, s.place.province ?? UNKNOWN, s.place.iata];

/** One spreadsheet line. Round trips take two lines, with the total on the first. */
export interface SheetLine { flight: Flight; trip?: number; leg?: string; priceUsd: number | null | "above"; url: string }

export const flightLines = (flights: Flight[], who?: Travellers): SheetLine[] => flights.map((flight) => ({
  flight, priceUsd: flight.priceUsd,
  url: googleFlightsUrl([flight.depart.place.iata], [flight.arrive.place.iata], flight.depart.date, who),
}));

export const tripLines = (trips: Trip[], who?: Travellers): SheetLine[] => trips.flatMap((t, i) => {
  const url = googleTripUrl(t.going.depart.place.iata, t.going.arrive.place.iata, t.going.depart.date, t.back.depart.date, who);
  return [
    { flight: t.going, trip: i + 1, leg: "Going", priceUsd: t.priceUsd, url },
    { flight: t.back, trip: i + 1, leg: "Coming back", priceUsd: "above", url },
  ] satisfies SheetLine[];
});

export const multiLines = (trips: MultiTrip[]): SheetLine[] => trips.flatMap((t, i) => t.flights.map((flight, j): SheetLine => ({
  flight, trip: i + 1, leg: `Flight ${j + 1}`, priceUsd: j ? "above" : t.priceUsd, url: t.url,
})));

export const INCLUDED = "In the total above";

/** The same columns as the Excel file, for pasting into Google Sheets or Numbers */
export function sheetRows(lines: SheetLine[], info: ExportInfo): string[][] {
  const note = footer(info);
  const round = lines.some((l) => l.trip);
  return [
    [...(round ? ["Trip", "Direction"] : []),
      "Departure date", "Departure time", "Departure country", "Departure province/state", "Departure airport",
      "Arrival date", "Arrival time", "Arrival country", "Arrival province/state", "Arrival airport",
      "Total trip time", "Number of flights", "Companies and flight numbers", "Layovers", "Carry-on",
      priceHeading(info, round), "Approx. CAD", "Booking link"],
    ...lines.map(({ flight: f, trip, leg, priceUsd, url }) => [
      ...(round ? [String(trip), leg ?? ""] : []),
      ...stopCells(f.depart), ...stopCells(f.arrive),
      formatMinutes(f.totalMinutes), String(f.segments.length), companyLabel(f),
      f.layovers.length ? f.layovers.map((l) => `${l.iata} ${formatMinutes(l.minutes)}`).join(", ") : "Nonstop",
      f.carryOn,
      ...(priceUsd === "above" ? [INCLUDED, INCLUDED] : priceUsd === null ? [UNKNOWN, UNKNOWN]
        : [String(priceUsd), String(toCad(priceUsd, info.rate) ?? "Rate unavailable")]),
      url,
    ]),
    ...(note ? [[], [note]] : []),
  ];
}

/** Tabs between columns and one line per row, which every spreadsheet can paste */
export const sheetText = (lines: SheetLine[], info: ExportInfo) =>
  sheetRows(lines, info).map((r) => r.map((c) => c.replace(/[\t\r\n]+/g, " ")).join("\t")).join("\n");
