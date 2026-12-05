import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Segmented } from "../components/Segmented";
import { usePump } from "../lib/store";
import { FUEL_OPTIONS, FUEL_SHORT, type FuelType } from "../lib/types";
import { formatGbp, formatPpl, statsFor } from "../lib/utils";
import type { Palette } from "../theme";

const PRESETS = [40, 45, 50, 55, 60, 70];

export function CarsScreen({ c }: { c: Palette }) {
  const { cars, fills, draft, addCar, updateCar, removeCar, selectCar, setTab } = usePump();
  const [name, setName] = useState("");
  const [fuel, setFuel] = useState<FuelType>("E10");
  const [tank, setTank] = useState<number | undefined>(50);
  const [plate, setPlate] = useState("");
  const [adding, setAdding] = useState(false);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ padding: 12, paddingBottom: 32 }}>
      <Text style={[styles.h2, { color: c.fg }]}>Cars</Text>
      <Text style={{ color: c.muted, marginTop: 4 }}>
        Add tank size to see a full-tank £ on the map.
      </Text>

      {cars.map((car) => {
        const s = statsFor(fills, car.id);
        const last = s.last;
        const active = draft.carId === car.id;
        return (
          <View
            key={car.id}
            style={[
              styles.card,
              { borderColor: active ? c.primary : c.border, backgroundColor: active ? c.raised : c.surface },
            ]}
          >
            <View style={{ flexDirection: "row" }}>
              <Pressable onPress={() => selectCar(car.id)} style={{ flex: 1 }}>
                <Text style={{ color: c.fg, fontSize: 20, fontWeight: "700" }}>{car.name}</Text>
                <Text style={{ color: c.muted, fontSize: 12 }}>
                  {FUEL_SHORT[car.fuel]}
                  {car.tankLitres ? ` · ${car.tankLitres} L` : ""}
                  {car.plate ? ` · ${car.plate}` : ""}
                  {active ? " · logging" : ""}
                </Text>
              </Pressable>
              {cars.length > 1 ? (
                <Pressable onPress={() => removeCar(car.id)} style={styles.iconBtn}>
                  <Text style={{ color: c.muted }}>Del</Text>
                </Pressable>
              ) : null}
            </View>
            <View style={{ flexDirection: "row", gap: 6, marginTop: 12 }}>
              <Stat c={c} label="avg p/l" value={s.avgPpl ? formatPpl(s.avgPpl) : "—"} />
              <Stat c={c} label="mpg" value={s.avgMpg ? s.avgMpg.toFixed(1) : "—"} />
              <Stat c={c} label="p / mi" value={s.pencePerMile ? s.pencePerMile.toFixed(1) : "—"} />
              <Stat c={c} label="fills" value={s.count ? String(s.count) : "—"} />
            </View>
            {s.spend ? (
              <Text style={{ color: c.muted, fontSize: 12, marginTop: 8 }}>
                {formatGbp(s.spend)} spent
                {s.miles ? ` · ${s.miles.toLocaleString()} mi` : ""}
                {last ? ` · last ${last.odometer.toLocaleString()} mi` : ""}
                {last?.stationName ? ` · ${last.stationName}` : ""}
              </Text>
            ) : last ? (
              <Text style={{ color: c.muted, fontSize: 12, marginTop: 8 }}>
                {last.odometer.toLocaleString()} mi
                {last.stationName ? ` · ${last.stationName}` : ""}
              </Text>
            ) : null}
            <TankField c={c} value={car.tankLitres} onChange={(litres) => updateCar(car.id, { tankLitres: litres })} />
            <TextInput
              value={car.plate ?? ""}
              onChangeText={(v) => updateCar(car.id, { plate: v.toUpperCase() || undefined })}
              placeholder="Number plate (optional)"
              placeholderTextColor={c.muted}
              autoCapitalize="characters"
              style={[styles.input, { backgroundColor: c.bg, borderColor: c.border, color: c.fg }]}
            />
            <Pressable
              onPress={() => {
                selectCar(car.id);
                setTab("log");
              }}
              style={[styles.outline, { borderColor: c.border }]}
            >
              <Text style={{ color: c.fg, fontWeight: "600" }}>Log fill</Text>
            </Pressable>
          </View>
        );
      })}

      {adding ? (
        <View style={[styles.card, { borderColor: c.border, backgroundColor: c.surface, marginTop: 16 }]}>
          <Text style={{ color: c.fg, fontWeight: "600" }}>Add a car</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Fiesta"
            placeholderTextColor={c.muted}
            style={[styles.input, { backgroundColor: c.raised, borderColor: c.border, color: c.fg }]}
          />
          <TextInput
            value={plate}
            onChangeText={(v) => setPlate(v.toUpperCase())}
            placeholder="Number plate (optional)"
            placeholderTextColor={c.muted}
            autoCapitalize="characters"
            style={[styles.input, { backgroundColor: c.raised, borderColor: c.border, color: c.fg }]}
          />
          <Segmented c={c} label="Usual fuel" value={fuel} options={FUEL_OPTIONS} onChange={setFuel} />
          <TankField c={c} value={tank} onChange={setTank} />
          <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
            <Pressable onPress={() => setAdding(false)} style={[styles.outline, { flex: 1, borderColor: c.border }]}>
              <Text style={{ color: c.fg }}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                if (!name.trim()) return;
                addCar(name, fuel, tank, plate);
                setName("");
                setPlate("");
                setAdding(false);
              }}
              style={[styles.save, { flex: 1, backgroundColor: c.primary }]}
            >
              <Text style={{ color: c.primaryFg, fontWeight: "700" }}>Save car</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <Pressable onPress={() => setAdding(true)} style={[styles.outline, { borderColor: c.border, marginTop: 16 }]}>
          <Text style={{ color: c.fg, fontWeight: "600" }}>+ Add car</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

function TankField({
  c,
  value,
  onChange,
}: {
  c: Palette;
  value?: number;
  onChange: (n: number | undefined) => void;
}) {
  return (
    <View style={{ marginTop: 12 }}>
      <Text style={{ color: c.muted, fontSize: 12, fontWeight: "600", marginBottom: 6 }}>TANK · LITRES</Text>
      <View style={{ flexDirection: "row", backgroundColor: c.raised, borderRadius: 10, padding: 3, gap: 2 }}>
        {PRESETS.map((n) => {
          const on = value === n;
          return (
            <Pressable
              key={n}
              onPress={() => onChange(n)}
              style={[styles.preset, on && { backgroundColor: c.primary }]}
            >
              <Text style={{ color: on ? c.primaryFg : c.muted, fontWeight: "700", fontSize: 12 }}>{n}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Stat({ c, label, value }: { c: Palette; label: string; value: string }) {
  return (
    <View style={[styles.stat, { backgroundColor: c.bg }]}>
      <Text style={{ color: c.muted, fontSize: 10, textTransform: "uppercase" }}>{label}</Text>
      <Text style={{ color: c.fg, fontSize: 16 }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  h2: { fontSize: 24, fontWeight: "700" },
  card: { marginTop: 12, borderWidth: 1, borderRadius: 12, padding: 12 },
  iconBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  input: { marginTop: 8, height: 44, borderRadius: 8, borderWidth: 1, paddingHorizontal: 12, fontSize: 16 },
  outline: { marginTop: 12, height: 44, borderRadius: 8, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  save: { height: 44, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  preset: { flex: 1, height: 36, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  stat: { flex: 1, borderRadius: 8, padding: 8, alignItems: "center" },
});
