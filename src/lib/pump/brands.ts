import type { Station } from "./types";
import { formatDrive, formatGbp, formatPpl } from "@/lib/utils";

const SITES: [string, string][] = [
  ["tesco", "https://www.tesco.com/store-locator"],
  ["asda", "https://storelocator.asda.com"],
  ["sainsbury", "https://stores.sainsburys.co.uk"],
  ["morrisons", "https://my.morrisons.com/storefinder"],
  ["bp", "https://www.bp.com/en_gb/united-kingdom/home/products-and-services/find-a-bp-station.html"],
  ["shell", "https://find.shell.com/gb/fuel/locations"],
  ["esso", "https://www.esso.co.uk/en-gb/find-station"],
  ["texaco", "https://www.texaco.co.uk"],
  ["jet", "https://www.jetlocal.co.uk"],
  ["valero", "https://www.valero.com"],
  ["moto", "https://moto-way.com"],
  ["applegreen", "https://www.applegreenstores.com"],
];

function keyOf(s: Station) {
  return `${s.brand} ${s.name}`.toLowerCase();
}

export function brandSite(s: Station) {
  const k = keyOf(s);
  const hit = SITES.find(([n]) => k.includes(n));
  if (hit) return hit[1];
  const q = encodeURIComponent(`${s.brand || s.name} ${s.postcode}`.trim());
  return `https://www.google.com/maps/search/?api=1&query=${q}`;
}

export function stationTileUrl(lat: number, lon: number, dark: boolean) {
  const z = 16;
  const x = Math.floor(((lon + 180) / 360) * 2 ** z);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * 2 ** z);
  const style = dark ? "Canvas/World_Dark_Gray_Base" : "World_Street_Map";
  return `https://server.arcgisonline.com/ArcGIS/rest/services/${style}/MapServer/tile/${z}/${y}/${x}`;
}

export function shareStationText(opts: {
  name: string;
  ppl?: number;
  miles: number;
  mins: number;
  tankGbp?: number;
  url: string;
}) {
  const head = opts.ppl ? `${opts.name} · ${formatPpl(opts.ppl)}` : opts.name;
  const mid = [
    `${opts.miles.toFixed(1)} mi`,
    formatDrive(opts.mins),
    opts.tankGbp ? `${formatGbp(opts.tankGbp)} full tank` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  return `${head}\n${mid}\n${opts.url}\n\nCompared nearby pumps on Pump It`;
}
