import { afterEach, describe, expect, it, vi } from "vitest";
import { multiLines, multiWhatsappText, sheetRows } from "@/lib/export";
import { fixedDates, legsFor, placeText, planMulti, rankDates, windows } from "@/lib/multi";
import { SAMPLE_FLIGHTS as S, SAMPLE_QUERY } from "@/lib/sample";
import { countMulti, findBooking, searchCalendar, searchMulti } from "@/lib/server/serpapi";
import { calendarRequest, multiLegs } from "@/lib/server/validate";
import type { CalendarResult, Query } from "@/lib/types";

const q: Query = {
  ...SAMPLE_QUERY, trip: "multi", departFrom: "2027-02-17", departTo: "2027-02-18",
  path: ["YUL", "CDG", "FCO", "YUL"], stays: [{ min: 3, max: 4 }, { min: 2, max: 2 }],
};
const fixedQ: Query = { ...q, departTo: q.departFrom, stays: [{ min: 3, max: 3 }, { min: 2, max: 2 }] };
const cal = (prices: Record<string, number>): CalendarResult => ({
  request: { from: "", to: "", start: "", end: "", days: null, oneWay: true }, state: "live", checkedAt: null, message: null,
  prices: Object.entries(prices).map(([out, price]) => ({ out, back: out, price })),
});

describe("multi-city dates", () => {
  it("works out when each flight could leave", () => {
    expect(windows(q)).toEqual([
      { start: "2027-02-17", end: "2027-02-18" }, { start: "2027-02-20", end: "2027-02-22" }, { start: "2027-02-22", end: "2027-02-24" }]);
  });
  it("uses one price check per flight, and none when the dates are fixed", () => {
    expect(planMulti(q)).toHaveLength(3);
    expect(planMulti(fixedQ)).toEqual([]);
    expect(fixedDates(fixedQ)).toEqual(["2027-02-17", "2027-02-20", "2027-02-22"]);
  });
  it("only sends requests the server accepts", () => {
    vi.useFakeTimers({ now: new Date("2026-12-31T12:00:00Z") });
    const plans = [planMulti(q), planMulti({ ...q, departTo: q.departFrom })];
    for (const p of plans) expect(p.map(calendarRequest)).toEqual(p);
    const legs = legsFor(fixedQ, fixedDates(fixedQ)!);
    expect(multiLegs(legs)).toEqual(legs);
    expect(multiLegs(legs.toReversed())).toBeNull();
    expect(multiLegs(legs.slice(0, 1))).toBeNull();
    vi.useRealTimers();
  });
  it("ranks only dates that fit the stays and have every price", () => {
    const sets = rankDates(q, [
      cal({ "2027-02-17": 300, "2027-02-18": 200 }),
      cal({ "2027-02-20": 50, "2027-02-21": 90, "2027-02-19": 1 }),
      cal({ "2027-02-22": 400, "2027-02-23": 350 }),
    ]);
    expect(sets.map((s) => [s.dates.join(" "), s.total])).toEqual([
      ["2027-02-18 2027-02-21 2027-02-23", 640],
      ["2027-02-17 2027-02-21 2027-02-23", 740],
      ["2027-02-17 2027-02-20 2027-02-22", 750],
    ]);
  });
});

describe("several airports to start and end", () => {
  const many: Query = { ...q, path: ["YUL,YOW", "CDG", "YUL,YOW,YYZ"], stays: [{ min: 3, max: 3 }] };
  it("checks every pair, and keeps the cheapest airports for each day", () => {
    const plan = planMulti(many);
    expect(plan.map((p) => `${p.from}>${p.to}`)).toEqual(["YUL>CDG", "YOW>CDG", "CDG>YUL", "CDG>YOW", "CDG>YYZ"]);
    const sets = rankDates(many, [cal({ "2027-02-17": 300 }), cal({ "2027-02-17": 250 }), cal({ "2027-02-20": 400 }), cal({}), cal({ "2027-02-20": 190 })]);
    expect(sets.map((s) => s.prices)).toEqual([[250, 190]]);
  });
  it("sends them to the server as one place", () => {
    vi.useFakeTimers({ now: new Date("2026-12-31T12:00:00Z") });
    const legs = legsFor({ ...many, departTo: many.departFrom }, ["2027-02-17", "2027-02-20"]);
    expect(multiLegs(legs)).toEqual(legs);
    for (const from of ["YUL,CDG", "YUL,", "YUL,nope", "YUL,YOW,YYZ,YVR,YYC,YEG,YHZ,YWG", ""]) expect(multiLegs([{ ...legs[0], from }, legs[1]])).toBeNull();
    vi.useRealTimers();
  });
  it("has a short name", () => expect(["YUL", "YUL,YOW", "A,B,C,D"].map(placeText)).toEqual(["YUL", "YUL/YOW", "A/B +2"]));
});

describe("multi-city exports", () => {
  const next = { ...S[5], depart: { ...S[5].depart, date: "2027-01-03" }, arrive: { ...S[5].arrive, date: "2027-01-03" } };
  const trip = { flights: [S[4], next], price: 640, url: "https://www.google.com/travel/flights" };
  const info = { checkedAt: null, sample: false };
  it("sends every flight, the nights between, and one total", () => {
    expect(multiWhatsappText([trip], info)).toBe([
      "*Thu Dec 31 | 8:00 AM → 11:05 AM*", "FLL → YYZ | Air Canada 1621", "Nonstop", "3 nights in Toronto",
      "*Sun Jan 3 | 12:55 PM → 9:22 PM*", "FLL → YTZ | Porter 572 + 2486", "1 stop: YUL (3h 23m)", "Whole trip: *$640 CAD*"].join("\n"));
  });
  it("lists each flight with the total once", () => {
    const rows = sheetRows(multiLines([trip]), info);
    expect(rows.slice(1).map((r) => [r[1], r[17]])).toEqual([["Flight 1", "640"], ["Flight 2", "In the total above"]]);
  });
});

describe("asking SerpApi for multi-city", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  it("sends the documented parameters and keeps each step separate", async () => {
    vi.stubEnv("SERPAPI_API_KEY", "k");
    const sent: Record<string, string>[] = [];
    vi.stubGlobal("fetch", async (u: string) => {
      sent.push(Object.fromEntries(new URL(u).searchParams));
      return new Response(JSON.stringify({ prices: [{ outbound_date: "2027-02-17", price: 210 }], search_metadata: { google_flights_url: "https://evil.example/" } }));
    });
    const legs = legsFor(fixedQ, fixedDates(fixedQ)!);
    expect((await searchCalendar(planMulti(q)[0])).prices).toEqual([{ out: "2027-02-17", back: "2027-02-17", price: 210 }]);
    expect(sent[0]).toMatchObject({ type: "2", date_range_start: "2027-02-17" });
    expect(sent[0]).not.toHaveProperty("round_trip_days");
    expect(sent[0]).not.toHaveProperty("fixed_outbound_date");

    expect(await countMulti(legs)).toBe(1);
    expect((await searchMulti(legs, null)).googleUrl).toBeNull();
    expect(await countMulti(legs)).toBe(0);
    expect((await searchMulti(legs, "tok")).state).toBe("live");
    expect(sent).toHaveLength(3);
    expect(sent[2]).toMatchObject({ type: "3", departure_token: "tok" });
    expect(sent[2]).not.toHaveProperty("outbound_date");
    expect(JSON.parse(sent[2].multi_city_json)[1]).toEqual({ departure_id: "CDG", arrival_id: "FCO", date: "2027-02-20" });
    await findBooking("book", legs);
    expect(sent[3]).toMatchObject({ type: "3", booking_token: "book" });
  });
});
