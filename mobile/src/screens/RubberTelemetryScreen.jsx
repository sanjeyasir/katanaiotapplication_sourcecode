import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Platform,
  Modal
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useCutter } from "../context/CutterContext";
import { getSLSTDate } from "../utils/timeZoneUtils";
import { useResponsive } from "../utils/responsive";

export default function RubberTelemetryScreen() {
  const { setCurrentModule, currentUser, logout, currentTimeSLST } = useCutter();
  const [showMenuModal, setShowMenuModal] = useState(false);
  const insets = useSafeAreaInsets();
  const { rf, containerPadding } = useResponsive();
  const todayStr = getSLSTDate().dateString;
  const userInitial = (currentUser?.username || currentUser?.email || "A")
    .charAt(0)
    .toUpperCase();

  return (
    <View style={styles.wrapper}>
      {/* Consistent Elegant Header (matches Toyo Cutter mobile header) */}
      <View
        style={[
          styles.navbar,
          {
            paddingTop: Math.max(insets.top + 8, 14),
            paddingBottom: 10,
            paddingHorizontal: containerPadding
          }
        ]}
      >
        <View style={styles.headerTopRow}>
          <View style={styles.brandRow}>
            <View style={styles.logoBox}>
              <Ionicons name="water" size={19} color="#047857" />
            </View>
            <View style={{ flexShrink: 1 }}>
              <Text style={[styles.brandTitle, { fontSize: rf(15.5) }]} numberOfLines={1}>
                Rubber IoT
              </Text>
              <Text style={[styles.brandSubtitle, { fontSize: rf(9.5) }]} numberOfLines={1}>
                Katana Rubber Processing • Hayleys
              </Text>
            </View>
          </View>

          <View style={styles.rightActions}>
            <TouchableOpacity
              style={styles.menuPillBtn}
              onPress={() => setShowMenuModal(true)}
              activeOpacity={0.75}
              accessibilityLabel="Open account and module menu"
            >
              <View style={styles.avatarCircle}>
                <Text style={[styles.avatarText, { fontSize: rf(11) }]}>
                  {userInitial}
                </Text>
              </View>
              <Ionicons name="chevron-down" size={14} color="#64748b" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Single-Line Status & Clock Strip */}
        <View style={styles.statusStrip}>
          <View style={styles.statusPillUpcoming}>
            <View style={styles.dotUpcoming} />
            <Text style={[styles.statusPillText, { fontSize: rf(10) }]}>
              Upcoming Initiative
            </Text>
          </View>

          <View style={styles.clockMetaPill}>
            <Ionicons name="time-outline" size={12} color="#64748b" />
            <Text style={[styles.clockMetaText, { fontSize: rf(10) }]}>
              {currentTimeSLST.timeString} • {todayStr}
            </Text>
          </View>
        </View>
      </View>

      {/* Account & Module Switcher Modal */}
      <Modal
        visible={showMenuModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowMenuModal(false)}
      >
        <TouchableOpacity
          style={styles.menuBackdrop}
          activeOpacity={1}
          onPress={() => setShowMenuModal(false)}
        >
          <View style={styles.menuSheet} onStartShouldSetResponder={() => true}>
            <View style={styles.menuProfileRow}>
              <View style={styles.menuAvatarLg}>
                <Text style={[styles.menuAvatarLgText, { fontSize: rf(16) }]}>
                  {userInitial}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.menuUserName, { fontSize: rf(14) }]} numberOfLines={1}>
                  {currentUser?.username || currentUser?.email || "Plant Operator"}
                </Text>
                <Text style={[styles.menuUserRole, { fontSize: rf(11) }]}>
                  {currentUser?.role || "Plant Administrator"} • Katana Plant
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowMenuModal(false)}
                style={styles.menuCloseBtn}
              >
                <Ionicons name="close" size={18} color="#475569" />
              </TouchableOpacity>
            </View>

            <View style={styles.menuDivider} />

            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => {
                setShowMenuModal(false);
                setCurrentModule("portal");
              }}
              activeOpacity={0.7}
            >
              <View style={[styles.menuIconWrap, { backgroundColor: "#eff6ff" }]}>
                <Ionicons name="grid-outline" size={17} color="#0d6efd" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.menuItemTitle, { fontSize: rf(13) }]}>
                  Katana Portal Hub
                </Text>
                <Text style={[styles.menuItemSub, { fontSize: rf(10.5) }]}>
                  Switch between plant modules
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#94a3b8" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => {
                setShowMenuModal(false);
                setCurrentModule("cutter");
              }}
              activeOpacity={0.7}
            >
              <View style={[styles.menuIconWrap, { backgroundColor: "#ecfdf5" }]}>
                <Ionicons name="cut-outline" size={17} color="#047857" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.menuItemTitle, { fontSize: rf(13) }]}>
                  Toyo Cutter IoT
                </Text>
                <Text style={[styles.menuItemSub, { fontSize: rf(10.5) }]}>
                  Live cutting telemetry &amp; reports
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#94a3b8" />
            </TouchableOpacity>

            <View style={styles.menuDivider} />

            <TouchableOpacity
              style={styles.menuSignOutBtn}
              onPress={() => {
                setShowMenuModal(false);
                logout();
              }}
              activeOpacity={0.75}
            >
              <Ionicons name="log-out-outline" size={17} color="#dc2626" />
              <Text style={[styles.menuSignOutText, { fontSize: rf(13) }]}>
                Sign Out
              </Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Upcoming Initiative Notice Body */}
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingHorizontal: containerPadding,
            paddingBottom: Math.max(insets.bottom + 24, 28)
          }
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.upcomingCard}>
          <View style={styles.upcomingIconWrap}>
            <Ionicons name="water" size={32} color="#047857" />
          </View>

          <View style={styles.upcomingBadge}>
            <Text style={[styles.upcomingBadgeText, { fontSize: rf(10) }]}>
              UPCOMING INITIATIVE
            </Text>
          </View>

          <Text style={[styles.upcomingTitle, { fontSize: rf(18) }]}>
            Rubber IoT Implementation
          </Text>

          <Text style={[styles.upcomingDesc, { fontSize: rf(12.5) }]}>
            This module is an upcoming integration for Katana Rubber Processing under the Hayleys Eco Solutions IoT initiative. Telemetry and real-time monitoring will be enabled here once integration is completed.
          </Text>

          <View style={styles.actionsStack}>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => setCurrentModule("cutter")}
              activeOpacity={0.85}
            >
              <Ionicons name="cut-outline" size={17} color="#ffffff" />
              <Text style={[styles.primaryBtnText, { fontSize: rf(13) }]}>
                Go to Toyo Cutter IoT
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={() => setCurrentModule("portal")}
              activeOpacity={0.8}
            >
              <Ionicons name="grid-outline" size={16} color="#334155" />
              <Text style={[styles.secondaryBtnText, { fontSize: rf(12.5) }]}>
                Back to Katana Portal
              </Text>
            </TouchableOpacity>
          </View>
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
  navbar: {
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2
  },
  headerTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 10
  },
  logoBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "#ecfdf5",
    borderWidth: 1,
    borderColor: "#a7f3d0",
    alignItems: "center",
    justifyContent: "center"
  },
  brandTitle: {
    fontWeight: "800",
    color: "#0f172a",
    letterSpacing: -0.3
  },
  brandSubtitle: {
    fontWeight: "600",
    color: "#64748b",
    marginTop: 1
  },
  rightActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  menuPillBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingLeft: 4,
    paddingRight: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0"
  },
  avatarCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#047857",
    alignItems: "center",
    justifyContent: "center"
  },
  avatarText: {
    color: "#ffffff",
    fontWeight: "800"
  },
  statusStrip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9"
  },
  statusPillUpcoming: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    backgroundColor: "#fffbeb",
    borderWidth: 1,
    borderColor: "#fde68a"
  },
  dotUpcoming: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#d97706",
    marginRight: 5
  },
  statusPillText: {
    fontWeight: "700",
    color: "#b45309"
  },
  clockMetaPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5
  },
  clockMetaText: {
    color: "#64748b",
    fontWeight: "600",
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace"
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingVertical: 24
  },
  upcomingCard: {
    backgroundColor: "#ffffff",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 24,
    alignItems: "center",
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2
  },
  upcomingIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: "#ecfdf5",
    borderWidth: 1,
    borderColor: "#a7f3d0",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14
  },
  upcomingBadge: {
    backgroundColor: "#fffbeb",
    borderWidth: 1,
    borderColor: "#fde68a",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginBottom: 12
  },
  upcomingBadgeText: {
    color: "#b45309",
    fontWeight: "800",
    letterSpacing: 0.6
  },
  upcomingTitle: {
    fontWeight: "800",
    color: "#0f172a",
    textAlign: "center",
    marginBottom: 10
  },
  upcomingDesc: {
    color: "#475569",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 22
  },
  actionsStack: {
    width: "100%",
    gap: 10
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#047857",
    borderRadius: 12,
    paddingVertical: 13
  },
  primaryBtnText: {
    color: "#ffffff",
    fontWeight: "800"
  },
  secondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 12,
    paddingVertical: 12
  },
  secondaryBtnText: {
    color: "#334155",
    fontWeight: "700"
  },
  menuBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    justifyContent: "flex-end"
  },
  menuSheet: {
    backgroundColor: "#ffffff",
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 18,
    paddingBottom: Platform.OS === "ios" ? 32 : 22
  },
  menuProfileRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 14
  },
  menuAvatarLg: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#047857",
    alignItems: "center",
    justifyContent: "center"
  },
  menuAvatarLgText: {
    color: "#ffffff",
    fontWeight: "800"
  },
  menuUserName: {
    fontWeight: "800",
    color: "#0f172a"
  },
  menuUserRole: {
    color: "#64748b",
    marginTop: 1
  },
  menuCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#f1f5f9",
    alignItems: "center",
    justifyContent: "center"
  },
  menuDivider: {
    height: 1,
    backgroundColor: "#f1f5f9",
    marginVertical: 8
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 11
  },
  menuIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center"
  },
  menuItemTitle: {
    fontWeight: "700",
    color: "#0f172a"
  },
  menuItemSub: {
    color: "#64748b",
    marginTop: 1
  },
  menuSignOutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 6,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: "#fef2f2",
    borderWidth: 1,
    borderColor: "#fecaca"
  },
  menuSignOutText: {
    color: "#dc2626",
    fontWeight: "800"
  }
});
