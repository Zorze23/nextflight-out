import { describe, expect, it } from "vitest";
import raw from "@/data/airports.json";
import { expand, groupAirports, searchGroups, toggleGroup, type AirportData } from "@/lib/airports";

const list = expand(raw as unknown as AirportData);
const tree = groupAirports(list);
const find = (text: string) => searchGroups(tree, text)[0];

describe("airport groups", () => {
  it("starts at continents and loses no airport on the way down", () => {
    expect(tree.map((g) => g.name)).toEqual(["North America", "Europe", "Africa", "Asia", "Oceania", "South America"]);
    expect(tree[0].groups.slice(0, 2).map((g) => g.name)).toEqual(["Canada", "United States"]);
    expect(tree.reduce((n, g) => n + g.airports.length, 0)).toBe(list.length);
    for (const g of tree) for (const c of g.groups) if (c.groups.length) expect(c.groups.reduce((n, r) => n + r.airports.length, 0)).toBe(c.airports.length);
  });
  it("picks the busiest airports of a big place", () => {
    expect(toggleGroup([], find("europe"), 7)).toEqual(["LHR", "CDG", "FRA", "AMS", "BCN", "MUC", "LGW"]);
    expect(toggleGroup([], find("canada"), 7)).toEqual(["YYZ", "YUL", "YVR", "YYC", "YEG", "YOW", "YHZ"]);
    expect(toggleGroup([], find("ontario"), 7)).toEqual(["YYZ", "YOW", "YTZ", "YHM", "YKF", "YXU", "YQG"]);
  });
  it("adds only what fits, and unticks only its own airports", () => {
    const canada = find("canada");
    expect(toggleGroup(["CDG", "LHR"], canada, 6)).toEqual(["CDG", "LHR", "YYZ", "YUL", "YVR", "YYC"]);
    expect(toggleGroup(["CDG", "LHR", "YYZ", "YUL", "YVR", "YYC"], canada, 6)).toEqual(["CDG", "LHR"]);
    expect(toggleGroup(toggleGroup([], canada, 7), canada, 7)).toEqual([]);
  });
  it("finds places by name, accents or not", () => {
    expect(find("quebec").id).toBe("CA-QC");
    expect(searchGroups(tree, "on")).toEqual([]);
  });
});
