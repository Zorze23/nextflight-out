export interface AirportData {
  countries: Record<string, string>;
  regions: Record<string, string>;
  /** [IATA code, airport name, city, region code, country code] */
  airports: [string, string, string, string, string][];
}

export interface Airport {
  iata: string; name: string; city: string;
  regionCode: string; region: string; countryCode: string; country: string;
}

/** Google Flights takes up to 7 airports on each side */
export const MAX_AIRPORTS = 7;

export const expand = (d: AirportData): Airport[] =>
  d.airports.map(([iata, name, city, regionCode, countryCode]) => ({
    iata, name, city, regionCode, countryCode,
    region: d.regions[regionCode] ?? "", country: d.countries[countryCode] ?? "",
  }));

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Exact code first, then cities that start with the text, then everything else. Ignores accents. */
export function searchAirports(list: Airport[], text: string, limit = 30): Airport[] {
  const q = plain(text.trim());
  if (!q) return [];
  const words = q.split(/\s+/);
  const scored: [number, Airport][] = [];
  for (const a of list) {
    const city = plain(a.city);
    const all = plain(`${a.iata} ${a.city} ${a.name} ${a.region} ${a.country}`);
    if (!words.every((w) => all.includes(w))) continue;
    scored.push([a.iata.toLowerCase() === q ? 0 : city.startsWith(q) ? 1 : city.includes(q) ? 2 : 3, a]);
  }
  return scored.sort((x, y) => x[0] - y[0]).slice(0, limit).map(([, a]) => a);
}
