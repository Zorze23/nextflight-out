import { companyLabel, layoverTone, toCad } from "./flights";
import { footer, INCLUDED, priceHeading, type ExportInfo, type SheetLine } from "./export";
import { formatMinutes } from "./time";
import type { Stop } from "./types";

const FILL = { red: "FFF79A94", yellow: "FFFFE58A", green: "FFBFE5A8", blue: "FFA9CAF5" };
// When a flight has several layovers, the cell takes the color of the most urgent one.
const URGENCY = ["red", "yellow", "blue", "green"] as const;
const UNKNOWN = "Check airline";

const excelDate = (s: Stop) => new Date(`${s.date}T00:00:00Z`);
const excelTime = (s: Stop) => {
  const [h, m] = s.time.split(":").map(Number);
  return (h * 60 + m) / 1440;
};
const place = (s: Stop) => [s.place.country ?? UNKNOWN, s.place.province ?? UNKNOWN, s.place.iata];

export async function buildWorkbook(lines: SheetLine[], info: ExportInfo): Promise<ArrayBuffer> {
  const { default: ExcelJS } = await import("exceljs");
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet("Flights", { views: [{ state: "frozen", ySplit: 1 }] });
  const round = lines.some((l) => l.trip);
  const shift = round ? 2 : 0;
  const columns: [string, number, string?][] = [
    ...(round ? [["Trip", 7], ["Direction", 14]] as [string, number][] : []),
    ["Departure date", 16, "ddd mmm d yyyy"], ["Departure time", 15, "h:mm AM/PM"],
    ["Departure country", 18], ["Departure province/state", 24], ["Departure airport", 18],
    ["Arrival date", 16, "ddd mmm d yyyy"], ["Arrival time", 13, "h:mm AM/PM"],
    ["Arrival country", 16], ["Arrival province/state", 22], ["Arrival airport", 16],
    ["Total trip time", 15], ["Number of flights", 17], ["Companies and flight numbers", 32],
    ["Layovers", 26], ["Carry-on", 14], [priceHeading(info, round), round ? 34 : info.travellers ? 28 : 13, '"$"#,##0'], ["Approx. CAD", 13, '"$"#,##0'],
    ["Booking link", 24],
  ];
  sheet.columns = columns.map(([header, width, numFmt]) => ({ header, width, style: numFmt ? { numFmt } : {} }));

  for (const { flight: f, trip, leg, priceUsd, url } of lines) {
    const row = sheet.addRow([
      ...(round ? [trip, leg] : []),
      excelDate(f.depart), excelTime(f.depart), ...place(f.depart),
      excelDate(f.arrive), excelTime(f.arrive), ...place(f.arrive),
      formatMinutes(f.totalMinutes), f.segments.length, companyLabel(f),
      f.layovers.length ? f.layovers.map((l) => `${l.iata} ${formatMinutes(l.minutes)}`).join(", ") : "Nonstop",
      f.carryOn,
      ...(priceUsd === "above" ? [INCLUDED, INCLUDED] : priceUsd === null ? [UNKNOWN, UNKNOWN]
        : [priceUsd, toCad(priceUsd, info.rate) ?? "Rate unavailable"]),
      { text: "Open in Google Flights", hyperlink: url },
    ]);
    const tones = f.layovers.map((l) => layoverTone(l.minutes));
    const tone = URGENCY.find((t) => tones.includes(t));
    if (tone) row.getCell(14 + shift).fill = { type: "pattern", pattern: "solid", fgColor: { argb: FILL[tone] } };
    row.getCell(18 + shift).font = { color: { argb: "FF0B57D0" }, underline: true };
  }

  sheet.getRow(1).eachCell((c) => {
    c.font = { bold: true };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFE6DA" } };
  });
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: lines.length + 1, column: columns.length } };
  const note = footer(info);
  if (note) {
    sheet.addRow([]);
    sheet.addRow([note]).font = { italic: true };
  }
  return (await book.xlsx.writeBuffer()) as ArrayBuffer;
}
