import React from "react";
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Switch,
  Platform
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useCutter } from "../context/CutterContext";
import { useResponsive } from "../utils/responsive";

export default function RunAlertsModal({ visible, onClose }) {
  const {
    machinesFleet,
    currentMachineDef,
    alertPrefs,
    alertPermissionDenied,
    toggleAllAlerts,
    toggleMachineAlert,
    recentRunAlerts,
    sendTestRunAlert
  } = useCutter();

  const { rf } = useResponsive();
  const masterEnabled = !!alertPrefs?.enabled;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={styles.root}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={[styles.bellBadge, masterEnabled && styles.bellBadgeActive]}>
              <Ionicons
                name={masterEnabled ? "notifications" : "notifications-off-outline"}
                size={20}
                color={masterEnabled ? "#047857" : "#64748b"}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { fontSize: rf(16) }]}>
                Hourly Run-Start Alerts
              </Text>
              <Text style={[styles.subtitle, { fontSize: rf(11) }]}>
                Know immediately when a machine starts cutting each hour
              </Text>
            </View>
          </View>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose} activeOpacity={0.7}>
            <Ionicons name="close" size={22} color="#0f172a" />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}
        >
          {/* Master Toggle Card */}
          <View style={[styles.card, masterEnabled && styles.cardActive]}>
            <View style={styles.toggleRow}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={[styles.cardTitle, { fontSize: rf(14) }]}>
                  Enable Run-Start Notifications
                </Text>
                <Text style={[styles.cardDesc, { fontSize: rf(11) }]}>
                  Alerts you once per hour when an enabled machine logs its first cut pulse.
                </Text>
              </View>
              <Switch
                value={masterEnabled}
                onValueChange={(val) => toggleAllAlerts(val)}
                trackColor={{ false: "#cbd5e1", true: "#6ee7b7" }}
                thumbColor={masterEnabled ? "#047857" : "#f8fafc"}
              />
            </View>

            {alertPermissionDenied && (
              <View style={styles.warnBox}>
                <Ionicons name="warning-outline" size={16} color="#92400e" />
                <Text style={[styles.warnText, { fontSize: rf(10.5) }]}>
                  Notifications are blocked in device settings. Enable them for this app to receive push alerts.
                </Text>
              </View>
            )}
          </View>

          {/* Per-Machine Alert Selection */}
          <View style={styles.card}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionLabel, { fontSize: rf(11) }]}>
                MONITORED MACHINES ({machinesFleet.length})
              </Text>
              <Text style={[styles.sectionHint, { fontSize: rf(10) }]}>
                Choose which lines trigger alerts
              </Text>
            </View>

            {machinesFleet.map((mach, idx) => {
              const isOn =
                alertPrefs?.machines?.[mach.machineId] === undefined
                  ? true
                  : !!alertPrefs.machines[mach.machineId];
              const rate = Number(
                mach.meterCount !== undefined ? mach.meterCount : mach.defaultMeterCount
              );
              const isDown = mach.status === "DOWNTIME";

              return (
                <View
                  key={mach.machineId}
                  style={[
                    styles.machineRow,
                    idx === machinesFleet.length - 1 && { borderBottomWidth: 0, paddingBottom: 2 }
                  ]}
                >
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <View
                        style={[
                          styles.statusDot,
                          { backgroundColor: isDown ? "#dc2626" : "#16a34a" }
                        ]}
                      />
                      <Text
                        style={[styles.machineName, { fontSize: rf(13) }]}
                        numberOfLines={1}
                      >
                        {mach.machineName || mach.machineId}
                      </Text>
                    </View>
                    <Text style={[styles.machineMeta, { fontSize: rf(10) }]}>
                      {mach.machineId} • {rate.toFixed(2)} m/pulse 🔒
                    </Text>
                  </View>
                  <Switch
                    value={masterEnabled && isOn}
                    disabled={!masterEnabled}
                    onValueChange={(val) => toggleMachineAlert(mach.machineId, val)}
                    trackColor={{ false: "#e2e8f0", true: "#6ee7b7" }}
                    thumbColor={masterEnabled && isOn ? "#047857" : "#f1f5f9"}
                  />
                </View>
              );
            })}
          </View>

          {/* Quick Test Button */}
          <TouchableOpacity
            style={styles.testBtn}
            onPress={() => sendTestRunAlert(currentMachineDef)}
            activeOpacity={0.8}
          >
            <Ionicons name="notifications-outline" size={16} color="#0d6efd" />
            <Text style={[styles.testBtnText, { fontSize: rf(12) }]}>
              Send Test Run Alert ({currentMachineDef?.machineName || "Active Machine"})
            </Text>
          </TouchableOpacity>

          {/* Recent Run-Start Activity Log */}
          <View style={styles.card}>
            <Text style={[styles.sectionLabel, { fontSize: rf(11), marginBottom: 8 }]}>
              RECENT HOURLY START ALERTS
            </Text>
            {recentRunAlerts.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="checkmark-circle-outline" size={26} color="#94a3b8" />
                <Text style={[styles.emptyTitle, { fontSize: rf(12) }]}>
                  No run-start alerts yet this session
                </Text>
                <Text style={[styles.emptySub, { fontSize: rf(10.5) }]}>
                  When an enabled machine logs its first cut of an hour, it will appear here and notify your device.
                </Text>
              </View>
            ) : (
              recentRunAlerts.map((item) => (
                <View key={item.id} style={styles.logRow}>
                  <View style={styles.logIcon}>
                    <Ionicons name="play" size={12} color="#047857" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.logTitle, { fontSize: rf(12) }]}>
                      {item.machineName}
                      {item.isTest ? " (Test)" : ""}
                    </Text>
                    <Text style={[styles.logSub, { fontSize: rf(10.5) }]}>
                      Hour {item.hourWindow} • First cut at {item.timeString}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#f8fafc"
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: Platform.OS === "ios" ? 18 : 14,
    paddingBottom: 14,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0"
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1
  },
  bellBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "#f1f5f9",
    alignItems: "center",
    justifyContent: "center"
  },
  bellBadgeActive: {
    backgroundColor: "#d1fae5"
  },
  title: {
    fontWeight: "800",
    color: "#0f172a"
  },
  subtitle: {
    color: "#64748b",
    marginTop: 1
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#f1f5f9",
    alignItems: "center",
    justifyContent: "center"
  },
  body: {
    padding: 16,
    gap: 14,
    paddingBottom: 36
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0"
  },
  cardActive: {
    borderColor: "#6ee7b7",
    backgroundColor: "#f0fdf4"
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  cardTitle: {
    fontWeight: "800",
    color: "#0f172a"
  },
  cardDesc: {
    color: "#475569",
    marginTop: 3,
    lineHeight: 16
  },
  warnBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 10,
    padding: 10,
    borderRadius: 8,
    backgroundColor: "#fef3c7",
    borderWidth: 1,
    borderColor: "#fde68a"
  },
  warnText: {
    flex: 1,
    color: "#92400e",
    fontWeight: "600"
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8
  },
  sectionLabel: {
    fontWeight: "800",
    color: "#64748b",
    letterSpacing: 0.5
  },
  sectionHint: {
    color: "#94a3b8"
  },
  machineRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9"
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4
  },
  machineName: {
    fontWeight: "700",
    color: "#0f172a",
    flex: 1
  },
  machineMeta: {
    color: "#64748b",
    marginTop: 2,
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace"
  },
  testBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: "#eff6ff",
    borderWidth: 1,
    borderColor: "#bfdbfe"
  },
  testBtnText: {
    color: "#0d6efd",
    fontWeight: "700"
  },
  emptyBox: {
    alignItems: "center",
    paddingVertical: 18,
    gap: 4
  },
  emptyTitle: {
    fontWeight: "700",
    color: "#475569",
    marginTop: 4
  },
  emptySub: {
    color: "#94a3b8",
    textAlign: "center",
    lineHeight: 15
  },
  logRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9"
  },
  logIcon: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: "#d1fae5",
    alignItems: "center",
    justifyContent: "center"
  },
  logTitle: {
    fontWeight: "700",
    color: "#0f172a"
  },
  logSub: {
    color: "#64748b",
    marginTop: 1
  }
});
