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

export default function LoginScreen() {
  const { login, currentTimeSLST } = useCutter();
  const insets = useSafeAreaInsets();
  const { isSmallPhone, isTablet, rf, containerPadding } = useResponsive();
  const todayStr = getSLSTDate().dateString;

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleLogin = async () => {
    setErrorMsg(null);
    if (!username.trim() || !password.trim()) {
      setErrorMsg("Please enter both username/email and password.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await login(username, password);
      if (!result.success) {
        setErrorMsg(result.error);
      }
    } catch (err) {
      setErrorMsg(err.message || "Failed to sign in. Please verify your credentials.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={styles.wrapper}>
      {/* Consistent Top Brand Header (matches Toyo Cutter & Rubber IoT headers) */}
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
        <View style={styles.headerTopRow}>
          <View style={styles.brandRow}>
            <View style={styles.headerLogoBox}>
              <Ionicons name="hardware-chip" size={19} color="#047857" />
            </View>
            <View style={{ flexShrink: 1 }}>
              <Text style={[styles.headerBrandTitle, { fontSize: rf(15.5) }]} numberOfLines={1}>
                Katana IoT Hub
              </Text>
              <Text style={[styles.headerBrandSubtitle, { fontSize: rf(9.5) }]} numberOfLines={1}>
                Hayleys Eco Solutions • Katana Plant
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.statusStrip}>
          <View style={styles.statusPill}>
            <View style={styles.statusDot} />
            <Text style={[styles.statusPillText, { fontSize: rf(10) }]}>
              Secure Access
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
              paddingTop: 24,
              paddingBottom: Math.max(insets.bottom + 24, 32),
              paddingHorizontal: containerPadding
            }
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Centered Login Card */}
          <View style={[styles.loginCard, isTablet && styles.loginCardTablet]}>
            {/* Card Body */}
            <View style={styles.cardBody}>
              <Text style={[styles.formTitle, { fontSize: rf(16) }]}>
                Operator & Manager Sign In
              </Text>
              <Text style={[styles.formSubtitle, { fontSize: rf(11.5) }]}>
                Enter your authorized credentials to access machine telemetry and production controls.
              </Text>

              {errorMsg && (
                <View style={styles.alertDanger}>
                  <Ionicons name="alert-circle" size={16} color="#dc2626" style={{ marginRight: 6 }} />
                  <Text style={[styles.alertDangerText, { fontSize: rf(12), flex: 1 }]}>
                    {errorMsg}
                  </Text>
                </View>
              )}

              {/* Username or Email Form Group */}
              <View style={styles.formGroup}>
                <Text style={[styles.formLabel, { fontSize: rf(11) }]}>
                  USERNAME OR EMAIL
                </Text>
                <TextInput
                  style={[styles.formControl, { fontSize: rf(14) }]}
                  placeholder="Enter email or username (e.g. admin)"
                  placeholderTextColor="#94a3b8"
                  value={username}
                  onChangeText={(val) => {
                    setUsername(val);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>

              {/* Password Form Group with Show/Hide button */}
              <View style={styles.formGroup}>
                <Text style={[styles.formLabel, { fontSize: rf(11) }]}>
                  PASSWORD
                </Text>
                <View style={styles.inputGroup}>
                  <TextInput
                    style={[styles.inputGroupControl, { fontSize: rf(14) }]}
                    placeholder="Enter your account password"
                    placeholderTextColor="#94a3b8"
                    value={password}
                    onChangeText={(val) => {
                      setPassword(val);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    onSubmitEditing={handleLogin}
                  />
                  <TouchableOpacity
                    style={styles.inputGroupBtn}
                    onPress={() => setShowPassword(!showPassword)}
                    activeOpacity={0.75}
                  >
                    <Ionicons
                      name={showPassword ? "eye-off-outline" : "eye-outline"}
                      size={18}
                      color="#64748b"
                    />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Sign In Button */}
              <TouchableOpacity
                style={styles.btnSuccessLg}
                onPress={handleLogin}
                disabled={isSubmitting}
                activeOpacity={0.85}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <View style={{ flexDirection: "row", alignItems: "center" }}>
                    <Ionicons name="log-in-outline" size={18} color="#ffffff" style={{ marginRight: 6 }} />
                    <Text style={[styles.btnSuccessLgText, { fontSize: rf(14.5) }]}>
                      Sign In to Katana IoT
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>
          </View>

          <Text style={[styles.slstFooter, { fontSize: rf(11) }]}>
            Sri Lanka Standard Time (SLST): {currentTimeSLST.timeString} (+05:30)
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    backgroundColor: "#f1f5f9"
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center"
  },
  loginCard: {
    width: "100%",
    maxWidth: 440,
    backgroundColor: "#ffffff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 4,
    overflow: "hidden"
  },
  loginCardTablet: {
    maxWidth: 480
  },
  loginHeader: {
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
    paddingVertical: 24,
    paddingHorizontal: 20,
    alignItems: "center"
  },
  logoBox: {
    width: 60,
    height: 60,
    borderRadius: 14,
    backgroundColor: "rgba(13, 110, 253, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(13, 110, 253, 0.2)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12
  },
  sectorBadge: {
    backgroundColor: "rgba(13, 110, 253, 0.08)",
    borderColor: "rgba(13, 110, 253, 0.2)",
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 8
  },
  sectorBadgeText: {
    color: "#0d6efd",
    fontWeight: "800",
    letterSpacing: 0.5,
    textAlign: "center"
  },
  companyTitle: {
    fontWeight: "800",
    color: "#0f172a",
    textAlign: "center",
    letterSpacing: 0.2,
    marginBottom: 2
  },
  portalSubtitle: {
    color: "#64748b",
    fontWeight: "600",
    textAlign: "center"
  },
  cardBody: {
    padding: 24
  },
  formTitle: {
    fontWeight: "700",
    color: "#0f172a",
    marginBottom: 4
  },
  formSubtitle: {
    color: "#64748b",
    marginBottom: 18,
    lineHeight: 18
  },
  alertDanger: {
    backgroundColor: "#fef2f2",
    borderColor: "#fecaca",
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    marginBottom: 16,
    flexDirection: "row",
    alignItems: "center"
  },
  alertDangerText: {
    color: "#b91c1c",
    fontWeight: "600"
  },
  formGroup: {
    marginBottom: 16
  },
  formLabel: {
    fontWeight: "700",
    color: "#475569",
    letterSpacing: 0.5,
    marginBottom: 6
  },
  formControl: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: "#0f172a"
  },
  inputGroup: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    backgroundColor: "#ffffff"
  },
  inputGroupControl: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: "#0f172a"
  },
  inputGroupBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderLeftWidth: 1,
    borderLeftColor: "#e2e8f0"
  },
  btnSuccessLg: {
    backgroundColor: "#047857",
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
    shadowColor: "#047857",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3
  },
  btnSuccessLgText: {
    color: "#ffffff",
    fontWeight: "700"
  },
  slstFooter: {
    marginTop: 20,
    color: "#64748b",
    fontWeight: "600",
    textAlign: "center",
    fontFamily: Platform.OS === "ios" ? "Courier" : "monospace"
  },
  topNavbar: {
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
  headerBrandTitle: {
    fontWeight: "800",
    color: "#0f172a",
    letterSpacing: -0.3
  },
  headerBrandSubtitle: {
    fontWeight: "600",
    color: "#64748b",
    marginTop: 1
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
    backgroundColor: "#ecfdf5",
    borderWidth: 1,
    borderColor: "#a7f3d0"
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#10b981",
    marginRight: 5
  },
  statusPillText: {
    fontWeight: "700",
    color: "#047857"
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
  }
});