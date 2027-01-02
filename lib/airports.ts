export interface AirportData {
  countries: Record<string, string>;
  /** Country code to continent code */
  continents: Record<string, string>;
  regions: Record<string, string>;
  /** Busiest first. [IATA code, airport name, city, region code, country code] */
  airports: [string, string, string, string, string][];
}

export interface Airport {
  iata: string; name: string; city: string;
  regionCode: string; region: string; countryCode: string; country: string; continentCode: string;
}

/** Google Flights takes up to 7 airports on each side */
export const MAX_AIRPORTS = 7;

export const expand = (d: AirportData): Airport[] =>
  d.airports.map(([iata, name, city, regionCode, countryCode]) => ({
    iata, name, city, regionCode, countryCode,
    region: d.regions[regionCode] ?? "", country: d.countries[countryCode] ?? "", continentCode: d.continents[countryCode] ?? "",
  }));

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// North America and Europe first, then by name
const CONTINENTS: [code: string, name: string][] = [
  ["NA", "North America"], ["EU", "Europe"], ["AF", "Africa"], ["AS", "Asia"], ["OC", "Oceania"], ["SA", "South America"], ["AN", "Antarctica"],
];

/** A continent, country or region. Its airports are busiest first. */
export interface Group { id: string; name: string; airports: Airport[]; groups: Group[] }

function split(list: Airport[], id: (a: Airport) => string, name: (a: Airport) => string, inside: (list: Airport[]) => Group[]): Group[] {
  const parts = new Map<string, Airport[]>();
  for (const a of list) parts.set(id(a), [...(parts.get(id(a)) ?? []), a]);
  return [...parts].map(([key, airports]) => ({ id: key, name: name(airports[0]), airports, groups: inside(airports) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function groupAirports(list: Airport[]): Group[] {
  const regions = (l: Airport[]) => {
    const found = split(l, (a) => a.regionCode, (a) => a.region || "Other", () => []);
    // One region is the whole country, so skip that step.
    return found.length > 1 ? found : [];
  };
  const first = (c: Group) => ["CA", "US"].indexOf(c.id) + 1 || 9;
  const countries = (l: Airport[]) => split(l, (a) => a.countryCode, (a) => a.country, regions).sort((a, b) => first(a) - first(b));
  return CONTINENTS.flatMap(([code, name]) => {
    const airports = list.filter((a) => a.continentCode === code);
    return airports.length ? [{ id: code, name, airports, groups: countries(airports) }] : [];
  });
}

/** Groups with a word starting with the text, biggest first */
export function searchGroups(groups: Group[], text: string, limit = 4): Group[] {
  const q = plain(text.trim());
  if (q.length < 3) return [];
  const all = groups.flatMap((g): Group[] => [g, ...g.groups.flatMap((c) => [c, ...c.groups])]);
  return all.filter((g) => ` ${plain(g.name)}`.includes(` ${q}`)).sort((a, b) => b.airports.length - a.airports.length).slice(0, limit);
}

/** Ticks or unticks a group. Big groups give their busiest airports, as many as still fit. */
export function toggleGroup(value: string[], g: Group, max: number): string[] {
  const picks = g.airports.slice(0, max).map((a) => a.iata);
  const missing = picks.filter((c) => !value.includes(c));
  const room = max - value.length;
  if (missing.length && room > 0) return [...value, ...missing.slice(0, room)];
  const inside = new Set(g.airports.map((a) => a.iata));
  return value.filter((c) => !inside.has(c));
}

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
