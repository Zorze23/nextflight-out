// Rebuilds data/airports.json from the free OurAirports data, busiest airports first.
// "Busiest" means the most routes in the free OpenFlights list. It is from 2014, but the big airports are still the big ones.
// Run: npm run airports
import { writeFile } from "node:fs/promises";

const BASE = "https://raw.githubusercontent.com/davidmegginson/ourairports-data/main";

function parseCsv(text) {
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

async function load(name) {
  const res = await fetch(`${BASE}/${name}.csv`);
  if (!res.ok) throw new Error(`${name}.csv returned ${res.status}`);
  return parseCsv(await res.text());
}

const ROUTES = "https://raw.githubusercontent.com/jpatokal/openflights/master/data/routes.dat";
const routes = {};
for (const line of (await (await fetch(ROUTES)).text()).split("\n")) {
  const from = line.split(",")[2];
  if (from) routes[from] = (routes[from] ?? 0) + 1;
}
// Airports that opened since then take over from the ones they replaced.
for (const [now, before] of [["BER", ["TXL", "SXF"]], ["DSS", ["DKR"]], ["NQZ", ["TSE"]], ["YIA", ["JOG"]], ["KNO", ["MES"]]]) {
  routes[now] = before.reduce((n, a) => n + (routes[a] ?? 0), 0);
}

// Southern Ontario has grown a lot since 2014. These keep it ahead of the small northern airports.
Object.assign(routes, { YTZ: 40, YHM: 25, YKF: 24, YXU: 20, YQG: 19 });

const [airports, regions, countries] = await Promise.all(["airports", "regions", "countries"].map(load));
const rank = { large_airport: 0, medium_airport: 1, small_airport: 2 };
const kept = airports
  .filter((a) => a.scheduled_service === "yes" && /^[A-Z]{3}$/.test(a.iata_code) && a.type in rank)
  .sort((a, b) => (routes[b.iata_code] ?? 0) - (routes[a.iata_code] ?? 0) || rank[a.type] - rank[b.type] || a.iata_code.localeCompare(b.iata_code));
const usedRegions = new Set(kept.map((a) => a.iso_region));
const usedCountries = new Set(kept.map((a) => a.iso_country));

await writeFile(
  new URL("../data/airports.json", import.meta.url),
  JSON.stringify({
    countries: Object.fromEntries(countries.filter((c) => usedCountries.has(c.code)).map((c) => [c.code, c.name])),
    continents: Object.fromEntries(countries.filter((c) => usedCountries.has(c.code)).map((c) => [c.code, c.continent])),
    regions: Object.fromEntries(regions.filter((r) => usedRegions.has(r.code)).map((r) => [r.code, r.name])),
    // [IATA code, airport name, city, region code, country code]
    airports: kept.map((a) => [a.iata_code, a.name, a.municipality, a.iso_region, a.iso_country]),
  }),
);
console.log(`Saved ${kept.length} airports`);
