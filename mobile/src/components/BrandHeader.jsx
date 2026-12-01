import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  Linking,
  Modal
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useCutter } from "../context/CutterContext";
import { getSLSTDate } from "../utils/timeZoneUtils";
import { useResponsive } from "../utils/responsive";
import RunAlertsModal from "./RunAlertsModal";

export default function BrandHeader() {
  const {
    activeDowntime,
    currentTimeSLST,
    currentUser,
    logout,
    actionNotice,
    setActionNotice,
    setCurrentModule,
    alertPrefs,
    unreadAlertCount,
    clearUnreadAlerts
  } = useCutter();

  const [showAlertsModal, setShowAlertsModal] = useState(false);
  const [showMenuModal, setShowMenuModal] = useState(false);
  const alertsOn = !!alertPrefs?.enabled;

  const insets = useSafeAreaInsets();
  const { rf, containerPadding } = useResponsive();
  const todayStr = getSLSTDate().dateString;

  const openAlertsModal = () => {
    setShowMenuModal(false);
    clearUnreadAlerts();
    setShowAlertsModal(true);
  };

  const openSwaggerDocs = () => {
    setShowMenuModal(false);
    const url = "https://msc-mobile-computing-project.web.app/docs";
    if (Platform.OS === "web") {
      window.open(url, "_blank");
    } else {
      Linking.openURL(url).catch(() => {});
    }
  };

  const userInitial = (currentUser?.username || currentUser?.email || "A")
    .charAt(0)
    .toUpperCase();

  return (
    <View style={styles.wrapper}>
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
        {/* Row 1: Clean Brand Identity + Bell + Account Menu */}
        <View style={styles.headerTopRow}>
          <View style={styles.brandRow}>
            <View style={styles.logoBox}>
              <Ionicons name="cut" size={19} color="#047857" />
            </View>
            <View style={{ flexShrink: 1 }}>
              <Text style={[styles.brandTitle, { fontSize: rf(15.5) }]} numberOfLines={1}>
                Toyo Cutter
              </Text>
              <Text style={[styles.brandSubtitle, { fontSize: rf(9.5) }]} numberOfLines={1}>
                Katana Plant • Toyo Cushion Lanka
              </Text>
            </View>
          </View>

          <View style={styles.rightActions}>
            {/* Hourly Run-Start Alerts Bell */}
            <TouchableOpacity
              style={[styles.iconBtn, alertsOn && styles.iconBtnActive]}
              onPress={openAlertsModal}
              activeOpacity={0.75}
              accessibilityLabel="Hourly machine run alerts"
            >
              <Ionicons
                name={alertsOn ? "notifications" : "notifications-outline"}
                size={18}
                color={alertsOn ? "#047857" : "#475569"}
              />
              {unreadAlertCount > 0 ? (
                <View style={styles.bellUnreadBadge}>
                  <Text style={styles.bellUnreadText}>
                    {unreadAlertCount > 9 ? "9+" : unreadAlertCount}
                  </Text>
                </View>
              ) : alertsOn ? (
                <View style={styles.bellActiveDot} />
              ) : null}
            </TouchableOpacity>

            {/* User & Module Quick Menu */}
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

        {/* Row 2: Single-Line Live Status & Clock Strip */}
        <View style={styles.statusStrip}>
          <View
            style={[
              styles.statusPill,
              activeDowntime ? styles.statusDowntime : styles.statusRunning
            ]}
          >
            <View
              style={[
                styles.statusDot,
                activeDowntime ? styles.dotDowntime : styles.dotRunning
              ]}
            />
            <Text
              style={[
                styles.statusPillText,
                { fontSize: rf(10) },
                activeDowntime ? { color: "#b91c1c" } : { color: "#047857" }
              ]}
            >
              {activeDowntime ? "Downtime Active" : "Operational"}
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

      {/* Run Alerts Modal */}
      <RunAlertsModal
        visible={showAlertsModal}
        onClose={() => setShowAlertsModal(false)}
      />

      {/* Elegant Account & Quick Switcher Modal */}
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
          <View
            style={styles.menuSheet}
            onStartShouldSetResponder={() => true}
          >
            {/* Profile Header */}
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

            {/* Quick Navigation Items */}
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
                setCurrentModule("rubber");
              }}
              activeOpacity={0.7}
            >
              <View style={[styles.menuIconWrap, { backgroundColor: "#ecfdf5" }]}>
                <Ionicons name="water-outline" size={17} color="#059669" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.menuItemTitle, { fontSize: rf(13) }]}>
                  Rubber IoT Telemetry
                </Text>
                <Text style={[styles.menuItemSub, { fontSize: rf(10.5) }]}>
                  Live rubber processing sensors
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#94a3b8" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuItem}
              onPress={openAlertsModal}
              activeOpacity={0.7}
            >
              <View
                style={[
                  styles.menuIconWrap,
                  { backgroundColor: alertsOn ? "#ecfdf5" : "#f1f5f9" }
                ]}
              >
                <Ionicons
                  name={alertsOn ? "notifications" : "notifications-off-outline"}
                  size={17}
                  color={alertsOn ? "#047857" : "#64748b"}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.menuItemTitle, { fontSize: rf(13) }]}>
                  Hourly Run-Start Alerts
                </Text>
                <Text style={[styles.menuItemSub, { fontSize: rf(10.5) }]}>
                  {alertsOn ? "Active — notifying per machine" : "Currently paused"}
                </Text>
              </View>
              <View
                style={[
                  styles.menuBadge,
                  alertsOn ? styles.menuBadgeOn : styles.menuBadgeOff
                ]}
              >
                <Text
                  style={[
                    styles.menuBadgeText,
                    { color: alertsOn ? "#047857" : "#64748b" }
                  ]}
                >
                  {alertsOn ? "ON" : "OFF"}
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuItem}
              onPress={openSwaggerDocs}
              activeOpacity={0.7}
            >
              <View style={[styles.menuIconWrap, { backgroundColor: "#f8fafc" }]}>
                <Ionicons name="code-slash-outline" size={17} color="#475569" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.menuItemTitle, { fontSize: rf(13) }]}>
                  API Documentation
                </Text>
                <Text style={[styles.menuItemSub, { fontSize: rf(10.5) }]}>
                  Open Swagger REST specs
                </Text>
              </View>
              <Ionicons name="open-outline" size={15} color="#94a3b8" />
            </TouchableOpacity>

            <View style={styles.menuDivider} />

            {/* Sign Out */}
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

      {/* Refined Dismissible Alert Toast */}
      {actionNotice && (
        <View
          style={[
            styles.alertBox,
            { marginHorizontal: containerPadding },
            actionNotice.type === "warning"
              ? styles.alertWarning
              : actionNotice.type === "error"
              ? styles.alertDanger
              : styles.alertSuccess
          ]}
        >
          <Ionicons
            name={
              actionNotice.type === "warning"
                ? "warning"
                : actionNotice.type === "error"
                ? "alert-circle"
                : "checkmark-circle"
            }
            size={18}
            color={
              actionNotice.type === "warning"
                ? "#b45309"
                : actionNotice.type === "error"
                ? "#dc2626"
                : "#047857"
            }
            style={{ marginRight: 8 }}
          />
          <View style={{ flex: 1 }}>
            <Text
              style={[
                styles.alertTitle,
                { fontSize: rf(11.5) },
                actionNotice.type === "warning"
                  ? { color: "#78350f" }
                  : actionNotice.type === "error"
                  ? { color: "#991b1b" }
                  : { color: "#065f46" }
              ]}
            >
              {actionNotice.title}
            </Text>
            <Text
              style={[
                styles.alertMsg,
                { fontSize: rf(10.5) },
                actionNotice.type === "warning"
                  ? { color: "#92400e" }
                  : actionNotice.type === "error"
                  ? { color: "#b91c1c" }
                  : { color: "#047857" }
              ]}
            >
              {actionNotice.message}
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => setActionNotice(null)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="close" size={16} color="#64748b" />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: "#ffffff"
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
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    alignItems: "center",
    justifyContent: "center",
    position: "relative"
  },
  iconBtnActive: {
    backgroundColor: "#ecfdf5",
    borderColor: "#a7f3d0"
  },
  bellActiveDot: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#10b981",
    borderWidth: 1.5,
    borderColor: "#ecfdf5"
  },
  bellUnreadBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: "#dc2626",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3
  },
  bellUnreadText: {
    color: "#ffffff",
    fontSize: 8.5,
    fontWeight: "800"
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
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderWidth: 1
  },
  statusRunning: {
    backgroundColor: "#ecfdf5",
    borderColor: "#a7f3d0"
  },
  statusDowntime: {
    backgroundColor: "#fef2f2",
    borderColor: "#fecaca"
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 5
  },
  dotRunning: {
    backgroundColor: "#10b981"
  },
  dotDowntime: {
    backgroundColor: "#ef4444"
  },
  statusPillText: {
    fontWeight: "700"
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
  menuBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999
  },
  menuBadgeOn: {
    backgroundColor: "#ecfdf5"
  },
  menuBadgeOff: {
    backgroundColor: "#f1f5f9"
  },
  menuBadgeText: {
    fontSize: 10,
    fontWeight: "800"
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
  },
  alertBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 11,
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center"
  },
  alertSuccess: {
    backgroundColor: "#ecfdf5",
    borderColor: "#a7f3d0"
  },
  alertWarning: {
    backgroundColor: "#fffbeb",
    borderColor: "#fde68a"
  },
  alertDanger: {
    backgroundColor: "#fef2f2",
    borderColor: "#fecaca"
  },
  alertTitle: {
    fontWeight: "800",
    marginBottom: 1
  },
  alertMsg: {
    fontWeight: "500"
  }
});
