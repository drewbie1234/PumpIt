import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Segmented } from "../components/Segmented";
import { usePump } from "../lib/store";
import { FUEL_OPTIONS, type FuelType } from "../lib/types";
import { formatMpg, formatPpl, mpgUk, pencePerLitre } from "../lib/utils";
import type { Palette } from "../theme";

export function LogScreen({ c }: { c: Palette }) {
  const { cars, fills, draft, lastSaved, setDraft, saveFill, setTab, selectCar, editingId, cancelEdit } = usePump();
  const [err, setErr] = useState<string | null>(null);
  const car = cars.find((x) => x.id === draft.carId) ?? cars[0];
  const others = fills.filter((f) => f.carId === draft.carId && f.id !== editingId);
  const last = others[0];
  const litres = Number(draft.litres);
  const pounds = Number(draft.pounds);
  const odometer = Number(draft.odometer);
  const ppl = litres && pounds ? pencePerLitre(pounds, litres) : 0;
  const miles = last && odometer > last.odometer ? odometer - last.odometer : 0;
  const mpg = miles && litres ? mpgUk(miles, litres) : 0;
  const carOptions = useMemo(() => cars.map((x) => ({ value: x.id, label: x.name })), [cars]);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ padding: 12, paddingBottom: 24 }}>
        <Text style={[styles.h2, { color: c.fg }]}>{editingId ? "Edit fill" : "Log a fill"}</Text>
        <Text style={{ color: c.muted, marginTop: 4 }}>
          {editingId ? "Correct litres, £ or mileage — mpg updates for this car." : "Litres, £, mileage. Ten seconds at the pump."}
        </Text>

        {lastSaved ? (
          <Pressable onPress={() => setTab("charts")} style={[styles.saved, { backgroundColor: c.raised }]}>
            <Text style={{ color: c.cheap, fontSize: 11, fontWeight: "700", textTransform: "uppercase" }}>Saved</Text>
            <Text style={[styles.big, { color: c.fg }]}>
              {formatPpl(lastSaved.ppl)}
              {lastSaved.mpg ? ` · ${formatMpg(lastSaved.mpg)}` : ""}
            </Text>
            <Text style={{ color: c.muted, fontSize: 12 }}>Tap for stats</Text>
          </Pressable>
        ) : null}

        <View style={{ gap: 12, marginTop: 16 }}>
          {cars.length > 1 ? (
            <Segmented c={c} label="Car" value={draft.carId} options={carOptions} onChange={selectCar} />
          ) : null}
          <Segmented
            c={c}
            label="Fuel"
            value={draft.fuel}
            options={FUEL_OPTIONS}
            onChange={(fuel: FuelType) => setDraft({ fuel })}
          />
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Field c={c} label="Litres" value={draft.litres} placeholder="38.21" keyboard="decimal-pad" onChange={(v) => setDraft({ litres: v })} />
            <Field c={c} label="Paid £" value={draft.pounds} placeholder="54.80" keyboard="decimal-pad" onChange={(v) => setDraft({ pounds: v })} />
          </View>
          <Field
            c={c}
            label="Odometer · miles"
            value={draft.odometer}
            placeholder={last ? String(last.odometer) : "48210"}
            keyboard="number-pad"
            hint={
              last
                ? miles
                  ? `${miles.toLocaleString()} mi since last fill`
                  : `Last fill ${last.odometer.toLocaleString()} mi`
                : "First fill for this car — mpg starts next time"
            }
            onChange={(v) => setDraft({ odometer: v })}
          />
          <Field c={c} label="Station" value={draft.stationName} placeholder="Optional" onChange={(v) => setDraft({ stationName: v })} />
          <View style={{ flexDirection: "row", gap: 8 }}>
            <View style={[styles.metric, { backgroundColor: c.raised }]}>
              <Text style={{ color: c.muted, fontSize: 12 }}>p / litre</Text>
              <Text style={[styles.big, { color: c.primary }]}>{ppl ? formatPpl(ppl) : "—"}</Text>
            </View>
            <View style={[styles.metric, { backgroundColor: c.raised }]}>
              <Text style={{ color: c.muted, fontSize: 12 }}>mpg this tank</Text>
              <Text style={[styles.big, { color: c.cheap }]}>{mpg ? mpg.toFixed(1) : "—"}</Text>
            </View>
          </View>
          {err ? <Text style={{ color: c.dear }}>{err}</Text> : null}
        </View>
      </ScrollView>
      <View style={[styles.footer, { borderTopColor: c.border, backgroundColor: c.surface }]}>
        {editingId ? (
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Pressable onPress={() => cancelEdit()} style={[styles.save, { flex: 1, backgroundColor: c.raised }]}>
              <Text style={{ color: c.fg, fontWeight: "600" }}>Cancel</Text>
            </Pressable>
            <Pressable onPress={() => setErr(saveFill())} style={[styles.save, { flex: 2, backgroundColor: c.primary }]}>
              <Text style={{ color: c.primaryFg, fontWeight: "700", fontSize: 16 }}>Save changes</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable onPress={() => setErr(saveFill())} style={[styles.save, { backgroundColor: c.primary }]}>
            <Text style={{ color: c.primaryFg, fontWeight: "700", fontSize: 16 }}>
              Save fill{car ? ` · ${car.name}` : ""}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

function Field({
  c,
  label,
  value,
  onChange,
  placeholder,
  keyboard,
  hint,
}: {
  c: Palette;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  keyboard?: "decimal-pad" | "number-pad";
  hint?: string;
}) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ color: c.muted, fontSize: 12, fontWeight: "600" }}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={c.muted}
        keyboardType={keyboard ?? "default"}
        style={[styles.input, { backgroundColor: c.raised, borderColor: c.border, color: c.fg }]}
      />
      {hint ? <Text style={{ color: c.muted, fontSize: 12, marginTop: 4 }}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  h2: { fontSize: 24, fontWeight: "700" },
  saved: { marginTop: 12, borderRadius: 12, padding: 12 },
  big: { fontSize: 24, fontVariant: ["tabular-nums"] },
  metric: { flex: 1, borderRadius: 12, padding: 12 },
  input: { marginTop: 6, height: 48, borderRadius: 8, borderWidth: 1, paddingHorizontal: 12, fontSize: 16 },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, padding: 12 },
  save: { height: 48, borderRadius: 8, alignItems: "center", justifyContent: "center" },
});
