import { useEffect, useRef, useState } from "react";
import type { FuelType, Station } from "@/lib/pump/types";
import { estimateDriveMins, formatDrive, priceBand, priceCuts } from "@/lib/utils";
import "leaflet/dist/leaflet.css";

type Props = {
  lat: number;
  lon: number;
  stations: Station[];
  fuel: FuelType;
  driveMins: Record<string, number>;
  topLabel: string;
  theme: "light" | "dark";
  darkMap?: boolean;
  showYou?: boolean;
  snap?: number;
  fitMiles?: number | null;
  route?: Array<{ lat: number; lon: number }>;
  dest?: { lat: number; lon: number } | null;
  origin?: { lat: number; lon: number } | null;
  focusId?: string | null;
  onSelect: (s: Station) => void;
};

const TILE = {
  dark: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
    attr: "&copy; Esri &copy; OpenStreetMap",
  },
  light: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
    attr: "&copy; Esri &copy; OpenStreetMap",
  },
};

export function StationMap({
  lat,
  lon,
  stations,
  fuel,
  driveMins,
  topLabel,
  darkMap = false,
  showYou = false,
  snap = 0,
  fitMiles = null,
  route = [],
  dest = null,
  origin = null,
  focusId = null,
  onSelect,
}: Props) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const tilesRef = useRef<import("leaflet").TileLayer | null>(null);
  const markersRef = useRef<import("leaflet").LayerGroup | null>(null);
  const youRef = useRef<import("leaflet").Marker | null>(null);
  const routeRef = useRef<import("leaflet").Polyline | null>(null);
  const destRef = useRef<import("leaflet").Marker | null>(null);
  const originRef = useRef<import("leaflet").Marker | null>(null);
  const lastSnap = useRef(-1);
  const lastFocus = useRef<string | null>(null);
  const LRef = useRef<typeof import("leaflet") | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let ro: ResizeObserver | undefined;
    (async () => {
      const L = await import("leaflet");
      if (cancelled || !el.current) return;
      LRef.current = L;
      const map = L.map(el.current, { zoomControl: false, attributionControl: true }).setView(
        [lat, lon],
        12,
      );
      mapRef.current = map;
      L.control.zoom({ position: "bottomright" }).addTo(map);
      markersRef.current = L.layerGroup().addTo(map);
      const paint = () => map.invalidateSize();
      requestAnimationFrame(paint);
      setTimeout(paint, 250);
      ro = new ResizeObserver(paint);
      ro.observe(el.current);
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
      ro?.disconnect();
      mapRef.current?.remove();
      mapRef.current = null;
      tilesRef.current = null;
      markersRef.current = null;
      youRef.current = null;
      routeRef.current = null;
      destRef.current = null;
      originRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const L = LRef.current;
    if (!ready || !map || !L) return;
    youRef.current?.remove();
    destRef.current?.remove();
    originRef.current?.remove();
    youRef.current = destRef.current = originRef.current = null;
    if (route.length > 1) {
      const latlngs = route.map((p) => [p.lat, p.lon] as [number, number]);
      if (routeRef.current) {
        routeRef.current.setLatLngs(latlngs);
      } else {
        routeRef.current = L.polyline(latlngs, {
          color: "#e2b441",
          weight: 5,
          opacity: 1,
          lineJoin: "round",
          interactive: false,
        }).addTo(map);
      }
      if (lastSnap.current !== snap) {
        map.fitBounds(routeRef.current.getBounds(), { padding: [28, 28], maxZoom: 13, animate: false });
        lastSnap.current = snap;
      }
    } else {
      routeRef.current?.remove();
      routeRef.current = null;
      if (lastSnap.current !== snap) {
        if (fitMiles) {
          const dLat = fitMiles / 69;
          const dLon = fitMiles / (69 * Math.max(0.25, Math.cos((lat * Math.PI) / 180)));
          map.fitBounds(
            [
              [lat - dLat, lon - dLon],
              [lat + dLat, lon + dLon],
            ],
            { padding: [24, 24], maxZoom: 15, animate: false },
          );
        } else {
          map.setView([lat, lon], showYou ? 14 : 12, { animate: false });
        }
        lastSnap.current = snap;
      }
    }
    if (showYou && !origin) {
      youRef.current = L.marker([lat, lon], {
        icon: L.divIcon({
          className: "pump-pin-wrap",
          html: `<div class="pump-pin pump-pin-you"></div>`,
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        }),
        zIndexOffset: 4000,
        keyboard: false,
        interactive: false,
      }).addTo(map);
    }
    if (origin) {
      originRef.current = L.marker([origin.lat, origin.lon], {
        icon: L.divIcon({
          className: "pump-pin-wrap",
          html: `<div class="pump-pin pump-pin-dest">A</div>`,
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        }),
        zIndexOffset: 3500,
        keyboard: false,
        interactive: false,
      }).addTo(map);
    }
    if (dest) {
      destRef.current = L.marker([dest.lat, dest.lon], {
        icon: L.divIcon({
          className: "pump-pin-wrap",
          html: `<div class="pump-pin pump-pin-dest">B</div>`,
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        }),
        zIndexOffset: 3500,
        keyboard: false,
        interactive: false,
      }).addTo(map);
    }
  }, [ready, lat, lon, showYou, snap, fitMiles, route, dest, origin]);

  useEffect(() => {
    const map = mapRef.current;
    const L = LRef.current;
    if (!ready || !map || !L) return;
    tilesRef.current?.remove();
    const t = TILE[darkMap ? "dark" : "light"];
    tilesRef.current = L.tileLayer(t.url, { attribution: t.attr, maxZoom: 19 }).addTo(map);
  }, [ready, darkMap]);

  useEffect(() => {
    const map = mapRef.current;
    const L = LRef.current;
    const group = markersRef.current;
    if (!ready || !map || !L || !group) return;
    group.clearLayers();
    const visible = focusId ? stations.filter((s) => s.id === focusId) : stations;
    const cuts = priceCuts(
      stations.map((s) => s.prices[fuel]).filter((p): p is number => typeof p === "number"),
    );
    visible.forEach((s) => {
      const rank = stations.findIndex((x) => x.id === s.id) + 1;
      const isFirst = rank === 1 || !!focusId;
      const p = s.prices[fuel];
      const band = typeof p === "number" ? priceBand(p, cuts.cheapCut, cuts.dearCut) : "mid";
      const tone = band === "mid" ? "" : band;
      const size = isFirst ? 36 : 26;
      const cls = ["pump-pin", tone ? `pump-pin-${tone}` : "", isFirst ? "pump-pin-1" : ""]
        .filter(Boolean)
        .join(" ");
      const mins = driveMins[s.id] ?? estimateDriveMins(s.distance);
      const icon = L.divIcon({
        className: "pump-pin-wrap",
        html: `<div class="${cls}">${rank}</div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      });
      const m = L.marker([s.lat, s.lon], { icon, zIndexOffset: 2000 - rank });
      const label = rank === 1 ? topLabel : `#${rank}`;
      const price = typeof p === "number" ? `${p.toFixed(1)}p` : "";
      m.bindTooltip(`${label} · ${price} · ${formatDrive(mins)} · ${s.brand || s.name}`, {
        direction: "top",
      });
      m.on("click", () => onSelectRef.current(s));
      m.addTo(group);
    });
    lastFocus.current = focusId;
  }, [ready, stations, fuel, driveMins, topLabel, focusId]);

  return <div ref={el} className="h-full w-full min-h-[13rem]" />;
}
