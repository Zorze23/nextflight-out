import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { buildWorkbook } from "@/lib/excel";
import { flightLines, sheetText, tripLines, tripsWhatsappText, whatsappText } from "@/lib/export";
import { filterFlights, googleFlightsUrl, googleTripUrl, layoverTone, NO_FILTERS, sortFlights } from "@/lib/flights";
import { SAMPLE_FLIGHTS as S } from "@/lib/sample";
import { dateRange, formatDate, isDate } from "@/lib/time";

const info = { rate: 1.395, checkedAt: null, sample: false };
const noPrice = { ...S[0], id: "x", priceUsd: null };

describe("layover colors", () => {
  it.each([[59, "red"], [60, "yellow"], [89, "yellow"], [90, "green"], [240, "green"], [241, "blue"], [null, null]] as const)(
    "%s minutes is %s", (m, tone) => expect(layoverTone(m)).toBe(tone));
});

describe("Google Flights links", () => {
  it("matches the link Google itself makes for a round trip", () => {
    expect(googleTripUrl("MIA", "YYZ", "2027-01-20", "2027-01-27")).toBe("https://www.google.com/travel/flights/search?tfs=CBwQAhoeEgoyMDI3LTAxLTIwagcIARIDTUlBcgcIARIDWVlaGh4SCjIwMjctMDEtMjdqBwgBEgNZWVpyBwgBEgNNSUFAAUgBcAGCAQsI____________AZgBAQ&curr=USD");
  });
  it("takes several airports one way", () => {
    expect(googleFlightsUrl(["MIA", "FLL"], ["YYZ", "YTZ"], "2027-01-20")).toContain("tfs=CBwQAhowEgoyMDI3LTAxLTIwagcIARIDTUlBagcIARIDRkxMcgcIARIDWVlacgcIARIDWVRaQAFIAXABggELCP___________wGYAQI&");
  });
});

describe("exports", () => {
  it("matches the WhatsApp format in the plan", () => {
    expect(whatsappText([S[1]], info)).toBe(
      "*Thu Dec 31 | 7:23 AM → 3:49 PM*\nFLL → YYZ | American 496 + 4556\n1 stop: LGA (3h 22m)\n*$172 USD* (~$240 CAD)");
  });
  it("says so when the price is missing, the rate is missing, or it lands the next day", () => {
    expect(whatsappText([noPrice], info)).toContain("*Price: Check airline*");
    expect(whatsappText([S[1]], { ...info, rate: null })).not.toContain("CAD");
    const late = { ...S[8], arrive: { ...S[8].arrive, date: "2027-01-01", time: "01:10" } };
    expect(whatsappText([late], info)).toContain("→ 1:10 AM (+1 day)*");
  });
  it("labels sample prices", () => expect(whatsappText([S[0]], { ...info, sample: true })).toContain("Sample data, not live prices"));
  it("copies a table that spreadsheets can paste", () => {
    const [head, first] = sheetText(flightLines([S[1]]), info).split("\n").map((l) => l.split("\t"));
    expect(first).toHaveLength(head.length);
    expect(first.slice(0, 2)).toEqual(["2026-12-31", "7:23 AM"]);
    expect(first.slice(12, 17)).toEqual(["American 496 + 4556", "LGA 3h 22m", "Yes", "172", "240"]);
  });
  it("writes a readable Excel file", async () => {
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(await buildWorkbook(flightLines([...S, noPrice]), info));
    const sheet = book.worksheets[0];
    expect(sheet.getCell("B3").text).toBeTruthy();
    expect(sheet.getCell("M3").value).toBe("American 496 + 4556");
    expect(sheet.getCell("P3").value).toBe(172);
    expect(sheet.getCell("Q3").value).toBe(240);
    expect(sheet.getCell("P11").value).toBe("Check airline");
  });
});

describe("round trips", () => {
  const back = { ...S[4], depart: { ...S[4].arrive, date: "2027-01-07", time: "10:50" }, arrive: { ...S[4].depart, date: "2027-01-07", time: "13:55" } };
  const trip = { going: { ...S[8], arrive: { ...S[8].arrive, date: "2027-01-01", time: "01:10" } }, back, priceUsd: 530 };
  it("sends both flights as one trip with one total", () => {
    expect(tripsWhatsappText([trip], info)).toBe([
      "*Thu Dec 31 | 8:35 PM → 1:10 AM (+1 day)*", "FLL → YYZ | Flair 1601", "Nonstop",
      "*Thu Jan 7 | 10:50 AM → 1:55 PM*", "YYZ → FLL | Air Canada 1621", "Nonstop",
      "6 nights there", "Round trip: *$530 USD* (~$739 CAD)"].join("\n"));
  });
  it("puts the total on the first of two spreadsheet lines", async () => {
    const rows = sheetText(tripLines([trip]), info).split("\n").map((r) => r.split("\t"));
    expect(rows.map((r) => r.length)).toEqual([20, 20, 20]);
    expect([rows[1][1], rows[1][17], rows[2][1], rows[2][17]]).toEqual(["Going", "530", "Coming back", "In the total above"]);
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(await buildWorkbook(tripLines([trip]), info));
    expect(book.worksheets[0].getCell("R2").value).toBe(530);
    expect(book.worksheets[0].getCell("O2").value).toBe("Flair 1601");
  });
});

describe("sorting and filters", () => {
  it("sorts both ways and keeps missing prices last", () => {
    const up = sortFlights([noPrice, ...S], { key: "price", desc: false });
    const down = sortFlights([noPrice, ...S], { key: "price", desc: true });
    expect([up[0].priceUsd, down[0].priceUsd]).toEqual([115, 516]);
    expect([up.at(-1)!.id, down.at(-1)!.id]).toEqual(["x", "x"]);
  });
  it("filters by budget in either currency and never drops an unknown price", () => {
    const list = [noPrice, ...S];
    expect(filterFlights(list, { ...NO_FILTERS, budget: 150 }, 1.395)).toHaveLength(5);
    expect(filterFlights(list, { ...NO_FILTERS, budget: 175, currency: "CAD" }, 1.395)).toHaveLength(3);
    expect(filterFlights(list, { ...NO_FILTERS, budget: 175, currency: "CAD" }, null)).toHaveLength(10);
  });
  it("combines filters", () => {
    expect(filterFlights(S, { ...NO_FILTERS, toCities: ["Toronto"], maxStops: 0 }, null)).toHaveLength(2);
    expect(filterFlights(S, { ...NO_FILTERS, companies: ["Porter"], toAirports: ["YTZ"] }, null)).toHaveLength(1);
  });
});

describe("dates", () => {
  it("crosses the new year and rejects bad dates", () => {
    expect(dateRange("2026-12-30", "2027-01-02")).toHaveLength(4);
    expect(formatDate("2026-12-31")).toBe("Thu Dec 31");
    expect(isDate("2027-02-30")).toBe(false);
  });
});
