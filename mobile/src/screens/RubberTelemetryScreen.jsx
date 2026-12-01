import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Platform
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useCutter } from "../context/CutterContext";
import { useResponsive } from "../utils/responsive";

export default function RubberTelemetryScreen() {
  const { setCurrentModule, currentUser, logout, currentTimeSLST } = useCutter();
  const insets = useSafeAreaInsets();
  const { rf } = useResponsive();

  const primaryNode = {
    nodeId: "ESP32-NODE-01",
    name: "Node ESP32-NODE-01",
    location: "Field Deployment",
    status: "online",
    currentTemperature: 31.26,
    currentBattery: 77,
    currentRssi: -77,
    totalBursts: 6,
    lastSeen: "2026-09-29 23:12:01 (+05:30 SLST)"
  };

  const burstPackets = [
    { id: "PKT-006", temp: 31.26, battery: 77, rssi: -77, time: "23:12:01", status: "ACK" },
    { id: "PKT-005", temp: 31.18, battery: 78, rssi: -78, time: "23:10:00", status: "ACK" },
    { id: "PKT-004", temp: 31.05, battery: 78, rssi: -76, time: "23:08:00", status: "ACK" },
    { id: "PKT-003", temp: 30.95, battery: 79, rssi: -79, time: "23:06:00", status: "ACK" },
    { id: "PKT-002", temp: 30.82, battery: 79, rssi: -77, time: "23:04:00", status: "ACK" },
    { id: "PKT-001", temp: 30.70, battery: 80, rssi: -75, time: "23:02:00", status: "ACK" }
  ];

  return (
    <View style={styles.wrapper}>
      {/* Header Bar */}
      <View
        style={[
          styles.header,
          {
            paddingTop: Math.max(insets.top + 8, 14),
            paddingBottom: 10,
            paddingHorizontal: 16
          }
        ]}
      >
        <View style={styles.headerLeft}>
          <View style={styles.logoBox}>
            <Ionicons name="water" size={18} color="#059669" />
          </View>
          <View>
            <Text style={[styles.headerTitle, { fontSize: rf(14) }]}>
              Rubber IOT Implementation
            </Text>
            <Text style={[styles.headerSubtitle, { fontSize: rf(9) }]}>
              KATANA RUBBER PROCESSING • HAYLEYS
            </Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          {/* Quick Module Switcher Buttons */}
          <TouchableOpacity
            style={styles.moduleBtn}
            onPress={() => setCurrentModule("portal")}
            activeOpacity={0.7}
          >
            <Ionicons name="grid-outline" size={15} color="#0d6efd" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.moduleBtn}
            onPress={() => setCurrentModule("cutter")}
            activeOpacity={0.7}
          >
            <Ionicons name="cut-outline" size={15} color="#0d6efd" />
          </TouchableOpacity>

          {/* User Sign Out */}
          <TouchableOpacity
            style={styles.signOutBtn}
            onPress={logout}
            activeOpacity={0.7}
          >
            <Ionicons name="log-out-outline" size={15} color="#dc2626" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 24, 28) }
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Breadcrumb row */}
        <View style={styles.breadcrumbRow}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => setCurrentModule("portal")}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={14} color="#64748b" style={{ marginRight: 4 }} />
            <Text style={[styles.backBtnText, { fontSize: rf(11.5) }]}>
              Katana Portal
            </Text>
          </TouchableOpacity>

          <View style={styles.badgeOnline}>
            <View style={styles.dotOnline} />
            <Text style={[styles.badgeOnlineText, { fontSize: rf(10) }]}>
              WSN Active
            </Text>
          </View>
        </View>

        {/* 4 Telemetry KPI Cards in 2x2 Grid */}
        <View style={styles.kpiGrid}>
          {/* Card 1: Node ID */}
          <View style={styles.kpiCard}>
            <View style={styles.kpiHeader}>
              <Text style={[styles.kpiLabel, { fontSize: rf(9.5) }]}>WSN SENSOR NODE</Text>
              <View style={[styles.kpiIcon, { backgroundColor: "rgba(16, 185, 129, 0.1)" }]}>
                <Ionicons name="radio-outline" size={15} color="#059669" />
              </View>
            </View>
            <Text style={[styles.kpiValue, { fontSize: rf(16) }]}>
              {primaryNode.nodeId}
            </Text>
            <Text style={[styles.kpiFooter, { fontSize: rf(10) }]}>
              Status: <Text style={{ color: "#059669", fontWeight: "700" }}>Online</Text> • Field
            </Text>
          </View>

          {/* Card 2: Chamber Temperature */}
          <View style={styles.kpiCard}>
            <View style={styles.kpiHeader}>
              <Text style={[styles.kpiLabel, { fontSize: rf(9.5) }]}>CHAMBER TEMP</Text>
              <View style={[styles.kpiIcon, { backgroundColor: "rgba(239, 68, 68, 0.1)" }]}>
                <Ionicons name="thermometer-outline" size={15} color="#dc2626" />
              </View>
            </View>
            <Text style={[styles.kpiValue, { fontSize: rf(16), color: "#dc2626" }]}>
              {primaryNode.currentTemperature.toFixed(2)} °C
            </Text>
            <Text style={[styles.kpiFooter, { fontSize: rf(10) }]}>
              Thermal: <Text style={{ color: "#059669", fontWeight: "700" }}>Optimal Curing</Text>
            </Text>
          </View>

          {/* Card 3: RSSI */}
          <View style={styles.kpiCard}>
            <View style={styles.kpiHeader}>
              <Text style={[styles.kpiLabel, { fontSize: rf(9.5) }]}>SIGNAL (RSSI)</Text>
              <View style={[styles.kpiIcon, { backgroundColor: "rgba(13, 110, 253, 0.1)" }]}>
                <Ionicons name="wifi-outline" size={15} color="#0d6efd" />
              </View>
            </View>
            <Text style={[styles.kpiValue, { fontSize: rf(16), color: "#0d6efd" }]}>
              {primaryNode.currentRssi} dBm
            </Text>
            <Text style={[styles.kpiFooter, { fontSize: rf(10) }]}>
              Link: <Text style={{ color: "#0f172a", fontWeight: "700" }}>Strong Signal</Text>
            </Text>
          </View>

          {/* Card 4: Battery & Bursts */}
          <View style={styles.kpiCard}>
            <View style={styles.kpiHeader}>
              <Text style={[styles.kpiLabel, { fontSize: rf(9.5) }]}>BATTERY LEVEL</Text>
              <View style={[styles.kpiIcon, { backgroundColor: "rgba(245, 158, 11, 0.1)" }]}>
                <Ionicons name="battery-charging-outline" size={15} color="#d97706" />
              </View>
            </View>
            <Text style={[styles.kpiValue, { fontSize: rf(16), color: "#d97706" }]}>
              {primaryNode.currentBattery}%
            </Text>
            <Text style={[styles.kpiFooter, { fontSize: rf(10) }]}>
              Bursts: <Text style={{ color: "#0f172a", fontWeight: "700" }}>{primaryNode.totalBursts} logged</Text>
            </Text>
          </View>
        </View>

        {/* Burst Packets Table Card */}
        <View style={styles.tableCard}>
          <View style={styles.tableCardHeader}>
            <Ionicons name="file-tray-stacked-outline" size={18} color="#059669" style={{ marginRight: 8 }} />
            <Text style={[styles.tableCardTitle, { fontSize: rf(14) }]}>
              WSN Burst Packets Log
            </Text>
          </View>

          <View style={styles.tableHeaderRow}>
            <Text style={[styles.thCol, { flex: 1.2, fontSize: rf(10.5) }]}>PACKET</Text>
            <Text style={[styles.thCol, { flex: 1, fontSize: rf(10.5) }]}>TEMP</Text>
            <Text style={[styles.thCol, { flex: 1, fontSize: rf(10.5) }]}>TIME</Text>
            <Text style={[styles.thCol, { flex: 0.9, textAlign: "right", fontSize: rf(10.5) }]}>STATUS</Text>
          </View>

          {burstPackets.map((pkt, idx) => (
            <View key={pkt.id} style={[styles.tableRow, idx % 2 === 1 && styles.tableRowAlt]}>
              <Text style={[styles.tdColBold, { flex: 1.2, fontSize: rf(11) }]}>{pkt.id}</Text>
              <Text style={[styles.tdCol, { flex: 1, fontSize: rf(11), color: "#dc2626" }]}>
                {pkt.temp.toFixed(2)}°C
              </Text>
              <Text style={[styles.tdCol, { flex: 1, fontSize: rf(10.5), color: "#64748b" }]}>
                {pkt.time}
              </Text>
              <View style={{ flex: 0.9, alignItems: "flex-end" }}>
                <View style={styles.ackPill}>
                  <Text style={[styles.ackText, { fontSize: rf(9) }]}>{pkt.status}</Text>
                </View>
              </View>
            </View>
          ))}
        </View>

        <Text style={[styles.timestampNotice, { fontSize: rf(10.5) }]}>
          Last Seen: {primaryNode.lastSeen}
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    backgroundColor: "#f8fafc"
  },
  header: {
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center"
  },
  logoBox: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: "rgba(16, 185, 129, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.25)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10
  },
  headerTitle: {
    fontWeight: "800",
    color: "#0f172a"
  },
  headerSubtitle: {
    fontWeight: "700",
    color: "#059669",
    letterSpacing: 0.4
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center"
  },
  moduleBtn: {
    padding: 7,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#ffffff",
    marginRight: 6
  },
  signOutBtn: {
    padding: 7,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#fecaca",
    backgroundColor: "#fff1f2"
  },
  scrollContent: {
    padding: 16
  },
  breadcrumbRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6
  },
  backBtnText: {
    color: "#475569",
    fontWeight: "600"
  },
  badgeOnline: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(16, 185, 129, 0.12)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999
  },
  dotOnline: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#10b981",
    marginRight: 6
  },
  badgeOnlineText: {
    color: "#059669",
    fontWeight: "800"
  },
  kpiGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginBottom: 16
  },
  kpiCard: {
    width: "48%",
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginBottom: 10,
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2
  },
  kpiHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6
  },
  kpiLabel: {
    color: "#64748b",
    fontWeight: "800",
    letterSpacing: 0.3
  },
  kpiIcon: {
    width: 26,
    height: 26,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center"
  },
  kpiValue: {
    fontWeight: "800",
    color: "#0f172a",
    fontFamily: Platform.OS === "ios" ? "Courier" : "monospace",
    marginBottom: 6
  },
  kpiFooter: {
    color: "#64748b",
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
    paddingTop: 6
  },
  tableCard: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    overflow: "hidden",
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 14
  },
  tableCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
    backgroundColor: "#fafafa"
  },
  tableCardTitle: {
    fontWeight: "800",
    color: "#0f172a"
  },
  tableHeaderRow: {
    flexDirection: "row",
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: "#f8fafc",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0"
  },
  thCol: {
    color: "#64748b",
    fontWeight: "800"
  },
  tableRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9"
  },
  tableRowAlt: {
    backgroundColor: "#fafbfc"
  },
  tdCol: {
    color: "#0f172a",
    fontFamily: Platform.OS === "ios" ? "Courier" : "monospace"
  },
  tdColBold: {
    color: "#0f172a",
    fontWeight: "700",
    fontFamily: Platform.OS === "ios" ? "Courier" : "monospace"
  },
  ackPill: {
    backgroundColor: "#dcfce7",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4
  },
  ackText: {
    color: "#15803d",
    fontWeight: "800"
  },
  timestampNotice: {
    color: "#64748b",
    textAlign: "center",
    fontFamily: Platform.OS === "ios" ? "Courier" : "monospace"
  }
});