import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Svg, { Circle, Polyline, Text as SvgText } from "react-native-svg";
import { IconChevron, IconEdit } from "../components/Icons";
import { Segmented } from "../components/Segmented";
import { usePump } from "../lib/store";
import { formatGbp, formatMpg, formatPpl, statsFor } from "../lib/utils";
import type { Palette } from "../theme";

export function StatsScreen({ c }: { c: Palette }) {
  const { cars, fills, statsCarId, setStatsCar, deleteFill, setTab, startEdit } = usePump();
  const carId = cars.some((x) => x.id === statsCarId) ? statsCarId : cars[0]?.id;
  const chronological = fills.filter((f) => f.carId === carId).slice().reverse();
  const newestFirst = fills.filter((f) => f.carId === carId);
  const s = statsFor(fills, carId);
  const pplVals = chronological.map((f) => f.ppl);
  const mpgVals = chronological.map((f) => f.mpg).filter((n): n is number => !!n);
  const last = s.last;
  const vsAvg = last && s.avgPpl ? last.ppl - s.avgPpl : 0;
  const carOptions = cars.map((x) => ({ value: x.id, label: x.name }));
  const [openPpl, setOpenPpl] = useState(true);
  const [openMpg, setOpenMpg] = useState(true);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ padding: 12, paddingBottom: 32 }}>
      <Text style={{ color: c.fg, fontSize: 24, fontWeight: "700" }}>Your fuel</Text>
      {cars.length > 1 ? (
        <View style={{ marginTop: 12 }}>
          <Segmented c={c} label="Car" value={carId ?? ""} options={carOptions} onChange={setStatsCar} />
        </View>
      ) : null}

      {s.count === 0 ? (
        <View style={[styles.empty, { backgroundColor: c.surface }]}>
          <Text style={{ color: c.muted }}>No fills on this car yet.</Text>
          <Pressable onPress={() => setTab("log")} style={[styles.cta, { backgroundColor: c.primary }]}>
            <Text style={{ color: c.primaryFg, fontWeight: "700" }}>Log first fill</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 16 }}>
            <Tile c={c} label="Average" value={s.avgPpl ? formatPpl(s.avgPpl) : "—"} accent />
            <Tile c={c} label="mpg" value={s.avgMpg ? s.avgMpg.toFixed(1) : "—"} />
            <Tile c={c} label="p / mile" value={s.pencePerMile ? `${s.pencePerMile.toFixed(1)}p` : "—"} />
            <Tile c={c} label="Spend" value={s.spend ? formatGbp(s.spend) : "—"} />
          </View>
          {last ? (
            <Text style={{ color: c.muted, marginTop: 12 }}>
              Last fill {formatPpl(last.ppl)}
              {vsAvg
                ? vsAvg < 0
                  ? ` · ${Math.abs(vsAvg).toFixed(1)}p below your average`
                  : ` · ${vsAvg.toFixed(1)}p above your average`
                : ""}
              {s.miles ? ` · ${s.miles.toLocaleString()} mi logged` : ""}
            </Text>
          ) : null}

          <ChartBlock
            c={c}
            title="p / litre"
            open={openPpl}
            onToggle={() => setOpenPpl((v) => !v)}
            values={pplVals}
            color={c.primary}
            format={(n) => n.toFixed(1) + "p"}
            empty="Log one more fill for the line."
          />
          <ChartBlock
            c={c}
            title="mpg (UK)"
            open={openMpg}
            onToggle={() => setOpenMpg((v) => !v)}
            values={mpgVals}
            color={c.cheap}
            format={(n) => n.toFixed(1)}
            empty="Needs two fills with rising mileage."
          />

          <Text style={[styles.section, { color: c.muted }]}>History</Text>
          {newestFirst.map((f) => (
            <View key={f.id} style={[styles.hist, { backgroundColor: c.surface }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.fg }}>
                  {formatPpl(f.ppl)}
                  {f.mpg ? ` · ${formatMpg(f.mpg)}` : ""}
                  {f.miles ? ` · ${f.miles} mi` : ""}
                </Text>
                <Text style={{ color: c.muted, fontSize: 12 }} numberOfLines={1}>
                  {new Date(f.date).toLocaleDateString("en-GB")}
                  {f.stationName ? ` · ${f.stationName}` : ""} · {f.litres} L · {formatGbp(f.pounds)}
                </Text>
              </View>
              <Pressable onPress={() => startEdit(f.id)} style={styles.histBtn} accessibilityLabel="Edit fill">
                <IconEdit color={c.primary} size={16} />
              </Pressable>
              <Pressable onPress={() => deleteFill(f.id)} style={styles.histBtn}>
                <Text style={{ color: c.muted, fontSize: 12 }}>Del</Text>
              </Pressable>
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}

function ChartBlock({
  c,
  title,
  open,
  onToggle,
  values,
  color,
  format,
  empty,
}: {
  c: Palette;
  title: string;
  open: boolean;
  onToggle: () => void;
  values: number[];
  color: string;
  format: (n: number) => string;
  empty: string;
}) {
  const min = values.length ? Math.min(...values) : 0;
  const max = values.length ? Math.max(...values) : 0;
  return (
    <View style={{ marginTop: 16 }}>
      <Pressable onPress={onToggle} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ color: c.muted, fontWeight: "600" }}>{title}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          {values.length > 1 ? (
            <Text style={{ color: c.fg, fontSize: 12 }}>
              {format(min)} – {format(max)}
            </Text>
          ) : null}
          <View style={{ transform: [{ rotate: open ? "0deg" : "-90deg" }] }}>
            <IconChevron color={c.muted} />
          </View>
        </View>
      </Pressable>
      {open ? (
        <View style={[styles.chart, { borderColor: c.border, backgroundColor: c.surface, height: values.length > 1 ? 160 : 72 }]}>
          {values.length > 1 ? <LineChart values={values} color={color} labelColor={c.muted} format={format} /> : <Text style={{ color: c.muted }}>{empty}</Text>}
        </View>
      ) : null}
    </View>
  );
}

function LineChart({
  values,
  color,
  labelColor,
  format,
}: {
  values: number[];
  color: string;
  labelColor: string;
  format: (n: number) => string;
}) {
  const { width } = useWindowDimensions();
  const w = Math.max(200, width - 48);
  const h = 136;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pad = (max - min) * 0.15 || 1;
  const lo = min - pad;
  const hi = max + pad;
  const left = 8;
  const right = w - 8;
  const top = 16;
  const bottom = h - 20;
  const pts = values.map((v, i) => {
    const x = left + (i / Math.max(1, values.length - 1)) * (right - left);
    const y = bottom - ((v - lo) / (hi - lo)) * (bottom - top);
    return { x, y, v };
  });
  const d = pts.map((p) => `${p.x},${p.y}`).join(" ");
  return (
    <Svg width={w} height={h}>
      <Polyline points={`${left},${bottom} ${right},${bottom}`} stroke={labelColor} strokeWidth={1} opacity={0.35} />
      <Polyline points={d} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      {pts.map((p, i) => (
        <Circle key={i} cx={p.x} cy={p.y} r={i === pts.length - 1 ? 4 : 3} fill={color} />
      ))}
      <SvgText x={left} y={12} fill={labelColor} fontSize="10">
        {format(max)}
      </SvgText>
      <SvgText x={left} y={h - 4} fill={labelColor} fontSize="10">
        {format(min)}
      </SvgText>
    </Svg>
  );
}

function Tile({ c, label, value, accent }: { c: Palette; label: string; value: string; accent?: boolean }) {
  return (
    <View style={[styles.tile, { backgroundColor: c.surface }]}>
      <Text style={{ color: c.muted, fontSize: 11, textTransform: "uppercase" }}>{label}</Text>
      <Text style={{ color: accent ? c.primary : c.fg, fontSize: 22 }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { marginTop: 24, borderRadius: 12, padding: 24, alignItems: "center" },
  cta: { marginTop: 16, height: 44, paddingHorizontal: 20, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  tile: { width: "48%", borderRadius: 12, padding: 12 },
  section: { marginTop: 20, marginBottom: 8, fontWeight: "600" },
  chart: { marginTop: 8, borderWidth: 1, borderRadius: 12, padding: 12, justifyContent: "center" },
  hist: { flexDirection: "row", alignItems: "center", borderRadius: 8, padding: 12, marginBottom: 8, gap: 4 },
  histBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
});
