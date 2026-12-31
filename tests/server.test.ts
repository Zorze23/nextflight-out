import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { access, makeSession, passwordMatches } from "@/lib/server/auth";
import { bagStatus, normalize } from "@/lib/server/normalize";
import { placeFor } from "@/lib/server/places";
import { getQuota, readOption, searchDay } from "@/lib/server/serpapi";

const itinerary = {
  flights: [
    { departure_airport: { id: "FLL", time: "2027-01-15 07:23" }, arrival_airport: { id: "LGA", time: "2027-01-15 10:20" }, airline: "American", flight_number: "AA 496" },
    { departure_airport: { id: "LGA", time: "2027-01-15 13:42" }, arrival_airport: { id: "YYZ", time: "2027-01-15 15:49" }, airline: "American", flight_number: "AA 4556" },
  ],
  layovers: [{ duration: 202, id: "LGA" }], total_duration: 506, price: 172, extensions: ["Carry-on bag included"],
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe("reading SerpApi flights", () => {
  it("fills in what it knows", () => {
    const f = normalize(itinerary, placeFor)!;
    expect(f.segments.map((s) => s.number)).toEqual(["496", "4556"]);
    expect(f.arrive.place).toMatchObject({ city: "Toronto", province: "Ontario", country: "Canada" });
    expect([f.carryOn, f.checkedBag]).toEqual(["Yes", "Check airline"]);
  });
  it("keeps city names short", () => expect(placeFor("CDG", null).city).toBe("Paris"));
  it("keeps a flight with missing details and guesses nothing", () => {
    const f = normalize({ flights: itinerary.flights }, placeFor)!;
    expect([f.price, f.totalMinutes, f.layovers[0].minutes, f.carryOn]).toEqual([null, null, null, "Check airline"]);
  });
  it.each([
    ["Carry-on not included", "No"], ["Carry-on available for a fee", "Extra fee"], ["1 free carry-on", "Yes"],
    ["Carry-on not included, available for a fee", "Extra fee"], ["Carry-on: see rules", "Check airline"], ["Average legroom", "Check airline"],
  ])("%s means %s", (note, status) => expect(bagStatus([note], "carry-on")).toBe(status));
});

describe("searching", () => {
  beforeEach(() => { vi.stubEnv("SERPAPI_API_KEY", "secret-key"); vi.spyOn(console, "error").mockImplementation(() => {}); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

  it("reuses results for 30 minutes, then falls back to the old copy when searches run out", async () => {
    vi.useFakeTimers({ now: new Date("2027-01-10T12:00:00Z") });
    const fetch = vi.fn(async () => reply({ other_flights: [itinerary, itinerary] }));
    vi.stubGlobal("fetch", fetch);
    const first = await searchDay(["FLL", "MIA"], ["YYZ"], "2027-01-15");
    expect([first.state, first.flights.length]).toEqual(["live", 1]);
    expect((await searchDay(["MIA", "FLL"], ["YYZ"], "2027-01-15")).state).toBe("saved");
    expect(fetch).toHaveBeenCalledTimes(1);

    vi.setSystemTime(new Date("2027-01-10T12:31:00Z"));
    vi.stubGlobal("fetch", async () => reply({ error: "Your account has run out of searches." }, 429));
    const old = await searchDay(["FLL", "MIA"], ["YYZ"], "2027-01-15");
    expect([old.state, old.flights.length, old.checkedAt]).toEqual(["old", 1, first.checkedAt]);
  });
  it("reads what's left and the reset date, and leaves out what SerpApi doesn't say", async () => {
    vi.stubGlobal("fetch", async () => reply({ total_searches_left: 237, searches_per_month: 250, plan_renewal_date: "2027-01-30", api_key: "secret-key" }));
    expect(await getQuota()).toEqual({ left: 237, monthly: 250, renews: "2027-01-30" });
    vi.stubGlobal("fetch", async () => reply({ total_searches_left: 5, plan_renewal_date: null }));
    expect(await getQuota()).toEqual({ left: 5, monthly: null, renews: null });
    vi.stubGlobal("fetch", async () => reply({ error: "down" }, 500));
    expect(await getQuota()).toBeNull();
  });
  it("reports a failure without leaking the key, and treats no results as empty", async () => {
    vi.stubGlobal("fetch", async () => { throw new Error("bad address ?api_key=secret-key"); });
    const failed = await searchDay(["FLL"], ["YOW"], "2027-01-15");
    expect(failed.state).toBe("failed");
    expect(JSON.stringify([failed, vi.mocked(console.error).mock.calls])).not.toContain("secret-key");
    vi.stubGlobal("fetch", async () => reply({ error: "Google hasn't returned any results for this query." }));
    expect(await searchDay(["FLL"], ["YOW"], "2027-01-15")).toMatchObject({ state: "live", flights: [] });
  });
});

describe("booking options", () => {
  const link = (u: string) => ({ url: `https://www.google.com/travel/clk/${u}`, post_data: "u=a%2Bb" });
  it("gives one link when the seller has one for the whole trip", () => {
    expect(readOption({ together: { book_with: "Air Canada", airline: true, price: 593, option_title: "Basic", booking_request: link("f") } })).toEqual({
      title: "Basic", price: 593,
      links: [{ label: null, seller: "Air Canada", airline: true, price: 593, url: link("f").url, fields: [["u", "a+b"]], phone: null }],
    });
  });
  it("gives one link per ticket when they are sold separately", () => {
    const o = readOption({ departing: { book_with: "Porter", price: 300, booking_request: link("a") }, returning: { book_with: "Flair", price: 250, booking_request: link("b") } })!;
    expect([o.price, o.links.map((l) => l.label)]).toEqual([550, ["Flight going", "Flight back"]]);
  });
  it("never opens an unsafe link and skips empty options", () => {
    expect(readOption({ together: { book_with: "X", booking_request: { url: "javascript:alert(1)" } } })!.links[0].url).toBeNull();
    expect(readOption({})).toBeNull();
  });
});

describe("password", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("only accepts a real session, and closes a live site with no password", () => {
    vi.stubEnv("SITE_PASSWORD", "maple");
    expect([passwordMatches("maple"), passwordMatches("Maple")]).toEqual([true, false]);
    vi.stubEnv("SITE_PASSWORD", " maple\n");
    expect(passwordMatches("maple ")).toBe(true);
    const cookie = makeSession();
    expect(access(cookie)).toBe("ok");
    expect(access(cookie.replace(/^\d/, "9"))).toBe("login");
    expect(access(undefined)).toBe("login");
    vi.stubEnv("SITE_PASSWORD", "changed");
    expect(access(cookie)).toBe("login");
    vi.stubEnv("SITE_PASSWORD", ""); vi.stubEnv("SERPAPI_API_KEY", "k"); vi.stubEnv("NODE_ENV", "production");
    expect(access(undefined)).toBe("setup");
  });
});
