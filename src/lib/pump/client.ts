import type { FuelType, Station } from "./types";
import { downsampleLine, milesBetween, milesToPath, pathMiles, sampleLine, type LatLon } from "../utils";

const FUELS: FuelType[] = ["E10", "E5", "B7_STANDARD", "B7_PREMIUM"];
const UA = "PumpIt/1.0 (UK fuel tracker)";

function asStation(raw: Record<string, unknown>): Station | null {
  const loc = (raw.location ?? {}) as Record<string, unknown>;
  const lat = Number(raw.lat ?? loc.latitude);
  const lon = Number(raw.lon ?? loc.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const prices: Station["prices"] = {};
  const list = Array.isArray(raw.prices) ? raw.prices : [];
  for (const p of list as Array<Record<string, unknown>>) {
    const t = String(p.fuel_type) as FuelType;
    if (FUELS.includes(t) && typeof p.price === "number") prices[t] = p.price;
  }
  const updated = (list[0] as { price_last_updated?: string } | undefined)?.price_last_updated;
  return {
    id: String(raw.node_id ?? raw.slug ?? `${lat},${lon}`),
    name: String(raw.name ?? raw.trading_name ?? "Station"),
    brand: String(raw.brand_name ?? raw.brand ?? ""),
    address: [loc.address_line_1, loc.city].filter(Boolean).join(", "),
    postcode: String(loc.postcode ?? ""),
    lat,
    lon,
    distance: Number(raw.distance ?? 0),
    prices,
    updated,
  };
}

export async function fetchStations(lat: number, lon: number, radius: number, fuel: string) {
  const url = new URL("https://fuelcosts.co.uk/api/stations");
  url.searchParams.set("lat", String(lat));
  url.searchParams.set("lon", String(lon));
  url.searchParams.set("radius", String(radius));
  url.searchParams.set("fuel", fuel);
  url.searchParams.set("sort", "price");
  url.searchParams.set("perPage", "100");
  const res = await fetch(url, { headers: { Accept: "application/json", "User-Agent": UA } });
  if (!res.ok) throw new Error("Could not load live prices.");
  const json = (await res.json()) as { stations?: unknown[] };
  const stations = (json.stations ?? [])
    .map((s) => asStation(s as Record<string, unknown>))
    .filter((s): s is Station => !!s);
  return { stations, source: "UK Fuel Finder via FuelCosts.co.uk" };
}

export type PlaceHit = { lat: number; lon: number; label: string; sub?: string };

const UK_BBOX = "-8.65,49.86,1.77,60.86";

function photonTitle(p: Record<string, unknown>) {
  const house = String(p.housenumber ?? "").trim();
  const street = String(p.street ?? "").trim();
  const name = String(p.name ?? "").trim();
  const city = String(p.city ?? "").trim();
  const postcode = String(p.postcode ?? "").trim();
  if (house && street) return `${house} ${street}`;
  return name || street || city || postcode || "Place";
}

function photonSub(p: Record<string, unknown>, title: string) {
  const bits = [p.postcode, p.city, p.district, p.county, p.state]
    .map((x) => String(x ?? "").trim())
    .filter((x) => x && x !== title);
  return [...new Set(bits)].join(" · ") || undefined;
}

async function searchPhoton(
  q: string,
  signal?: AbortSignal,
  near?: { lat: number; lon: number },
): Promise<PlaceHit[]> {
  const url = new URL("https://photon.komoot.io/api/");
  url.searchParams.set("q", q);
  url.searchParams.set("limit", "8");
  url.searchParams.set("lang", "en");
  url.searchParams.set("bbox", UK_BBOX);
  if (near) {
    url.searchParams.set("lat", String(near.lat));
    url.searchParams.set("lon", String(near.lon));
    url.searchParams.set("location_bias_scale", "0.45");
  }
  const res = await fetch(url.toString(), { headers: { Accept: "application/json", "User-Agent": UA }, signal });
  if (!res.ok) throw new Error("Photon failed");
  const json = (await res.json()) as {
    features?: Array<{ geometry?: { coordinates?: number[] }; properties?: Record<string, unknown> }>;
  };
  const hits: PlaceHit[] = [];
  const seen = new Set<string>();
  for (const f of json.features ?? []) {
    const p = f.properties ?? {};
    const cc = String(p.countrycode ?? "").toUpperCase();
    if (cc && cc !== "GB") continue;
    const coords = f.geometry?.coordinates;
    if (!coords || coords.length < 2) continue;
    const label = photonTitle(p);
    const sub = photonSub(p, label);
    const key = `${label}|${sub ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    hits.push({ lat: coords[1], lon: coords[0], label, sub });
  }
  return hits;
}

async function searchNominatim(q: string, signal?: AbortSignal): Promise<PlaceHit[]> {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", q);
  url.searchParams.set("countrycodes", "gb");
  url.searchParams.set("format", "json");
  url.searchParams.set("limit", "8");
  url.searchParams.set("addressdetails", "0");
  const res = await fetch(url.toString(), { headers: { Accept: "application/json", "User-Agent": UA }, signal });
  if (!res.ok) throw new Error("Could not find that place.");
  const json = (await res.json()) as Array<{ lat: string; lon: string; display_name: string }>;
  const seen = new Set<string>();
  const hits: PlaceHit[] = [];
  for (const row of json) {
    const parts = row.display_name.split(",").map((s) => s.trim());
    const label = parts[0] || row.display_name;
    const sub = parts.slice(1, 4).join(" · ") || undefined;
    if (seen.has(row.display_name)) continue;
    seen.add(row.display_name);
    hits.push({ lat: Number(row.lat), lon: Number(row.lon), label, sub });
  }
  return hits;
}

export async function fetchGeocode(
  q: string,
  signal?: AbortSignal,
  near?: { lat: number; lon: number },
): Promise<PlaceHit[]> {
  try {
    const photon = await searchPhoton(q, signal, near);
    if (photon.length) return photon;
  } catch (e) {
    if (signal?.aborted || (e instanceof Error && e.name === "AbortError")) return [];
  }
  try {
    return await searchNominatim(q, signal);
  } catch (e) {
    if (signal?.aborted || (e instanceof Error && e.name === "AbortError")) return [];
    throw e;
  }
}

export async function fetchDriveTimes(
  lat: number,
  lon: number,
  points: Array<{ id: string; lat: number; lon: number }>,
) {
  if (!points.length) return { minutes: {} as Record<string, number> };
  const minutes: Record<string, number> = {};
  const chunkSize = 25;
  for (let i = 0; i < points.length; i += chunkSize) {
    const chunk = points.slice(i, i + chunkSize);
    const coords = [`${lon},${lat}`, ...chunk.map((p) => `${p.lon},${p.lat}`)].join(";");
    const url = `https://router.project-osrm.org/table/v1/driving/${coords}?annotations=duration&sources=0`;
    const res = await fetch(url, { headers: { Accept: "application/json", "User-Agent": UA } });
    if (!res.ok) continue;
    const json = (await res.json()) as { code?: string; durations?: Array<Array<number | null>> };
    if (json.code !== "Ok" || !json.durations?.[0]) continue;
    const row = json.durations[0];
    chunk.forEach((p, j) => {
      const sec = row[j + 1];
      if (typeof sec === "number" && sec >= 0) minutes[p.id] = sec / 60;
    });
  }
  return { minutes };
}

export async function fetchRoute(from: LatLon, to: LatLon) {
  const url = `https://router.project-osrm.org/route/v1/driving/${from.lon},${from.lat};${to.lon},${to.lat}?overview=full&geometries=geojson`;
  const res = await fetch(url, { headers: { Accept: "application/json", "User-Agent": UA } });
  if (!res.ok) throw new Error("Could not plot that route.");
  const json = (await res.json()) as {
    code?: string;
    routes?: Array<{ distance: number; duration: number; geometry: { coordinates: number[][] } }>;
  };
  const r = json.routes?.[0];
  if (json.code !== "Ok" || !r) throw new Error("No driving route for that trip.");
  const line = r.geometry.coordinates.map(([lon, lat]) => ({ lat, lon }));
  return { line, miles: r.distance / 1609.344, minutes: r.duration / 60 };
}

export async function fetchStationsAlong(line: LatLon[], fuel: string) {
  const miles = pathMiles(line);
  const count = Math.min(18, Math.max(4, Math.ceil(miles / 10) + 1));
  const step = miles / Math.max(1, count - 1);
  const radius = Math.min(15, Math.max(6, step / 2 + 1.5));
  const samples = sampleLine(line, count);
  const bags: Array<{ stations: Station[] }> = [];
  for (let i = 0; i < samples.length; i += 6) {
    const chunk = samples.slice(i, i + 6);
    bags.push(
      ...(await Promise.all(
        chunk.map((p) => fetchStations(p.lat, p.lon, radius, fuel).catch(() => ({ stations: [] as Station[] }))),
      )),
    );
  }
  const seen = new Map<string, Station>();
  for (const bag of bags) {
    for (const s of bag.stations) if (!seen.has(s.id)) seen.set(s.id, s);
  }
  const start = line[0];
  const offMiles: Record<string, number> = {};
  const stations = [...seen.values()].map((s) => {
    offMiles[s.id] = milesToPath(s, line);
    return { ...s, distance: milesBetween(start, s) };
  });
  return { stations, offMiles, samples: downsampleLine(line) };
}

export async function fetchUkAverages() {
  const res = await fetch("https://fuelcosts.co.uk/api/stats/counties", {
    headers: { Accept: "application/json", "User-Agent": UA },
  });
  if (!res.ok) throw new Error("Could not load UK average.");
  const json = (await res.json()) as {
    counties?: Array<{ stationCount?: number; averageE10?: number; averageDiesel?: number }>;
  };
  let n = 0;
  let petrol = 0;
  let diesel = 0;
  for (const c of json.counties ?? []) {
    const count = c.stationCount ?? 0;
    n += count;
    petrol += (c.averageE10 ?? 0) * count;
    diesel += (c.averageDiesel ?? 0) * count;
  }
  if (!n) throw new Error("No UK average.");
  return { petrol: petrol / n, diesel: diesel / n, stations: n };
}
