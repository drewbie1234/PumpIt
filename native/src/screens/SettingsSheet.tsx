import { useState } from "react";
import { Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Segmented } from "../components/Segmented";
import { usePump } from "../lib/store";
import { FUEL_OPTIONS } from "../lib/types";
import type { Palette } from "../theme";

export function SettingsSheet({ open, onClose, c }: { open: boolean; onClose: () => void; c: Palette }) {
  const theme = usePump((s) => s.theme);
  const setTheme = usePump((s) => s.setTheme);
  const darkMap = usePump((s) => s.darkMap);
  const setDarkMap = usePump((s) => s.setDarkMap);
  const mapFuel = usePump((s) => s.mapFuel);
  const setMapFuel = usePump((s) => s.setMapFuel);
  const cars = usePump((s) => s.cars);
  const draftCarId = usePump((s) => s.draft.carId);
  const selectCar = usePump((s) => s.selectCar);
  const [privacy, setPrivacy] = useState(false);

  return (
    <Modal visible={open} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.surface, borderColor: c.border }]}>
        <View style={styles.head}>
          <Text style={{ color: c.fg, fontSize: 22, fontWeight: "700" }}>{privacy ? "Privacy" : "Settings"}</Text>
          <Pressable
            onPress={() => (privacy ? setPrivacy(false) : onClose())}
            style={styles.close}
          >
            <Text style={{ color: c.muted }}>✕</Text>
          </Pressable>
        </View>
        <ScrollView>
          {privacy ? (
            <Text style={{ color: c.fg, lineHeight: 22, paddingBottom: 24 }}>
              Pump It stores cars and fills only on this phone. Location is used to find nearby
              stations and is sent to FuelCosts.co.uk, OpenStreetMap and OSRM. No Pump It account,
              no ads, no analytics.{"\n\n"}
              Full policy: github.com/drewbie1234/PumpIt
            </Text>
          ) : (
            <>
              <Text style={[styles.label, { color: c.muted }]}>LOOK</Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Pressable
                  onPress={() => setTheme("light")}
                  style={[styles.themeBtn, { borderColor: theme === "light" ? c.primary : c.border }]}
                >
                  <Text style={{ color: c.fg }}>Light</Text>
                </Pressable>
                <Pressable
                  onPress={() => setTheme("dark")}
                  style={[styles.themeBtn, { borderColor: theme === "dark" ? c.primary : c.border }]}
                >
                  <Text style={{ color: c.fg }}>Dark</Text>
                </Pressable>
              </View>
              <Pressable
                onPress={() => setDarkMap(!darkMap)}
                style={[styles.mapToggle, { borderColor: darkMap ? c.primary : c.border }]}
              >
                <Text style={{ color: c.fg }}>{darkMap ? "Dark map on" : "Dark map off"}</Text>
              </Pressable>
              <Text style={{ color: c.muted, fontSize: 12, marginTop: 6 }}>
                Streets stay light unless you turn this on.
              </Text>
              {cars.length > 1 ? (
                <View style={{ marginTop: 16 }}>
                  <Segmented
                    c={c}
                    label="Active car"
                    value={draftCarId}
                    options={cars.map((x) => ({ value: x.id, label: x.name }))}
                    onChange={selectCar}
                  />
                </View>
              ) : null}
              <View style={{ marginTop: 16 }}>
                <Segmented c={c} label="Usual fuel" value={mapFuel} options={FUEL_OPTIONS} onChange={setMapFuel} />
              </View>
              <Text style={{ color: c.muted, fontSize: 12, marginTop: 16 }}>
                Economy is UK mpg. Fills stay on this phone.
              </Text>
              <Pressable onPress={() => setPrivacy(true)} style={[styles.themeBtn, { borderColor: c.border, marginTop: 12 }]}>
                <Text style={{ color: c.fg, fontWeight: "600" }}>Privacy policy</Text>
              </Pressable>
              <Pressable
                onPress={() => Linking.openURL("https://github.com/drewbie1234/PumpIt/blob/main/PRIVACY.md")}
                style={{ marginTop: 12, marginBottom: 24 }}
              >
                <Text style={{ color: c.primary }}>Open full policy</Text>
              </Pressable>
            </>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)" },
  sheet: { maxHeight: "80%", borderTopLeftRadius: 16, borderTopRightRadius: 16, borderTopWidth: 1, padding: 16 },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  close: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 11, fontWeight: "600", marginBottom: 8 },
  themeBtn: { flex: 1, height: 48, borderWidth: 1, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  mapToggle: { height: 48, borderWidth: 1, borderRadius: 8, alignItems: "center", justifyContent: "center", marginTop: 8 },
});
