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

export default function PortalHubScreen() {
  const { setCurrentModule, currentUser, logout, currentTimeSLST } = useCutter();
  const insets = useSafeAreaInsets();
  const { rf, isSmallPhone } = useResponsive();

  return (
    <View style={styles.wrapper}>
      {/* Sleek Header Bar */}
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
            <Ionicons name="hardware-chip" size={18} color="#0d6efd" />
          </View>
          <View>
            <Text style={[styles.headerTitle, { fontSize: rf(14) }]}>
              Katana IoT Portal
            </Text>
            <Text style={[styles.headerSubtitle, { fontSize: rf(9) }]}>
              HAYLEYS ECO SOLUTIONS KATANA
            </Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          {/* Clock Pill */}
          <View style={styles.clockPill}>
            <Ionicons name="time-outline" size={12} color="#0d6efd" style={{ marginRight: 4 }} />
            <Text style={[styles.clockText, { fontSize: rf(10) }]}>
              {currentTimeSLST.timeString}
            </Text>
          </View>

          {/* User Avatar Circle */}
          <View style={styles.avatarCircle}>
            <Text style={[styles.avatarText, { fontSize: rf(11) }]}>
              {(currentUser?.username || "A").charAt(0).toUpperCase()}
            </Text>
          </View>

          {/* Sign Out Button */}
          <TouchableOpacity
            style={styles.signOutBtn}
            onPress={logout}
            activeOpacity={0.7}
          >
            <Ionicons name="log-out-outline" size={15} color="#dc2626" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Main Body */}
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 24, 28) }
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Banner Section */}
        <View style={styles.bannerSection}>
          <View style={styles.hubBadge}>
            <Text style={[styles.hubBadgeText, { fontSize: rf(9.5) }]}>
              KATANA MANUFACTURING FACILITY • IOT HUB
            </Text>
          </View>
          <Text style={[styles.bannerTitle, { fontSize: rf(19) }]}>
            Hayleys Eco Solutions Katana IOT implementation
          </Text>
          <Text style={[styles.bannerDesc, { fontSize: rf(12) }]}>
            Choose an operational IoT implementation below to access real-time equipment telemetry and production analytics:
          </Text>
        </View>

        {/* 1. Toyo Cutter IoT Card */}
        <View style={[styles.moduleCard, styles.moduleCardCutter]}>
          <View style={styles.cardTopRow}>
            {/* Unique Favicon: Rotary Cutter Blade / Scissors */}
            <View style={[styles.iconBox, styles.iconBoxCutter]}>
              <Ionicons name="cut" size={28} color="#0d6efd" />
            </View>
            <View style={styles.statusPillCutter}>
              <View style={styles.statusDotCutter} />
              <Text style={[styles.statusPillTextCutter, { fontSize: rf(9.5) }]}>
                3 LINES MONITORED
              </Text>
            </View>
          </View>

          <Text style={[styles.cardTitle, { fontSize: rf(16.5) }]}>
            Toyo Cutter IOT Implementation
          </Text>
          <Text style={[styles.cardSector, { fontSize: rf(11.5) }]}>
            Toyo Cushion Lanka • Coir Fleece Processing Lines
          </Text>

          <Text style={[styles.cardDescription, { fontSize: rf(12) }]}>
            Continuous rotary encoder telemetry for fleece cutting equipment. Tracks calibrated linear meters (m = pulses × factor), machine-specific production orders, downtime incidents, and generates audit-ready PDF reports.
          </Text>

          {/* Specs Mini Table */}
          <View style={styles.specsBox}>
            <View style={styles.specsRow}>
              <Text style={[styles.specsLabel, { fontSize: rf(11) }]}>Monitored Lines:</Text>
              <Text style={[styles.specsValue, { fontSize: rf(11) }]}>3 Cutting & Trimming Units</Text>
            </View>
            <View style={[styles.specsRow, styles.specsBorder]}>
              <Text style={[styles.specsLabel, { fontSize: rf(11) }]}>Telemetry Rule:</Text>
              <Text style={[styles.specsValueHighlight, { fontSize: rf(11) }]}>1 Pulse = Configured Meters</Text>
            </View>
            <View style={styles.specsRow}>
              <Text style={[styles.specsLabel, { fontSize: rf(11) }]}>Reports:</Text>
              <Text style={[styles.specsValue, { fontSize: rf(11) }]}>Single-Page Audit PDF Engine</Text>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.actionBtn, styles.actionBtnCutter]}
            onPress={() => setCurrentModule("cutter")}
            activeOpacity={0.85}
          >
            <Ionicons name="cut-outline" size={18} color="#ffffff" style={{ marginRight: 6 }} />
            <Text style={[styles.actionBtnText, { fontSize: rf(13.5) }]}>
              Navigate to Toyo Cutter IOT
            </Text>
            <Ionicons name="arrow-forward" size={16} color="#ffffff" style={{ marginLeft: 6 }} />
          </TouchableOpacity>
        </View>

        {/* 2. Rubber IoT Card */}
        <View style={[styles.moduleCard, styles.moduleCardRubber]}>
          <View style={styles.cardTopRow}>
            {/* Unique Favicon: Latex Droplet */}
            <View style={[styles.iconBox, styles.iconBoxRubber]}>
              <Ionicons name="water" size={28} color="#059669" />
            </View>
            <View style={styles.statusPillRubber}>
              <View style={styles.statusDotRubber} />
              <Text style={[styles.statusPillTextRubber, { fontSize: rf(9.5) }]}>
                WSN GRID ONLINE
              </Text>
            </View>
          </View>

          <Text style={[styles.cardTitle, { fontSize: rf(16.5) }]}>
            Rubber IOT Implementation
          </Text>
          <Text style={[styles.cardSectorRubber, { fontSize: rf(11.5) }]}>
            Katana Rubber Processing • Hayleys Eco Solutions
          </Text>

          <Text style={[styles.cardDescription, { fontSize: rf(12) }]}>
            Wireless sensor network telemetry for rubber processing and field deployment stations. Real-time ESP32 node battery health, environmental temperature sensing, burst packet telemetry, and signal RSSI diagnostics.
          </Text>

          {/* Specs Mini Table */}
          <View style={styles.specsBox}>
            <View style={styles.specsRow}>
              <Text style={[styles.specsLabel, { fontSize: rf(11) }]}>Sensor Node:</Text>
              <Text style={[styles.specsValue, { fontSize: rf(11) }]}>ESP32-NODE-01 (Field Deployment)</Text>
            </View>
            <View style={[styles.specsRow, styles.specsBorder]}>
              <Text style={[styles.specsLabel, { fontSize: rf(11) }]}>Sensors:</Text>
              <Text style={[styles.specsValueHighlightRubber, { fontSize: rf(11) }]}>Temp 31.26°C • Battery 77%</Text>
            </View>
            <View style={styles.specsRow}>
              <Text style={[styles.specsLabel, { fontSize: rf(11) }]}>Transmission:</Text>
              <Text style={[styles.specsValue, { fontSize: rf(11) }]}>WSN Burst Packets (-77 dBm)</Text>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.actionBtn, styles.actionBtnRubber]}
            onPress={() => setCurrentModule("rubber")}
            activeOpacity={0.85}
          >
            <Ionicons name="water-outline" size={18} color="#ffffff" style={{ marginRight: 6 }} />
            <Text style={[styles.actionBtnText, { fontSize: rf(13.5) }]}>
              Navigate to Rubber IOT
            </Text>
            <Ionicons name="arrow-forward" size={16} color="#ffffff" style={{ marginLeft: 6 }} />
          </TouchableOpacity>
        </View>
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
    backgroundColor: "rgba(13, 110, 253, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(13, 110, 253, 0.2)",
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
    color: "#0d6efd",
    letterSpacing: 0.4
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center"
  },
  clockPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginRight: 8
  },
  clockText: {
    color: "#475569",
    fontWeight: "700",
    fontFamily: Platform.OS === "ios" ? "Courier" : "monospace"
  },
  avatarCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#0d6efd",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 6
  },
  avatarText: {
    color: "#ffffff",
    fontWeight: "800"
  },
  signOutBtn: {
    padding: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#fecaca",
    backgroundColor: "#fff1f2"
  },
  scrollContent: {
    padding: 16
  },
  bannerSection: {
    alignItems: "center",
    marginVertical: 14,
    paddingHorizontal: 8
  },
  hubBadge: {
    backgroundColor: "rgba(13, 110, 253, 0.08)",
    borderColor: "rgba(13, 110, 253, 0.2)",
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginBottom: 8
  },
  hubBadgeText: {
    color: "#0d6efd",
    fontWeight: "800",
    letterSpacing: 0.5
  },
  bannerTitle: {
    fontWeight: "800",
    color: "#0f172a",
    textAlign: "center",
    marginBottom: 6
  },
  bannerDesc: {
    color: "#64748b",
    textAlign: "center",
    lineHeight: 18,
    maxWidth: 380
  },
  moduleCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3
  },
  moduleCardCutter: {
    borderColor: "#bfdbfe"
  },
  moduleCardRubber: {
    borderColor: "#bbf7d0"
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14
  },
  iconBox: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center"
  },
  iconBoxCutter: {
    backgroundColor: "rgba(13, 110, 253, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(13, 110, 253, 0.25)"
  },
  iconBoxRubber: {
    backgroundColor: "rgba(16, 185, 129, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.25)"
  },
  statusPillCutter: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(13, 110, 253, 0.1)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999
  },
  statusDotCutter: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#0d6efd",
    marginRight: 6
  },
  statusPillTextCutter: {
    color: "#0d6efd",
    fontWeight: "800",
    letterSpacing: 0.3
  },
  statusPillRubber: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(16, 185, 129, 0.1)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999
  },
  statusDotRubber: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#10b981",
    marginRight: 6
  },
  statusPillTextRubber: {
    color: "#059669",
    fontWeight: "800",
    letterSpacing: 0.3
  },
  cardTitle: {
    fontWeight: "800",
    color: "#0f172a",
    marginBottom: 2
  },
  cardSector: {
    fontWeight: "700",
    color: "#0d6efd",
    marginBottom: 10
  },
  cardSectorRubber: {
    fontWeight: "700",
    color: "#059669",
    marginBottom: 10
  },
  cardDescription: {
    color: "#64748b",
    lineHeight: 18,
    marginBottom: 14
  },
  specsBox: {
    backgroundColor: "#f8fafc",
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginBottom: 16
  },
  specsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 4
  },
  specsBorder: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#f1f5f9",
    marginVertical: 4
  },
  specsLabel: {
    color: "#64748b",
    fontWeight: "600"
  },
  specsValue: {
    color: "#0f172a",
    fontWeight: "700"
  },
  specsValueHighlight: {
    color: "#0d6efd",
    fontWeight: "800",
    fontFamily: Platform.OS === "ios" ? "Courier" : "monospace"
  },
  specsValueHighlightRubber: {
    color: "#059669",
    fontWeight: "800"
  },
  actionBtn: {
    borderRadius: 10,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3
  },
  actionBtnCutter: {
    backgroundColor: "#0d6efd",
    shadowColor: "#0d6efd"
  },
  actionBtnRubber: {
    backgroundColor: "#059669",
    shadowColor: "#059669"
  },
  actionBtnText: {
    color: "#ffffff",
    fontWeight: "700"
  }
});