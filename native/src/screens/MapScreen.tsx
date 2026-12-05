import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Keyboard,
  Linking,
  Modal,
  Pressable,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Location from "expo-location";
import { IconCollapse, IconExpand, IconGlobe, IconMapPin, IconNav, IconSearch, IconShare, IconTarget } from "../components/Icons";
import { LeafletMap } from "../components/LeafletMap";
import { Segmented } from "../components/Segmented";
import { brandLetter, brandSite, brandTint, shareStationText, stationTileUrl } from "../lib/brands";
import { fetchDriveTimes, fetchGeocode, fetchRoute, fetchStations, fetchStationsAlong } from "../lib/client";
import type { PlaceHit } from "../lib/client";
import { usePump } from "../lib/store";
import { FUEL_OPTIONS, type FuelType, type Station } from "../lib/types";
import {
  estimateDriveMins,
  formatDrive,
  formatGbp,
  formatPpl,
  fullTankGbp,
  milesBetween,
  downsampleLine,
  priceBand,
  priceCuts,
} from "../lib/utils";
import type { Palette } from "../theme";

const FALLBACK = { lat: 51.5074, lon: -0.1278 };
const RANGES = [2, 5, 10, 15, 25] as const;
const OFF_MILES = [0.5, 1, 2, 3] as const;

function placeTitle(label: string) {
  return label.split(",")[0]?.trim() || label;
}

type Place = { lat: number; lon: number; label: string };

function mapsUrl(s: Station, via?: { start: { lat: number; lon: number }; end: { lat: number; lon: number } }) {
  if (via) {
    return `https://www.google.com/maps/dir/?api=1&origin=${via.start.lat},${via.start.lon}&destination=${via.end.lat},${via.end.lon}&waypoints=${s.lat},${s.lon}&travelmode=driving`;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lon}&travelmode=driving`;
}

export function MapScreen({ c }: { c: Palette }) {
  const cars = usePump((s) => s.cars);
  const draftCarId = usePump((s) => s.draft.carId);
  const theme = usePump((s) => s.theme);
  const darkMap = usePump((s) => s.darkMap);
  const priceRefresh = usePump((s) => s.priceRefresh);
  const fuel = usePump((s) => s.mapFuel);
  const setFuel = usePump((s) => s.setMapFuel);
  const prefillStation = usePump((s) => s.prefillStation);
  const hydrated = usePump((s) => s.hydrated);
  const askedLocation = usePump((s) => s.askedLocation);
  const setAskedLocation = usePump((s) => s.setAskedLocation);
  const [radius, setRadius] = useState<(typeof RANGES)[number]>(5);
  const [query, setQuery] = useState("");
  const [fromQuery, setFromQuery] = useState("");
  const [toQuery, setToQuery] = useState("");
  const [focus, setFocus] = useState<"near" | "from" | "to">("near");
  const [center, setCenter] = useState(FALLBACK);
  const [located, setLocated] = useState(false);
  const [anchor, setAnchor] = useState<"gps" | "search" | null>(null);
  const [start, setStart] = useState<Place | null>(null);
  const [ready, setReady] = useState(false);
  const [stations, setStations] = useState<Station[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<Station | null>(null);
  const [driveMins, setDriveMins] = useState<Record<string, number>>({});
  const [sort, setSort] = useState<"cheap" | "quick">("cheap");
  const [full, setFull] = useState(false);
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
  const [whyGps, setWhyGps] = useState(false);
  const [locating, setLocating] = useState(false);
  const skipLive = useRef(false);
  const lastGps = useRef<{ lat: number; lon: number } | null>(null);
  const gpsOn = useRef(false);
  const typeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typeAbort = useRef<AbortController | null>(null);

  async function load(lat: number, lon: number, f: FuelType, miles: number) {
    setLoading(true);
    try {
      const res = await fetchStations(lat, lon, miles, f);
      setStations(res.stations);
      setDriveMins({});
      const routed = await fetchDriveTimes(
        lat,
        lon,
        res.stations.map((s) => ({ id: s.id, lat: s.lat, lon: s.lon })),
      );
      setDriveMins(routed.minutes);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load prices.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!hydrated) return;
    let live = true;
    (async () => {
      try {
        const cur = await Location.getForegroundPermissionsAsync();
        if (!live) return;
        if (cur.status === "granted") {
          const last = await Location.getLastKnownPositionAsync();
          if (!live) return;
          if (last) {
            applyGps({ lat: last.coords.latitude, lon: last.coords.longitude });
            void refineGps();
          } else {
            setLocating(true);
            try {
              const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
              if (live) applyGps({ lat: pos.coords.latitude, lon: pos.coords.longitude });
            } catch {
              if (live) setWhyGps(true);
            } finally {
              if (live) setLocating(false);
            }
          }
        } else if (!askedLocation) {
          setWhyGps(true);
        }
      } catch {
        if (live && !askedLocation) setWhyGps(true);
      } finally {
        if (live) setReady(true);
      }
    })();
    return () => {
      live = false;
    };
  }, [hydrated]);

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
        fetchDriveTimes(from.lat, from.lon, pts),
        fetchDriveTimes(to.lat, to.lon, pts),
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

  async function searchPlace() {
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
    Keyboard.dismiss();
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
    setLocated(false);
    setAnchor("search");
    setSnap((n) => n + 1);
    setError(null);
  }

  function applyGps(here: { lat: number; lon: number }) {
    lastGps.current = here;
    gpsOn.current = true;
    skipLive.current = true;
    setCenter(here);
    setLocated(true);
    setAnchor("gps");
    setSnap((n) => n + 1);
    setQuery("GPS");
    setHits([]);
    setStart({ ...here, label: "GPS" });
    setFromQuery("GPS");
    setAskedLocation();
    setWhyGps(false);
    setError(null);
  }

  async function refineGps() {
    try {
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
      if (!gpsOn.current) return;
      const here = { lat: pos.coords.latitude, lon: pos.coords.longitude };
      lastGps.current = here;
      setCenter(here);
      setStart({ ...here, label: "GPS" });
    } catch {
      /* last known is enough */
    }
  }

  async function useHere() {
    setLocating(true);
    try {
      let perm = await Location.getForegroundPermissionsAsync();
      if (perm.status !== "granted") {
        perm = await Location.requestForegroundPermissionsAsync();
      }
      if (perm.status !== "granted") {
        setError("Location blocked — search a start address instead.");
        setAskedLocation();
        setWhyGps(false);
        return;
      }
      if (lastGps.current) {
        applyGps(lastGps.current);
        setLocating(false);
        void refineGps();
        return;
      }
      const last = await Location.getLastKnownPositionAsync();
      if (last) {
        applyGps({ lat: last.coords.latitude, lon: last.coords.longitude });
        setLocating(false);
        void refineGps();
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
      applyGps({ lat: pos.coords.latitude, lon: pos.coords.longitude });
    } catch {
      setError("Could not get location — search a start address.");
    } finally {
      setLocating(false);
    }
  }

  function onGpsPress() {
    if (located) {
      skipLive.current = true;
      dropGps();
      return;
    }
    void useHere();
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
        const da = driveMins[a.id] ?? estimateDriveMins(a.distance);
        const db = driveMins[b.id] ?? estimateDriveMins(b.distance);
        return da - db;
      });
    }
    return [...withPrice].sort((a, b) => (a.prices[fuel] ?? 999) - (b.prices[fuel] ?? 999));
  }, [stations, fuel, sort, driveMins, mode, offMiles, maxOff]);

  const cuts = priceCuts(ranked.map((s) => s.prices[fuel] ?? 0));
  const farthest = ranked.reduce((m, s) => (s.distance > m ? s.distance : m), 0.1);
  const car = cars.find((x) => x.id === draftCarId) ?? cars[0];
  const tank = car?.tankLitres;
  const cheapestPpl = ranked.reduce((min, s) => Math.min(min, s.prices[fuel] ?? 999), 999);
  const cheapestFull = tank && cheapestPpl < 900 ? fullTankGbp(cheapestPpl, tank) : 0;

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

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ paddingHorizontal: 12, paddingTop: 8, gap: 6 }}>
        {whyGps ? (
          <View style={[styles.why, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Text style={{ color: c.fg, fontSize: 14, fontWeight: "600" }}>Find cheap fuel around you</Text>
            <Text style={{ color: c.muted, fontSize: 12, marginTop: 4, lineHeight: 17 }}>
              Pump It uses your location only to show nearby UK prices. It stays on this phone. Search a postcode if you’d rather not.
            </Text>
            <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
              <Pressable
                onPress={() => void useHere()}
                style={[styles.whyBtn, { backgroundColor: c.primary }]}
              >
                <Text style={{ color: "#1a1406", fontWeight: "700", fontSize: 13 }}>Use location</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setAskedLocation();
                  setWhyGps(false);
                }}
                style={[styles.whyBtn, { backgroundColor: c.raised, borderWidth: 1, borderColor: c.border }]}
              >
                <Text style={{ color: c.fg, fontWeight: "600", fontSize: 13 }}>Search instead</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
        <View style={{ zIndex: 20, gap: 6 }}>
          <View style={styles.searchSlot}>
            {mode === "route" ? (
              <>
                <View style={[styles.searchBox, { backgroundColor: c.raised, borderColor: c.border, flex: 1 }]}>
                  <Text style={[styles.leg, { color: c.muted }]}>A</Text>
                  <TextInput
                    value={fromQuery}
                    onFocus={() => {
                      hideHits();
                      setFocus("from");
                    }}
                    onChangeText={(t) => onTyped(t, "from")}
                    onSubmitEditing={() => {
                      setFocus("from");
                      void searchPlace();
                    }}
                    placeholder="Start"
                    placeholderTextColor={c.muted}
                    returnKeyType="search"
                    style={[styles.searchInput, { color: c.fg }]}
                  />
                </View>
                <View style={[styles.searchBox, { backgroundColor: c.raised, borderColor: c.border, flex: 1 }]}>
                  <Text style={[styles.leg, { color: c.muted }]}>B</Text>
                  <TextInput
                    value={toQuery}
                    onFocus={() => {
                      hideHits();
                      setFocus("to");
                    }}
                    onChangeText={(t) => onTyped(t, "to")}
                    onSubmitEditing={() => {
                      setFocus("to");
                      void searchPlace();
                    }}
                    placeholder="To"
                    placeholderTextColor={c.muted}
                    returnKeyType="search"
                    style={[styles.searchInput, { color: c.fg }]}
                  />
                  <Pressable onPress={() => void searchPlace()} style={styles.searchBtn} accessibilityLabel="Search">
                    <IconSearch color={looking ? c.muted : c.primary} size={16} />
                  </Pressable>
                </View>
              </>
            ) : (
              <View style={[styles.searchBox, { backgroundColor: c.raised, borderColor: c.border, flex: 1 }]}>
                <TextInput
                  value={query}
                  onFocus={() => {
                    hideHits();
                    setFocus("near");
                  }}
                  onChangeText={(t) => onTyped(t, "near")}
                  onSubmitEditing={() => void searchPlace()}
                  placeholder="Address, town or postcode"
                  placeholderTextColor={c.muted}
                  returnKeyType="search"
                  style={[styles.searchInput, { color: c.fg }]}
                />
                <Pressable onPress={() => void searchPlace()} style={styles.searchBtn} accessibilityLabel="Search">
                  <IconSearch color={looking ? c.muted : c.primary} size={18} />
                </Pressable>
              </View>
            )}
            <Pressable
              onPress={onGpsPress}
              style={[styles.gps, { backgroundColor: c.raised, borderColor: located ? c.primary : c.border }]}
              accessibilityLabel={located ? "Turn GPS off" : "Use my location"}
            >
              {locating ? (
                <ActivityIndicator size="small" color={c.primary} />
              ) : (
                <IconNav color={located ? c.primary : c.muted} size={18} filled={located} />
              )}
            </Pressable>
          </View>
          {hits.length > 0 ? (
            <View style={[styles.drop, { backgroundColor: c.surface, borderColor: c.border }]}>
              {hits.map((h) => (
                <Pressable
                  key={`${h.lat},${h.lon},${h.label}`}
                  onPress={() => pickPlace(h)}
                  style={[styles.dropRow, { borderBottomColor: c.border }]}
                >
                  <Text style={{ color: c.fg, fontWeight: "600", fontSize: 14 }} numberOfLines={1}>
                    {h.label}
                  </Text>
                  {h.sub ? (
                    <Text style={{ color: c.muted, fontSize: 11, marginTop: 2 }} numberOfLines={2}>
                      {h.sub}
                    </Text>
                  ) : null}
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
        <Segmented
          compact
          c={c}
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
            setToQuery("");
            setOffMiles({});
            setPicked(null);
            setError(null);
            setHits([]);
            setFocus(v === "route" ? (start ? "to" : "from") : "near");
            if (v === "route" && located && start?.label !== "GPS") {
              setStart({ lat: center.lat, lon: center.lon, label: "GPS" });
              setFromQuery("GPS");
            }
          }}
        />
        <Segmented compact c={c} label="Fuel" value={fuel} options={FUEL_OPTIONS} onChange={setFuel} />
        {mode === "near" ? (
          <Segmented
            compact
            c={c}
            label={"Range\n(mi)"}
            value={radius}
            options={RANGES.map((m) => ({ value: m, label: String(m) }))}
            onChange={setRadius}
          />
        ) : (
          <Segmented
            compact
            c={c}
            label={"Range\n(mi)"}
            value={maxOff}
            options={OFF_MILES.map((m) => ({ value: m, label: m === 0.5 ? "½" : String(m) }))}
            onChange={setMaxOff}
          />
        )}
      </View>

      <View style={styles.mapWrap} collapsable={false}>
        {!full ? (
          <LeafletMap
            lat={mapLat}
            lon={mapLon}
            stations={ranked}
            fuel={fuel}
            theme={theme}
            darkMap={darkMap}
            showYou={mode === "route" ? start?.label === "GPS" : located}
            snap={snap}
            fitMiles={mode === "near" ? radius : null}
            route={route}
            dest={dest}
            origin={mode === "route" ? start : null}
            focusId={picked?.id ?? null}
            c={c}
            onSelect={setPicked}
          />
        ) : (
          <View style={{ height: 240, backgroundColor: c.raised }} />
        )}
        <Text pointerEvents="none" style={[styles.badge, { backgroundColor: c.bg, color: c.fg }]}>
          {mode === "route"
            ? !start
              ? "Set a start"
              : dest
                ? `${routeMiles ? `${routeMiles.toFixed(0)} mi · ` : ""}1 = cheapest on route`
                : "Set a destination"
            : !ready
              ? "Finding you…"
              : `1 = ${sort === "quick" ? "quickest" : "cheapest"}`}
        </Text>
        <Pressable
          onPress={() => setSnap((n) => n + 1)}
          style={[styles.fit, { backgroundColor: c.surface }]}
          accessibilityLabel={mode === "route" ? "Fit whole route" : "Centre on search"}
        >
          <IconTarget color={c.primary} size={18} />
        </Pressable>
        <Pressable
          onPress={() => setFull(true)}
          style={[styles.expand, { backgroundColor: c.surface }]}
          accessibilityLabel="Full screen map"
        >
          <IconExpand color={c.primary} size={18} />
        </Pressable>
        {loading || locating ? (
          <View pointerEvents="none" style={[styles.searching, { backgroundColor: c.surface }]}>
            <ActivityIndicator size="small" color={c.primary} />
            <Text style={{ color: c.fg, fontSize: 12, fontWeight: "600" }}>
              {locating ? "Getting location…" : "Searching prices…"}
            </Text>
          </View>
        ) : null}
      </View>

      {error ? <Text style={{ color: c.dear, paddingHorizontal: 12, paddingTop: 8 }}>{error}</Text> : null}

      <View style={{ paddingHorizontal: 12, paddingTop: 10, paddingBottom: 4 }}>
        <Segmented
          compact
          c={c}
          label="Show first"
          value={sort}
          options={[
            { value: "cheap" as const, label: "Cheapest" },
            { value: "quick" as const, label: mode === "route" ? "Least off" : "Quickest" },
          ]}
          onChange={setSort}
        />
        <Text style={{ color: c.muted, fontSize: 12, marginTop: 6 }}>
          {mode === "route"
            ? start && dest
              ? `${start.label} → ${dest.label} · max ${maxOff} mi off the road`
              : start
                ? "Now search a destination (B)"
                : "Set a start (A) — tap GPS or search an address"
            : tank
              ? `${tank} L tank${cheapestFull ? ` · cheapest fill ${formatGbp(cheapestFull)}` : ""}`
              : "Set tank size on Cars to see a full fill £"}
        </Text>
      </View>

        {(loading || locating) && ranked.length > 0 ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingBottom: 6 }}>
            <ActivityIndicator size="small" color={c.primary} />
            <Text style={{ color: c.muted, fontSize: 12 }}>Updating prices…</Text>
          </View>
        ) : null}
      <FlatList
        data={ranked}
        keyExtractor={(s) => s.id}
        style={{ flex: 1 }}
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: picked ? 132 : 28 }}
        ListEmptyComponent={
          loading || locating ? (
            <View style={{ paddingTop: 12 }}>
              {[0, 1, 2].map((i) => (
                <View key={i} style={[styles.row, { opacity: 0.45 }]}>
                  <View style={styles.rowMain}>
                    <View style={{ width: 22, height: 14, borderRadius: 4, backgroundColor: c.border, marginLeft: 10 }} />
                    <View style={{ flex: 1, gap: 8, paddingRight: 12 }}>
                      <View style={{ height: 12, width: "55%", borderRadius: 4, backgroundColor: c.border }} />
                      <View style={{ height: 8, width: "35%", borderRadius: 4, backgroundColor: c.border }} />
                    </View>
                    <View style={{ width: 48, height: 16, borderRadius: 4, backgroundColor: c.border, marginRight: 8 }} />
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <Text style={{ color: c.muted, textAlign: "center", padding: 32 }}>
              {mode === "route"
                ? !start
                  ? "Set a start (A) with GPS or an address."
                  : dest
                    ? `No priced pumps within ${maxOff} mi of that road. Try a wider radius.`
                    : "Set a destination (B) to see cheap pumps on the way."
                : "No live prices in this range. Try a wider radius."}
            </Text>
          )
        }
        renderItem={({ item: s, index: i }) => {
          const p = s.prices[fuel] ?? 0;
          const band = priceBand(p, cuts.cheapCut, cuts.dearCut);
          const priceColor = band === "cheap" ? c.cheap : band === "dear" ? c.dear : c.primary;
          const distPct = Math.min(100, Math.max(10, (s.distance / farthest) * 100));
          const active = picked?.id === s.id;
          return (
            <View style={[styles.row, active && { backgroundColor: c.raised }]}>
              <Pressable onPress={() => setPicked(s)} style={styles.rowMain}>
                <Text style={[styles.rank, { color: c.muted }]}>{i + 1}</Text>
                <View style={styles.mid}>
                  <Text style={{ color: c.fg, fontSize: 14, fontWeight: "600", lineHeight: 18 }} numberOfLines={1}>
                    {s.brand || s.name}
                  </Text>
                  <Text style={{ color: c.muted, fontSize: 12, lineHeight: 16, marginTop: 2 }}>
                    {mode === "route"
                      ? `${(offMiles[s.id] ?? 0).toFixed(1)} mi off${routeMinutes ? ` · +${extraFor(s)} min` : ""}`
                      : `${s.distance.toFixed(1)} mi`}
                  </Text>
                  <View style={[styles.distTrack, { backgroundColor: c.border }]}>
                    <View style={{ width: `${distPct}%`, height: 2, backgroundColor: c.muted, borderRadius: 99 }} />
                  </View>
                </View>
                <View style={styles.priceCol}>
                  <Text style={[styles.ppl, { color: priceColor }]}>{formatPpl(p)}</Text>
                  <Text style={[styles.meta, { color: c.muted }]}>
                    {mode === "route" && routeMinutes ? `+${extraFor(s)} min` : formatDrive(minsFor(s))}
                  </Text>
                  {tank ? (
                    <Text style={[styles.tank, { color: c.muted }]}>{formatGbp(fullTankGbp(p, tank))}</Text>
                  ) : null}
                </View>
              </Pressable>
              <Pressable
                onPress={() => Linking.openURL(mapsUrl(s, mode === "route" ? via : undefined))}
                style={styles.mapBtn}
                accessibilityLabel={
                  mode === "route"
                    ? `Google Maps via ${s.brand || s.name} then destination`
                    : `Open ${s.brand || s.name} in Google Maps`
                }
              >
                <IconMapPin color={c.primary} size={20} />
              </Pressable>
            </View>
          );
        }}
      />

      {picked ? (
        <StationSheet
          s={picked}
          rank={ranked.findIndex((x) => x.id === picked.id) + 1}
          mins={minsFor(picked)}
          extra={mode === "route" ? extraFor(picked) : undefined}
          mapsLink={mapsUrl(picked, mode === "route" ? via : undefined)}
          fuel={fuel}
          tank={tank}
          c={c}
          theme={theme}
          onClose={() => setPicked(null)}
          onLog={() => prefillStation(picked.brand || picked.name, picked.prices[fuel])}
        />
      ) : null}

      <Modal visible={full} animationType="fade" onRequestClose={() => setFull(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["top", "left", "right", "bottom"]}>
          <LeafletMap
            lat={mapLat}
            lon={mapLon}
            stations={ranked}
            fuel={fuel}
            theme={theme}
            darkMap={darkMap}
            showYou={mode === "route" ? start?.label === "GPS" : located}
            snap={snap}
            fitMiles={mode === "near" ? radius : null}
            route={route}
            dest={dest}
            origin={mode === "route" ? start : null}
            focusId={picked?.id ?? null}
            c={c}
            full
            onSelect={setPicked}
          />
          <Pressable
            onPress={() => setSnap((n) => n + 1)}
            style={[styles.fit, { top: 56, backgroundColor: c.surface }]}
            accessibilityLabel={mode === "route" ? "Fit whole route" : "Centre on search"}
          >
            <IconTarget color={c.primary} size={18} />
          </Pressable>
          <Pressable
            onPress={() => setFull(false)}
            style={[styles.expand, { top: 12, backgroundColor: c.surface }]}
            accessibilityLabel="Exit full screen"
          >
            <IconCollapse color={c.primary} size={18} />
          </Pressable>
          {picked ? (
            <StationSheet
              s={picked}
              rank={ranked.findIndex((x) => x.id === picked.id) + 1}
              mins={minsFor(picked)}
              extra={mode === "route" ? extraFor(picked) : undefined}
              mapsLink={mapsUrl(picked, mode === "route" ? via : undefined)}
              fuel={fuel}
              tank={tank}
              c={c}
              theme={theme}
              onClose={() => setPicked(null)}
              onLog={() => prefillStation(picked.brand || picked.name, picked.prices[fuel])}
            />
          ) : null}
        </SafeAreaView>
      </Modal>
    </View>
  );
}

function StationSheet({
  s,
  rank,
  mins,
  extra,
  mapsLink,
  fuel,
  tank,
  c,
  theme,
  onClose,
  onLog,
}: {
  s: Station;
  rank: number;
  mins: number;
  extra?: number;
  mapsLink: string;
  fuel: FuelType;
  tank?: number;
  c: Palette;
  theme: "light" | "dark";
  onClose: () => void;
  onLog: () => void;
}) {
  const p = s.prices[fuel];
  const tankGbp = tank && p ? fullTankGbp(p, tank) : 0;
  const url = mapsLink;
  const site = brandSite(s);
  const tint = brandTint(s, c.primary);
  return (
    <View style={[styles.sheet, { backgroundColor: c.surface, borderTopColor: c.border }]}>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={styles.thumbWrap}>
          <Image source={{ uri: stationTileUrl(s.lat, s.lon, theme === "dark") }} style={styles.thumb} />
          <View style={[styles.badgeLetter, { backgroundColor: tint }]}>
            <Text style={{ color: "#fff", fontWeight: "800", fontSize: 12 }}>{brandLetter(s)}</Text>
          </View>
          {rank > 0 ? (
            <View style={[styles.rankChip, { backgroundColor: c.bg }]}>
              <Text style={{ color: c.fg, fontSize: 10, fontWeight: "700" }}>#{rank}</Text>
            </View>
          ) : null}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ color: c.fg, fontWeight: "700", fontSize: 16 }} numberOfLines={1}>
            {s.brand || s.name}
          </Text>
          <Text style={{ color: c.muted, fontSize: 12 }} numberOfLines={1}>
            {s.postcode || s.address || "UK"}
          </Text>
          <View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>
            <Meta c={c} label="price" value={p ? formatPpl(p) : "—"} />
            <Meta c={c} label="drive" value={formatDrive(mins)} />
            {typeof extra === "number" ? <Meta c={c} label="adds" value={`+${extra} min`} /> : null}
            <Meta c={c} label="dist" value={`${s.distance.toFixed(1)} mi`} />
            {tankGbp ? <Meta c={c} label="tank" value={formatGbp(tankGbp)} /> : null}
          </View>
        </View>
        <Pressable onPress={onClose} style={styles.mapBtn}>
          <Text style={{ color: c.muted, fontSize: 18 }}>×</Text>
        </Pressable>
      </View>
      <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
        <Pressable onPress={() => Linking.openURL(url)} style={[styles.sheetBtn, { borderColor: c.border }]}>
          <IconMapPin color={c.primary} size={16} />
          <Text style={{ color: c.fg, fontWeight: "600" }}>{typeof extra === "number" ? "Via" : "Go"}</Text>
        </Pressable>
        <Pressable onPress={() => Linking.openURL(site)} style={[styles.sheetBtn, { borderColor: c.border }]}>
          <IconGlobe color={c.primary} size={16} />
          <Text style={{ color: c.fg, fontWeight: "600" }}>Site</Text>
        </Pressable>
        <Pressable
          onPress={() => {
            void Share.share({
              title: s.brand || s.name,
              message: shareStationText({
                name: s.brand || s.name,
                ppl: p,
                miles: s.distance,
                mins,
                tankGbp: tankGbp || undefined,
                url,
              }),
            }).catch(() => {});
          }}
          style={[styles.sheetBtn, { borderColor: c.border }]}
        >
          <IconShare color={c.primary} size={16} />
          <Text style={{ color: c.fg, fontWeight: "600" }}>Share</Text>
        </Pressable>
        <Pressable onPress={onLog} style={[styles.sheetBtn, { backgroundColor: c.primary, borderColor: c.primary }]}>
          <Text style={{ color: c.primaryFg, fontWeight: "700" }}>Log</Text>
        </Pressable>
      </View>
    </View>
  );
}

function Meta({ c, label, value }: { c: Palette; label: string; value: string }) {
  return (
    <View>
      <Text style={{ color: c.muted, fontSize: 9, textTransform: "uppercase" }}>{label}</Text>
      <Text style={{ color: c.fg, fontSize: 13, fontWeight: "600" }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  searchSlot: { flexDirection: "row", alignItems: "center", gap: 8, height: 40 },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    paddingLeft: 8,
  },
  searchInput: { flex: 1, height: 40, fontSize: 15, paddingRight: 4 },
  searchBtn: { width: 36, height: 40, alignItems: "center", justifyContent: "center" },
  leg: { width: 14, fontSize: 11, fontWeight: "800" },
  drop: {
    marginTop: 4,
    borderRadius: 8,
    borderWidth: 1,
    overflow: "hidden",
  },
  dropRow: { paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  gps: { width: 40, height: 40, borderRadius: 8, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  why: { borderWidth: 1, borderRadius: 12, padding: 12 },
  whyBtn: { height: 40, paddingHorizontal: 14, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  mapWrap: { width: "100%", marginTop: 8, zIndex: 2 },
  badge: {
    position: "absolute",
    left: 8,
    top: 8,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: 12,
    overflow: "hidden",
  },
  row: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12 },
  rowMain: { flex: 1, flexDirection: "row", alignItems: "center", minHeight: 48, paddingVertical: 8 },
  rank: { width: 32, textAlign: "center", fontSize: 16 },
  mid: { flex: 1, minWidth: 0, paddingRight: 8 },
  priceCol: { width: 72, alignItems: "flex-end" },
  ppl: { fontSize: 18, lineHeight: 20, fontVariant: ["tabular-nums"] },
  meta: { marginTop: 2, fontSize: 12, lineHeight: 14, textAlign: "right", fontVariant: ["tabular-nums"] },
  tank: { marginTop: 1, fontSize: 12, lineHeight: 14, textAlign: "right", fontVariant: ["tabular-nums"] },
  distTrack: { height: 2, borderRadius: 99, marginTop: 6, overflow: "hidden" },
  mapBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  expand: {
    position: "absolute",
    right: 12,
    top: 8,
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  fit: {
    position: "absolute",
    right: 12,
    top: 52,
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  searching: {
    position: "absolute",
    left: 10,
    right: 58,
    bottom: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  sheet: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 12 },
  sheetBtn: {
    flex: 1,
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 4,
  },
  thumbWrap: { width: 72, height: 72, borderRadius: 10, overflow: "hidden" },
  thumb: { width: 72, height: 72 },
  badgeLetter: {
    position: "absolute",
    left: 4,
    bottom: 4,
    width: 22,
    height: 22,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  rankChip: {
    position: "absolute",
    right: 4,
    top: 4,
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
});
