import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

import type { Fill } from "@/lib/pump/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function uid() {
  return crypto.randomUUID();
}

export const LITRES_PER_UK_GALLON = 4.54609;

export function pencePerLitre(pounds: number, litres: number) {
  if (!litres) return 0;
  return (pounds / litres) * 100;
}

export function mpgUk(miles: number, litres: number) {
  if (!litres || miles <= 0) return 0;
  return (miles / litres) * LITRES_PER_UK_GALLON;
}

export function formatMpg(n: number) {
  return `${n.toFixed(1)} mpg`;
}

export function formatPpl(ppl: number) {
  return `${ppl.toFixed(1)}p`;
}

export function formatGbp(n: number) {
  return n.toLocaleString("en-GB", { style: "currency", currency: "GBP" });
}

export function fullTankGbp(ppl: number, tankLitres: number) {
  if (!ppl || !tankLitres) return 0;
  return (ppl * tankLitres) / 100;
}

export function formatDrive(mins: number) {
  const m = Math.max(1, Math.round(mins));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem ? `${h} hr ${rem} min` : `${h} hr`;
}

export function estimateDriveMins(miles: number) {
  return Math.max(1, Math.round((miles / 16) * 60));
}

export function priceBand(p: number, cheapCut: number, dearCut: number): "cheap" | "mid" | "dear" {
  if (p <= cheapCut) return "cheap";
  if (p >= dearCut) return "dear";
  return "mid";
}

export function priceCuts(prices: number[]) {
  const sorted = [...prices].sort((a, b) => a - b);
  const n = sorted.length;
  return {
    cheapCut: sorted[Math.floor(n / 3)] ?? 0,
    dearCut: sorted[Math.floor((n * 2) / 3)] ?? 999,
  };
}

export function recomputeFills(fills: Fill[]): Fill[] {
  const groups = new Map<string, Fill[]>();
  for (const f of fills) {
    const list = groups.get(f.carId) ?? [];
    list.push(f);
    groups.set(f.carId, list);
  }
  const out: Fill[] = [];
  for (const list of groups.values()) {
    const sorted = [...list].sort((a, b) => a.odometer - b.odometer || a.date.localeCompare(b.date));
    let prev: Fill | undefined;
    for (const f of sorted) {
      const miles = prev && f.odometer > prev.odometer ? f.odometer - prev.odometer : undefined;
      const mpg = miles && f.litres ? mpgUk(miles, f.litres) : undefined;
      out.push({ ...f, ppl: pencePerLitre(f.pounds, f.litres), miles, mpg });
      prev = f;
    }
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

export type LatLon = { lat: number; lon: number };

export function milesBetween(a: LatLon, b: LatLon) {
  const R = 3958.8;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

export function milesToPath(p: LatLon, line: LatLon[]) {
  if (!line.length) return Infinity;
  let best = milesBetween(p, line[0]);
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1];
    const b = line[i];
    const dx = b.lon - a.lon;
    const dy = b.lat - a.lat;
    const len2 = dx * dx + dy * dy;
    const t = len2 ? Math.max(0, Math.min(1, ((p.lon - a.lon) * dx + (p.lat - a.lat) * dy) / len2)) : 0;
    const d = milesBetween(p, { lat: a.lat + t * dy, lon: a.lon + t * dx });
    if (d < best) best = d;
  }
  return best;
}

export function pathMiles(line: LatLon[]) {
  let n = 0;
  for (let i = 1; i < line.length; i++) n += milesBetween(line[i - 1], line[i]);
  return n;
}

export function sampleLine(line: LatLon[], count: number) {
  if (line.length <= 2) return line.slice();
  const dist = [0];
  for (let i = 1; i < line.length; i++) dist.push(dist[i - 1] + milesBetween(line[i - 1], line[i]));
  const total = dist[dist.length - 1];
  if (total <= 0) return [line[0], line[line.length - 1]];
  const n = Math.max(2, Math.round(count));
  const out: LatLon[] = [];
  let j = 0;
  for (let k = 0; k < n; k++) {
    const target = (total * k) / (n - 1);
    while (j < dist.length - 1 && dist[j + 1] < target) j++;
    out.push(line[j]);
  }
  out[0] = line[0];
  out[n - 1] = line[line.length - 1];
  return out;
}

export function downsampleLine(line: LatLon[], max = 280): LatLon[] {
  if (line.length <= max) return line;
  return sampleLine(line, max);
}

export function statsFor(fills: Fill[], carId?: string) {
  const mine = carId ? fills.filter((f) => f.carId === carId) : fills;
  const avgPpl = mine.length ? mine.reduce((a, f) => a + f.ppl, 0) / mine.length : 0;
  const mpgs = mine.map((f) => f.mpg).filter((n): n is number => !!n);
  const avgMpg = mpgs.length ? mpgs.reduce((a, n) => a + n, 0) / mpgs.length : 0;
  const spend = mine.reduce((a, f) => a + f.pounds, 0);
  const miles = mine.reduce((a, f) => a + (f.miles ?? 0), 0);
  const pencePerMile = miles ? (spend / miles) * 100 : 0;
  return { mine, avgPpl, avgMpg, spend, miles, pencePerMile, last: mine[0], count: mine.length };
}
