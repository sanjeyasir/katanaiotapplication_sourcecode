import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  ActivityIndicator
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useCutter } from "../context/CutterContext";
import { getSLSTDate } from "../utils/timeZoneUtils";
import { useResponsive } from "../utils/responsive";

export default function ChangePasswordScreen() {
  const { currentUser, currentTimeSLST, completePasswordChange, logout } = useCutter();
  const insets = useSafeAreaInsets();
  const { rf, containerPadding } = useResponsive();
  const todayStr = getSLSTDate().dateString;

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    setErrorMsg(null);
    const p1 = newPassword.trim();
    const p2 = confirmPassword.trim();
    if (p1.length < 6) {
      setErrorMsg("New password must be at least 6 characters.");
      return;
    }
    if (p1.toLowerCase() === "welcome123") {
      setErrorMsg("Please choose a personal password different from the default password.");
      return;
    }
    if (p1 !== p2) {
      setErrorMsg("Passwords do not match.");
      return;
    }
    setIsSubmitting(true);
    try {
      await completePasswordChange(p1);
    } catch (err) {
      if (err.code === "auth/requires-recent-login") {
        setErrorMsg("Please sign out and sign back in, then set your new password.");
      } else {
        setErrorMsg(err.message || "Failed to update password.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={styles.wrapper}>
      {/* Consistent Top Brand Header */}
      <View
        style={[
          styles.topNavbar,
          {
            paddingTop: Math.max(insets.top + 8, 14),
            paddingBottom: 10,
            paddingHorizontal: containerPadding
          }
        ]}
      >
        <View style={styles.brandRow}>
          <View style={styles.headerLogoBox}>
            <Ionicons name="shield-checkmark" size={19} color="#047857" />
          </View>
          <View style={{ flexShrink: 1 }}>
            <Text style={[styles.headerBrandTitle, { fontSize: rf(15.5) }]} numberOfLines={1}>
              Katana IoT Hub
            </Text>
            <Text style={[styles.headerBrandSubtitle, { fontSize: rf(9.5) }]} numberOfLines={1}>
              Account Security • Password Update Required
            </Text>
          </View>
        </View>

        <View style={styles.statusStrip}>
          <View style={styles.statusPill}>
            <View style={styles.statusDot} />
            <Text style={[styles.statusPillText, { fontSize: rf(10) }]}>
              First-Time / Reset Login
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

      <KeyboardAvoidingView
        style={{ flex: 1, width: "100%" }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingHorizontal: containerPadding,
              paddingBottom: Math.max(insets.bottom + 24, 32)
            }
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.card}>
            <Text style={[styles.title, { fontSize: rf(17) }]}>Set Your New Password</Text>
            <Text style={[styles.subtitle, { fontSize: rf(11.5) }]}>
              Signed in as {currentUser?.email}. For security, please set a new personal password before continuing.
            </Text>

            {errorMsg && (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={16} color="#dc2626" />
                <Text style={[styles.errorText, { fontSize: rf(11.5) }]}>{errorMsg}</Text>
              </View>
            )}

            <View style={styles.formGroup}>
              <Text style={[styles.label, { fontSize: rf(11) }]}>NEW PASSWORD *</Text>
              <View style={styles.inputRow}>
                <TextInput
                  style={[styles.inputFlex, { fontSize: rf(14) }]}
                  placeholder="Minimum 6 characters"
                  placeholderTextColor="#94a3b8"
                  secureTextEntry={!showPass}
                  value={newPassword}
                  onChangeText={setNewPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity style={styles.eyeBtn} onPress={() => setShowPass((v) => !v)}>
                  <Ionicons name={showPass ? "eye-off-outline" : "eye-outline"} size={18} color="#64748b" />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.label, { fontSize: rf(11) }]}>CONFIRM NEW PASSWORD *</Text>
              <TextInput
                style={[styles.inputBox, { fontSize: rf(14) }]}
                placeholder="Re-enter new password"
                placeholderTextColor="#94a3b8"
                secureTextEntry={!showPass}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                autoCapitalize="none"
                onSubmitEditing={handleSubmit}
              />
            </View>

            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={handleSubmit}
              disabled={isSubmitting}
              activeOpacity={0.85}
            >
              {isSubmitting ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={[styles.primaryBtnText, { fontSize: rf(13.5) }]}>
                  Update Password &amp; Continue
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity style={styles.signOutBtn} onPress={logout} disabled={isSubmitting}>
              <Text style={[styles.signOutText, { fontSize: rf(12) }]}>Sign Out</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, backgroundColor: "#f8fafc" },
  topNavbar: {
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0"
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  headerLogoBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "#ecfdf5",
    borderWidth: 1,
    borderColor: "#a7f3d0",
    alignItems: "center",
    justifyContent: "center"
  },
  headerBrandTitle: { fontWeight: "800", color: "#0f172a" },
  headerBrandSubtitle: { fontWeight: "600", color: "#64748b", marginTop: 1 },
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
    backgroundColor: "#fffbeb",
    borderWidth: 1,
    borderColor: "#fde68a"
  },
  statusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#d97706", marginRight: 5 },
  statusPillText: { fontWeight: "700", color: "#b45309" },
  clockMetaPill: { flexDirection: "row", alignItems: "center", gap: 5 },
  clockMetaText: { color: "#64748b", fontWeight: "600", fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace" },
  scrollContent: { flexGrow: 1, justifyContent: "center", paddingVertical: 24 },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 20,
    gap: 14
  },
  title: { fontWeight: "800", color: "#0f172a" },
  subtitle: { color: "#475569", lineHeight: 18 },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#fef2f2",
    borderWidth: 1,
    borderColor: "#fecaca",
    borderRadius: 10,
    padding: 10
  },
  errorText: { flex: 1, color: "#991b1b", fontWeight: "600" },
  formGroup: { gap: 6 },
  label: { fontWeight: "700", color: "#475569", letterSpacing: 0.4 },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    backgroundColor: "#ffffff"
  },
  inputFlex: { flex: 1, paddingHorizontal: 12, paddingVertical: 10, color: "#0f172a" },
  eyeBtn: { paddingHorizontal: 12, paddingVertical: 10, borderLeftWidth: 1, borderLeftColor: "#e2e8f0" },
  inputBox: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: "#0f172a",
    backgroundColor: "#ffffff"
  },
  primaryBtn: {
    backgroundColor: "#047857",
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
    marginTop: 4
  },
  primaryBtnText: { color: "#ffffff", fontWeight: "800" },
  signOutBtn: { alignItems: "center", paddingVertical: 8 },
  signOutText: { color: "#64748b", fontWeight: "700" }
});
