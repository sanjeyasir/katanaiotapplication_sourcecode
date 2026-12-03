import React, { createContext, useContext, useState, useEffect, useMemo, useRef } from "react";
import {
  doc,
  collection,
  onSnapshot,
  query,
  where,
  orderBy,
  limit,
  getDoc,
  getDocs,
  setDoc
} from "firebase/firestore";
import {
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updatePassword
} from "firebase/auth";
import { db, auth } from "../services/firebaseConfig";
import { getSLSTDate } from "../utils/timeZoneUtils";
import {
  postCutterSignal,
  postDowntimeStart,
  postDowntimeEnd,
  checkDowntimeStatus,
  generatePdfReport,
  generateAndStoreExcelReport,
  deleteStoredReport,
  fetchStoredReports,
  fetchProductionOrder,
  saveProductionOrder,
  saveHourlyProductionPlan,
  saveMachineAssignment,
  saveMachineMasterDetails,
  createMachine,
  deleteMachine,
  fetchMachines,
  SUPPORTED_MACHINES,
  getReportDownloadUrl,
  getLatestReportDownloadUrl,
  fetchArchivedCutsByRange,
  MACHINE_ID,
  CUTS_PER_POST
} from "../services/cutterApiService";

import {
  ensureNotificationPermission,
  loadAlertPrefs,
  saveAlertPrefs,
  isMachineAlertOn,
  notifyMachineStarted
} from "../services/notificationService";

export const MASTER_ROLES = [
  "Plant Administrator",
  "Production Manager",
  "Maintenance Engineer",
  "Quality Supervisor",
  "Machine Operator"
];

const CutterContext = createContext(null);

export function CutterProvider({ children }) {
  // Authentication & Active Katana Module State
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [currentModule, setCurrentModule] = useState("portal"); // "portal" | "cutter" | "rubber"

  const [currentTimeSLST, setCurrentTimeSLST] = useState(() => getSLSTDate());
  const todayStr = useMemo(() => getSLSTDate().dateString, [currentTimeSLST.dateString]);
  const yesterdayStr = useMemo(() => {
    const d = new Date(getSLSTDate().date.getTime() - 24 * 60 * 60 * 1000);
    return getSLSTDate(d).dateString;
  }, [currentTimeSLST.dateString]);
  const [selectedDate, setSelectedDate] = useState(() => getSLSTDate().dateString);

  // Multi-Machine State
  const [selectedMachineId, setSelectedMachineId] = useState("rubberised_coir_cutter");
  const [machinesFleet, setMachinesFleet] = useState(SUPPORTED_MACHINES);
  const [machineOrderInput, setMachineOrderInput] = useState("");
  const [machineMeterCountInput, setMachineMeterCountInput] = useState("");
  const [isSavingAssignment, setIsSavingAssignment] = useState(false);

  const [machineState, setMachineState] = useState({
    status: "RUNNING",
    currentDowntimeId: null,
    activeDowntime: null,
    lastPost: 1,
    lastCutTime: null
  });

  const [cutsLog, setCutsLog] = useState([]);
  const [downtimesList, setDowntimesList] = useState([]);
  const [storedReports, setStoredReports] = useState([]);
  const [downtimeCheckResult, setDowntimeCheckResult] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [actionNotice, setActionNotice] = useState(null);

  // Production Order & Hourly Linear Meters state
  const [productionOrder, setProductionOrder] = useState("");
  const [linearMetersPerHour, setLinearMetersPerHour] = useState("");
  const [poNotes, setPoNotes] = useState("");
  const [isSavingPo, setIsSavingPo] = useState(false);

  // 24-Hour Production Plan with inputs for each hour
  const [hourlyPlans, setHourlyPlans] = useState(() =>
    Array.from({ length: 24 }).map((_, i) => ({
      hour: i,
      orderNumber: "",
      linearMeters: ""
    }))
  );
  const [isSavingHourlyPlans, setIsSavingHourlyPlans] = useState(false);

  // Archived Cuts Explorer State
  const defaultArchiveFromDate = useMemo(() => {
    const d = new Date(getSLSTDate().date.getTime() - 7 * 24 * 60 * 60 * 1000);
    return getSLSTDate(d).dateString;
  }, [currentTimeSLST.dateString]);

  const [archiveFromDate, setArchiveFromDate] = useState(() => {
    const d = new Date(getSLSTDate().date.getTime() - 7 * 24 * 60 * 60 * 1000);
    return getSLSTDate(d).dateString;
  });
  const [archiveToDate, setArchiveToDate] = useState(() => getSLSTDate().dateString);
  const [archiveMachineId, setArchiveMachineId] = useState("all");
  const [archivedCutsList, setArchivedCutsList] = useState([]);
  const [isLoadingArchive, setIsLoadingArchive] = useState(false);
  const [archiveHasSearched, setArchiveHasSearched] = useState(false);
  const [archiveSearchTerm, setArchiveSearchTerm] = useState("");
  const [archiveViewMode, setArchiveViewMode] = useState("cards"); // "cards" | "table"
  const [selectedDailyForModal, setSelectedDailyForModal] = useState(null);

  const showNotice = (type, title, message) => {
    setActionNotice({ type, title, message });
    setTimeout(() => setActionNotice(null), 4500);
  };

  // ---------------------------------------------------------------------
  // Run-start alerts: notify when a machine records its first cut of an hour
  // ---------------------------------------------------------------------
  const [alertPrefs, setAlertPrefs] = useState({ enabled: false, machines: {} });
  const [alertPermissionDenied, setAlertPermissionDenied] = useState(false);
  const [recentRunAlerts, setRecentRunAlerts] = useState([]);
  const [unreadAlertCount, setUnreadAlertCount] = useState(0);
  const alertPrefsRef = useRef(alertPrefs);
  const machinesFleetRef = useRef([]);

  useEffect(() => {
    alertPrefsRef.current = alertPrefs;
  }, [alertPrefs]);

  useEffect(() => {
    machinesFleetRef.current = machinesFleet;
  }, [machinesFleet]);

  useEffect(() => {
    loadAlertPrefs().then(setAlertPrefs);
  }, []);

  const updateAlertPrefs = async (next) => {
    setAlertPrefs(next);
    await saveAlertPrefs(next);
  };

  const toggleAllAlerts = async (enabled) => {
    if (enabled) {
      const ok = await ensureNotificationPermission();
      if (!ok) {
        setAlertPermissionDenied(true);
        showNotice("error", "Notifications Blocked", "Allow notifications in your phone settings to receive run-start alerts.");
        return false;
      }
      setAlertPermissionDenied(false);
    }
    await updateAlertPrefs({ ...alertPrefsRef.current, enabled });
    showNotice(
      enabled ? "success" : "info",
      enabled ? "Run Alerts Enabled" : "Run Alerts Paused",
      enabled
        ? "You'll be notified when a machine starts running for a new hour."
        : "Hourly machine run-start notifications are turned off."
    );
    return true;
  };

  const toggleMachineAlert = async (machineId, on) => {
    const cur = alertPrefsRef.current;
    const nextVal = on !== undefined ? !!on : !(cur.machines?.[machineId] === undefined ? true : !!cur.machines[machineId]);
    await updateAlertPrefs({ ...cur, machines: { ...cur.machines, [machineId]: nextVal } });
  };

  const clearUnreadAlerts = () => setUnreadAlertCount(0);

  const sendTestRunAlert = async (mach) => {
    const target = mach || currentMachineDef || machinesFleetRef.current[0];
    if (!target) return;
    const nowSlst = getSLSTDate();
    const ok = await ensureNotificationPermission();
    if (!ok) {
      setAlertPermissionDenied(true);
      showNotice("warning", "Permission Required", "Enable notifications in device settings to test system push alerts.");
    } else {
      await notifyMachineStarted({
        machineId: target.machineId,
        machineName: target.machineName,
        hour: nowSlst.hour,
        timeString: nowSlst.timeString
      });
    }
    const nextHour = (nowSlst.hour + 1) % 24;
    const pad = (n) => String(n).padStart(2, "0");
    const entry = {
      id: `test_${Date.now()}`,
      machineId: target.machineId,
      machineName: target.machineName || target.machineId,
      hour: nowSlst.hour,
      hourWindow: `${pad(nowSlst.hour)}:00–${pad(nextHour)}:00`,
      timeString: nowSlst.timeString,
      isTest: true
    };
    setRecentRunAlerts((prev) => [entry, ...prev].slice(0, 20));
    showNotice("success", `▶ ${entry.machineName} Running`, `Test alert sent for ${entry.hourWindow} (${entry.timeString}).`);
  };

  // Watch today's cuts for the first pulse of each (machine, hour)
  useEffect(() => {
    if (!isAuthenticated || !alertPrefs.enabled) return undefined;

    const notified = new Set();
    let seeded = false;
    const watchDate = todayStr;
    const pad = (n) => String(n).padStart(2, "0");

    const unsub = onSnapshot(
      query(collection(db, "cuts"), where("date", "==", watchDate)),
      (snap) => {
        const nowHour = getSLSTDate().hour;
        if (!seeded) {
          // Existing cuts are history; only react to new pulses from now on
          snap.forEach((d) => {
            const c = d.data();
            if (c.machineId !== undefined && c.hour !== undefined) {
              notified.add(`${c.date}_${c.hour}_${c.machineId}`);
            }
          });
          seeded = true;
          return;
        }
        snap.docChanges().forEach((change) => {
          if (change.type !== "added") return;
          const c = change.doc.data();
          if (c.machineId === undefined || c.hour === undefined) return;
          const key = `${c.date}_${c.hour}_${c.machineId}`;
          if (notified.has(key)) return;
          notified.add(key);

          // Only alert for the active current hour (ignore back-filled records)
          if (Number(c.hour) !== nowHour) return;
          if (!isMachineAlertOn(alertPrefsRef.current, c.machineId)) return;

          const mach = machinesFleetRef.current.find((m) => m.machineId === c.machineId);
          const mName = mach?.machineName || c.machineName || c.machineId;
          const hNum = Number(c.hour);
          const nextH = (hNum + 1) % 24;
          const hourWindow = `${pad(hNum)}:00–${pad(nextH)}:00`;

          notifyMachineStarted({
            machineId: c.machineId,
            machineName: mName,
            hour: hNum,
            timeString: c.timeString
          });

          setRecentRunAlerts((prev) => [
            {
              id: `${key}_${Date.now()}`,
              machineId: c.machineId,
              machineName: mName,
              hour: hNum,
              hourWindow,
              timeString: c.timeString || getSLSTDate().timeString
            },
            ...prev
          ].slice(0, 20));
          setUnreadAlertCount((n) => n + 1);
          showNotice("success", `▶ ${mName} Started Running`, `First cut recorded for ${hourWindow}${c.timeString ? ` at ${c.timeString}` : ""}.`);
        });
      },
      (err) => console.warn("Run-alert listener error:", err.message)
    );
    return () => unsub();
  }, [isAuthenticated, alertPrefs.enabled, todayStr]);

  // Firebase Authentication Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        let assignedRole = "Administrator";
        let requireChange = false;
        let displayNameFromDb = "";
        try {
          const userDoc = await getDoc(doc(db, "users", firebaseUser.uid));
          if (userDoc.exists()) {
            const uData = userDoc.data();
            if (uData.status === "inactive" && (firebaseUser.email || "").toLowerCase() !== "admin@gmail.com") {
              await signOut(auth);
              setCurrentUser(null);
              setIsAuthenticated(false);
              setMustChangePassword(false);
              return;
            }
            if (uData.role) assignedRole = uData.role;
            if (uData.displayName) displayNameFromDb = uData.displayName;
            requireChange = Boolean(uData.requirePasswordChange);
          }
        } catch (e) {
          console.warn("Could not retrieve user role from Firestore:", e);
        }

        const email = firebaseUser.email || "admin@gmail.com";
        const username = email.split("@")[0] || "admin";
        const userObj = {
          uid: firebaseUser.uid,
          email,
          username,
          displayName: displayNameFromDb || firebaseUser.displayName || (username === "admin" ? "Plant Administrator" : username),
          role: assignedRole,
          company: "Katana Manufacturing Facility",
          sector: "Hayleys Eco Solutions Sector",
          loginTime: getSLSTDate().formatted
        };
        setCurrentUser(userObj);
        setMustChangePassword((prev) => prev || requireChange);
        setIsAuthenticated(true);
      } else {
        setCurrentUser(null);
        setIsAuthenticated(false);
        setMustChangePassword(false);
      }
    });
    return () => unsubscribe();
  }, []);

  const completePasswordChange = async (newPassword) => {
    const clean = String(newPassword || "").trim();
    if (clean.length < 6) {
      throw new Error("New password must be at least 6 characters.");
    }
    if (!auth.currentUser) {
      throw new Error("Session expired. Please sign in again.");
    }
    await updatePassword(auth.currentUser, clean);
    await setDoc(
      doc(db, "users", auth.currentUser.uid),
      {
        requirePasswordChange: false,
        passwordChangedAt: getSLSTDate().iso
      },
      { merge: true }
    );
    setMustChangePassword(false);
  };

  // Firebase Auth Login Handler (supports bare usernames like 'admin' -> 'admin@gmail.com')
  const login = async (username, password) => {
    const userToTry = String(username || "").trim();
    const cleanPass = String(password || "").trim();

    if (!userToTry || !cleanPass) {
      return {
        success: false,
        error: "Please enter both username/email and password."
      };
    }

    let email = userToTry;
    if (!email.includes("@")) {
      email = `${userToTry.toLowerCase()}@gmail.com`;
    }

    try {
      const cred = await signInWithEmailAndPassword(auth, email, cleanPass);
      const u = cred.user;
      let requireChange = cleanPass.toLowerCase() === "welcome123";
      try {
        const userDoc = await getDoc(doc(db, "users", u.uid));
        if (userDoc.exists()) {
          const uData = userDoc.data();
          if (uData.status === "inactive" && (u.email || "").toLowerCase() !== "admin@gmail.com") {
            await signOut(auth);
            return {
              success: false,
              error: "This account has been deactivated by an Administrator."
            };
          }
          if (uData.requirePasswordChange === true) requireChange = true;
          if (uData.defaultPassword && cleanPass === uData.defaultPassword) requireChange = true;
        }
      } catch (e) {
        console.warn("Could not check user profile on mobile login:", e);
      }
      if (requireChange) {
        await setDoc(doc(db, "users", u.uid), { requirePasswordChange: true }, { merge: true }).catch(() => {});
      }
      setMustChangePassword(requireChange);
      setIsAuthenticated(true);
      return { success: true, user: u, mustChangePassword: requireChange };
    } catch (err) {
      console.error("Firebase Auth login error:", err);
      let errorMsg = "Invalid credentials. Please verify your credentials.";
      if (
        err.code === "auth/invalid-credential" ||
        err.code === "auth/user-not-found" ||
        err.code === "auth/wrong-password"
      ) {
        errorMsg = "Invalid username or password. Please try again.";
      } else if (err.message) {
        errorMsg = err.message;
      }
      return { success: false, error: errorMsg };
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
    } catch (e) {
      console.warn("Sign out error:", e);
    }
    setIsAuthenticated(false);
    setCurrentUser(null);
    setCurrentModule("portal");
  };

  const createMachineHandler = async ({ machineId, machineName, meterCount, company, sector, notes } = {}) => {
    try {
      setIsSavingAssignment(true);
      const created = await createMachine({ machineId, machineName, meterCount, company, sector, notes });
      setSelectedMachineId(created.machineId);
      showNotice(
        "success",
        "Machine Created",
        `${created.machineName} added with locked cut rate ${Number(created.meterCount).toFixed(2)} m/pulse.`
      );
      return created;
    } catch (err) {
      showNotice("error", "Create Failed", err.message);
      throw err;
    } finally {
      setIsSavingAssignment(false);
    }
  };

  const deleteMachineHandler = async (machineId, machineName) => {
    try {
      setIsSavingAssignment(true);
      await deleteMachine(machineId);
      showNotice("info", "Machine Deleted", `${machineName || machineId} was removed from the fleet.`);
      return true;
    } catch (err) {
      showNotice("error", "Delete Failed", err.message);
      throw err;
    } finally {
      setIsSavingAssignment(false);
    }
  };

  // 1. Live SLST Clock Ticker
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTimeSLST(getSLSTDate());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // 2. Real-time Multi-Machine Fleet Listener
  useEffect(() => {
    if (!isAuthenticated) return;
    const unsubFleet = onSnapshot(
      collection(db, "machines"),
      (snap) => {
        const list = [];
        snap.forEach((d) => {
          const item = d.data();
          const rawOrd = item.currentProductionOrder;
          let activeOrderNumber = "";
          if (rawOrd?.orderNumber) {
            const ordDate = rawOrd.date || (rawOrd.updatedAt ? rawOrd.updatedAt.slice(0, 10) : "");
            // Fresh day slate: order number only valid if updated today/selectedDate
            if (!ordDate || ordDate === selectedDate) {
              activeOrderNumber = rawOrd.orderNumber;
            }
          }
          const currentRate = item.meterCount !== undefined ? Number(item.meterCount) : Number(item.defaultMeterCount);
          list.push({
            id: d.id,
            machineId: d.id,
            machineName: item.machineName || d.id,
            company: item.company || "Toyo Cushion Lanka",
            sector: item.sector || "Hayleys Eco Solutions Sector",
            status: item.status || "RUNNING",
            meterCount: currentRate,
            defaultMeterCount: currentRate,
            meterCountLocked: true,
            currentProductionOrder: {
              ...(rawOrd || {}),
              orderNumber: activeOrderNumber,
              meterCount: currentRate
            },
            lastCutTime: item.lastCutTime || null,
            lastPost: item.lastPost || 1,
            notes: item.notes || ""
          });
        });

        if (list.length > 0) {
          setMachinesFleet(list);
          setSelectedMachineId((prev) => (list.some((m) => m.machineId === prev) ? prev : list[0].machineId));
        } else {
          setMachinesFleet(SUPPORTED_MACHINES);
        }
      },
      (err) => {
        console.warn("Machines fleet listener error:", err.message);
      }
    );
    return () => unsubFleet();
  }, [isAuthenticated, selectedDate]);

  // Real-time Selected Machine Listener
  useEffect(() => {
    if (!isAuthenticated || !selectedMachineId) return;
    const machineDocRef = doc(db, "machines", selectedMachineId);
    const unsub = onSnapshot(
      machineDocRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setMachineState((prev) => ({ ...prev, ...data }));
          // Strict date check: fresh set of orders per day, never carried over from previous days
          let ord = "";
          if (data.currentProductionOrder?.orderNumber) {
            const ordDate = data.currentProductionOrder.date || (data.currentProductionOrder.updatedAt ? data.currentProductionOrder.updatedAt.slice(0, 10) : "");
            if (ordDate === selectedDate) {
              ord = data.currentProductionOrder.orderNumber;
            }
          }
          setMachineOrderInput(ord || "");
          setProductionOrder(ord || "");
          if (data.meterCount !== undefined) {
            setMachineMeterCountInput(String(data.meterCount));
            setLinearMetersPerHour(String(data.meterCount));
          }
        } else {
          setMachineOrderInput("");
          setProductionOrder("");
        }
      },
      (err) => {
        console.warn("Machine state listener error:", err.message);
      }
    );
    return () => unsub();
  }, [isAuthenticated, selectedMachineId, selectedDate]);

  // 3. Real-time Cuts & Downtime Listeners for Selected Date (with Archive Fallback for Historical Dates)
  useEffect(() => {
    if (!isAuthenticated) return;
    let isMounted = true;
    const cutsQ = query(collection(db, "cuts"), where("date", "==", selectedDate));
    const unsubCuts = onSnapshot(
      cutsQ,
      async (snap) => {
        if (!isMounted) return;
        if (!snap.empty) {
          const list = [];
          snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
          list.sort((a, b) => (b.timestampMs || 0) - (a.timestampMs || 0));
          setCutsLog(list);
        } else {
          // Fallback to cuts_archive / cutter_logs for historical dates
          try {
            const archSnap = await getDocs(query(collection(db, "cuts_archive"), where("date", "==", selectedDate)));
            if (!archSnap.empty && isMounted) {
              const list = [];
              archSnap.forEach((d) => list.push({ id: d.id, ...d.data() }));
              list.sort((a, b) => (b.timestampMs || 0) - (a.timestampMs || 0));
              setCutsLog(list);
            } else {
              const logsSnap = await getDocs(query(collection(db, "cutter_logs"), where("date", "==", selectedDate)));
              if (!logsSnap.empty && isMounted) {
                const list = [];
                logsSnap.forEach((d) => list.push({ id: d.id, ...d.data() }));
                list.sort((a, b) => (b.timestampMs || 0) - (a.timestampMs || 0));
                setCutsLog(list);
              } else if (isMounted) {
                setCutsLog([]);
              }
            }
          } catch (e) {
            if (isMounted) setCutsLog([]);
          }
        }
      },
      (err) => {
        console.warn("Cuts listener warning:", err.message);
      }
    );

    const dtQuery = query(collection(db, "downtime"), where("date", "==", selectedDate));
    const unsubDowntimes = onSnapshot(
      dtQuery,
      async (snap) => {
        if (!isMounted) return;
        if (!snap.empty) {
          const list = [];
          snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
          list.sort((a, b) => (b.startMs || 0) - (a.startMs || 0));
          setDowntimesList(list);
        } else {
          try {
            const archDtSnap = await getDocs(query(collection(db, "downtime_archive"), where("date", "==", selectedDate)));
            if (!archDtSnap.empty && isMounted) {
              const list = [];
              archDtSnap.forEach((d) => list.push({ id: d.id, ...d.data() }));
              list.sort((a, b) => (b.startMs || 0) - (a.startMs || 0));
              setDowntimesList(list);
            } else if (isMounted) {
              setDowntimesList([]);
            }
          } catch (e) {
            if (isMounted) setDowntimesList([]);
          }
        }
      },
      (err) => {
        console.warn("Downtime listener warning:", err.message);
      }
    );

    return () => {
      isMounted = false;
      unsubCuts();
      unsubDowntimes();
    };
  }, [isAuthenticated, selectedDate]);

  // 4. Real-time Stored Reports Listener (Up to 100 for date range queries)
  useEffect(() => {
    if (!isAuthenticated) return;
    const repQuery = query(collection(db, "reports"), orderBy("createdAt", "desc"), limit(100));
    const unsubReports = onSnapshot(
      repQuery,
      (snap) => {
        const list = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
        setStoredReports(list);
      },
      () => {
        fetchStoredReports().then((res) => {
          if (res?.reports) setStoredReports(res.reports);
        });
      }
    );
    return () => unsubReports();
  }, [isAuthenticated]);

  // Real-time Production Order & Linear Meters Configuration Listener
  useEffect(() => {
    if (!isAuthenticated) return;
    const unsubPo = onSnapshot(doc(db, "settings", "production_order"), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (data.orderNumber !== undefined) setProductionOrder(data.orderNumber);
        if (data.linearMetersPerHour !== undefined) setLinearMetersPerHour(String(data.linearMetersPerHour));
        if (data.notes !== undefined) setPoNotes(data.notes);
      }
    });
    return () => unsubPo();
  }, [isAuthenticated]);

  // Real-time Daily 24-Hour Production Plan Listener (per machine & date)
  useEffect(() => {
    if (!isAuthenticated) return;
    const planDocId = selectedMachineId ? `${selectedDate}_${selectedMachineId}` : selectedDate;
    const unsubPlan = onSnapshot(doc(db, "daily_production_plan", planDocId), (snap) => {
      if (snap.exists() && Array.isArray(snap.data().hourlyPlans)) {
        const incoming = snap.data().hourlyPlans;
        setHourlyPlans(
          Array.from({ length: 24 }).map((_, i) => ({
            hour: i,
            orderNumber: incoming[i]?.orderNumber !== undefined ? String(incoming[i].orderNumber) : "",
            linearMeters:
              incoming[i]?.linearMeters !== undefined &&
              incoming[i]?.linearMeters !== null &&
              incoming[i]?.linearMeters !== ""
                ? String(incoming[i].linearMeters)
                : ""
          }))
        );
      } else if (selectedMachineId === "rubberised_coir_cutter") {
        getDoc(doc(db, "daily_production_plan", selectedDate)).then((fallbackSnap) => {
          if (fallbackSnap.exists() && Array.isArray(fallbackSnap.data().hourlyPlans)) {
            const incoming = fallbackSnap.data().hourlyPlans;
            setHourlyPlans(
              Array.from({ length: 24 }).map((_, i) => ({
                hour: i,
                orderNumber: incoming[i]?.orderNumber !== undefined ? String(incoming[i].orderNumber) : "",
                linearMeters:
                  incoming[i]?.linearMeters !== undefined &&
                  incoming[i]?.linearMeters !== null &&
                  incoming[i]?.linearMeters !== ""
                    ? String(incoming[i].linearMeters)
                    : ""
              }))
            );
          } else {
            // Fresh day: clean slate for orders
            setHourlyPlans(
              Array.from({ length: 24 }).map((_, i) => ({
                hour: i,
                orderNumber: "",
                linearMeters: ""
              }))
            );
          }
        });
      } else {
        // Fresh day: clean slate for orders
        setHourlyPlans(
          Array.from({ length: 24 }).map((_, i) => ({
            hour: i,
            orderNumber: "",
            linearMeters: ""
          }))
        );
      }
    });
    return () => unsubPlan();
  }, [isAuthenticated, selectedDate, selectedMachineId]);

  const updateHourlyPlan = async (plansToSave = hourlyPlans) => {
    try {
      setIsSavingHourlyPlans(true);
      const res = await saveHourlyProductionPlan(selectedDate, plansToSave, selectedMachineId);
      showNotice("success", "Hourly Plan Saved", `Saved hourly production plan for ${currentMachineDef.machineName}.`);
      return res;
    } catch (err) {
      showNotice("error", "Save Failed", err.message);
      throw err;
    } finally {
      setIsSavingHourlyPlans(false);
    }
  };

  const handleHourlyPlanItemChange = (hourIndex, field, value) => {
    setHourlyPlans((prev) => {
      const copy = [...prev];
      copy[hourIndex] = {
        ...copy[hourIndex],
        [field]: value
      };
      return copy;
    });
  };

  const applyBulkHourlyPlan = (mode = "all", defaultOrder = "", defaultRate = "") => {
    const orderToApply = (defaultOrder || machineOrderInput || activeOrderNumber).trim();
    const rateToApply = defaultRate || machineMeterCountInput || String(assignedMeterCountNum);
    setHourlyPlans((prev) =>
      prev.map((item) => {
        if (mode === "empty") {
          return {
            ...item,
            orderNumber: item.orderNumber ? item.orderNumber : orderToApply,
            linearMeters: item.linearMeters !== "" ? item.linearMeters : String(rateToApply)
          };
        }
        return {
          ...item,
          orderNumber: orderToApply,
          linearMeters: String(rateToApply)
        };
      })
    );
    showNotice("info", "Quick Fill Applied", `Applied ${orderToApply} (${rateToApply}m) to ${mode === "empty" ? "empty" : "all 24"} hours.`);
  };

  const currentMachineDef = useMemo(() => {
    return (
      machinesFleet.find((m) => m.machineId === selectedMachineId) ||
      SUPPORTED_MACHINES.find((m) => m.machineId === selectedMachineId) ||
      SUPPORTED_MACHINES[0]
    );
  }, [machinesFleet, selectedMachineId]);

  const assignedMeterCountNum = useMemo(() => {
    return currentMachineDef?.meterCount !== undefined
      ? Number(currentMachineDef.meterCount)
      : Number(currentMachineDef?.defaultMeterCount);
  }, [currentMachineDef]);

  const activeOrderNumber = useMemo(() => {
    return currentMachineDef?.currentProductionOrder?.orderNumber
      ? String(currentMachineDef.currentProductionOrder.orderNumber).trim()
      : "";
  }, [currentMachineDef]);

  // Filter cuts for selected machine
  const selectedMachineCuts = useMemo(() => {
    return cutsLog.filter(
      (c) =>
        c.machineId === selectedMachineId ||
        (!c.machineId && selectedMachineId === "rubberised_coir_cutter")
    );
  }, [cutsLog, selectedMachineId]);

  const saveMachineAssignmentHandler = async ({ machineId, orderNumber, meterCount, notes = "" } = {}) => {
    try {
      setIsSavingAssignment(true);
      const res = await saveMachineAssignment({
        machineId: machineId || selectedMachineId,
        orderNumber: orderNumber !== undefined ? orderNumber : machineOrderInput,
        meterCount: meterCount !== undefined ? meterCount : assignedMeterCountNum,
        notes
      });
      showNotice(
        "success",
        "Machine Assignment Updated",
        `Assigned ${res.orderNumber || "PO"} with ${res.meterCount.toFixed(2)} m/pulse to ${currentMachineDef.machineName}.`
      );
      return res;
    } catch (err) {
      showNotice("error", "Assignment Failed", err.message);
      throw err;
    } finally {
      setIsSavingAssignment(false);
    }
  };

  const saveMachineMasterDetailsHandler = async ({ machineId, machineName, meterCount, orderNumber, notes = "" } = {}) => {
    try {
      setIsSavingAssignment(true);
      const targetId = machineId || selectedMachineId;
      const rate = Number(meterCount) || assignedMeterCountNum;
      const cleanOrder = orderNumber !== undefined ? String(orderNumber).trim() : (machineOrderInput || "");
      const res = await saveMachineMasterDetails({
        machineId: targetId,
        machineName: machineName || currentMachineDef.machineName,
        meterCount: rate,
        defaultMeterCount: rate,
        orderNumber: cleanOrder,
        notes
      });

      // Update local machinesFleet state immediately
      setMachinesFleet((prev) =>
        prev.map((m) =>
          m.machineId === targetId
            ? {
                ...m,
                machineName: machineName || m.machineName,
                meterCount: rate,
                notes,
                ...(cleanOrder ? { currentProductionOrder: { ...(m.currentProductionOrder || {}), orderNumber: cleanOrder, meterCount: rate } } : {})
              }
            : m
        )
      );

      if (cleanOrder && targetId === selectedMachineId) {
        setMachineOrderInput(cleanOrder);
        setProductionOrder(cleanOrder);
      }

      showNotice(
        "success",
        "Master Configuration Saved",
        `Saved master profile for ${machineName || targetId} (${rate.toFixed(2)} m/pulse).`
      );
      return res;
    } catch (err) {
      showNotice("error", "Master Save Failed", err.message);
      throw err;
    } finally {
      setIsSavingAssignment(false);
    }
  };

  const updateProductionOrder = async ({ orderNumber, linearMetersPerHour: meters, notes }) => {
    try {
      setIsSavingPo(true);
      const res = await saveProductionOrder({
        orderNumber,
        linearMetersPerHour: meters,
        notes
      });
      showNotice(
        "success",
        "Order Saved",
        `Order ${res.orderNumber || "updated"} with ${res.linearMetersPerHour}m applied.`
      );
      return res;
    } catch (err) {
      showNotice("error", "Save Failed", err.message);
      throw err;
    } finally {
      setIsSavingPo(false);
    }
  };

  // Fleet Overview Statistics
  const fleetOverviewStats = useMemo(() => {
    return machinesFleet.map((def) => {
      const mDoc = def;
      const mCuts = cutsLog
        .filter(
          (c) =>
            c.machineId === def.machineId ||
            (!c.machineId && def.machineId === "rubberised_coir_cutter")
        )
        .reduce((sum, c) => sum + (c.cutsAdded !== undefined ? Number(c.cutsAdded) : 1), 0);
      const mFactor =
        mDoc.meterCount !== undefined ? Number(mDoc.meterCount) : Number(def.defaultMeterCount);
      const mMeters = Number((mCuts * mFactor).toFixed(2));
      const mOrder = mDoc.currentProductionOrder?.orderNumber || "";
      const mStatus = mDoc.status || "RUNNING";

      return {
        ...def,
        status: mStatus,
        meterCount: mFactor,
        orderNumber: mOrder,
        todayCuts: mCuts,
        todayLinearMeters: mMeters,
        isSelected: def.machineId === selectedMachineId
      };
    });
  }, [machinesFleet, cutsLog, selectedMachineId]);

  // Volume Metrics: Captured on hourly basis for selected machine (1 post = 1 cut)
  const dailyMetrics = useMemo(() => {
    const hourlyCuts = Array(24).fill(0);
    const hourlySignals = Array(24).fill(0);
    let totalCuts = 0;
    let totalSignals = 0;

    selectedMachineCuts.forEach((c) => {
      const postVal = c.post !== undefined ? Number(c.post) : 1;
      if (postVal === 1) {
        const cutsForEntry = c.cutsAdded !== undefined ? Number(c.cutsAdded) : CUTS_PER_POST;
        const h = Number(c.hour);
        if (!isNaN(h) && h >= 0 && h < 24) {
          hourlyCuts[h] += cutsForEntry;
          hourlySignals[h] += 1;
        }
        totalCuts += cutsForEntry;
        totalSignals += 1;
      }
    });

    let peakHour = 0;
    let peakCount = 0;
    hourlyCuts.forEach((val, h) => {
      if (val > peakCount) {
        peakCount = val;
        peakHour = h;
      }
    });

    const currentHourCuts = hourlyCuts[currentTimeSLST.hour] || 0;
    const maxHourly = Math.max(...hourlyCuts, 2);

    let totalDowntimeMinutes = 0;
    downtimesList.forEach((dt) => {
      if (dt.active && dt.startMs) {
        totalDowntimeMinutes += Math.max(0, currentTimeSLST.timestampMs - Number(dt.startMs)) / 60000;
      } else {
        totalDowntimeMinutes += Number(dt.durationMinutes || 0);
      }
    });

    let calculatedTotalLinearMeters = 0;
    const perHourCalculations = Array.from({ length: 24 }).map((_, h) => {
      const cuts = hourlyCuts[h] || 0;
      const plan = (hourlyPlans && hourlyPlans[h]) || {};
      const orderNumber = plan.orderNumber ? String(plan.orderNumber).trim() : activeOrderNumber;
      const meterCount = assignedMeterCountNum;
      const produced = Number((cuts * meterCount).toFixed(2));
      calculatedTotalLinearMeters += produced;
      return {
        hour: h,
        cuts,
        signals: hourlySignals[h] || 0,
        meterCount,
        orderNumber,
        linearMeters: meterCount,
        produced
      };
    });

    const currentHourLinearMeters = Number((currentHourCuts * assignedMeterCountNum).toFixed(2));
    const totalTodayLinearMeters = Number(calculatedTotalLinearMeters.toFixed(2));

    return {
      date: selectedDate,
      cutsPerPost: CUTS_PER_POST,
      machineId: selectedMachineId,
      machineName: currentMachineDef.machineName,
      totalCuts,
      totalSignals,
      totalCycles: totalSignals,
      hourlyCuts,
      hourlySignals,
      currentHourCuts,
      peakHour,
      peakCount,
      maxHourly,
      productionOrder: activeOrderNumber,
      linearFactor: assignedMeterCountNum,
      currentHourLinearMeters,
      perHourCalculations,
      totalTodayLinearMeters,
      totalDowntimeMinutes: parseFloat(totalDowntimeMinutes.toFixed(1)),
      downtimeIncidentsCount: downtimesList.length
    };
  }, [selectedMachineCuts, downtimesList, selectedDate, currentTimeSLST.hour, currentTimeSLST.timestampMs, assignedMeterCountNum, activeOrderNumber, selectedMachineId, currentMachineDef.machineName, hourlyPlans]);

  // Active Downtime Detection
  const activeDowntime = useMemo(() => {
    const fromList = downtimesList.find((d) => d.active === true);
    if (fromList) return fromList;
    if (machineState.status === "DOWNTIME" && machineState.activeDowntime?.active) {
      return machineState.activeDowntime;
    }
    return null;
  }, [downtimesList, machineState]);

  const activeDowntimeElapsedSec = useMemo(() => {
    if (!activeDowntime || !activeDowntime.startMs) return 0;
    return Math.max(0, Math.floor((currentTimeSLST.timestampMs - Number(activeDowntime.startMs)) / 1000));
  }, [activeDowntime, currentTimeSLST.timestampMs]);

  // Actions
  const triggerPostSignal = async (extra = {}) => {
    try {
      setIsLoading(true);
      const res = await postCutterSignal({ machineId: selectedMachineId, ...extra });
      showNotice(
        "success",
        "Signal Post 1 Logged (+1 Cut)",
        `Recorded 1 cut on ${currentMachineDef.machineName} (${(res.linearMetersProduced || (1 * assignedMeterCountNum)).toFixed(2)}m produced).`
      );
      return res;
    } catch (err) {
      showNotice("error", "Signal Post Failed", err.message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const triggerDowntimeStart = async (reason = "Machine Downtime", machineId = selectedMachineId) => {
    if (activeDowntime) {
      showNotice("warning", "Downtime Already Active", "An active downtime is already in progress.");
      return activeDowntime;
    }
    try {
      setIsLoading(true);
      const res = await postDowntimeStart(reason, "mobile", machineId);
      showNotice(
        "warning",
        "Downtime Created",
        `Downtime logged: "${res.downtime?.reason || reason}"`
      );
      const checkRes = await checkDowntimeStatus(selectedDate, machineId);
      setDowntimeCheckResult(checkRes);
      return res;
    } catch (err) {
      showNotice("error", "Downtime Creation Error", err.message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const triggerDowntimeEnd = async (specificId = null, machineId = selectedMachineId) => {
    try {
      setIsLoading(true);
      const targetId = specificId || activeDowntime?.id || null;
      const res = await postDowntimeEnd({
        downtimeId: targetId,
        machineId,
        resolvedBy: "Ended via Mobile App"
      });
      showNotice("success", "Downtime Ended", "Downtime resolved and machine set to RUNNING.");
      const checkRes = await checkDowntimeStatus(selectedDate, machineId);
      setDowntimeCheckResult(checkRes);
      return res;
    } catch (err) {
      showNotice("error", "End Downtime Error", err.message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const checkDowntime = async (machineId = selectedMachineId) => {
    try {
      setIsLoading(true);
      const res = await checkDowntimeStatus(selectedDate, machineId);
      setDowntimeCheckResult(res);
      showNotice(
        res.hasActiveDowntime ? "warning" : "success",
        "Downtime Status Checked",
        res.hasActiveDowntime
          ? `Active Downtime: "${res.activeDowntime?.reason}"`
          : `Operational (Running). (${res.totalDowntimesCount} logs on ${selectedDate})`
      );
      return res;
    } catch (err) {
      showNotice("error", "Check Downtime Failed", err.message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const generatePdf = async (type = "hourly", dateToGenerate = selectedDate, targetMachine = "all") => {
    try {
      setIsLoading(true);
      const res = await generatePdfReport(dateToGenerate, type, targetMachine);
      showNotice(
        "success",
        "PDF Report Generated",
        `Saved ${res.report?.title || `${type} report`} (${dateToGenerate})!`
      );
      return res;
    } catch (err) {
      showNotice("error", "Report Generation Error", err.message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const deleteReport = async (reportId) => {
    try {
      setIsLoading(true);
      const res = await deleteStoredReport(reportId);
      if (res && res.success) {
        showNotice("success", "Report Deleted", "Report removed from Cloud Storage & Firestore.");
      } else {
        showNotice("warning", "Notice", res?.message || "Could not delete report.");
      }
      return res;
    } catch (err) {
      showNotice("error", "Delete Failed", err.message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const generateExcel = async (dateToGenerate = selectedDate) => {
    return await generatePdf("hourly", dateToGenerate);
  };

  const refreshData = async () => {
    try {
      setIsLoading(true);
      const checkRes = await checkDowntimeStatus(selectedDate, selectedMachineId);
      setDowntimeCheckResult(checkRes);
      const repRes = await fetchStoredReports();
      if (repRes?.reports) setStoredReports(repRes.reports);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRetrieveArchivedCuts = async (
    from = archiveFromDate,
    to = archiveToDate,
    mach = archiveMachineId
  ) => {
    setIsLoadingArchive(true);
    setArchiveHasSearched(true);
    try {
      const results = await fetchArchivedCutsByRange(from, to, mach);
      setArchivedCutsList(results);
      showNotice("success", "Archived Cuts Retrieved", `Retrieved ${results.length} historical cut records.`);
      return results;
    } catch (err) {
      console.error("Failed to retrieve archived cuts:", err);
      showNotice("error", "Retrieval Error", err.message || "Failed to retrieve archived cuts.");
      return [];
    } finally {
      setIsLoadingArchive(false);
    }
  };

  const filteredArchivedCuts = useMemo(() => {
    if (!archiveSearchTerm.trim()) return archivedCutsList;
    const term = archiveSearchTerm.toLowerCase();
    return archivedCutsList.filter(
      (c) =>
        (c.productionOrder && c.productionOrder.toLowerCase().includes(term)) ||
        (c.machineName && c.machineName.toLowerCase().includes(term)) ||
        (c.machineId && c.machineId.toLowerCase().includes(term)) ||
        (c.date && c.date.includes(term)) ||
        (c.statusDescription && c.statusDescription.toLowerCase().includes(term))
    );
  }, [archivedCutsList, archiveSearchTerm]);

  const archiveSummary = useMemo(() => {
    let totalCuts = 0;
    let totalLinearMeters = 0;
    const distinctOrders = new Set();
    const distinctMachines = new Set();
    for (const c of archivedCutsList) {
      const cuts = c.cutsAdded || 1;
      totalCuts += cuts;
      totalLinearMeters += c.linearMetersProduced !== undefined
        ? Number(c.linearMetersProduced)
        : Number((cuts * Number(c.meterCount)).toFixed(2));
      if (c.productionOrder) distinctOrders.add(c.productionOrder);
      if (c.machineId) distinctMachines.add(c.machineId);
    }
    return {
      totalCuts,
      totalLinearMeters: Number(totalLinearMeters.toFixed(2)),
      distinctOrdersCount: distinctOrders.size,
      distinctMachinesCount: distinctMachines.size
    };
  }, [archivedCutsList]);

  const dailySummaryList = useMemo(() => {
    if (!archivedCutsList.length) return [];

    const map = {};
    for (const cut of archivedCutsList) {
      const d = cut.date || (cut.timestamp ? cut.timestamp.slice(0, 10) : "Unknown Date");
      if (!map[d]) {
        map[d] = {
          date: d,
          totalCuts: 0,
          totalLinearMeters: 0,
          hourlyCuts: Array(24).fill(0),
          hourlyMeters: Array(24).fill(0),
          hourlyOrders: Array.from({ length: 24 }, () => new Set()),
          distinctOrders: new Set(),
          distinctMachines: new Set(),
          recordsCount: 0
        };
      }

      const cutsVal = cut.cutsAdded || cut.value || 1;
      const factor = cut.meterCount !== undefined ? Number(cut.meterCount) : Number(currentMachineDef?.meterCount);
      const metersVal = cut.linearMetersProduced !== undefined
        ? Number(cut.linearMetersProduced)
        : Number((cutsVal * factor).toFixed(2));

      let hr = typeof cut.hour === "number" ? cut.hour : null;
      if (hr === null && cut.timeString) {
        hr = parseInt(cut.timeString.split(":")[0], 10);
      } else if (hr === null && cut.timestamp) {
        const timePart = cut.timestamp.includes("T") ? cut.timestamp.split("T")[1] : cut.timestamp.split(" ")[1];
        if (timePart) hr = parseInt(timePart.split(":")[0], 10);
      }
      if (hr === null || isNaN(hr) || hr < 0 || hr > 23) hr = 0;

      map[d].totalCuts += cutsVal;
      map[d].totalLinearMeters += metersVal;
      map[d].hourlyCuts[hr] += cutsVal;
      map[d].hourlyMeters[hr] += metersVal;
      map[d].recordsCount += 1;

      if (cut.productionOrder) {
        map[d].distinctOrders.add(cut.productionOrder);
        map[d].hourlyOrders[hr].add(cut.productionOrder);
      }
      if (cut.machineName || cut.machineId) {
        map[d].distinctMachines.add(cut.machineName || cut.machineId);
      }
    }

    const list = Object.values(map).map((entry) => {
      let peakHour = 0;
      let peakMeters = 0;
      entry.hourlyMeters.forEach((m, h) => {
        if (m > peakMeters) {
          peakMeters = m;
          peakHour = h;
        }
      });

      let dayName = "";
      try {
        const parts = entry.date.split("-");
        if (parts.length === 3) {
          const parsed = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
          if (!isNaN(parsed.getTime())) {
            dayName = parsed.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
          }
        }
      } catch (e) {}

      return {
        ...entry,
        dayName: dayName || entry.date,
        totalLinearMeters: Number(entry.totalLinearMeters.toFixed(2)),
        hourlyMeters: entry.hourlyMeters.map((m) => Number(m.toFixed(2))),
        hourlyOrders: entry.hourlyOrders.map((s) => Array.from(s)),
        distinctOrders: Array.from(entry.distinctOrders),
        distinctMachines: Array.from(entry.distinctMachines),
        peakHour,
        peakMeters: Number(peakMeters.toFixed(2))
      };
    });

    list.sort((a, b) => b.date.localeCompare(a.date));
    return list;
  }, [archivedCutsList]);

  return (
    <CutterContext.Provider
      value={{
        isAuthenticated,
        mustChangePassword,
        completePasswordChange,
        currentUser,
        currentModule,
        setCurrentModule,
        MASTER_ROLES,
        login,
        logout,
        selectedDate,
        setSelectedDate,
        todayStr,
        yesterdayStr,
        currentTimeSLST,
        selectedMachineId,
        setSelectedMachineId,
        machinesFleet,
        currentMachineDef,
        machineOrderInput,
        setMachineOrderInput,
        machineMeterCountInput,
        setMachineMeterCountInput,
        isSavingAssignment,
        saveMachineAssignmentHandler,
        saveMachineMasterDetailsHandler,
        createMachineHandler,
        deleteMachineHandler,
        alertPrefs,
        alertPermissionDenied,
        toggleAllAlerts,
        toggleMachineAlert,
        recentRunAlerts,
        unreadAlertCount,
        clearUnreadAlerts,
        sendTestRunAlert,
        fleetOverviewStats,
        machineState,
        dailyMetrics,
        cutsLog,
        downtimesList,
        storedReports,
        activeDowntime,
        activeDowntimeElapsedSec,
        downtimeCheckResult,
        isLoading,
        actionNotice,
        setActionNotice,
        productionOrder,
        setProductionOrder,
        linearMetersPerHour,
        setLinearMetersPerHour,
        poNotes,
        setPoNotes,
        isSavingPo,
        updateProductionOrder,
        hourlyPlans,
        setHourlyPlans,
        updateHourlyPlan,
        handleHourlyPlanItemChange,
        applyBulkHourlyPlan,
        isSavingHourlyPlans,
        triggerPostSignal,
        triggerDowntimeStart,
        triggerDowntimeEnd,
        checkDowntime,
        generatePdf,
        generateExcel,
        deleteReport,
        refreshData,
        getReportDownloadUrl,
        getLatestReportDownloadUrl,
        // Archive Explorer exports
        archiveFromDate,
        setArchiveFromDate,
        archiveToDate,
        setArchiveToDate,
        archiveMachineId,
        setArchiveMachineId,
        archivedCutsList,
        setArchivedCutsList,
        isLoadingArchive,
        archiveHasSearched,
        archiveSearchTerm,
        setArchiveSearchTerm,
        archiveViewMode,
        setArchiveViewMode,
        selectedDailyForModal,
        setSelectedDailyForModal,
        handleRetrieveArchivedCuts,
        filteredArchivedCuts,
        archiveSummary,
        dailySummaryList
      }}
    >
      {children}
    </CutterContext.Provider>
  );
}

export function useCutter() {
  const ctx = useContext(CutterContext);
  if (!ctx) {
    throw new Error("useCutter must be used within a CutterProvider");
  }
  return ctx;
}
