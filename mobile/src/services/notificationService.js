import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import AsyncStorage from "@react-native-async-storage/async-storage";

const PREFS_KEY = "toyo_run_alert_prefs_v1";
const CHANNEL_ID = "machine-run-alerts";

// Show alerts even while the app is open
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false
  })
});

/**
 * Ask for permission (once) and create the Android channel.
 * Returns true when notifications can be delivered.
 */
export async function ensureNotificationPermission() {
  try {
    if (Platform.OS === "web") return false;

    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: "Machine run alerts",
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 150, 250],
        lightColor: "#047857"
      });
    }

    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (current.canAskAgain === false) return false;

    const req = await Notifications.requestPermissionsAsync();
    return !!req.granted;
  } catch (err) {
    console.warn("ensureNotificationPermission error:", err);
    return false;
  }
}

/**
 * Prefs shape: { enabled: boolean, machines: { [machineId]: boolean } }
 * A machine with no explicit entry follows `enabled`.
 */
export async function loadAlertPrefs() {
  try {
    const raw = await AsyncStorage.getItem(PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { enabled: !!parsed.enabled, machines: parsed.machines || {} };
    }
  } catch (err) {
    console.warn("loadAlertPrefs error:", err);
  }
  return { enabled: false, machines: {} };
}

export async function saveAlertPrefs(prefs) {
  try {
    await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch (err) {
    console.warn("saveAlertPrefs error:", err);
  }
}

export function isMachineAlertOn(prefs, machineId) {
  if (!prefs?.enabled) return false;
  const v = prefs.machines?.[machineId];
  return v === undefined ? true : !!v;
}

function pad(n) {
  return String(n).padStart(2, "0");
}

/**
 * Fire a local notification: machine produced its first cut of the given hour.
 */
export async function notifyMachineStarted({ machineName, machineId, hour, timeString }) {
  try {
    const next = (hour + 1) % 24;
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `▶ ${machineName || machineId} is running`,
        body: `First cut of the ${pad(hour)}:00–${pad(next)}:00 hour recorded${timeString ? ` at ${timeString}` : ""}.`,
        sound: true,
        data: { machineId, hour },
        ...(Platform.OS === "android" ? { channelId: CHANNEL_ID } : {})
      },
      trigger: null
    });
  } catch (err) {
    console.warn("notifyMachineStarted error:", err);
  }
}
