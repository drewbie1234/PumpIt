import { Component, type ErrorInfo, type ReactNode, useEffect, useState } from "react";
import { Pressable, StatusBar, StyleSheet, Text, View, Linking } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatsPanel, StatsStrip } from "./src/components/StatsStrip";
import { fetchUkAverages } from "./src/lib/client";
import { usePump } from "./src/lib/store";
import type { TabId } from "./src/lib/types";
import { CarsScreen } from "./src/screens/CarsScreen";
import { LogScreen } from "./src/screens/LogScreen";
import { MapScreen } from "./src/screens/MapScreen";
import { SettingsSheet } from "./src/screens/SettingsSheet";
import { StatsScreen } from "./src/screens/StatsScreen";
import { IconCar, IconChart, IconLog, IconMap, IconRefresh, IconSettings } from "./src/components/Icons";
import { palette, type Palette } from "./src/theme";

const TABS: { id: TabId; label: string; Icon: typeof IconMap; on: string }[] = [
  { id: "map", label: "Map", Icon: IconMap, on: "primary" },
  { id: "log", label: "Log", Icon: IconLog, on: "cheap" },
  { id: "cars", label: "Cars", Icon: IconCar, on: "primary" },
  { id: "charts", label: "Stats", Icon: IconChart, on: "cheap" },
];

class MapGuard extends Component<{ c: Palette; children: ReactNode }, { err: string | null }> {
  state = { err: null as string | null };
  static getDerivedStateFromError(e: Error) {
    return { err: e.message || "Map crashed" };
  }
  componentDidCatch(e: Error, info: ErrorInfo) {
    console.warn("Map crash", e, info.componentStack);
  }
  render() {
    if (this.state.err) {
      const c = this.props.c;
      return (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24 }}>
          <Text style={{ color: c.fg, fontWeight: "700", textAlign: "center" }}>Map hit a snag</Text>
          <Text style={{ color: c.muted, marginTop: 8, textAlign: "center" }}>{this.state.err}</Text>
          <Text style={{ color: c.muted, marginTop: 12, textAlign: "center", fontSize: 12 }}>
            Try Log / Cars, or shake for the Expo error. Pull latest and reload.
          </Text>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const tab = usePump((s) => s.tab);
  const setTab = usePump((s) => s.setTab);
  const theme = usePump((s) => s.theme);
  const bumpPrices = usePump((s) => s.bumpPrices);
  const priceRefresh = usePump((s) => s.priceRefresh);
  const mapFuel = usePump((s) => s.mapFuel);
  const cars = usePump((s) => s.cars);
  const fills = usePump((s) => s.fills);
  const rateDismissed = usePump((s) => s.rateDismissed);
  const dismissRate = usePump((s) => s.dismissRate);
  const draftCarId = usePump((s) => s.draft.carId);
  const setHydrated = usePump((s) => s.setHydrated);
  const [uk, setUk] = useState<{ petrol: number; diesel: number } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const c = palette(theme);
  const car = cars.find((x) => x.id === draftCarId) ?? cars[0];

  useEffect(() => {
    void Promise.resolve(usePump.persist.rehydrate()).then(() => setHydrated());
  }, [setHydrated]);

  useEffect(() => {
    let live = true;
    void fetchUkAverages()
      .then((avg) => {
        if (live) setUk({ petrol: avg.petrol, diesel: avg.diesel });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [priceRefresh]);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={[styles.root, { backgroundColor: c.bg }]} edges={["top", "left", "right"]}>
        <StatusBar barStyle={theme === "light" ? "dark-content" : "light-content"} />
        <View style={styles.header}>
          <View>
            <Text style={[styles.kicker, { color: c.primary }]}>UK FUEL</Text>
            <Text style={[styles.title, { color: c.fg }]}>Pump It</Text>
          </View>
          <StatsStrip
            uk={uk}
            fuel={mapFuel}
            car={car}
            fills={fills}
            open={statsOpen}
            onToggle={() => setStatsOpen((v) => !v)}
            c={c}
          />
          <Pressable onPress={() => bumpPrices()} style={styles.icon} accessibilityLabel="Refresh prices">
            <IconRefresh color={c.muted} size={20} />
          </Pressable>
          <Pressable onPress={() => setSettingsOpen(true)} style={styles.icon} accessibilityLabel="Settings">
            <IconSettings color={c.muted} size={20} />
          </Pressable>
        </View>
        {statsOpen ? <View style={{ paddingHorizontal: 12 }}><StatsPanel uk={uk} fuel={mapFuel} car={car} fills={fills} c={c} /></View> : null}

        <View style={{ flex: 1 }}>
          {tab === "map" && (
            <MapGuard c={c}>
              <MapScreen c={c} />
            </MapGuard>
          )}
          {tab === "log" && <LogScreen c={c} />}
          {tab === "cars" && <CarsScreen c={c} />}
          {tab === "charts" && <StatsScreen c={c} />}
        </View>

        {fills.length >= 3 && !rateDismissed ? (
          <View style={[styles.rate, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Text style={{ color: c.fg, fontSize: 13, fontWeight: "600", flex: 1 }}>
              Finding Pump It useful? A Play rating helps other drivers.
            </Text>
            <Pressable
              onPress={() => {
                dismissRate();
                void Linking.openURL("https://play.google.com/store/apps/details?id=uk.pumpit.app");
              }}
              style={[styles.rateBtn, { backgroundColor: c.primary }]}
            >
              <Text style={{ color: "#1a1406", fontWeight: "700", fontSize: 12 }}>Rate</Text>
            </Pressable>
            <Pressable onPress={dismissRate} style={styles.rateSkip} accessibilityLabel="Dismiss rate prompt">
              <Text style={{ color: c.muted, fontSize: 12 }}>Not now</Text>
            </Pressable>
          </View>
        ) : null}

        <SafeAreaView edges={["bottom"]} style={[styles.nav, { backgroundColor: c.surface, borderTopColor: c.border }]}>
          {TABS.map((t) => {
            const on = tab === t.id;
            const color = on ? c[t.on as "primary" | "cheap"] : c.muted;
            return (
              <Pressable key={t.id} onPress={() => setTab(t.id)} style={styles.tab}>
                <t.Icon color={color} size={20} />
                <Text style={{ fontSize: 11, color, fontWeight: on ? "700" : "500" }}>{t.label}</Text>
              </Pressable>
            );
          })}
        </SafeAreaView>
        <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} c={c} />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingBottom: 8 },
  kicker: { fontSize: 9, fontWeight: "700", letterSpacing: 2 },
  title: { fontSize: 18, fontWeight: "700" },
  icon: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  nav: { flexDirection: "row", borderTopWidth: StyleSheet.hairlineWidth },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 6, gap: 2 },
  rate: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 12,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  rateBtn: { height: 36, paddingHorizontal: 12, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  rateSkip: { height: 36, paddingHorizontal: 6, alignItems: "center", justifyContent: "center" },
});
