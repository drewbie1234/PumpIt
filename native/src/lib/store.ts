import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { mpgUk, pencePerLitre, recomputeFills, uid } from "./utils";
import type { Car, Fill, FuelType, SavedFill, TabId } from "./types";

type Draft = {
  carId: string;
  litres: string;
  pounds: string;
  odometer: string;
  fuel: FuelType;
  stationName: string;
  notes: string;
};

type PumpState = {
  tab: TabId;
  cars: Car[];
  fills: Fill[];
  draft: Draft;
  lastSaved: SavedFill | null;
  statsCarId: string;
  theme: "dark" | "light";
  darkMap: boolean;
  priceRefresh: number;
  mapFuel: FuelType;
  hydrated: boolean;
  editingId: string | null;
  askedLocation: boolean;
  rateDismissed: boolean;
  setHydrated: () => void;
  setTab: (tab: TabId) => void;
  addCar: (name: string, fuel: FuelType, tankLitres?: number, plate?: string) => void;
  updateCar: (id: string, patch: Partial<Car>) => void;
  removeCar: (id: string) => void;
  selectCar: (id: string) => void;
  setStatsCar: (id: string) => void;
  setTheme: (theme: "dark" | "light") => void;
  setDarkMap: (on: boolean) => void;
  setMapFuel: (fuel: FuelType) => void;
  bumpPrices: () => void;
  prefillStation: (name: string, ppl?: number) => void;
  setDraft: (patch: Partial<Draft>) => void;
  saveFill: () => string | null;
  startEdit: (id: string) => void;
  cancelEdit: () => void;
  deleteFill: (id: string) => void;
  clearSaved: () => void;
  setAskedLocation: () => void;
  dismissRate: () => void;
};

const defaultCar: Car = { id: "car-1", name: "My car", fuel: "E10", tankLitres: 50 };

const emptyDraft = (carId: string, fuel: FuelType, odometer = ""): Draft => ({
  carId,
  litres: "",
  pounds: "",
  odometer,
  fuel,
  stationName: "",
  notes: "",
});

export const usePump = create<PumpState>()(
  persist(
    (set, get) => ({
      tab: "map",
      cars: [defaultCar],
      fills: [],
      draft: emptyDraft(defaultCar.id, defaultCar.fuel),
      lastSaved: null,
      statsCarId: defaultCar.id,
      theme: "dark",
      darkMap: false,
      priceRefresh: 0,
      mapFuel: "E10",
      hydrated: false,
      editingId: null,
      askedLocation: false,
      rateDismissed: false,
      setHydrated: () => set({ hydrated: true }),
      setTab: (tab) => set({ tab }),
      addCar: (name, fuel, tankLitres, plate) => {
        const car: Car = {
          id: uid(),
          name: name.trim() || "Car",
          fuel,
          tankLitres: tankLitres && tankLitres > 0 ? tankLitres : undefined,
          plate: plate?.trim() || undefined,
        };
        set((s) => ({ cars: [...s.cars, car], draft: { ...s.draft, carId: car.id, fuel } }));
      },
      updateCar: (id, patch) => {
        set((s) => ({ cars: s.cars.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
      },
      removeCar: (id) => {
        set((s) => {
          const cars = s.cars.filter((c) => c.id !== id);
          const fills = s.fills.filter((f) => f.carId !== id);
          const next = cars[0] ?? defaultCar;
          const list = cars.length ? cars : [defaultCar];
          return {
            cars: list,
            fills,
            statsCarId: list.some((c) => c.id === s.statsCarId) ? s.statsCarId : next.id,
            draft: { ...s.draft, carId: next.id, fuel: next.fuel },
          };
        });
      },
      selectCar: (id) => {
        const { cars, draft } = get();
        const car = cars.find((c) => c.id === id);
        if (!car) return;
        set({
          statsCarId: id,
          mapFuel: car.fuel,
          draft: {
            ...draft,
            carId: id,
            fuel: car.fuel,
            odometer: draft.carId === id ? draft.odometer : "",
          },
        });
      },
      setStatsCar: (id) => set({ statsCarId: id }),
      setTheme: (theme) => set({ theme }),
      setDarkMap: (darkMap) => set({ darkMap }),
      setMapFuel: (mapFuel) => set({ mapFuel }),
      bumpPrices: () => set((s) => ({ priceRefresh: s.priceRefresh + 1 })),
      prefillStation: (name, ppl) => {
        const { draft } = get();
        const litres = Number(draft.litres);
        const pounds = ppl && litres > 0 ? ((ppl * litres) / 100).toFixed(2) : draft.pounds;
        set({ tab: "log", lastSaved: null, draft: { ...draft, stationName: name, pounds } });
      },
      setDraft: (patch) => set((s) => ({ draft: { ...s.draft, ...patch }, lastSaved: null })),
      startEdit: (id) => {
        const f = get().fills.find((x) => x.id === id);
        if (!f) return;
        set({
          editingId: id,
          tab: "log",
          lastSaved: null,
          draft: {
            carId: f.carId,
            litres: String(f.litres),
            pounds: String(f.pounds),
            odometer: String(f.odometer),
            fuel: f.fuel,
            stationName: f.stationName ?? "",
            notes: f.notes ?? "",
          },
        });
      },
      cancelEdit: () => {
        const { draft, cars } = get();
        const car = cars.find((c) => c.id === draft.carId) ?? cars[0];
        set({
          editingId: null,
          draft: emptyDraft(car?.id ?? draft.carId, car?.fuel ?? draft.fuel),
        });
      },
      saveFill: () => {
        const { draft, fills, editingId } = get();
        const litres = Number(draft.litres);
        const pounds = Number(draft.pounds);
        const odometer = Number(draft.odometer);
        if (!litres || !pounds || !odometer) return "Enter litres, £ paid, and mileage.";
        if (editingId) {
          const next = recomputeFills(
            fills.map((f) =>
              f.id === editingId
                ? {
                    ...f,
                    litres,
                    pounds,
                    odometer,
                    fuel: draft.fuel,
                    stationName: draft.stationName || undefined,
                    notes: draft.notes || undefined,
                  }
                : f,
            ),
          );
          const saved = next.find((f) => f.id === editingId);
          set({
            fills: next,
            editingId: null,
            lastSaved: saved
              ? { ppl: saved.ppl, mpg: saved.mpg, miles: saved.miles, pounds: saved.pounds }
              : null,
            draft: emptyDraft(draft.carId, draft.fuel, String(odometer)),
            statsCarId: draft.carId,
          });
          return null;
        }
        const last = fills.find((f) => f.carId === draft.carId);
        if (last && odometer < last.odometer) {
          return `Mileage is below last fill (${last.odometer.toLocaleString()} mi).`;
        }
        const miles = last && odometer > last.odometer ? odometer - last.odometer : 0;
        const mpg = miles > 0 ? mpgUk(miles, litres) : undefined;
        const ppl = pencePerLitre(pounds, litres);
        const fill: Fill = {
          id: uid(),
          carId: draft.carId,
          date: new Date().toISOString(),
          litres,
          pounds,
          odometer,
          ppl,
          mpg,
          miles: miles || undefined,
          stationName: draft.stationName || undefined,
          fuel: draft.fuel,
          notes: draft.notes || undefined,
        };
        set({
          fills: recomputeFills([fill, ...fills]),
          draft: emptyDraft(draft.carId, draft.fuel, String(odometer)),
          lastSaved: { ppl, mpg, miles: miles || undefined, pounds },
          statsCarId: draft.carId,
        });
        return null;
      },
      deleteFill: (id) => set((s) => ({ fills: recomputeFills(s.fills.filter((f) => f.id !== id)) })),
      clearSaved: () => set({ lastSaved: null }),
      setAskedLocation: () => set({ askedLocation: true }),
      dismissRate: () => set({ rateDismissed: true }),
    }),
    {
      name: "pump-it-v3",
      storage: createJSONStorage(() => AsyncStorage),
      skipHydration: true,
      partialize: (s) => ({
        tab: s.tab,
        cars: s.cars,
        fills: s.fills,
        draft: s.draft,
        statsCarId: s.statsCarId,
        theme: s.theme,
        darkMap: s.darkMap,
        mapFuel: s.mapFuel,
        askedLocation: s.askedLocation,
        rateDismissed: s.rateDismissed,
      }),
    },
  ),
);
