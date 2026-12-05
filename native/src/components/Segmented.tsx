import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Palette } from "../theme";

type Option<T extends string | number> = { value: T; label: string };

export function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
  c,
  compact,
}: {
  label: string;
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
  c: Palette;
  compact?: boolean;
}) {
  return (
    <View style={compact ? styles.compact : styles.wrap}>
      <Text
        style={[
          styles.label,
          { color: c.muted },
          compact ? styles.labelCompact : styles.labelBlock,
        ]}
        numberOfLines={2}
      >
        {label}
      </Text>
      <View style={[styles.row, { backgroundColor: c.raised }, compact && { borderRadius: 999, padding: 2 }]}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable
              key={String(o.value)}
              onPress={() => onChange(o.value)}
              style={[
                styles.chip,
                compact ? styles.chipSm : styles.chipMd,
                on && { backgroundColor: c.primary },
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  { color: on ? c.primaryFg : c.muted },
                  compact && { fontSize: 11, fontWeight: "500" },
                ]}
              >
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  compact: { flexDirection: "row", alignItems: "center", gap: 8 },
  label: { fontWeight: "600", textTransform: "uppercase" },
  labelCompact: { width: 44, fontSize: 9, lineHeight: 11 },
  labelBlock: { fontSize: 11, letterSpacing: 0.4 },
  row: { flex: 1, flexDirection: "row", borderRadius: 8, padding: 3, gap: 2 },
  chip: { flex: 1, alignItems: "center", justifyContent: "center", borderRadius: 999 },
  chipSm: { height: 28 },
  chipMd: { height: 44, borderRadius: 6 },
  chipText: { fontSize: 13, fontWeight: "600" },
});
