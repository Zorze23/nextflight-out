// Checks that one search with every airport finds the same flights as separate
// searches for each pair. This uses real searches, so it asks for --yes first.
// Run: npm run check-airports -- 2027-01-15 FLL,MIA YYZ,YTZ,YOW,YUL --yes
const [date, from, to, yes] = process.argv.slice(2);
if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? "") || !from || !to) {
  console.log("Usage: npm run check-airports -- 2027-01-15 FLL,MIA YYZ,YTZ,YOW,YUL --yes");
  process.exit(1);
}
const pairs = from.split(",").flatMap((a) => to.split(",").map((b) => [a, b]));
if (yes !== "--yes") {
  console.log(`This will use ${pairs.length + 1} of your SerpApi searches. Add --yes to run it.`);
  process.exit(0);
}

async function search(a, b) {
  const query = new URLSearchParams({
    engine: "google_flights", type: "2", departure_id: a, arrival_id: b, outbound_date: date, currency: "USD",
    hl: "en", gl: "us", show_hidden: "true", deep_search: "true", no_cache: "true", api_key: process.env.SERPAPI_API_KEY,
  });
  const body = await (await fetch(`https://serpapi.com/search.json?${query}`)).json();
  if (body.error && !/any results/i.test(body.error)) throw new Error(body.error);
  return new Set([...(body.best_flights ?? []), ...(body.other_flights ?? [])].map((f) =>
    `${f.flights[0].departure_airport.id}-${f.flights.at(-1).arrival_airport.id} ${f.flights.map((s) => s.flight_number).join(" + ")}`));
}

const together = await search(from, to);
const separate = new Set();
for (const [a, b] of pairs) for (const f of await search(a, b)) separate.add(f);
const missed = [...separate].filter((f) => !together.has(f));
console.log(`One search: ${together.size} flights. Separate searches: ${separate.size} flights.`);
console.log(missed.length ? `Missed by the single search:\n  ${missed.join("\n  ")}` : "The single search missed nothing.");
