import { afterEach, describe, expect, it, vi } from "vitest";
import { priceHeading, whatsappText } from "@/lib/export";
import { googleFlightsUrl, googleSearchUrl } from "@/lib/flights";
import { SAMPLE_FLIGHTS as S } from "@/lib/sample";
import { searchDay } from "@/lib/server/serpapi";
import { travellerList } from "@/lib/server/validate";
import { eachPrice, ONE_ADULT, scaleBudget, travellersLabel, travellersProblem } from "@/lib/travellers";

const group = (adults: number, children = 0, seatInfants = 0, lapInfants = 0) => ({ adults, children, seatInfants, lapInfants });

describe("travellers", () => {
  it.each([
    [group(1), true], [group(9), true], [group(10), false], [group(0, 1), false], [group(4, 5), true], [group(4, 6), false],
    [group(1, 0, 0, 1), true], [group(1, 0, 0, 2), false], [group(1, 0, 2, 0), true], [group(1, 0, 1, 1), true], [group(1, 0, 2, 1), false],
  ])("%o allowed: %s", (t, ok) => {
    expect(travellersProblem(t) === null).toBe(ok);
    expect(travellerList(t) !== null).toBe(ok);
  });
  it("turns down anything that isn't a real count", () => {
    expect(travellerList(undefined)).toEqual(ONE_ADULT);
    for (const bad of [{}, "4", { ...ONE_ADULT, adults: 1.5 }, { ...ONE_ADULT, children: -1 }, { ...ONE_ADULT, children: "2" }]) expect(travellerList(bad)).toBeNull();
  });
  it("names the group and splits the price by seat", () => {
    expect(travellersLabel(group(2, 1, 0, 1))).toBe("2 adults, 1 child, 1 lap baby");
    expect([eachPrice(1720, group(2, 2)), eachPrice(1000, group(2, 0, 0, 1)), eachPrice(300, group(1, 0, 0, 1)), eachPrice(null, group(2))]).toEqual(["~$430 each", "~$500 a seat", null, null]);
    expect([scaleBudget(500, group(1), group(4)), scaleBudget(2000, group(4), group(1)), scaleBudget(null, group(1), group(2))]).toEqual([2000, 500, null]);
  });
  it("says who the price covers in what gets sent", () => {
    const info = { checkedAt: null, sample: false, travellers: group(2, 2) };
    expect(whatsappText([S[1]], info)).toContain("*$240 CAD* total for 2 adults, 2 children");
    expect(priceHeading(info, false)).toBe("Price for 4 travellers (CAD)");
    expect(priceHeading({ ...info, travellers: ONE_ADULT }, true)).toBe("Trip price (CAD)");
  });
  it("uses Google's own codes, where a lap baby is 3 and a baby in a seat is 4", () => {
    const bytes = (t: ReturnType<typeof group>) => [...Buffer.from(new URL(googleSearchUrl([{ from: ["MIA"], to: ["YYZ"], date: "2027-01-20" }], "oneway", t)).searchParams.get("tfs")!, "base64url")];
    const kinds = bytes(group(2, 1, 1, 1)).join(",");
    expect(kinds).toContain("64,1,64,1,64,2,64,4,64,3,72,1");
    expect(googleFlightsUrl(["MIA"], ["YYZ"], "2027-01-20")).toBe(googleFlightsUrl(["MIA"], ["YYZ"], "2027-01-20", ONE_ADULT));
  });
});

describe("searching for a group", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  it("asks for the right people and never reuses one person's price", async () => {
    vi.stubEnv("SERPAPI_API_KEY", "k");
    const asked: URLSearchParams[] = [];
    vi.stubGlobal("fetch", async (url: string) => { asked.push(new URL(url).searchParams); return new Response("{}"); });
    await searchDay(["MIA"], ["YYZ"], "2027-02-01");
    const family = await searchDay(["MIA"], ["YYZ"], "2027-02-01", group(2, 1, 1, 1));
    expect(family.state).toBe("live");
    expect((await searchDay(["MIA"], ["YYZ"], "2027-02-01", group(2, 1, 1, 1))).state).toBe("saved");
    expect(asked[1].get("currency")).toBe("CAD");
    expect(["adults", "children", "infants_in_seat", "infants_on_lap"].map((k) => asked[1].get(k))).toEqual(["2", "1", "1", "1"]);
  });
});
