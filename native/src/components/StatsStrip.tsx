import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Car, Fill, FuelType } from "../lib/types";
import { formatGbp, formatPpl } from "../lib/utils";
import type { Palette } from "../theme";

type Uk = { petrol: number; diesel: number };

function useStrip(uk: Uk | null, fuel: FuelType, car: Car | undefined, fills: Fill[]) {
  const ukPpl = uk ? (fuel === "B7_STANDARD" || fuel === "B7_PREMIUM" ? uk.diesel : uk.petrol) : 0;
  const mine = fills.filter((f) => f.carId === car?.id);
  const avgPpl = mine.length ? mine.reduce((a, f) => a + f.ppl, 0) / mine.length : 0;
  const mpgs = mine.map((f) => f.mpg).filter((n): n is number => !!n);
  const avgMpg = mpgs.length ? mpgs.reduce((a, n) => a + n, 0) / mpgs.length : 0;
  const spend = mine.reduce((a, f) => a + f.pounds, 0);
  const miles = mine.reduce((a, f) => a + (f.miles ?? 0), 0);
  const pencePerMile = miles ? (spend / miles) * 100 : 0;
  const last = mine[0];
  const vsUk = avgPpl && ukPpl ? avgPpl - ukPpl : 0;
  const fuelWord = fuel === "B7_STANDARD" || fuel === "B7_PREMIUM" ? "diesel" : "petrol";
  return { ukPpl, avgPpl, avgMpg, spend, miles, pencePerMile, last, fillsCount: mine.length, vsUk, fuelWord };
}

export function StatsStrip({
  uk,
  fuel,
  car,
  fills,
  open,
  onToggle,
  c,
}: {
  uk: Uk | null;
  fuel: FuelType;
  car?: Car;
  fills: Fill[];
  open: boolean;
  onToggle: () => void;
  c: Palette;
}) {
  const s = useStrip(uk, fuel, car, fills);
  return (
    <Pressable onPress={onToggle} style={[styles.bar, { backgroundColor: c.raised }]}>
      <Cell c={c} label="UK" value={s.ukPpl ? formatPpl(s.ukPpl) : "—"} first />
      <Cell c={c} label="you" value={s.avgPpl ? formatPpl(s.avgPpl) : "—"} />
      <Cell c={c} label="mpg" value={s.avgMpg ? s.avgMpg.toFixed(1) : "—"} />
      <Cell c={c} label="p/mi" value={s.pencePerMile ? s.pencePerMile.toFixed(1) : "—"} />
      <Text style={{ color: c.muted, fontSize: 10, paddingRight: 4 }}>{open ? "▴" : "▾"}</Text>
    </Pressable>
  );
}

export function StatsPanel({
  uk,
  fuel,
  car,
  fills,
  c,
}: {
  uk: Uk | null;
  fuel: FuelType;
  car?: Car;
  fills: Fill[];
  c: Palette;
}) {
  const s = useStrip(uk, fuel, car, fills);
  const tiles = [
    [`UK ${s.fuelWord} avg`, s.ukPpl ? formatPpl(s.ukPpl) : "—"],
    [`${car?.name ?? "Car"} avg`, s.avgPpl ? formatPpl(s.avgPpl) : "—"],
    ["vs UK", s.vsUk ? `${s.vsUk < 0 ? "" : "+"}${s.vsUk.toFixed(1)}p` : "—"],
    ["mpg", s.avgMpg ? s.avgMpg.toFixed(1) : "—"],
    ["p / mile", s.pencePerMile ? `${s.pencePerMile.toFixed(1)}p` : "—"],
    ["spent", s.spend ? formatGbp(s.spend) : "—"],
    ["last fill", s.last ? formatPpl(s.last.ppl) : "—"],
    ["fills", s.fillsCount ? String(s.fillsCount) : "—"],
    ["miles", s.miles ? s.miles.toLocaleString() : "—"],
  ] as const;
  return (
    <View style={styles.grid}>
      {tiles.map(([label, value]) => (
        <View key={label} style={[styles.tile, { backgroundColor: c.raised }]}>
          <Text style={[styles.tileLabel, { color: c.muted }]} numberOfLines={1}>
            {label}
          </Text>
          <Text style={[styles.tileValue, { color: c.fg }]}>{value}</Text>
        </View>
      ))}
    </View>
  );
}

function Cell({ c, label, value, first }: { c: Palette; label: string; value: string; first?: boolean }) {
  return (
    <View style={[styles.cell, !first && { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: c.border }]}>
      <Text style={[styles.cellLabel, { color: c.muted }]}>{label}</Text>
      <Text style={[styles.cellValue, { color: c.fg }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flex: 1, flexDirection: "row", alignItems: "center", borderRadius: 8, minHeight: 36 },
  cell: { flex: 1, alignItems: "center", paddingVertical: 4 },
  cellLabel: { fontSize: 8, textTransform: "uppercase" },
  cellValue: { fontSize: 11, fontVariant: ["tabular-nums"], marginTop: 2 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 },
  tile: { width: "31%", borderRadius: 8, padding: 8, alignItems: "center" },
  tileLabel: { fontSize: 10, textTransform: "uppercase" },
  tileValue: { fontSize: 14, marginTop: 2, fontVariant: ["tabular-nums"] },
});
