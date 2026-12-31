import { afterEach, describe, expect, it, vi } from "vitest";
import { SAMPLE_QUERY } from "@/lib/sample";
import { searchCalendar, searchTrip } from "@/lib/server/serpapi";
import { calendarRequest } from "@/lib/server/validate";
import { buildGrid, planCalendar, tooManyChecks } from "@/lib/trips";
import type { CalendarResult, Query } from "@/lib/types";

const q: Query = {
  ...SAMPLE_QUERY, trip: "round", from: ["YUL"], to: ["CDG"], departFrom: "2027-02-17", departTo: "2027-02-23",
  stay: "length", minDays: 6, maxDays: 8, returnFrom: "2027-02-24", returnTo: "2027-02-26",
};
const result = (from: string, prices: [string, string, number][]): CalendarResult => ({
  request: { from, to: "CDG", start: "", end: "", days: null }, state: "live", checkedAt: null, message: null,
  prices: prices.map(([out, back, priceUsd]) => ({ out, back, priceUsd })),
});

describe("planning price checks", () => {
  it("uses one per trip length when that is fewer", () => {
    expect(planCalendar(q).map((r) => r.days)).toEqual([6, 7, 8]);
  });
  it("uses one per departure when that is fewer, and covers every return", () => {
    expect(planCalendar({ ...q, departTo: "2027-02-17" })).toEqual([{ from: "YUL", to: "CDG", start: "2027-02-17", end: "2027-02-25", days: null }]);
  });
  it("multiplies by routes, and skips departures after the last return", () => {
    expect(planCalendar({ ...q, from: ["YUL", "YYZ"] })).toHaveLength(6);
    expect(planCalendar({ ...q, stay: "dates", departFrom: "2027-02-25", departTo: "2027-02-27" }).map((r) => r.start)).toEqual(["2027-02-25"]);
  });
  it("allows 6 routes, and says what to trim when that costs too much", () => {
    const six = { ...q, from: ["YUL", "YYZ"], to: ["CDG", "ORY", "MRS"] };
    expect([planCalendar(six).length, tooManyChecks(six)]).toEqual([18, null]);
    expect(tooManyChecks({ ...six, maxDays: 9 })).toBe("This would use 24 searches, and one comparison can use 21. With 6 routes, choose up to 3 trip lengths, or remove some airports.");
    expect(tooManyChecks({ ...six, stay: "dates", departTo: "2027-02-20" })).toContain("choose up to 3 departure days");
    // The most that worked before the limit went up still works.
    expect(tooManyChecks({ ...q, from: ["YUL", "YYZ", "YOW"], maxDays: 12 })).toBeNull();
  });
  it("only sends requests the server accepts", () => {
    vi.useFakeTimers({ now: new Date("2026-12-31T12:00:00Z") });
    for (const x of [q, { ...q, departTo: q.departFrom }, { ...q, stay: "dates" as const }]) {
      expect(planCalendar(x).map(calendarRequest)).toEqual(planCalendar(x));
    }
    expect(calendarRequest({ from: "YUL", to: "CDG", start: "2027-02-17", end: "2027-02-20", days: 0 })).toBeNull();
    vi.useRealTimers();
  });
});

describe("price grid", () => {
  const results = [
    result("YUL", [["2027-02-17", "2027-02-24", 475], ["2027-02-17", "2027-03-20", 100]]),
    result("YYZ", [["2027-02-17", "2027-02-24", 430], ["2027-02-18", "2027-02-24", 600]]),
  ];
  it("shows the cheapest route, ignores other trip lengths, and leaves gaps empty", () => {
    const grid = buildGrid(q, results, null);
    expect(grid.cell("2027-02-17", 7)).toMatchObject({ from: "YYZ", priceUsd: 430 });
    expect(grid.cheapest).toBe(430);
    expect(grid.cell("2027-02-19", 7)).toBeNull();
  });
  it("can show one route", () => expect(buildGrid(q, results, "YUL-CDG").cheapest).toBe(475));
});

describe("asking SerpApi", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });
  it("sends the documented parameters, never both trip options, and reuses the answer", async () => {
    vi.stubEnv("SERPAPI_API_KEY", "k");
    const urls: URL[] = [];
    vi.stubGlobal("fetch", async (u: string) => {
      urls.push(new URL(u));
      return new Response(JSON.stringify({ prices: [{ outbound_date: "2027-02-17", return_date: "2027-02-24", price: 475 }, { outbound_date: "2027-02-18", return_date: "2027-02-25" }] }));
    });
    const byLength = { from: "YUL", to: "CDG", start: "2027-02-17", end: "2027-02-23", days: 7 };
    expect((await searchCalendar(byLength)).prices).toEqual([{ out: "2027-02-17", back: "2027-02-24", priceUsd: 475 }]);
    expect((await searchCalendar(byLength)).state).toBe("saved");
    await searchCalendar({ ...byLength, days: null });
    expect(urls).toHaveLength(2);
    expect([urls[0].searchParams.get("round_trip_days"), urls[0].searchParams.get("fixed_outbound_date")]).toEqual(["7", null]);
    expect([urls[1].searchParams.get("round_trip_days"), urls[1].searchParams.get("fixed_outbound_date")]).toEqual([null, "true"]);
    await searchTrip("YUL", "CDG", "2027-02-17", "2027-02-24", "tok");
    expect(Object.fromEntries(urls[2].searchParams)).toMatchObject({ type: "1", return_date: "2027-02-24", departure_token: "tok" });
  });
});
