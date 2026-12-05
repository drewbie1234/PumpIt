import { useEffect, useMemo, useRef, useState } from "react";
import { Crosshair, Loader2, MapPin, Maximize2, Minimize2, Navigation, Search, Share2, X } from "lucide-react";
import { brandSite, shareStationText, stationTileUrl } from "@/lib/pump/brands";
import { driveTimes, searchStations } from "@/lib/pump/api";
import { fetchGeocode, fetchRoute, fetchStationsAlong, type PlaceHit } from "@/lib/pump/client";
import { usePump } from "@/lib/pump/store";
import type { FuelType, Station } from "@/lib/pump/types";
import { FUEL_OPTIONS } from "@/lib/pump/types";
import { downsampleLine, estimateDriveMins, formatDrive, formatGbp, formatPpl, fullTankGbp, milesBetween, priceBand, priceCuts } from "@/lib/utils";
import { Segmented } from "./segmented";
import { StationMap } from "./station-map";

const LONDON = { lat: 51.5074, lon: -0.1278 };
const RANGES = [2, 5, 10, 15, 25] as const;
const RANGE_OPTIONS = RANGES.map((m) => ({ value: m, label: String(m) }));
const OFF_MILES = [0.5, 1, 2, 3] as const;
const OFF_OPTIONS = OFF_MILES.map((m) => ({ value: m, label: m === 0.5 ? "½" : String(m) }));

function placeTitle(label: string) {
  return label.split(",")[0]?.trim() || label;
}

function googleMapsUrl(
  s: Station,
  via?: { start: { lat: number; lon: number }; end: { lat: number; lon: number } },
) {
  if (via) {
    return `https://www.google.com/maps/dir/?api=1&origin=${via.start.lat},${via.start.lon}&destination=${via.end.lat},${via.end.lon}&waypoints=${s.lat},${s.lon}&travelmode=driving`;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lon}&travelmode=driving`;
}

function appleMapsUrl(s: Station) {
  const q = encodeURIComponent(`${s.brand || s.name} ${s.postcode}`.trim());
  return `https://maps.apple.com/?daddr=${s.lat},${s.lon}&q=${q}`;
}

export function MapTab() {
  const prefillStation = usePump((s) => s.prefillStation);
  const cars = usePump((s) => s.cars);
  const draftCarId = usePump((s) => s.draft.carId);
  const theme = usePump((s) => s.theme);
  const darkMap = usePump((s) => s.darkMap);
  const priceRefresh = usePump((s) => s.priceRefresh);
  const fuel = usePump((s) => s.mapFuel);
  const setFuel = usePump((s) => s.setMapFuel);
  const [radius, setRadius] = useState<(typeof RANGES)[number]>(5);
  const [query, setQuery] = useState("");
  const [fromQuery, setFromQuery] = useState("");
  const [toQuery, setToQuery] = useState("");
  const [focus, setFocus] = useState<"near" | "from" | "to">("near");
  const [center, setCenter] = useState(LONDON);
  const [label, setLabel] = useState("Finding you");
  const [ready, setReady] = useState(false);
  const [start, setStart] = useState<{ lat: number; lon: number; label: string } | null>(null);
  const [stations, setStations] = useState<Station[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<Station | null>(null);
  const [driveMins, setDriveMins] = useState<Record<string, number>>({});
  const [sort, setSort] = useState<"cheap" | "quick">("cheap");
  const [full, setFull] = useState(false);
  const [located, setLocated] = useState(false);
  const [anchor, setAnchor] = useState<"gps" | "search" | null>(null);
  const [snap, setSnap] = useState(0);
  const [mode, setMode] = useState<"near" | "route">("near");
  const [dest, setDest] = useState<{ lat: number; lon: number; label: string } | null>(null);
  const [route, setRoute] = useState<Array<{ lat: number; lon: number }>>([]);
  const [offMiles, setOffMiles] = useState<Record<string, number>>({});
  const [routeMiles, setRouteMiles] = useState(0);
  const [maxOff, setMaxOff] = useState<(typeof OFF_MILES)[number]>(1);
  const [routeMinutes, setRouteMinutes] = useState(0);
  const [destMins, setDestMins] = useState<Record<string, number>>({});
  const [hits, setHits] = useState<PlaceHit[]>([]);
  const [looking, setLooking] = useState(false);
  const [locating, setLocating] = useState(false);
  const skipLive = useRef(false);
  const lastGps = useRef<{ lat: number; lon: number } | null>(null);
  const gpsOn = useRef(false);
  const typeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typeAbort = useRef<AbortController | null>(null);

  async function load(lat: number, lon: number, f: FuelType, miles: number) {
    setLoading(true);
    try {
      const res = await searchStations({ data: { lat, lon, radius: miles, fuel: f } });
      setStations(res.stations);
      setDriveMins({});
      const routed = await driveTimes({
        data: {
          lat,
          lon,
          points: res.stations.map((s) => ({ id: s.id, lat: s.lat, lon: s.lon })),
        },
      });
      setDriveMins(routed.minutes);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load prices.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let live = true;
    function done(lat: number, lon: number, place: string, q: string, here: boolean) {
      if (!live) return;
      setCenter({ lat, lon });
      setLabel(place);
      setQuery(q);
      setLocated(here);
      setReady(true);
    }
    if (!navigator.geolocation) {
      setReady(true);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const here = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        lastGps.current = here;
        gpsOn.current = true;
        done(here.lat, here.lon, "Near you", "GPS", true);
        setStart({ ...here, label: "GPS" });
        setFromQuery("GPS");
        setQuery("GPS");
        setAnchor("gps");
      },
      () => {
        if (live) setError("Location off — search a start address or tap GPS.");
        if (live) {
          setReady(true);
        }
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 },
    );
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (!ready || mode !== "near") return;
    if (!anchor) {
      setStations([]);
      setDriveMins({});
      setLoading(false);
      return;
    }
    void load(center.lat, center.lon, fuel, radius);
  }, [ready, center.lat, center.lon, fuel, radius, priceRefresh, mode, anchor]);

  async function loadRoute(from: { lat: number; lon: number }, to: { lat: number; lon: number }, f: FuelType) {
    setLoading(true);
    setError(null);
    try {
      const plotted = await fetchRoute(from, to);
      setRoute(downsampleLine(plotted.line, 280));
      setRouteMiles(plotted.miles);
      setRouteMinutes(plotted.minutes);
      const along = await fetchStationsAlong(plotted.line, f);
      setStations(along.stations);
      setOffMiles(along.offMiles);
      const pts = along.stations.map((s) => ({ id: s.id, lat: s.lat, lon: s.lon }));
      setDriveMins({});
      setDestMins({});
      const [fromHere, toEnd] = await Promise.all([
        driveTimes({ data: { lat: from.lat, lon: from.lon, points: pts } }),
        driveTimes({ data: { lat: to.lat, lon: to.lon, points: pts } }),
      ]);
      setDriveMins(fromHere.minutes);
      setDestMins(toEnd.minutes);
      setSnap((n) => n + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load that route.");
      setStations([]);
      setRoute([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!ready || mode !== "route") return;
    if (!start || !dest) {
      setStations([]);
      setRoute([]);
      setRouteMiles(0);
      return;
    }
    void loadRoute(start, dest, fuel);
  }, [ready, mode, start, dest, fuel, priceRefresh]);

  function hideHits() {
    typeAbort.current?.abort();
    if (typeTimer.current) clearTimeout(typeTimer.current);
    setHits([]);
    setLooking(false);
  }

  function dropGps() {
    gpsOn.current = false;
    setLocated(false);
    setAnchor((a) => (a === "gps" ? null : a));
    setStart((s) => (s?.label === "GPS" ? null : s));
    setQuery((q) => (q === "GPS" ? "" : q));
    setFromQuery((q) => (q === "GPS" ? "" : q));
    setStations([]);
    setRoute([]);
    setRouteMiles(0);
    setPicked(null);
    setHits([]);
  }

  function onTyped(text: string, field: "near" | "from" | "to") {
    skipLive.current = false;
    setFocus(field);
    if (located && text !== "GPS" && field !== "to") dropGps();
    if (field === "from") {
      setFromQuery(text);
      if (text !== "GPS") setStart(null);
    } else if (field === "to") {
      setToQuery(text);
    } else {
      setQuery(text);
    }
    typeAbort.current?.abort();
    if (typeTimer.current) clearTimeout(typeTimer.current);
    const q = text.trim();
    if (q.length < 3 || q === "GPS") {
      setHits([]);
      setLooking(false);
      return;
    }
    typeTimer.current = setTimeout(() => {
      const ac = new AbortController();
      typeAbort.current = ac;
      setLooking(true);
      void fetchGeocode(q, ac.signal, start ?? center)
        .then((found) => {
          if (!ac.signal.aborted) setHits(found);
        })
        .catch(() => {
          if (!ac.signal.aborted) setHits([]);
        })
        .finally(() => {
          if (!ac.signal.aborted) setLooking(false);
        });
    }, 400);
  }

  async function searchPlace(e?: React.FormEvent) {
    e?.preventDefault();
    const q = (mode === "route" ? (focus === "from" ? fromQuery : toQuery) : query).trim();
    if (q.length < 2 || q === "GPS") return;
    skipLive.current = false;
    setLooking(true);
    try {
      const found = await fetchGeocode(q, undefined, start ?? center);
      setError(null);
      if (found.length === 1) pickPlace(found[0]);
      else if (found.length) setHits(found);
      else setError("No UK match for that search.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed.");
    } finally {
      setLooking(false);
    }
  }

  function pickPlace(hit: PlaceHit) {
    skipLive.current = true;
    hideHits();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const title = placeTitle(hit.label);
    const place = { lat: hit.lat, lon: hit.lon, label: title };
    if (mode === "route") {
      if (focus === "from") {
        setStart(place);
        setFromQuery(title);
        setLocated(false);
      } else {
        setDest(place);
        setToQuery(title);
      }
      setError(null);
      return;
    }
    setQuery(title);
    setCenter({ lat: hit.lat, lon: hit.lon });
    setLabel(title);
    setLocated(false);
    setAnchor("search");
    setSnap((n) => n + 1);
  }

  function applyGps(here: { lat: number; lon: number }) {
    lastGps.current = here;
    gpsOn.current = true;
    skipLive.current = true;
    setCenter(here);
    setLabel("Near you");
    setQuery("GPS");
    setHits([]);
    setLocated(true);
    setAnchor("gps");
    setStart({ ...here, label: "GPS" });
    setFromQuery("GPS");
    setSnap((n) => n + 1);
  }

  function useHere() {
    if (!navigator.geolocation) return;
    if (lastGps.current) {
      applyGps(lastGps.current);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (!gpsOn.current) return;
          applyGps({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        },
        () => {},
        { enableHighAccuracy: false, timeout: 4000, maximumAge: 15000 },
      );
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        applyGps({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        setLocating(false);
      },
      () => {
        setLocating(false);
        setError("Location blocked — search a start address instead.");
      },
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 60000 },
    );
  }

  function onGpsPress() {
    if (located) {
      skipLive.current = true;
      dropGps();
      return;
    }
    useHere();
  }

  const ranked = useMemo(() => {
    const withPrice = stations.filter((s) => {
      if (typeof s.prices[fuel] !== "number") return false;
      if (mode === "route" && (offMiles[s.id] ?? 99) > maxOff) return false;
      return true;
    });
    if (sort === "quick") {
      return [...withPrice].sort((a, b) => {
        if (mode === "route") {
          const oa = offMiles[a.id] ?? 99;
          const ob = offMiles[b.id] ?? 99;
          if (oa !== ob) return oa - ob;
        }
        return minsFor(a) - minsFor(b);
      });
    }
    return [...withPrice].sort((a, b) => (a.prices[fuel] ?? 999) - (b.prices[fuel] ?? 999));
  }, [stations, fuel, sort, driveMins, mode, offMiles, maxOff]);

  const cuts = useMemo(
    () => priceCuts(ranked.map((s) => s.prices[fuel] ?? 0)),
    [ranked, fuel],
  );

  function minsFor(s: Station) {
    return driveMins[s.id] ?? estimateDriveMins(s.distance);
  }

  function extraFor(s: Station) {
    if (!dest || routeMinutes <= 0) return 0;
    const toS = minsFor(s);
    const toD = destMins[s.id] ?? estimateDriveMins(milesBetween(s, dest));
    return Math.max(0, Math.round(toS + toD - routeMinutes));
  }

  const via = start && dest ? { start, end: dest } : undefined;
  const mapLat = mode === "route" ? (start?.lat ?? dest?.lat ?? center.lat) : center.lat;
  const mapLon = mode === "route" ? (start?.lon ?? dest?.lon ?? center.lon) : center.lon;

  const car = cars.find((c) => c.id === draftCarId) ?? cars[0];
  const tank = car?.tankLitres;
  const cheapestPpl = ranked.reduce((min, s) => {
    const p = s.prices[fuel] ?? 999;
    return p < min ? p : min;
  }, 999);
  const cheapestFull = tank && cheapestPpl < 900 ? fullTankGbp(cheapestPpl, tank) : 0;
  const farthest = ranked.reduce((m, s) => (s.distance > m ? s.distance : m), 0.1);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="pump-scroll min-h-0 flex-1">
      <div className="relative z-10 border-b border-border bg-bg px-3 pb-2 pt-1">
        <form onSubmit={searchPlace} className="relative">
          <div className="flex h-10 gap-1.5">
            {mode === "route" ? (
              <>
                <div className="flex h-10 min-w-0 flex-1 items-center rounded-md border border-border bg-raised focus-within:border-primary">
                  <span className="w-3.5 shrink-0 text-center text-[11px] font-extrabold text-muted">A</span>
                  <input
                    value={fromQuery}
                    onFocus={() => {
                      hideHits();
                      setFocus("from");
                    }}
                    onChange={(e) => onTyped(e.target.value, "from")}
                    placeholder="Start"
                    enterKeyHint="search"
                    className="h-10 min-w-0 flex-1 bg-transparent pr-1.5 text-[15px] text-fg outline-none placeholder:text-muted"
                  />
                </div>
                <div className="flex h-10 min-w-0 flex-1 items-center rounded-md border border-border bg-raised focus-within:border-primary">
                  <span className="w-3.5 shrink-0 text-center text-[11px] font-extrabold text-muted">B</span>
                  <input
                    value={toQuery}
                    onFocus={() => {
                      hideHits();
                      setFocus("to");
                    }}
                    onChange={(e) => onTyped(e.target.value, "to")}
                    placeholder="To"
                    enterKeyHint="search"
                    className="h-10 min-w-0 flex-1 bg-transparent pr-1.5 text-[15px] text-fg outline-none placeholder:text-muted"
                  />
                  <button type="submit" className="inline-flex size-9 shrink-0 items-center justify-center text-primary" aria-label="Search">
                    <Search className={`size-4 ${looking ? "opacity-40" : ""}`} />
                  </button>
                </div>
              </>
            ) : (
              <div className="flex h-10 min-w-0 flex-1 items-center rounded-md border border-border bg-raised focus-within:border-primary">
                <input
                  value={query}
                  onFocus={() => {
                    hideHits();
                    setFocus("near");
                  }}
                  onChange={(e) => onTyped(e.target.value, "near")}
                  placeholder="Address, town or postcode"
                  enterKeyHint="search"
                  className="h-10 min-w-0 flex-1 bg-transparent px-3 text-base text-fg outline-none placeholder:text-muted"
                />
                <button type="submit" className="inline-flex size-10 shrink-0 items-center justify-center text-primary" aria-label="Search">
                  <Search className={`size-4 ${looking ? "opacity-40" : ""}`} />
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={onGpsPress}
              className={`inline-flex size-10 shrink-0 items-center justify-center rounded-md border bg-raised ${located ? "border-primary text-primary" : "border-border text-muted"}`}
              aria-label={located ? "Turn GPS off" : "Use my location"}
            >
              {locating ? <Loader2 className="size-4 animate-spin" /> : <Navigation className={`size-4 ${located ? "fill-current text-primary" : "text-muted"}`} />}
            </button>
          </div>
          {hits.length > 0 ? (
            <ul className="absolute left-5 right-0 top-full z-30 mt-1 overflow-hidden rounded-md border border-border bg-surface shadow-lg">
              {hits.map((h) => (
                <li key={`${h.lat},${h.lon},${h.label}`}>
                  <button
                    type="button"
                    onClick={() => pickPlace(h)}
                    className="block w-full border-b border-border px-3 py-2.5 text-left last:border-b-0"
                  >
                    <span className="block truncate text-sm font-medium text-fg">{h.label}</span>
                    {h.sub ? (
                      <span className="mt-0.5 block line-clamp-2 text-[11px] text-muted">{h.sub}</span>
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </form>

        <div className="mt-2 space-y-1.5">
          <Segmented
            compact
            label="Find"
            value={mode}
            options={[
              { value: "near" as const, label: "Nearby" },
              { value: "route" as const, label: "Route" },
            ]}
            onChange={(v) => {
              setMode(v);
              setStations([]);
              setRoute([]);
              setDest(null);
              setOffMiles({});
              setPicked(null);
              setError(null);
              setHits([]);
              setToQuery("");
              setFocus(v === "route" ? (start ? "to" : "from") : "near");
              if (v === "route" && located) {
                setStart({ lat: center.lat, lon: center.lon, label: "GPS" });
                setFromQuery("GPS");
              }
            }}
          />
          <Segmented compact label="Fuel" value={fuel} options={FUEL_OPTIONS} onChange={setFuel} />
          {mode === "near" ? (
            <Segmented compact label={"Range\n(mi)"} value={radius} options={RANGE_OPTIONS} onChange={setRadius} />
          ) : (
            <Segmented compact label={"Range\n(mi)"} value={maxOff} options={OFF_OPTIONS} onChange={setMaxOff} />
          )}
        </div>
      </div>

      <div className={`relative z-0 w-full isolate overflow-hidden ${full ? "h-[min(70vh,28rem)]" : "h-52"}`}>
        <StationMap
          lat={mapLat}
          lon={mapLon}
          stations={ranked}
          fuel={fuel}
          driveMins={driveMins}
          topLabel={sort === "quick" ? "Quickest" : "Cheapest"}
          theme={theme}
          darkMap={darkMap}
          showYou={mode === "route" ? start?.label === "GPS" : located}
          snap={snap}
          fitMiles={mode === "near" ? radius : null}
          route={route}
          dest={dest}
          origin={mode === "route" ? start : null}
          focusId={picked?.id ?? null}
          onSelect={setPicked}
        />
        {(loading || locating) && (
          <div className="pointer-events-none absolute bottom-2 left-2 right-14 z-10 flex items-center gap-2 rounded-full bg-surface/95 px-3 py-2 text-xs font-semibold text-fg">
            <Loader2 className="size-3.5 animate-spin text-primary" />
            {locating ? "Getting location…" : "Searching prices…"}
          </div>
        )}
        <p className="pointer-events-none absolute left-2 top-2 z-10 rounded-full bg-bg/80 px-2 py-1 text-xs text-fg">
          {mode === "route"
            ? !start
              ? "Set a start"
              : dest
                ? `${routeMiles ? `${Math.round(routeMiles)} mi · ` : ""}1 = cheapest on route`
                : "Set a destination"
            : !ready
              ? "Finding you…"
              : `1 = ${sort === "quick" ? "quickest" : "cheapest"}`}
        </p>
        <button
          type="button"
          onClick={() => setSnap((n) => n + 1)}
          className="absolute right-2 top-14 z-10 inline-flex size-10 items-center justify-center rounded-xl bg-surface text-primary"
          aria-label={mode === "route" ? "Fit whole route" : "Centre on search"}
        >
          <Crosshair className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => setFull((v) => !v)}
          className="absolute right-2 top-2 z-10 inline-flex size-10 items-center justify-center rounded-xl bg-surface text-primary"
          aria-label={full ? "Exit full screen" : "Full screen map"}
        >
          {full ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
        </button>
      </div>

      {error && (
        <p className="relative z-10 shrink-0 bg-bg px-3 py-2 text-sm text-dear">{error}</p>
      )}

      <div className="relative z-10 shrink-0 bg-bg px-3 pt-2">
        <Segmented
          compact
          label="Show first"
          value={sort}
          options={[
            { value: "cheap" as const, label: "Cheapest" },
            { value: "quick" as const, label: mode === "route" ? "Least off" : "Quickest" },
          ]}
          onChange={setSort}
        />
        {mode === "route" ? (
          <p className="mt-1.5 text-xs text-muted">
            {start && dest
              ? `${start.label} → ${dest.label} · max ${maxOff} mi off the road`
              : start
                ? "Now search a destination (B)"
                : "Set a start (A) — tap GPS or search an address"}
          </p>
        ) : tank ? (
          <p className="mt-1.5 text-xs text-muted">
            {tank} L tank
            {cheapestFull ? ` · cheapest fill ${formatGbp(cheapestFull)}` : ""}
          </p>
        ) : (
          <p className="mt-1.5 text-xs text-muted">Set tank size on Cars to see a full fill £</p>
        )}
      </div>

      <ul className="relative z-10 bg-bg px-3 py-1 pb-4">
        {(loading || locating) && ranked.length > 0 ? (
          <li className="flex items-center gap-2 px-3 py-2 text-xs text-muted">
            <Loader2 className="size-3.5 animate-spin text-primary" />
            Updating prices…
          </li>
        ) : null}
        {ranked.map((s, i) => {
          const p = s.prices[fuel] ?? 0;
          const active = picked?.id === s.id;
          const band = priceBand(p, cuts.cheapCut, cuts.dearCut);
          const priceClass =
            band === "cheap" ? "text-cheap" : band === "dear" ? "text-dear" : "text-primary";
          const distPct = Math.min(100, Math.max(10, (s.distance / farthest) * 100));
          return (
            <li key={s.id} className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPicked(s)}
                className={`grid min-h-12 min-w-0 flex-1 grid-cols-[2rem_minmax(0,1fr)_4.75rem] items-center gap-x-2 rounded-md px-1 py-2 text-left ${
                  active ? "bg-raised" : ""
                }`}
              >
                <span className="text-center font-display text-base tabular-nums text-muted">
                  {i + 1}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium leading-tight">
                    {s.brand || s.name}
                  </span>
                  <span className="mt-0.5 block text-xs tabular-nums text-muted">
                    {mode === "route"
                      ? `${(offMiles[s.id] ?? 0).toFixed(1)} mi off${routeMinutes ? ` · +${extraFor(s)} min` : ""}`
                      : `${s.distance.toFixed(1)} mi`}
                  </span>
                  <span className="mt-1 block h-0.5 w-full overflow-hidden rounded-full bg-border">
                    <span
                      className="block h-full rounded-full bg-muted/70"
                      style={{ width: `${distPct}%` }}
                    />
                  </span>
                </span>
                <span className="text-right">
                  <span className={`block font-display text-lg tabular-nums leading-none ${priceClass}`}>
                    {formatPpl(p)}
                  </span>
                  <span className="mt-0.5 block text-xs tabular-nums leading-tight text-muted">
                    {mode === "route" && routeMinutes
                      ? `+${extraFor(s)} min`
                      : formatDrive(minsFor(s))}
                    {tank ? ` · ${formatGbp(fullTankGbp(p, tank))}` : ""}
                  </span>
                </span>
              </button>
              <a
                href={googleMapsUrl(s, mode === "route" ? via : undefined)}
                target="_blank"
                rel="noreferrer"
                aria-label={`Open ${s.brand || s.name} in Google Maps, about ${formatDrive(minsFor(s))}`}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-primary"
              >
                <MapPin className="size-5" />
              </a>
            </li>
          );
        })}
        {(loading || locating) && ranked.length === 0 && (
          <>
            {[0, 1, 2].map((i) => (
              <li key={i} className="flex items-center gap-2 px-2 py-3 opacity-40">
                <span className="h-3 w-5 rounded bg-border" />
                <span className="flex-1 space-y-2">
                  <span className="block h-3 w-2/5 rounded bg-border" />
                  <span className="block h-2 w-1/4 rounded bg-border" />
                </span>
                <span className="h-4 w-12 rounded bg-border" />
              </li>
            ))}
          </>
        )}
        {!loading && !locating && ranked.length === 0 && (
          <li className="px-2 py-8 text-center text-sm text-muted">
            {mode === "route"
              ? !start
                ? "Set a start (A) with GPS or an address."
                : dest
                  ? `No priced pumps within ${maxOff} mi of that road. Try a wider radius.`
                  : "Set a destination (B) to see cheap pumps on the way."
              : "No live prices in this range. Try a wider radius."}
          </li>
        )}
      </ul>
      </div>

      {picked && (
        <div className="relative z-10 shrink-0 border-t border-border bg-surface px-3 py-2.5">
          <div className="flex items-start gap-2.5">
            <div className="relative size-[4.5rem] shrink-0 overflow-hidden rounded-lg bg-raised">
              <img
                src={stationTileUrl(picked.lat, picked.lon, theme === "dark")}
                alt=""
                className="size-full object-cover"
              />
              <span className="absolute left-1 top-1 rounded bg-bg/90 px-1 text-[10px] font-bold">
                #{ranked.findIndex((x) => x.id === picked.id) + 1}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{picked.brand || picked.name}</p>
              <p className="truncate text-xs text-muted">{picked.postcode || picked.address}</p>
              <p className="mt-1 text-xs tabular-nums text-fg">
                {picked.prices[fuel] ? formatPpl(picked.prices[fuel]!) : "—"} · {formatDrive(minsFor(picked))}
                {mode === "route" && routeMinutes ? ` · +${extraFor(picked)} min` : ""} ·{" "}
                {picked.distance.toFixed(1)} mi
                {tank && picked.prices[fuel] ? ` · ${formatGbp(fullTankGbp(picked.prices[fuel]!, tank))}` : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPicked(null)}
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-md text-muted"
              aria-label="Close"
            >
              <X className="size-4" />
            </button>
          </div>
          <div className="mt-2 grid grid-cols-4 gap-2">
            <a
              href={googleMapsUrl(picked, mode === "route" ? via : undefined)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 items-center justify-center rounded-md border border-border text-sm font-medium"
            >
              {mode === "route" ? "Via" : "Go"}
            </a>
            <a
              href={brandSite(picked)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 items-center justify-center rounded-md border border-border text-sm font-medium"
            >
              Site
            </a>
            <button
              type="button"
              onClick={async () => {
                const p = picked.prices[fuel];
                const text = shareStationText({
                  name: picked.brand || picked.name,
                  ppl: p,
                  miles: picked.distance,
                  mins: minsFor(picked),
                  tankGbp: tank && p ? fullTankGbp(p, tank) : undefined,
                  url: googleMapsUrl(picked, mode === "route" ? via : undefined),
                });
                try {
                  if (navigator.share) await navigator.share({ title: picked.brand || picked.name, text });
                  else await navigator.clipboard.writeText(text);
                } catch {
                  /* dismissed */
                }
              }}
              className="inline-flex h-11 items-center justify-center gap-1 rounded-md border border-border text-sm font-medium"
            >
              <Share2 className="size-3.5" /> Share
            </button>
            <button
              type="button"
              onClick={() => prefillStation(picked.brand || picked.name, picked.prices[fuel])}
              className="h-11 rounded-md bg-primary text-sm font-semibold text-primary-fg"
            >
              Log
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
