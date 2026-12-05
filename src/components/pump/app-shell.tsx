import { useEffect, useState } from "react";
import { BarChart3, Car, Droplets, Map, RefreshCw, Settings } from "lucide-react";
import { ukAverages } from "@/lib/pump/api";
import { usePump } from "@/lib/pump/store";
import type { TabId } from "@/lib/pump/types";
import { MapTab } from "./map-tab";
import { LogTab } from "./log-tab";
import { CarsTab } from "./cars-tab";
import { ChartsTab } from "./charts-tab";
import { SettingsSheet } from "./settings-sheet";
import { StatsPanel, StatsStrip } from "./stats-strip";

const TABS: { id: TabId; label: string; icon: typeof Map; on: string }[] = [
  { id: "map", label: "Map", icon: Map, on: "text-primary" },
  { id: "log", label: "Log", icon: Droplets, on: "text-cheap" },
  { id: "cars", label: "Cars", icon: Car, on: "text-primary" },
  { id: "charts", label: "Stats", icon: BarChart3, on: "text-cheap" },
];

export function AppShell() {
  const tab = usePump((s) => s.tab);
  const setTab = usePump((s) => s.setTab);
  const theme = usePump((s) => s.theme);
  const priceRefresh = usePump((s) => s.priceRefresh);
  const bumpPrices = usePump((s) => s.bumpPrices);
  const mapFuel = usePump((s) => s.mapFuel);
  const cars = usePump((s) => s.cars);
  const fills = usePump((s) => s.fills);
  const draftCarId = usePump((s) => s.draft.carId);
  const setHydrated = usePump((s) => s.setHydrated);
  const [uk, setUk] = useState<{ petrol: number; diesel: number } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);

  useEffect(() => {
    const result = usePump.persist.rehydrate();
    void Promise.resolve(result).then(() => setHydrated());
  }, [setHydrated]);

  useEffect(() => {
    let live = true;
    void ukAverages()
      .then((avg) => {
        if (live) setUk({ petrol: avg.petrol, diesel: avg.diesel });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [priceRefresh]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("light", theme === "light");
    root.classList.toggle("dark", theme === "dark");
    const meta = document.querySelector('meta[name="theme-color"]');
    meta?.setAttribute("content", theme === "light" ? "#f4efe6" : "#0c1210");
  }, [theme]);

  const car = cars.find((c) => c.id === draftCarId) ?? cars[0];

  return (
    <div className="relative mx-auto flex h-dvh max-w-md flex-col overflow-hidden bg-bg">
      <header className="relative z-20 shrink-0 bg-bg px-3 pb-1.5 pt-[max(0.45rem,env(safe-area-inset-top))]">
        <div className="flex items-center gap-2">
          <div className="shrink-0 leading-none">
            <p className="text-[0.55rem] font-semibold uppercase tracking-[0.22em] text-primary">
              UK fuel
            </p>
            <h1 className="mt-0.5 font-display text-[1.15rem] leading-none">Pump It</h1>
          </div>
          <div className="min-w-0 flex-1">
            <StatsStrip
              uk={uk}
              fuel={mapFuel}
              car={car}
              fills={fills}
              open={statsOpen}
              onToggle={() => setStatsOpen((v) => !v)}
            />
          </div>
          <button
            type="button"
            onClick={() => bumpPrices()}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-md text-muted"
            aria-label="Refresh prices"
          >
            <RefreshCw className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-md text-muted"
            aria-label="Settings"
          >
            <Settings className="size-4" />
          </button>
        </div>
        {statsOpen && <StatsPanel uk={uk} fuel={mapFuel} car={car} fills={fills} />}
      </header>

      <main className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden">
        {tab === "map" && <MapTab />}
        {tab === "log" && <LogTab />}
        {tab === "cars" && <CarsTab />}
        {tab === "charts" && <ChartsTab />}
      </main>

      <nav className="relative z-20 grid shrink-0 grid-cols-4 border-t border-border bg-surface pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-1">
        {TABS.map(({ id, label, icon: Icon, on }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex min-h-11 flex-col items-center justify-center gap-0.5 text-xs ${
                active ? on : "text-muted"
              }`}
            >
              <Icon className="size-5" strokeWidth={active ? 2.4 : 1.8} />
              {label}
            </button>
          );
        })}
      </nav>
      <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
