import {
  doc,
  collection,
  getDoc,
  getDocs,
  addDoc,
  setDoc,
  deleteDoc,
  query,
  where
} from "firebase/firestore";
import { db } from "./firebaseConfig";
import { getSLSTDate } from "../utils/timeZoneUtils";

/**
 * API Service for Toyo Cushion Lanka Rubberised Coir Fleece Cutting Machine
 * Volume (1 post = 1 cut, captured on hourly basis) & Downtime Architecture
 */
export const API_BASE_URL = "https://api-auc2wpy33q-uc.a.run.app";
export const MACHINE_ID = "rubberised_coir_cutter";
export const CUTS_PER_POST = 1; // 1 post = 1 cut (captured on an hourly basis, not multiplied by two)

export const SUPPORTED_MACHINES = [
  {
    machineId: "rubberised_coir_cutter",
    machineName: "Rubberised Coir Fleece Cutting Machine #1",
    company: "Toyo Cushion Lanka",
    sector: "Hayleys Eco Solutions Sector",
    defaultMeterCount: 0.45,
    defaultOrderNumber: ""
  },
  {
    machineId: "coir_fleece_cutter_02",
    machineName: "Rubberised Coir Fleece Cutting Machine #2",
    company: "Toyo Cushion Lanka",
    sector: "Hayleys Eco Solutions Sector",
    defaultMeterCount: 2.00,
    defaultOrderNumber: ""
  },
  {
    machineId: "rotary_edge_trimmer",
    machineName: "Rotary Fleece Edge Trimming Machine",
    company: "Toyo Cushion Lanka",
    sector: "Hayleys Eco Solutions Sector",
    defaultMeterCount: 1.50,
    defaultOrderNumber: ""
  }
];

/**
 * Fetch Service Health
 */
export async function fetchServiceHealth() {
  try {
    const res = await fetch(`${API_BASE_URL}/api/health`);
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    return null;
  }
}

/**
 * Primary Cut Signal API:
 * - Only posts 1 (`{ post: 1 }`)
 * - Count is captured on an hourly basis (1 post = 1 cut, not multiplied by two)
 */
export async function postCutterSignal(extra = {}) {
  const slst = getSLSTDate();
  const targetMachineId = extra.machineId || MACHINE_ID;
  try {
    const res = await fetch(`${API_BASE_URL}/api/signal`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ post: 1, cutsAdded: CUTS_PER_POST, machineId: targetMachineId, ...extra })
    });
    const data = await res.json();

    if (data && data.id && Number(data.cutsAdded) !== CUTS_PER_POST) {
      await setDoc(
        doc(db, "cuts", data.id),
        {
          post: 1,
          value: 1,
          cutsAdded: CUTS_PER_POST,
          machineId: targetMachineId,
          statusDescription: `Post 1 Signal Logged (+1 Cut Added on ${targetMachineId})`
        },
        { merge: true }
      );
      data.cutsAdded = CUTS_PER_POST;
    }

    return data;
  } catch (err) {
    console.warn("API signal fallback to direct Firestore:", err);
    const cutPayload = {
      machineId: targetMachineId,
      post: 1,
      value: 1,
      cutsAdded: CUTS_PER_POST,
      timestamp: slst.iso,
      timestampMs: slst.timestampMs,
      timeString: slst.timeString,
      date: slst.dateString,
      hour: slst.hour,
      minute: slst.minute,
      second: slst.second,
      statusDescription: `Post 1 Signal Logged (+1 Cut Added on ${targetMachineId})`,
      jayawardenepuraTime: slst.formatted
    };
    const cutRef = await addDoc(collection(db, "cuts"), cutPayload);
    await setDoc(
      doc(db, "machines", targetMachineId),
      {
        machineId: targetMachineId,
        lastPost: 1,
        lastCutsAdded: CUTS_PER_POST,
        lastTimestamp: slst.iso,
        lastTimestampMs: slst.timestampMs,
        lastCutTime: slst.iso
      },
      { merge: true }
    );
    return {
      ok: 1,
      post: 1,
      machineId: targetMachineId,
      cutsAdded: CUTS_PER_POST,
      timestamp: slst.iso,
      id: cutRef.id,
      serverTime: slst.formatted
    };
  }
}

/**
 * Fetch all machines with status, assigned meter count & today totals
 */
export async function fetchMachines() {
  try {
    const res = await fetch(`${API_BASE_URL}/api/machines`);
    if (res.ok) {
      const data = await res.json();
      if (data.machines && Array.isArray(data.machines)) {
        return data.machines;
      }
    }
  } catch (err) {
    console.warn("fetchMachines API fallback:", err);
  }

  try {
    const snap = await getDocs(collection(db, "machines"));
    const list = [];
    snap.forEach((d) => {
      const data = d.data();
      list.push({
        id: d.id,
        machineId: d.id,
        ...data,
        meterCount: data.meterCount !== undefined ? Number(data.meterCount) : Number(data.defaultMeterCount),
        meterCountLocked: true
      });
    });
    if (list.length > 0) return list;
  } catch (err) {
    console.warn("fetchMachines Firestore fallback error:", err);
  }
  return SUPPORTED_MACHINES;
}

/**
 * Create a new machine in the fleet and permanently lock its cut rate
 */
export async function createMachine({ machineId, machineName, meterCount, company = "Toyo Cushion Lanka", sector = "Hayleys Eco Solutions Sector", notes = "" }) {
  const cleanId = String(machineId || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "_");
  if (!cleanId) throw new Error("Machine Code / ID is required.");
  const rate = Number(meterCount);
  if (isNaN(rate) || rate <= 0) throw new Error("A positive machine cut rate (meterCount in m/pulse) is required.");

  const slst = getSLSTDate();
  const cleanName = String(machineName || cleanId).trim();
  const cleanCompany = String(company || "Toyo Cushion Lanka").trim();
  const cleanSector = String(sector || "Hayleys Eco Solutions Sector").trim();
  const cleanNotes = String(notes || "").trim();

  // Verify uniqueness in Firestore
  const docRef = doc(db, "machines", cleanId);
  const snap = await getDoc(docRef);
  if (snap.exists()) {
    throw new Error(`Machine "${cleanId}" already exists. Cut rates are permanently locked upon creation.`);
  }

  const payload = {
    machineId: cleanId,
    id: cleanId,
    machineName: cleanName,
    company: cleanCompany,
    sector: cleanSector,
    status: "RUNNING",
    meterCount: rate,
    defaultMeterCount: rate,
    meterCountLocked: true,
    notes: cleanNotes,
    todayCutsCount: 0,
    todaySignalsCount: 0,
    todayLinearMeters: 0,
    currentProductionOrder: {
      orderNumber: "",
      meterCount: rate,
      date: slst.dateString,
      updatedAt: slst.iso
    },
    createdAt: slst.iso,
    createdAtFormatted: slst.formatted,
    updatedAt: slst.iso
  };

  await setDoc(docRef, payload);

  try {
    await fetch(`${API_BASE_URL}/api/machines`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
  } catch (e) {
    console.warn("createMachine API sync warning:", e);
  }

  return payload;
}

/**
 * Delete an existing machine from the monitored fleet
 */
export async function deleteMachine(machineId) {
  if (!machineId) throw new Error("Machine ID is required.");
  const cleanId = String(machineId).trim();
  const docRef = doc(db, "machines", cleanId);

  await deleteDoc(docRef);

  try {
    await fetch(`${API_BASE_URL}/api/machines/${cleanId}`, {
      method: "DELETE"
    });
  } catch (e) {
    console.warn("deleteMachine API sync warning:", e);
  }

  return true;
}

/**
 * Save Machine Master Specifications & Engineering details to Firestore & Backend API
 * Cut rate (meterCount) is permanently locked upon creation and cannot be modified.
 */
export async function saveMachineMasterDetails({ machineId, machineName, meterCount, defaultMeterCount, orderNumber, notes = "" }) {
  const targetId = machineId || MACHINE_ID;
  const slst = getSLSTDate();
  const machDef = SUPPORTED_MACHINES.find((m) => m.machineId === targetId) || SUPPORTED_MACHINES[0];

  // Strictly preserve the machine's configured database rate
  let rate = machDef.defaultMeterCount;
  try {
    const mSnap = await getDoc(doc(db, "machines", targetId));
    if (mSnap.exists() && mSnap.data().meterCount !== undefined) {
      rate = Number(mSnap.data().meterCount);
    }
  } catch (e) {
    rate = Number(machDef.defaultMeterCount);
  }

  const cleanOrderNumber = orderNumber !== undefined ? String(orderNumber).trim() : "";

  const payload = {
    machineId: targetId,
    machineName: machineName ? String(machineName).trim() : targetId,
    meterCount: rate,
    defaultMeterCount: rate,
    meterCountLocked: true,
    linearMetersPerHour: rate,
    notes: notes ? String(notes).trim() : "",
    ...(cleanOrderNumber ? {
      currentProductionOrder: {
        orderNumber: cleanOrderNumber,
        meterCount: rate,
        linearMetersPerHour: rate,
        notes: notes ? String(notes).trim() : "",
        updatedAt: slst.iso
      }
    } : {}),
    updatedAt: slst.iso,
    updatedAtFormatted: slst.formatted
  };

  try {
    await setDoc(doc(db, "machines", targetId), payload, { merge: true });
    await setDoc(
      doc(db, "settings", `production_order_${targetId}`),
      {
        ...payload,
        ...(cleanOrderNumber ? { orderNumber: cleanOrderNumber } : {})
      },
      { merge: true }
    );
    if (targetId === MACHINE_ID) {
      await setDoc(
        doc(db, "settings", "production_order"),
        {
          ...payload,
          ...(cleanOrderNumber ? { orderNumber: cleanOrderNumber } : {})
        },
        { merge: true }
      );
    }

    fetch(`${API_BASE_URL}/api/machines/master`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, orderNumber: cleanOrderNumber })
    }).catch(() => {});
  } catch (err) {
    console.warn("saveMachineMasterDetails error:", err);
  }
  return payload;
}

/**
 * Fetch the active Production Order and Linear Meters configuration
 */
export async function fetchProductionOrder() {
  try {
    const snap = await getDoc(doc(db, "settings", "production_order"));
    if (snap.exists()) {
      return snap.data();
    }
    const mSnap = await getDoc(doc(db, "machines", MACHINE_ID));
    if (mSnap.exists() && mSnap.data().currentProductionOrder) {
      return mSnap.data().currentProductionOrder;
    }
  } catch (err) {
    console.warn("fetchProductionOrder warning:", err);
  }
  return { orderNumber: "", linearMetersPerHour: 0 };
}

/**
 * Save / Update active Production Order number and Linear Meters required for the hour
 */
export async function saveProductionOrder({ orderNumber, linearMetersPerHour, notes = "" }) {
  const slst = getSLSTDate();
  const payload = {
    orderNumber: orderNumber !== undefined ? String(orderNumber).trim() : "",
    linearMetersPerHour: !isNaN(Number(linearMetersPerHour)) ? Math.max(0, Number(linearMetersPerHour)) : 0,
    notes: notes ? String(notes).trim() : "",
    updatedAt: slst.iso,
    updatedAtFormatted: slst.formatted
  };

  try {
    await setDoc(doc(db, "settings", "production_order"), payload, { merge: true });
    await setDoc(
      doc(db, "machines", MACHINE_ID),
      { currentProductionOrder: payload },
      { merge: true }
    );

    // Sync with Cloud Functions API if reachable
    fetch(`${API_BASE_URL}/api/production-order`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }).catch(() => {});
  } catch (err) {
    console.warn("saveProductionOrder error:", err);
  }
  return payload;
}

/**
 * Fetch the 24-hour hourly production plan for a specific date
 */
export async function fetchHourlyProductionPlan(dateStr, machineId = "rubberised_coir_cutter") {
  try {
    const snap = await getDoc(doc(db, "daily_production_plan", `${dateStr}_${machineId}`));
    if (snap.exists() && Array.isArray(snap.data().hourlyPlans)) {
      return snap.data().hourlyPlans;
    }
    const fallbackSnap = await getDoc(doc(db, "daily_production_plan", dateStr));
    if (fallbackSnap.exists() && Array.isArray(fallbackSnap.data().hourlyPlans)) {
      return fallbackSnap.data().hourlyPlans;
    }
  } catch (err) {
    console.warn("fetchHourlyProductionPlan error:", err);
  }
  return [];
}

/**
 * Save the 24-hour hourly production plan with per-hour order numbers
 */
export async function saveHourlyProductionPlan(dateStr, hourlyPlans, machineId = "rubberised_coir_cutter") {
  const slst = getSLSTDate();
  const cleanPlans = Array.from({ length: 24 }).map((_, idx) => {
    const item = hourlyPlans[idx] || {};
    return {
      hour: idx,
      orderNumber: item.orderNumber !== undefined ? String(item.orderNumber).trim() : ""
    };
  });

  const payload = {
    date: dateStr,
    machineId,
    hourlyPlans: cleanPlans,
    updatedAt: slst.iso,
    updatedAtFormatted: slst.formatted
  };

  try {
    await setDoc(doc(db, "daily_production_plan", `${dateStr}_${machineId}`), payload, { merge: true });
    if (machineId === "rubberised_coir_cutter") {
      await setDoc(doc(db, "daily_production_plan", dateStr), payload, { merge: true });
    }
    const currentHour = slst.hour;
    const currentPlan = cleanPlans[currentHour] || {};
    await setDoc(
      doc(db, "machines", machineId),
      {
        currentProductionOrder: {
          machineId,
          orderNumber: currentPlan.orderNumber || "",
          hour: currentHour,
          updatedAt: slst.iso
        }
      },
      { merge: true }
    );
  } catch (err) {
    console.warn("saveHourlyProductionPlan error:", err);
    throw err;
  }
  return payload;
}

/**
 * Start / Create a Downtime (`POST /api/downtime/start`)
 */
export async function postDowntimeStart(reason = "Machine Downtime", source = "mobile", machineId = MACHINE_ID) {
  const slst = getSLSTDate();
  const cleanReason = (reason && String(reason).trim()) || "Machine Downtime";
  const targetMachineId = machineId || MACHINE_ID;

  try {
    const res = await fetch(`${API_BASE_URL}/api/downtime/start`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reason: cleanReason,
        source,
        machineId: targetMachineId,
        startTime: slst.iso
      })
    });
    const data = await res.json();
    const dtId = data?.downtimeId || data?.downtime?.id;

    if (dtId) {
      const dtSummary = {
        id: dtId,
        machineId: targetMachineId,
        active: true,
        reason: cleanReason,
        source,
        startTime: slst.iso,
        startTimeStr: slst.timeString,
        startMs: slst.timestampMs,
        endTime: null,
        endTimeStr: null,
        endMs: null,
        durationSeconds: null,
        durationMinutes: null,
        date: slst.dateString,
        hour: slst.hour,
        jayawardenepuraTime: slst.formatted
      };
      await setDoc(doc(db, "downtime", dtId), dtSummary, { merge: true });
      await setDoc(
        doc(db, "machines", targetMachineId),
        {
          status: "DOWNTIME",
          currentDowntimeId: dtId,
          activeDowntime: dtSummary
        },
        { merge: true }
      );
      return {
        success: true,
        status: "DOWNTIME",
        downtimeId: dtId,
        machineId: targetMachineId,
        downtime: dtSummary,
        serverTime: slst.formatted
      };
    }
  } catch (err) {
    console.warn("postDowntimeStart API fallback to Firestore:", err);
  }

  const dtPayload = {
    machineId: targetMachineId,
    active: true,
    reason: cleanReason,
    source,
    startTime: slst.iso,
    startTimeStr: slst.timeString,
    startMs: slst.timestampMs,
    endTime: null,
    endTimeStr: null,
    endMs: null,
    durationSeconds: null,
    durationMinutes: null,
    date: slst.dateString,
    hour: slst.hour,
    jayawardenepuraTime: slst.formatted
  };
  const dtRef = await addDoc(collection(db, "downtime"), dtPayload);
  const dtSummary = { id: dtRef.id, ...dtPayload };
  await setDoc(
    doc(db, "machines", targetMachineId),
    {
      status: "DOWNTIME",
      currentDowntimeId: dtRef.id,
      activeDowntime: dtSummary
    },
    { merge: true }
  );

  return {
    success: true,
    status: "DOWNTIME",
    downtimeId: dtRef.id,
    machineId: targetMachineId,
    downtime: dtSummary,
    serverTime: slst.formatted
  };
}

/**
 * End / Resolve the Active Downtime (`POST /api/downtime/end`)
 */
export async function postDowntimeEnd(payload = {}) {
  const slst = getSLSTDate();
  const specificId = payload?.downtimeId || null;
  const targetMachineId = payload?.machineId || MACHINE_ID;
  const resolvedBy = payload?.resolvedBy || "Ended via App";

  try {
    const qActive = query(collection(db, "downtime"), where("active", "==", true));
    const snap = await getDocs(qActive);
    let resolvedRecord = null;

    for (const d of snap.docs) {
      if (specificId && d.id !== specificId) continue;
      const dtData = d.data();
      if (!specificId && dtData.machineId && dtData.machineId !== targetMachineId) continue;

      const startMs = Number(dtData.startMs) || slst.timestampMs;
      const durationMs = Math.max(0, slst.timestampMs - startMs);
      const durationSeconds = Math.round(durationMs / 1000);
      const durationMinutes = parseFloat((durationMs / 60000).toFixed(2));

      await setDoc(
        doc(db, "downtime", d.id),
        {
          active: false,
          endTime: slst.iso,
          endTimeStr: slst.timeString,
          endMs: slst.timestampMs,
          durationMs,
          durationSeconds,
          durationMinutes,
          resolvedBy,
          resolvedAt: slst.formatted
        },
        { merge: true }
      );

      resolvedRecord = {
        downtimeId: d.id,
        machineId: dtData.machineId || targetMachineId,
        reason: dtData.reason || "Machine Downtime",
        startTimeStr: dtData.startTimeStr,
        endTimeStr: slst.timeString,
        durationSeconds,
        durationMinutes
      };
    }

    await setDoc(
      doc(db, "machines", targetMachineId),
      {
        status: "RUNNING",
        currentDowntimeId: null,
        activeDowntime: null
      },
      { merge: true }
    );

    try {
      const res = await fetch(`${API_BASE_URL}/api/downtime/end`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          downtimeId: specificId,
          machineId: targetMachineId,
          resolvedBy,
          endTime: slst.iso
        })
      });
      if (res.ok) {
        const apiData = await res.json();
        return {
          ...apiData,
          downtimeResolved: apiData.downtimeResolved || resolvedRecord
        };
      }
    } catch (apiErr) {
      // Handled by Firestore update above
    }

    return {
      success: true,
      status: "RUNNING",
      downtimeResolved: resolvedRecord,
      resolvedAt: slst.formatted,
      resolvedTimeStr: slst.timeString
    };
  } catch (err) {
    console.error("postDowntimeEnd error:", err);
    throw err;
  }
}

/**
 * Monitor / GET and Check if a Downtime Has Been Created (`GET /api/downtime/status`)
 */
export async function checkDowntimeStatus(dateStr, machineId = MACHINE_ID) {
  const slstNow = getSLSTDate();
  const targetDate = dateStr || slstNow.dateString;
  const targetMachineId = machineId || MACHINE_ID;

  try {
    const res = await fetch(`${API_BASE_URL}/api/downtime/status?date=${encodeURIComponent(targetDate)}&machineId=${encodeURIComponent(targetMachineId)}`);
    if (res.ok) {
      const data = await res.json();
      if (data && typeof data.hasActiveDowntime === "boolean") {
        return data;
      }
    }
  } catch (apiErr) {
    // Fallback to direct Firestore check below
  }

  const qDate = query(collection(db, "downtime"), where("date", "==", targetDate));
  const snap = await getDocs(qDate);
  const downtimes = [];
  snap.forEach((d) => {
    const dt = { id: d.id, ...d.data() };
    if (!targetMachineId || dt.machineId === targetMachineId || (!dt.machineId && targetMachineId === MACHINE_ID)) {
      downtimes.push(dt);
    }
  });
  downtimes.sort((a, b) => (b.startMs || 0) - (a.startMs || 0));

  let activeDowntime = downtimes.find((d) => d.active === true) || null;
  if (!activeDowntime) {
    const machineSnap = await getDoc(doc(db, "machines", targetMachineId));
    if (machineSnap.exists()) {
      const mData = machineSnap.data();
      if (mData.activeDowntime && mData.activeDowntime.active) {
        activeDowntime = mData.activeDowntime;
      }
    }
  }

  if (activeDowntime && activeDowntime.startMs) {
    const elapsedMs = Math.max(0, slstNow.timestampMs - Number(activeDowntime.startMs));
    activeDowntime = {
      ...activeDowntime,
      elapsedSeconds: Math.round(elapsedMs / 1000),
      elapsedMinutes: parseFloat((elapsedMs / 60000).toFixed(2))
    };
  }

  let totalDowntimeMinutes = 0;
  downtimes.forEach((dt) => {
    if (dt.active && dt.startMs) {
      totalDowntimeMinutes += Math.max(0, slstNow.timestampMs - Number(dt.startMs)) / 60000;
    } else {
      totalDowntimeMinutes += Number(dt.durationMinutes || 0);
    }
  });

  return {
    success: true,
    endpoint: "/api/downtime/status",
    date: targetDate,
    machineId: targetMachineId,
    hasActiveDowntime: !!activeDowntime,
    hasDowntimeCreatedToday: downtimes.length > 0,
    machineStatus: activeDowntime ? "DOWNTIME" : "RUNNING",
    activeDowntime,
    totalDowntimesCount: downtimes.length,
    totalDowntimeMinutes: parseFloat(totalDowntimeMinutes.toFixed(2)),
    downtimes,
    serverTimeSLST: slstNow.formatted
  };
}

/**
 * Fetch Current Date & Time from API (`GET /api/date`)
 */
export async function fetchCurrentDate() {
  try {
    const res = await fetch(`${API_BASE_URL}/api/date`);
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    // Fallback to local SLST calculation
  }
  const slst = getSLSTDate();
  return {
    success: true,
    date: slst.dateString,
    currentDate: slst.dateString,
    time: slst.timeString,
    hour: slst.hour,
    minute: slst.minute,
    second: slst.second,
    iso: slst.iso,
    formatted: slst.formatted,
    timestampMs: slst.timestampMs,
    timeZone: "Asia/Colombo (+05:30)"
  };
}

/**
 * Fetch Day-to-Day Dashboard Data
 */
export async function fetchDashboardData(dateStr) {
  try {
    const url = dateStr
      ? `${API_BASE_URL}/api/dashboard?date=${encodeURIComponent(dateStr)}`
      : `${API_BASE_URL}/api/dashboard`;
    const res = await fetch(url);
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    return null;
  }
}

/**
 * Generate PDF Report and Store in Firestore / Storage
 * @param {string} dateStr - Target date (YYYY-MM-DD)
 * @param {"hourly"|"downtime"} type - Report type
 * @param {string} machineId - Target machine ID or "all" for fleet
 */
export async function generatePdfReport(dateStr, type = "hourly", machineId = "all") {
  const res = await fetch(`${API_BASE_URL}/api/reports/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ date: dateStr, type, machineId })
  });
  const data = await res.json();
  if (!res.ok || data.error) {
    throw new Error(data.error || `Failed to generate PDF report (${res.status})`);
  }
  return data;
}

/**
 * Legacy alias for backwards compatibility
 */
export async function generateAndStoreExcelReport(dateStr, type = "hourly") {
  return await generatePdfReport(dateStr, type);
}

/**
 * Delete Stored PDF Report from Firestore & Cloud Storage
 */
export async function deleteStoredReport(reportId) {
  try {
    const res = await fetch(`${API_BASE_URL}/api/reports/${encodeURIComponent(reportId)}`, {
      method: "DELETE"
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.warn("Delete API error, trying direct Firestore:", err);
  }

  // Direct Firestore fallback
  try {
    const { deleteDoc, doc: fsDoc } = await import("firebase/firestore");
    await deleteDoc(fsDoc(db, "reports", reportId));
    return { success: true, message: `Report ${reportId} deleted directly from Firestore.` };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

/**
 * Fetch All Stored Reports in Firestore
 */
export async function fetchStoredReports() {
  try {
    const res = await fetch(`${API_BASE_URL}/api/reports`);
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    return null;
  }
}

/**
 * Download URL by Report ID
 */
export function getReportDownloadUrl(reportId) {
  return `${API_BASE_URL}/api/reports/download/${reportId}`;
}

/**
 * Latest Report Download URL
 */
export function getLatestReportDownloadUrl() {
  return `${API_BASE_URL}/api/reports/download/latest`;
}

/**
 * Retrieve Archived Cuts between `fromDate` and `toDate` (YYYY-MM-DD)
 * for a specific machine or all machines ("all")
 */
export async function fetchArchivedCutsByRange(fromDate, toDate, machineId = "all") {
  const cuts = [];
  try {
    // 1. Query Firestore `cuts_archive` by date range
    let archiveQuery;
    if (fromDate && toDate) {
      archiveQuery = query(
        collection(db, "cuts_archive"),
        where("date", ">=", fromDate),
        where("date", "<=", toDate)
      );
    } else if (fromDate) {
      archiveQuery = query(
        collection(db, "cuts_archive"),
        where("date", ">=", fromDate)
      );
    } else if (toDate) {
      archiveQuery = query(
        collection(db, "cuts_archive"),
        where("date", "<=", toDate)
      );
    } else {
      archiveQuery = query(collection(db, "cuts_archive"));
    }

    const archiveSnap = await getDocs(archiveQuery);
    archiveSnap.forEach((docSnap) => {
      cuts.push({ id: docSnap.id, source: "archive", ...docSnap.data() });
    });

    // 2. Also check if the range includes today's active live cuts
    const todayStr = getSLSTDate().dateString;
    if ((!toDate || toDate >= todayStr) && (!fromDate || fromDate <= todayStr)) {
      const activeSnap = await getDocs(
        query(collection(db, "cuts"), where("date", "==", todayStr))
      );
      activeSnap.forEach((docSnap) => {
        if (!cuts.some((c) => c.id === docSnap.id)) {
          cuts.push({ id: docSnap.id, source: "active_today", ...docSnap.data() });
        }
      });
    }
  } catch (err) {
    console.warn("Direct Firestore cuts_archive query error, attempting API fallback:", err.message);
  }

  // 3. Fallback or augment from Cloud Functions API if direct Firestore returned no records or threw
  if (cuts.length === 0) {
    try {
      const apiRes = await fetch(
        `${API_BASE_URL}/api/archive/cuts?from=${encodeURIComponent(fromDate || "")}&to=${encodeURIComponent(toDate || "")}&machineId=${encodeURIComponent(machineId || "all")}`
      );
      if (apiRes.ok) {
        const json = await apiRes.json();
        if (json.cuts && Array.isArray(json.cuts)) {
          return json.cuts;
        }
      }
    } catch (apiErr) {
      console.error("API archive cuts fallback error:", apiErr.message);
    }
  }

  // Filter in memory by target machine if specific machine requested
  let filtered = cuts;
  if (machineId && machineId !== "all") {
    filtered = cuts.filter(
      (c) =>
        c.machineId === machineId ||
        (!c.machineId && machineId === "rubberised_coir_cutter")
    );
  }

  // Sort by timestamp descending (newest first)
  filtered.sort((a, b) => (b.timestampMs || 0) - (a.timestampMs || 0));
  return filtered;
}
