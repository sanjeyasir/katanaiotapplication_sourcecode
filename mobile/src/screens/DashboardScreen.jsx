import React, { useState, useEffect, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Platform,
  Linking,
  Alert,
  Modal,
  Switch,
  KeyboardAvoidingView,
  RefreshControl
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import BrandHeader from "../components/BrandHeader";
import DailyCutVolumeLineGraph from "../components/DailyCutVolumeLineGraph";
import { useCutter } from "../context/CutterContext";
import { useResponsive } from "../utils/responsive";
import { SUPPORTED_MACHINES } from "../services/cutterApiService";
import ApiPerformanceScreen from "./ApiPerformanceScreen";

const DOWNTIME_PRESETS = [
  "Blade Maintenance",
  "Material Changeover",
  "Coir Sheet Feeding Adjustment",
  "Electrical / Sensor Check",
  "Scheduled Operator Break"
];

export default function DashboardScreen({ initialTab = "overview" }) {
  const {
    selectedDate,
    setSelectedDate,
    todayStr,
    yesterdayStr,
    currentTimeSLST,
    dailyMetrics,
    cutsLog,
    downtimesList,
    storedReports,
    activeDowntime,
    activeDowntimeElapsedSec,
    triggerPostSignal,
    triggerDowntimeStart,
    triggerDowntimeEnd,
    checkDowntime,
    downtimeCheckResult,
    generatePdf,
    deleteReport,
    getReportDownloadUrl,
    isLoading,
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
    sendTestRunAlert,
    refreshData,
    fleetOverviewStats,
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
    isSavingHourlyPlans,
    // Archive Explorer
    archiveFromDate,
    setArchiveFromDate,
    archiveToDate,
    setArchiveToDate,
    archiveMachineId,
    setArchiveMachineId,
    archivedCutsList,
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
  } = useCutter();

  const { rf, containerPadding, cardPadding, isTablet } = useResponsive();
  const [activeTab, setActiveTab] = useState(initialTab); // "overview" | "downtime" | "reports"
  const [downtimeReason, setDowntimeReason] = useState("Blade Maintenance");
  const [downtimeTargetMachineId, setDowntimeTargetMachineId] = useState(selectedMachineId || "rubberised_coir_cutter");
  const [reportTargetMachineId, setReportTargetMachineId] = useState("all");
  const [reportDatePreset, setReportDatePreset] = useState("7days"); // "today" | "yesterday" | "7days" | "30days" | "all"
  const [reportFromDate, setReportFromDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().split("T")[0];
  });
  const [reportToDate, setReportToDate] = useState(() => new Date().toISOString().split("T")[0]);

  // Filter stored reports strictly by Target Machine and specified Date Range
  const filteredStoredReports = useMemo(() => {
    return storedReports.filter((rep) => {
      // Strictly require report date within [reportFromDate, reportToDate]
      if (!rep.date) return false;
      if (reportFromDate && rep.date < reportFromDate) return false;
      if (reportToDate && rep.date > reportToDate) return false;

      if (reportTargetMachineId !== "all") {
        const repMachine =
          rep.machineId || (rep.fileName && rep.fileName.includes("Fleet") ? "all" : "");
        if (repMachine !== reportTargetMachineId && repMachine !== "all") {
          return false;
        }
      }
      return true;
    });
  }, [storedReports, reportTargetMachineId, reportFromDate, reportToDate]);

  // Bulk fill inputs for Hourly Production Plan
  const [bulkOrderNumber, setBulkOrderNumber] = useState("");

  const handleHourlyPlanChange = (hourIndex, field, value) => {
    setHourlyPlans((prev) => {
      const copy = [...prev];
      copy[hourIndex] = {
        ...copy[hourIndex],
        [field]: value
      };
      return copy;
    });
  };

  const handleApplyBulkToAll = () => {
    if (!bulkOrderNumber) return;
    setHourlyPlans((prev) =>
      prev.map((item) => ({
        ...item,
        orderNumber: bulkOrderNumber ? bulkOrderNumber.trim() : item.orderNumber
      }))
    );
  };

  // Master Machine Details State & Handlers
  const [masterMachineId, setMasterMachineId] = useState(selectedMachineId || "");
  const [masterMachineName, setMasterMachineName] = useState(currentMachineDef?.machineName || "");
  const [masterMeterCount, setMasterMeterCount] = useState(
    currentMachineDef?.meterCount !== undefined
      ? String(currentMachineDef.meterCount)
      : currentMachineDef?.defaultMeterCount !== undefined
      ? String(currentMachineDef.defaultMeterCount)
      : ""
  );
  const [masterOrderNumber, setMasterOrderNumber] = useState(
    currentMachineDef?.currentProductionOrder?.orderNumber
      ? String(currentMachineDef.currentProductionOrder.orderNumber).trim()
      : ""
  );
  const [masterNotes, setMasterNotes] = useState(currentMachineDef?.notes || "");
  const [isSavingMaster, setIsSavingMaster] = useState(false);
  const [masterSavedFeedback, setMasterSavedFeedback] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handlePullRefresh = async () => {
    setIsRefreshing(true);
    try {
      if (refreshData) await refreshData();
    } catch (e) {
      console.warn("Pull refresh warning:", e);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (!machinesFleet.length) return;
    const found = machinesFleet.find((m) => m.machineId === masterMachineId);
    const target = found || machinesFleet[0];
    if (!found && target) setMasterMachineId(target.machineId);
    if (target) {
      setMasterMachineName(target.machineName || "");
      const rate = target.meterCount !== undefined ? target.meterCount : target.defaultMeterCount;
      setMasterMeterCount(rate !== undefined ? String(rate) : "");
      setMasterOrderNumber(
        target.currentProductionOrder?.orderNumber
          ? String(target.currentProductionOrder.orderNumber).trim()
          : ""
      );
      setMasterNotes(target.notes || "");
    }
  }, [masterMachineId, machinesFleet.length]);

  const handleSelectMasterMachine = (machId) => {
    setMasterMachineId(machId);
    const liveDoc = machinesFleet.find((m) => m.machineId === machId) || {};
    setMasterMachineName(liveDoc.machineName || "");
    setMasterMeterCount(String(liveDoc.meterCount !== undefined ? liveDoc.meterCount : liveDoc.defaultMeterCount));
    setMasterOrderNumber(
      liveDoc.currentProductionOrder?.orderNumber
        ? String(liveDoc.currentProductionOrder.orderNumber).trim()
        : ""
    );
    setMasterNotes(liveDoc.notes || "");
  };

  // Add Machine modal state
  const [showAddMachine, setShowAddMachine] = useState(false);
  const [newMachineId, setNewMachineId] = useState("");
  const [newMachineName, setNewMachineName] = useState("");
  const [newMeterCount, setNewMeterCount] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [addMachineError, setAddMachineError] = useState("");
  const [isCreatingMachine, setIsCreatingMachine] = useState(false);

  const openAddMachine = () => {
    setNewMachineId("");
    setNewMachineName("");
    setNewMeterCount("");
    setNewNotes("");
    setAddMachineError("");
    setShowAddMachine(true);
  };

  const submitAddMachine = async () => {
    setAddMachineError("");
    const cleanId = newMachineId.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "_");
    const rate = Number(newMeterCount);
    if (!cleanId) return setAddMachineError("Machine code is required.");
    if (!newMachineName.trim()) return setAddMachineError("Display name is required.");
    if (isNaN(rate) || rate <= 0) return setAddMachineError("Enter a valid cut rate greater than 0.");

    setIsCreatingMachine(true);
    try {
      const created = await createMachineHandler({
        machineId: cleanId,
        machineName: newMachineName.trim(),
        meterCount: rate,
        notes: newNotes.trim()
      });
      setShowAddMachine(false);
      if (created?.machineId) setMasterMachineId(created.machineId);
    } catch (err) {
      setAddMachineError(err.message || "Failed to add machine.");
    } finally {
      setIsCreatingMachine(false);
    }
  };

  const confirmDeleteMachine = (mach) => {
    const label = mach.machineName || mach.machineId;
    const run = async () => {
      try {
        await deleteMachineHandler(mach.machineId);
        if (masterMachineId === mach.machineId) {
          const next = machinesFleet.find((m) => m.machineId !== mach.machineId);
          if (next) handleSelectMasterMachine(next.machineId);
        }
      } catch (e) {}
    };
    if (Platform.OS === "web") {
      if (window.confirm(`Delete ${label}? This removes it from the fleet.`)) run();
      return;
    }
    Alert.alert(
      "Delete machine?",
      `${label} will be removed from the fleet. Historical records are kept.`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: run }
      ]
    );
  };

  const handleSaveMasterConfig = async () => {
    const cleanId = masterMachineId.trim();
    if (!cleanId) return;
    setIsSavingMaster(true);
    setMasterSavedFeedback(false);
    try {
      const liveDoc = machinesFleet.find((m) => m.machineId === cleanId) || {};
      const rate = liveDoc.meterCount !== undefined ? Number(liveDoc.meterCount) : Number(liveDoc.defaultMeterCount);
      const cleanOrder = masterOrderNumber.trim();
      if (saveMachineMasterDetailsHandler) {
        await saveMachineMasterDetailsHandler({
          machineId: cleanId,
          machineName: masterMachineName.trim(),
          meterCount: rate,
          orderNumber: cleanOrder,
          notes: masterNotes.trim()
        });
      } else {
        await saveMachineAssignmentHandler({
          machineId: cleanId,
          orderNumber: cleanOrder,
          meterCount: rate,
          notes: masterNotes.trim()
        });
      }
      setMasterSavedFeedback(true);
      setTimeout(() => setMasterSavedFeedback(false), 3000);
    } catch (err) {
      console.warn("Failed saving master configuration:", err);
    } finally {
      setIsSavingMaster(false);
    }
  };

  const formatElapsed = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const formatDurationMins = (totalMinutes) => {
    if (!totalMinutes || isNaN(totalMinutes)) return "0m";
    const totalSec = Math.round(Number(totalMinutes) * 60);
    if (totalSec < 60 && totalSec > 0) return `${totalSec}s`;
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h === 0) return secs > 0 ? `${m}m ${secs}s` : `${m}m`;
    return `${h}h ${m}m`;
  };

  const handleDownloadReport = (reportId) => {
    const url = getReportDownloadUrl(reportId);
    if (Platform.OS === "web") {
      window.open(url, "_blank");
    } else {
      Linking.openURL(url).catch((err) => console.warn("Open URL error:", err));
    }
  };

  const handleDeleteReport = (reportId, fileName) => {
    if (Platform.OS === "web") {
      if (window.confirm(`Are you sure you want to delete report "${fileName || reportId}"?`)) {
        deleteReport(reportId);
      }
    } else {
      Alert.alert(
        "Delete PDF Report",
        `Are you sure you want to delete "${fileName || reportId}"? This will remove the file from Firestore and Cloud Storage.`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Delete",
            style: "destructive",
            onPress: () => deleteReport(reportId)
          }
        ]
      );
    }
  };

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.scrollContainer}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handlePullRefresh}
            colors={["#0d6efd"]}
            tintColor="#0d6efd"
          />
        }
      >
        <BrandHeader />

        <View style={{ paddingHorizontal: containerPadding, marginTop: 14, gap: 14 }}>
          {/* Active Downtime Alert Banner (.tcl-downtime-banner) */}
          {activeDowntime && (
            <View style={[styles.downtimeBanner, { padding: cardPadding }]}>
              <View style={styles.bannerTopRow}>
                <View style={styles.badgeDanger}>
                  <Text style={[styles.badgeDangerText, { fontSize: rf(10) }]}>
                    ⚠️ ACTIVE DOWNTIME IN PROGRESS
                  </Text>
                </View>
                <Text style={[styles.startedDangerText, { fontSize: rf(11) }]}>
                  Started at {activeDowntime.startTimeStr || activeDowntime.startTime}
                </Text>
              </View>

              <Text style={[styles.bannerReasonTitle, { fontSize: rf(16) }]}>
                Reason: {activeDowntime.reason || "Machine Downtime"}
              </Text>

              <Text style={[styles.bannerElapsedSub, { fontSize: rf(12) }]}>
                Elapsed Downtime:{" "}
                <Text style={styles.bannerElapsedBold}>
                  {formatElapsed(activeDowntimeElapsedSec)}
                </Text>{" "}
                • Tap End Active Downtime when the machine resumes operation.
              </Text>

              <TouchableOpacity
                style={styles.btnSuccessBanner}
                onPress={() => triggerDowntimeEnd(activeDowntime.id)}
                disabled={isLoading}
                activeOpacity={0.85}
              >
                <Text style={[styles.btnSuccessBannerText, { fontSize: rf(13) }]}>
                  ✓ End Active Downtime
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Unified 4 Executive KPI Cards */}
          <View style={styles.kpiGrid}>
            {/* KPI 1: Active Order */}
            <View
              style={[
                styles.kpiCard,
                isTablet ? styles.kpiCol4 : styles.kpiCol2,
                { padding: cardPadding, borderLeftWidth: 4, borderLeftColor: "#0d6efd" }
              ]}
            >
              <Text style={[styles.kpiLabel, { fontSize: rf(10) }]}>
                ACTIVE ORDER
              </Text>
              <Text style={[styles.kpiValue, { fontSize: rf(16), color: "#0d6efd" }]} numberOfLines={1}>
                {dailyMetrics.productionOrder || "—"}
              </Text>
              <Text style={[styles.kpiMetaText, { fontSize: rf(9), marginTop: 4 }]} numberOfLines={1}>
                {currentMachineDef?.machineName} • {Number(dailyMetrics.linearFactor !== undefined ? dailyMetrics.linearFactor : currentMachineDef?.meterCount).toFixed(2)} m/pulse
              </Text>
            </View>

            {/* KPI 2: Today's Linear Meters */}
            <View
              style={[
                styles.kpiCard,
                isTablet ? styles.kpiCol4 : styles.kpiCol2,
                { padding: cardPadding, borderLeftWidth: 4, borderLeftColor: "#198754" }
              ]}
            >
              <Text style={[styles.kpiLabel, { fontSize: rf(10) }]}>
                TODAY'S OUTPUT
              </Text>
              <Text style={[styles.kpiValueSuccess, { fontSize: rf(20) }]}>
                {Number(dailyMetrics.totalTodayLinearMeters || 0).toFixed(2)}{" "}
                <Text style={[styles.kpiUnitMuted, { fontSize: rf(12) }]}>m</Text>
              </Text>
              <Text style={[styles.kpiMetaText, { fontSize: rf(9), marginTop: 4 }]}>
                {dailyMetrics.totalCuts} cuts across all 24h
              </Text>
            </View>

            {/* KPI 3: Current Hour Output */}
            <View
              style={[
                styles.kpiCard,
                isTablet ? styles.kpiCol4 : styles.kpiCol2,
                { padding: cardPadding, borderLeftWidth: 4, borderLeftColor: "#0dcaf0" }
              ]}
            >
              <Text style={[styles.kpiLabel, { fontSize: rf(10) }]}>
                CURRENT HOUR ({String(currentTimeSLST.hour).padStart(2, "0")}:00)
              </Text>
              <Text style={[styles.kpiValuePrimary, { fontSize: rf(20) }]}>
                {Number(dailyMetrics.currentHourLinearMeters || 0).toFixed(2)}{" "}
                <Text style={[styles.kpiUnitMuted, { fontSize: rf(12) }]}>m</Text>
              </Text>
              <Text style={[styles.kpiMetaText, { fontSize: rf(9), marginTop: 4 }]}>
                {dailyMetrics.currentHourCuts} cuts in this hour
              </Text>
            </View>

            {/* KPI 4: Line Status */}
            <View
              style={[
                styles.kpiCard,
                isTablet ? styles.kpiCol4 : styles.kpiCol2,
                { padding: cardPadding, borderLeftWidth: 4, borderLeftColor: activeDowntime ? "#dc3545" : "#198754" }
              ]}
            >
              <Text style={[styles.kpiLabel, { fontSize: rf(10) }]}>
                LINE STATUS
              </Text>
              <Text style={[styles.kpiValue, { fontSize: rf(16), color: activeDowntime ? "#dc3545" : "#198754", fontWeight: "800" }]}>
                {activeDowntime ? "⚠️ Downtime" : "● Operational"}
              </Text>
              <Text style={[styles.kpiMetaText, { fontSize: rf(9), marginTop: 4 }]}>
                {downtimesList.length} incidents • {formatDurationMins(dailyMetrics.totalDowntimeMinutes)}
              </Text>
            </View>
          </View>

          {/* Streamlined 3-Segment View Switcher (No duplication with bottom tabs) */}
          <View style={styles.segmentControl}>
            {[
              { id: "overview", label: "Overview", icon: "bar-chart-outline" },
              { id: "machines", label: "Machines", icon: "hardware-chip-outline" },
              { id: "archive", label: "Archive", icon: "archive-outline" }
            ].map((seg) => {
              const isActive = activeTab === seg.id;
              return (
                <TouchableOpacity
                  key={seg.id}
                  style={[styles.segmentBtn, isActive && styles.segmentBtnActive]}
                  onPress={() => setActiveTab(seg.id)}
                  activeOpacity={0.85}
                >
                  <Ionicons
                    name={seg.icon}
                    size={14}
                    color={isActive ? "#047857" : "#64748b"}
                  />
                  <Text
                    style={[
                      styles.segmentBtnText,
                      { fontSize: rf(12) },
                      isActive && styles.segmentBtnTextActive
                    ]}
                  >
                    {seg.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* =============================================================== */}
          {/* TAB 1: UNIFIED MULTI-MACHINE & PRODUCTION ORDER VIEW             */}
          {/* =============================================================== */}
          {activeTab === "overview" && (
            <View style={{ gap: 14 }}>
              {/* Quick Date Shift Switcher */}
              <View style={styles.dateSwitchBar}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Ionicons name="calendar-outline" size={14} color="#475569" />
                  <Text style={{ fontSize: rf(11), fontWeight: "700", color: "#334155" }}>
                    Shift Date: {selectedDate}
                  </Text>
                </View>
                <View style={{ flexDirection: "row", gap: 6 }}>
                  <TouchableOpacity
                    style={[
                      styles.dateChip,
                      selectedDate === todayStr && styles.dateChipActive
                    ]}
                    onPress={() => setSelectedDate(todayStr)}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.dateChipText,
                        { fontSize: rf(10.5) },
                        selectedDate === todayStr && styles.dateChipTextActive
                      ]}
                    >
                      Today
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.dateChip,
                      selectedDate === yesterdayStr && styles.dateChipActive
                    ]}
                    onPress={() => setSelectedDate(yesterdayStr)}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.dateChipText,
                        { fontSize: rf(10.5) },
                        selectedDate === yesterdayStr && styles.dateChipTextActive
                      ]}
                    >
                      Yesterday
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* 1. MULTI-MACHINE FLEET HORIZONTAL SELECTOR STRIP */}
              <View>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <Text style={{ fontSize: rf(11), fontWeight: "800", color: "#64748b", textTransform: "uppercase", letterSpacing: 0.5 }}>
                    Monitored Fleet ({machinesFleet.length})
                  </Text>
                  <TouchableOpacity
                    onPress={openAddMachine}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 4,
                      backgroundColor: "#ecfdf5",
                      borderWidth: 1,
                      borderColor: "#a7f3d0",
                      borderRadius: 999,
                      paddingHorizontal: 10,
                      paddingVertical: 4
                    }}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="add-circle" size={13} color="#047857" />
                    <Text style={{ fontSize: rf(10.5), fontWeight: "700", color: "#047857" }}>
                      Add Machine
                    </Text>
                  </TouchableOpacity>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 10, paddingBottom: 4 }}
                >
                  {(fleetOverviewStats || []).map((m) => {
                    const isSelected = m.machineId === selectedMachineId;
                    return (
                      <TouchableOpacity
                        key={m.machineId}
                        style={{
                          width: 260,
                          backgroundColor: isSelected ? "#e7f1ff" : "#ffffff",
                          borderRadius: 10,
                          borderWidth: isSelected ? 2 : 1,
                          borderColor: isSelected ? "#0d6efd" : "#dee2e6",
                          padding: 12,
                          shadowColor: "#000",
                          shadowOffset: { width: 0, height: 1 },
                          shadowOpacity: 0.08,
                          shadowRadius: 2,
                          elevation: isSelected ? 3 : 1
                        }}
                        onPress={() => setSelectedMachineId(m.machineId)}
                        activeOpacity={0.85}
                      >
                        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                          <Text style={{ fontSize: rf(10), fontFamily: "monospace", color: "#6c757d", fontWeight: "700" }}>
                            {m.machineId}
                          </Text>
                          <View
                            style={{
                              backgroundColor: m.status === "DOWNTIME" ? "#f8d7da" : "#d1e7dd",
                              paddingHorizontal: 6,
                              paddingVertical: 2,
                              borderRadius: 4
                            }}
                          >
                            <Text
                              style={{
                                fontSize: rf(9),
                                fontWeight: "800",
                                color: m.status === "DOWNTIME" ? "#842029" : "#0f5132"
                              }}
                            >
                              {m.status === "DOWNTIME" ? "⚠️ DOWNTIME" : "● RUNNING"}
                            </Text>
                          </View>
                        </View>

                        <Text style={{ fontSize: rf(13), fontWeight: "800", color: "#212529", marginBottom: 4 }} numberOfLines={1}>
                          {m.machineName}
                        </Text>
                        <Text style={{ fontSize: rf(10), color: "#64748b", marginBottom: 8 }}>
                          Order: <Text style={{ color: "#047857", fontWeight: "700" }}>{m.orderNumber || "—"}</Text> • Rate: <Text style={{ fontWeight: "700", color: "#0f172a" }}>{m.meterCount.toFixed(2)} m/pulse</Text>
                        </Text>

                        <View style={{ flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: "#e9ecef", paddingTop: 8 }}>
                          <View>
                            <Text style={{ fontSize: rf(9), color: "#6c757d", fontWeight: "600" }}>TODAY PULSES</Text>
                            <Text style={{ fontSize: rf(13), fontWeight: "800", color: "#212529" }}>{m.todayCuts} pulses</Text>
                          </View>
                          <View style={{ alignItems: "flex-end" }}>
                            <Text style={{ fontSize: rf(9), color: "#6c757d", fontWeight: "600" }}>LINEAR METERS</Text>
                            <Text style={{ fontSize: rf(13), fontWeight: "800", color: "#198754" }}>{m.todayLinearMeters.toFixed(2)} m</Text>
                          </View>
                        </View>

                        {isSelected && (
                          <View style={{ marginTop: 6, backgroundColor: "#0d6efd", borderRadius: 4, paddingVertical: 2, alignItems: "center" }}>
                            <Text style={{ color: "#ffffff", fontSize: rf(9), fontWeight: "800" }}>✓ CURRENTLY VIEWING</Text>
                          </View>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>



              {/* 24-Hour Hourly Volume Chart & Table */}
              <View style={[styles.sectionCard, { padding: cardPadding }]}>
                <View style={styles.cardHeaderFlex}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.sectionTitle, { fontSize: rf(15) }]}>
                      📊 24-Hour Production & Linear Meters ({selectedDate})
                    </Text>
                    <Text style={[styles.sectionSub, { fontSize: rf(11) }]}>
                      Linear Output (m) = Encoder pulses × Meter Factor ({Number(dailyMetrics.linearFactor !== undefined ? dailyMetrics.linearFactor : (currentMachineDef?.meterCount || 0)).toFixed(2)} m/pulse).
                    </Text>
                  </View>
                  <View style={styles.badgeSuccessLg}>
                    <Text style={[styles.badgeSuccessLgText, { fontSize: rf(11) }]}>
                      {dailyMetrics.totalCuts} Pulses • {Number(dailyMetrics.totalTodayLinearMeters || 0).toFixed(2)} m
                    </Text>
                  </View>
                </View>

                {/* 24-Hour Quick Action Bar */}
                <View style={{ flexDirection: "row", gap: 8, marginTop: 10, marginBottom: 8, flexWrap: "wrap" }}>
                  <TouchableOpacity
                    style={[styles.btnOutlinePrimarySm, { flex: 1, alignItems: "center", paddingVertical: 8 }]}
                    onPress={() => {
                      const orderToApply = (dailyMetrics.productionOrder || "").trim();
                      setHourlyPlans((prev) =>
                        prev.map((item) => ({
                          ...item,
                          orderNumber: item.orderNumber ? item.orderNumber : orderToApply
                        }))
                      );
                    }}
                    activeOpacity={0.85}
                  >
                    <Text style={[styles.btnOutlinePrimarySmText, { fontSize: rf(10) }]}>
                      ⚡ Fill Empty ({dailyMetrics.productionOrder || "PO"})
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.btnPrimarySm, { flex: 1, alignItems: "center", paddingVertical: 8 }]}
                    onPress={() => updateHourlyPlan()}
                    disabled={isSavingHourlyPlans}
                    activeOpacity={0.85}
                  >
                    <Text style={[styles.btnPrimarySmText, { fontSize: rf(10) }]}>
                      {isSavingHourlyPlans ? "Saving..." : "💾 Save Plan"}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.btnSuccessSm, { flex: 0.8, alignItems: "center", paddingVertical: 8 }]}
                    onPress={() => triggerPostSignal()}
                    disabled={isLoading}
                    activeOpacity={0.85}
                  >
                    <Text style={[styles.btnSuccessSmText, { fontSize: rf(10) }]}>
                      ⚡ Post Cut
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* 24-Hour Visual Bar Chart (.tcl-hourly-chart) */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.hourlyChartBox}
                >
                  {dailyMetrics.hourlyCuts.map((cuts, hour) => {
                    const maxH = dailyMetrics.maxHourly || 2;
                    const barHeight = Math.max(Math.round((cuts / maxH) * 110), cuts > 0 ? 14 : 5);
                    const isCurrentHour = hour === currentTimeSLST.hour;
                    return (
                      <View key={hour} style={styles.hourCol}>
                        <Text style={[styles.hourValText, { fontSize: rf(10) }]}>
                          {cuts > 0 ? cuts : ""}
                        </Text>
                        <View
                          style={[
                            styles.hourBar,
                            {
                              height: barHeight,
                              backgroundColor:
                                cuts > 0
                                  ? isCurrentHour
                                    ? "#059669"
                                  : "#10b981"
                                  : "#cbd5e1"
                            }
                          ]}
                        />
                        <Text
                          style={[
                            styles.hourLabelText,
                            { fontSize: rf(10) },
                            isCurrentHour && { color: "#059669", fontWeight: "900" }
                          ]}
                        >
                          {String(hour).padStart(2, "0")}
                        </Text>
                      </View>
                    );
                  })}
                </ScrollView>

                {/* Bootstrap-style Unified Breakdown Table with Per-Hour Editable Orders */}
                <ScrollView horizontal showsHorizontalScrollIndicator={true}>
                  <View style={[styles.bsTable, { minWidth: isTablet ? 650 : 520 }]}>
                    <View style={styles.bsTableHead}>
                      <Text style={[styles.bsTh, { width: 140, fontSize: rf(10) }]}>
                        Hour Window (SLST)
                      </Text>
                      <Text style={[styles.bsTh, { width: 150, fontSize: rf(10) }]}>
                        Order # (Editable)
                      </Text>
                      <Text style={[styles.bsTh, { width: 100, textAlign: "center", fontSize: rf(10) }]}>
                        Encoder Pulses
                      </Text>
                      <Text style={[styles.bsTh, { width: 130, textAlign: "right", fontSize: rf(10) }]}>
                        Linear Output (m)
                      </Text>
                    </View>

                    {(dailyMetrics.perHourCalculations || []).map((row) => {
                      const isCurrentHour = row.hour === currentTimeSLST.hour;
                      return (
                        <View
                          key={row.hour}
                          style={[
                            styles.bsTr,
                            isCurrentHour && { backgroundColor: "#f0fdf4" }
                          ]}
                        >
                          <View style={{ width: 140, flexDirection: "row", alignItems: "center", gap: 4 }}>
                            <Text style={[styles.bsTdBold, { fontSize: rf(11) }]}>
                              {String(row.hour).padStart(2, "0")}:00 - {String((row.hour + 1) % 24).padStart(2, "0")}:00
                            </Text>
                            {isCurrentHour && (
                              <View style={styles.badgeSuccessSm}>
                                <Text style={[styles.badgeSuccessSmText, { fontSize: rf(8) }]}>
                                  Now
                                </Text>
                              </View>
                            )}
                          </View>
                          <View style={{ width: 150, paddingHorizontal: 4 }}>
                            <TextInput
                              style={{
                                backgroundColor: "#ffffff",
                                borderWidth: 1,
                                borderColor: "#cbd5e1",
                                borderRadius: 6,
                                paddingHorizontal: 8,
                                paddingVertical: 4,
                                fontSize: rf(11),
                                fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
                                color: "#0d6efd",
                                fontWeight: "700"
                              }}
                              value={
                                hourlyPlans[row.hour]?.orderNumber !== undefined
                                  ? hourlyPlans[row.hour].orderNumber
                                  : row.orderNumber || ""
                              }
                              onChangeText={(val) => handleHourlyPlanChange(row.hour, "orderNumber", val)}
                              placeholder={dailyMetrics.productionOrder || "Order #"}
                              placeholderTextColor="#94a3b8"
                            />
                          </View>
                          <Text style={[styles.bsTdBold, { width: 100, textAlign: "center", fontSize: rf(11) }]}>
                            {row.cuts} {row.cuts === 1 ? "pulse" : "pulses"}
                          </Text>
                          <View style={{ width: 130, alignItems: "flex-end" }}>
                            <Text style={[styles.bsTdSuccess, { fontSize: rf(12), fontWeight: "800" }]}>
                              {Number(row.produced || 0).toFixed(2)} m
                            </Text>
                            <Text style={{ fontSize: rf(8), color: "#6c757d" }}>
                              @ {Number(dailyMetrics.linearFactor !== undefined ? dailyMetrics.linearFactor : (currentMachineDef?.meterCount || 0)).toFixed(2)} m/pulse
                            </Text>
                          </View>
                        </View>
                      );
                    })}

                    {/* Table Summary Footer */}
                    <View style={[styles.bsTr, { backgroundColor: "#e2e8f0", borderTopWidth: 2, borderTopColor: "#94a3b8" }]}>
                      <Text style={[styles.bsTdBold, { width: 140, fontSize: rf(11) }]}>
                        Daily Total
                      </Text>
                      <Text style={[styles.bsTd, { width: 150, fontSize: rf(11), color: "#6c757d" }]}>
                        {currentMachineDef?.machineName}
                      </Text>
                      <Text style={[styles.bsTdBold, { width: 100, textAlign: "center", fontSize: rf(12), color: "#0f172a" }]}>
                        {dailyMetrics.totalCuts} pulses
                      </Text>
                      <Text style={[styles.bsTdSuccess, { width: 130, textAlign: "right", fontSize: rf(13), fontWeight: "800" }]}>
                        {Number(dailyMetrics.totalTodayLinearMeters || 0).toFixed(2)} m
                      </Text>
                    </View>
                  </View>
                </ScrollView>
              </View>
            </View>
          )}

          {/* =============================================================== */}
          {/* TAB: MACHINE MASTER DETAILS & FLEET SPECIFICATIONS              */}
          {/* =============================================================== */}
          {activeTab === "machines" && (
            <View style={{ gap: 14 }}>
              {/* Header Description Card */}
              <View style={[styles.sectionCard, { padding: cardPadding }]}>
                <View style={styles.cardHeaderFlex}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.sectionTitle, { fontSize: rf(15) }]}>
                      ⚙️ Machine Master Specifications &amp; Fleet Registry
                    </Text>
                    <Text style={[styles.sectionSub, { fontSize: rf(11) }]}>
                      Maintain master equipment profiles, engineering stroke rates, and hardware telemetry links.
                    </Text>
                  </View>
                  <View style={styles.badgeSuccessLg}>
                    <Text style={[styles.badgeSuccessLgText, { fontSize: rf(11) }]}>
                      {machinesFleet.length} Monitored Lines
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={[styles.btnPrimaryBlock, { marginTop: 12 }]}
                  onPress={openAddMachine}
                  activeOpacity={0.85}
                >
                  <Text style={[styles.btnPrimaryBlockText, { fontSize: rf(12) }]}>➕ Add New Machine</Text>
                </TouchableOpacity>
              </View>

              {/* Run-start notification settings */}
              <View style={[styles.sectionCard, { padding: cardPadding }]}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.sectionTitle, { fontSize: rf(14) }]}>🔔 Machine Run Alerts</Text>
                    <Text style={[styles.sectionSub, { fontSize: rf(11) }]}>
                      Get notified when a machine records its first cut of each hour.
                    </Text>
                  </View>
                  <Switch
                    value={!!alertPrefs?.enabled}
                    onValueChange={toggleAllAlerts}
                    trackColor={{ false: "#cbd5e1", true: "#6ee7b7" }}
                    thumbColor={alertPrefs?.enabled ? "#047857" : "#f1f5f9"}
                  />
                </View>
                {alertPermissionDenied && (
                  <Text style={{ fontSize: rf(10), color: "#b91c1c", marginTop: 8 }}>
                    Notifications are blocked. Enable them for this app in your phone settings.
                  </Text>
                )}
                {alertPrefs?.enabled && (
                  <View style={{ marginTop: 10, gap: 4, borderTopWidth: 1, borderTopColor: "#e2e8f0", paddingTop: 8 }}>
                    {machinesFleet.map((m) => {
                      const on = alertPrefs.machines?.[m.machineId] === undefined ? true : !!alertPrefs.machines[m.machineId];
                      return (
                        <View
                          key={m.machineId}
                          style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 4 }}
                        >
                          <Text style={{ flex: 1, fontSize: rf(12), fontWeight: "600", color: "#0f172a" }} numberOfLines={1}>
                            {m.machineName || m.machineId}
                          </Text>
                          <Switch
                            value={on}
                            onValueChange={(v) => toggleMachineAlert(m.machineId, v)}
                            trackColor={{ false: "#cbd5e1", true: "#6ee7b7" }}
                            thumbColor={on ? "#047857" : "#f1f5f9"}
                          />
                        </View>
                      );
                    })}
                    <Text style={{ fontSize: rf(9), color: "#94a3b8", marginTop: 4 }}>
                      Alerts are delivered while the app is open or running in the background.
                    </Text>
                    <TouchableOpacity
                      onPress={() => sendTestRunAlert(currentMachineDef)}
                      style={{
                        marginTop: 8,
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 6,
                        paddingVertical: 8,
                        borderRadius: 8,
                        backgroundColor: "#eff6ff",
                        borderWidth: 1,
                        borderColor: "#bfdbfe"
                      }}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="notifications-outline" size={14} color="#0d6efd" />
                      <Text style={{ fontSize: rf(11), fontWeight: "700", color: "#0d6efd" }}>
                        Send Test Run Alert
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>

              {/* Fleet Master Cards */}
              <View style={{ gap: 10 }}>
                {machinesFleet.map((mach) => {
                  const liveDoc = mach;
                  const currentRate = Number(liveDoc.meterCount !== undefined ? liveDoc.meterCount : liveDoc.defaultMeterCount);
                  const isSelectedForEdit = masterMachineId === mach.machineId;

                  return (
                    <TouchableOpacity
                      key={mach.machineId}
                      style={[
                        styles.sectionCard,
                        {
                          padding: cardPadding,
                          borderWidth: isSelectedForEdit ? 2 : 1,
                          borderColor: isSelectedForEdit ? "#0d6efd" : "#e2e8f0",
                          backgroundColor: isSelectedForEdit ? "#f8faff" : "#ffffff"
                        }
                      ]}
                      onPress={() => handleSelectMasterMachine(mach.machineId)}
                      activeOpacity={0.85}
                    >
                      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                        <View style={{ backgroundColor: "#e2e8f0", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 }}>
                          <Text style={{ fontSize: rf(10), fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace", color: "#334155", fontWeight: "700" }}>
                            {mach.machineId}
                          </Text>
                        </View>
                        <View
                          style={{
                            backgroundColor: liveDoc.status === "DOWNTIME" ? "#f8d7da" : "#d1e7dd",
                            paddingHorizontal: 8,
                            paddingVertical: 2,
                            borderRadius: 4
                          }}
                        >
                          <Text
                            style={{
                              fontSize: rf(10),
                              fontWeight: "800",
                              color: liveDoc.status === "DOWNTIME" ? "#842029" : "#0f5132"
                            }}
                          >
                            {liveDoc.status === "DOWNTIME" ? "⚠️ DOWNTIME" : "● RUNNING"}
                          </Text>
                        </View>
                      </View>

                      <Text style={{ fontSize: rf(14), fontWeight: "800", color: "#0f172a", marginBottom: 2 }}>
                        {liveDoc.machineName || mach.machineName}
                      </Text>
                      <Text style={{ fontSize: rf(10), color: "#64748b", marginBottom: 10 }}>
                        Toyo Cushion Lanka • Hayleys Eco Solutions
                      </Text>

                      <View style={{ backgroundColor: "#f8fafc", borderRadius: 8, padding: 10, gap: 6, marginBottom: 10 }}>
                        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                          <Text style={{ fontSize: rf(11), color: "#64748b" }}>Encoder Meter Factor:</Text>
                          <Text style={{ fontSize: rf(11), fontWeight: "800", color: "#0d6efd" }}>{currentRate.toFixed(2)} m / pulse</Text>
                        </View>
                        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                          <Text style={{ fontSize: rf(11), color: "#64748b" }}>Counting Principle:</Text>
                          <Text style={{ fontSize: rf(11), fontWeight: "700", color: "#0f172a" }}>1 Pulse = {currentRate.toFixed(2)} m</Text>
                        </View>
                        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                          <Text style={{ fontSize: rf(11), color: "#64748b" }}>Current Order:</Text>
                          <Text style={{ fontSize: rf(11), fontWeight: "700", color: "#0f172a", fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace" }}>
                            {liveDoc.currentProductionOrder?.orderNumber || "—"}
                          </Text>
                        </View>
                      </View>

                      <View
                        style={{ flexDirection: "row", gap: 8, alignItems: "stretch" }}
                      >
                        <View
                          style={[
                            isSelectedForEdit ? styles.btnPrimarySm : styles.btnOutlinePrimarySm,
                            { alignItems: "center", paddingVertical: 8, flex: 1 }
                          ]}
                        >
                          <Text
                            style={[
                              isSelectedForEdit ? styles.btnPrimarySmText : styles.btnOutlinePrimarySmText,
                              { fontSize: rf(11) }
                            ]}
                          >
                            {isSelectedForEdit ? "✓ Currently Editing Master" : "✏️ Configure Master Details"}
                          </Text>
                        </View>
                        <TouchableOpacity
                          onPress={() => confirmDeleteMachine(mach)}
                          style={{
                            borderWidth: 1,
                            borderColor: "#fca5a5",
                            borderRadius: 8,
                            paddingHorizontal: 12,
                            alignItems: "center",
                            justifyContent: "center",
                            backgroundColor: "#fef2f2"
                          }}
                          accessibilityLabel={`Delete ${mach.machineName || mach.machineId}`}
                        >
                          <Ionicons name="trash-outline" size={18} color="#b91c1c" />
                        </TouchableOpacity>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Master Configuration Editor Form */}
              <View style={[styles.sectionCard, { padding: cardPadding }]}>
                <View style={styles.cardHeaderFlex}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.sectionTitle, { fontSize: rf(15) }]}>
                      ✏️ Edit Master Configuration: {masterMachineName}
                    </Text>
                    <Text style={[styles.sectionSub, { fontSize: rf(11) }]}>
                      Update equipment name, default stroke rate factor, and operational specifications stored in Firestore.
                    </Text>
                  </View>
                  {masterSavedFeedback && (
                    <View style={styles.badgeSuccessSm}>
                      <Text style={[styles.badgeSuccessSmText, { fontSize: rf(10) }]}>
                        ✓ Master Details Saved
                      </Text>
                    </View>
                  )}
                </View>

                <View style={{ gap: 12, marginTop: 12 }}>
                  <View>
                    <Text style={[styles.formLabel, { fontSize: rf(11) }]}>
                      MACHINE IDENTIFIER (CODE)
                    </Text>
                    <TextInput
                      style={[styles.formControl, { fontWeight: "700", backgroundColor: "#f1f5f9", fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace" }]}
                      value={masterMachineId}
                      editable={false}
                      placeholder="e.g. rubberised_coir_cutter"
                      placeholderTextColor="#94a3b8"
                    />
                    <Text style={{ fontSize: rf(9), color: "#94a3b8", marginTop: 2 }}>
                      🔒 Fixed after creation. Used by IoT sensors and endpoints.
                    </Text>
                  </View>

                  <View>
                    <Text style={[styles.formLabel, { fontSize: rf(11) }]}>
                      MACHINE DISPLAY NAME
                    </Text>
                    <TextInput
                      style={[styles.formControl, { fontWeight: "700" }]}
                      value={masterMachineName}
                      onChangeText={setMasterMachineName}
                      placeholder="e.g. Rubberised Coir Fleece Cutting machine #1"
                      placeholderTextColor="#94a3b8"
                    />
                  </View>

                  <View>
                    <Text style={[styles.formLabel, { fontSize: rf(11) }]}>
                      MACHINE CUT RATE (m / pulse) - DATABASE LOCKED
                    </Text>
                    <TextInput
                      style={[styles.formControl, { fontWeight: "700", backgroundColor: "#f1f5f9", color: "#0d6efd" }]}
                      value={`${masterMeterCount} m/pulse (Fixed Spec)`}
                      editable={false}
                    />
                    <Text style={{ fontSize: rf(9), color: "#64748b", marginTop: 2 }}>
                      🔒 Directly configured in database. Immutable spec.
                    </Text>
                  </View>

                  <View>
                    <Text style={[styles.formLabel, { fontSize: rf(11) }]}>
                      MACHINE PRODUCTION ORDER #
                    </Text>
                    <TextInput
                      style={[styles.formControl, { fontWeight: "700", fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace" }]}
                      value={masterOrderNumber}
                      onChangeText={setMasterOrderNumber}
                      placeholder="e.g. PO-1024"
                      placeholderTextColor="#94a3b8"
                    />
                    <Text style={{ fontSize: rf(9), color: "#94a3b8", marginTop: 2 }}>
                      Active order assigned specifically to this machine.
                    </Text>
                  </View>

                  <View>
                    <Text style={[styles.formLabel, { fontSize: rf(11) }]}>
                      ENGINEERING SPECIFICATIONS &amp; OPERATIONAL NOTES
                    </Text>
                    <TextInput
                      style={[styles.formControl, { height: 70, textAlignVertical: "top" }]}
                      value={masterNotes}
                      onChangeText={setMasterNotes}
                      placeholder="e.g. Standard line width 1.2m, pneumatic clamp cutter, hydraulic feed roll."
                      placeholderTextColor="#94a3b8"
                      multiline
                    />
                  </View>

                  <TouchableOpacity
                    style={[styles.btnPrimaryBlock, { marginTop: 4 }]}
                    onPress={handleSaveMasterConfig}
                    disabled={isSavingMaster}
                    activeOpacity={0.85}
                  >
                    {isSavingMaster ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Text style={[styles.btnPrimaryBlockText, { fontSize: rf(12) }]}>
                        💾 Save Machine Master Specifications
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}



          {/* =============================================================== */}
          {/* TAB 2: DOWNTIME MANAGEMENT & INCIDENT LOGS                      */}
          {/* =============================================================== */}
          {activeTab === "downtime" && (
            <View style={{ gap: 14 }}>
              <View style={[styles.sectionCard, { padding: cardPadding }]}>
                <View style={styles.cardHeaderFlex}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.sectionTitle, { fontSize: rf(15) }]}>
                      Equipment Downtime Control
                    </Text>
                    <Text style={[styles.sectionSub, { fontSize: rf(11) }]}>
                      Select target equipment line, record downtime incidents, and resolve active stoppage when production resumes.
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.btnPrimarySm}
                    onPress={() => checkDowntime(downtimeTargetMachineId)}
                    disabled={isLoading}
                  >
                    <Text style={[styles.btnPrimarySmText, { fontSize: rf(10) }]}>
                      🔄 Refresh Status
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Target Equipment Selector Pills */}
                <View style={{ marginTop: 12, padding: 10, backgroundColor: "#f8f9fa", borderRadius: 8, borderWidth: 1, borderColor: "#e2e8f0" }}>
                  <Text style={{ fontSize: rf(10), fontWeight: "700", color: "#6c757d", textTransform: "uppercase", marginBottom: 6 }}>
                    Target Equipment for Downtime Action:
                  </Text>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {machinesFleet.map((mach) => {
                      const isTarget = downtimeTargetMachineId === mach.machineId;
                      const liveM = mach;
                      const isDown = liveM?.status === "DOWNTIME";

                      return (
                        <TouchableOpacity
                          key={mach.machineId}
                          style={[
                            styles.btnOutlinePrimarySm,
                            isTarget && { backgroundColor: isDown ? "#dc3545" : "#0d6efd", borderColor: isDown ? "#dc3545" : "#0d6efd" }
                          ]}
                          onPress={() => {
                            setDowntimeTargetMachineId(mach.machineId);
                            checkDowntime(mach.machineId);
                          }}
                        >
                          <Text
                            style={[
                              styles.btnOutlinePrimarySmText,
                              { fontSize: rf(10) },
                              isTarget && { color: "#ffffff" }
                            ]}
                          >
                            {isDown ? "⚠️ " : "● "}
                            {mach.machineName}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                {!activeDowntime ? (
                  <View style={{ marginTop: 12, gap: 10 }}>
                    <TextInput
                      style={[styles.formControl, { fontSize: rf(13) }]}
                      value={downtimeReason}
                      onChangeText={setDowntimeReason}
                      placeholder="Reason for downtime..."
                      placeholderTextColor="#6c757d"
                    />
                    <TouchableOpacity
                      style={styles.btnWarningBlock}
                      onPress={() => triggerDowntimeStart(downtimeReason, downtimeTargetMachineId)}
                      disabled={isLoading}
                    >
                      <Text style={[styles.btnWarningBlockText, { fontSize: rf(13) }]}>
                        ⚠️ Start Downtime ({downtimeTargetMachineId})
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.alertDangerInline}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.alertDangerInlineText, { fontSize: rf(12) }]}>
                        <Text style={{ fontWeight: "800" }}>Active Stoppage:</Text>{" "}
                        {activeDowntime.reason} (Started: {activeDowntime.startTimeStr} • Elapsed:{" "}
                        {formatElapsed(activeDowntimeElapsedSec)})
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.btnSuccessSm}
                      onPress={() => triggerDowntimeEnd(activeDowntime.id, downtimeTargetMachineId)}
                      disabled={isLoading}
                    >
                      <Text style={[styles.btnSuccessSmText, { fontSize: rf(11) }]}>
                        ✓ End This Downtime
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}

                {/* Operating Status Summary Grid */}
                {downtimeCheckResult && (
                  <View style={styles.apiCheckBox}>
                    <View style={styles.cardHeaderFlex}>
                      <Text style={{ fontSize: rf(11), fontWeight: "700", color: "#0f172a" }}>
                        Operating Status: {downtimeTargetMachineId}
                      </Text>
                      <Text style={[styles.sectionSub, { fontSize: rf(10) }]}>
                        {downtimeCheckResult.serverTimeSLST}
                      </Text>
                    </View>
                    <View style={styles.apiGridRow}>
                      <View style={styles.apiGridItem}>
                        <Text style={[styles.apiGridLabel, { fontSize: rf(9) }]}>
                          State
                        </Text>
                        <Text
                          style={[
                            styles.apiGridValue,
                            {
                              fontSize: rf(12),
                              color: downtimeCheckResult.hasActiveDowntime ? "#dc3545" : "#198754"
                            }
                          ]}
                        >
                          {downtimeCheckResult.hasActiveDowntime ? "⚠️ DOWNTIME" : "● OPERATIONAL"}
                        </Text>
                      </View>
                      <View style={styles.apiGridItem}>
                        <Text style={[styles.apiGridLabel, { fontSize: rf(9) }]}>
                          Today Incidents
                        </Text>
                        <Text style={[styles.apiGridValue, { fontSize: rf(12), color: "#212529" }]}>
                          {downtimeCheckResult.totalDowntimesCount} logs
                        </Text>
                      </View>
                      <View style={styles.apiGridItem}>
                        <Text style={[styles.apiGridLabel, { fontSize: rf(9) }]}>
                          Machine Line
                        </Text>
                        <Text style={[styles.apiGridValue, { fontSize: rf(11), color: "#0d6efd" }]}>
                          {downtimeCheckResult.machineId || downtimeTargetMachineId}
                        </Text>
                      </View>
                      <View style={styles.apiGridItem}>
                        <Text style={[styles.apiGridLabel, { fontSize: rf(9) }]}>
                          Total Stoppage
                        </Text>
                        <Text style={[styles.apiGridValue, { fontSize: rf(12), color: "#d97706" }]}>
                          {formatDurationMins(dailyMetrics.totalDowntimeMinutes)}
                        </Text>
                      </View>
                    </View>
                  </View>
                )}
              </View>

              {/* Downtime Logs Table Card */}
              <View style={[styles.sectionCard, { padding: cardPadding }]}>
                <View style={styles.cardHeaderFlex}>
                  <Text style={[styles.sectionTitle, { fontSize: rf(15) }]}>
                    Downtime Logs ({selectedDate})
                  </Text>
                  <View style={styles.badgeWarning}>
                    <Text style={[styles.badgeWarningText, { fontSize: rf(10) }]}>
                      Total Downtime: {formatDurationMins(dailyMetrics.totalDowntimeMinutes)}
                    </Text>
                  </View>
                </View>

                {downtimesList.length === 0 ? (
                  <Text style={[styles.emptyTableText, { fontSize: rf(12) }]}>
                    No downtimes recorded for {selectedDate}.
                  </Text>
                ) : (
                  <View style={[styles.bsTable, { marginTop: 10 }]}>
                    <View style={styles.bsTableHead}>
                      <Text style={[styles.bsTh, { flex: 0.3, fontSize: rf(10) }]}>#</Text>
                      <Text style={[styles.bsTh, { flex: 1.5, fontSize: rf(10) }]}>Equipment / Reason</Text>
                      <Text style={[styles.bsTh, { flex: 1.2, fontSize: rf(10) }]}>Start / End</Text>
                      <Text style={[styles.bsTh, { flex: 0.9, fontSize: rf(10) }]}>Duration</Text>
                      <Text style={[styles.bsTh, { flex: 1, textAlign: "right", fontSize: rf(10) }]}>
                        Action
                      </Text>
                    </View>
                    {downtimesList.map((dt, idx) => {
                      const machDef =
                        machinesFleet.find((m) => m.machineId === dt.machineId) ||
                        SUPPORTED_MACHINES.find((m) => m.machineId === dt.machineId) ||
                        {};

                      return (
                        <View key={dt.id || idx} style={styles.bsTr}>
                          <Text style={[styles.bsTdMuted, { flex: 0.3, fontSize: rf(11) }]}>
                            {downtimesList.length - idx}
                          </Text>
                          <View style={{ flex: 1.5 }}>
                            <Text style={{ fontSize: rf(9), fontWeight: "700", color: "#0d6efd" }}>
                              {machDef.machineName}
                            </Text>
                            <Text style={[styles.bsTdBold, { fontSize: rf(11) }]}>
                              {dt.reason || "Machine Downtime"}
                            </Text>
                          </View>
                          <View style={{ flex: 1.2 }}>
                            <Text style={[styles.codePink, { fontSize: rf(10) }]}>
                              {dt.startTimeStr || "—"}
                            </Text>
                            <Text style={[styles.bsTdMuted, { fontSize: rf(10) }]}>
                              to {dt.active ? "Ongoing..." : dt.endTimeStr || "—"}
                            </Text>
                          </View>
                          <Text style={[styles.bsTdWarning, { flex: 0.9, fontSize: rf(11) }]}>
                            {dt.active
                              ? formatElapsed(activeDowntimeElapsedSec)
                              : dt.durationSeconds !== undefined && dt.durationSeconds !== null
                              ? `${dt.durationSeconds}s`
                              : formatDurationMins(dt.durationMinutes)}
                          </Text>
                          <View style={{ flex: 1, alignItems: "flex-end" }}>
                            {dt.active ? (
                              <TouchableOpacity
                                style={styles.btnSuccessSm}
                                onPress={() => triggerDowntimeEnd(dt.id, dt.machineId || downtimeTargetMachineId)}
                              >
                                <Text style={[styles.btnSuccessSmText, { fontSize: rf(10) }]}>
                                  End
                                </Text>
                              </TouchableOpacity>
                            ) : (
                              <View style={styles.badgeEnded}>
                                <Text style={[styles.badgeEndedText, { fontSize: rf(9) }]}>
                                  ENDED
                                </Text>
                              </View>
                            )}
                          </View>
                        </View>
                      );
                    })}
                  </View>
                )}
              </View>
            </View>
          )}

          {/* =============================================================== */}
          {/* TAB 3: SINGLE-PAGE PDF REPORTS (HOURLY CUTS & DOWNTIME LOGS)     */}
          {/* =============================================================== */}
          {activeTab === "reports" && (
            <View style={[styles.sectionCard, { padding: cardPadding }]}>
              <View style={styles.cardHeaderFlex}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sectionTitle, { fontSize: rf(15) }]}>
                    Single-Page PDF Reports (Toyo Cushion Lanka)
                  </Text>
                  <Text style={[styles.sectionSub, { fontSize: rf(11) }]}>
                    Generate audit-ready single-page reports across all monitored lines (Consolidated Fleet) or for a specific cutting machine.
                  </Text>
                </View>
              </View>

              {/* Machine / Fleet Scope Selector Pills */}
              <View style={{ marginTop: 10, padding: 10, backgroundColor: "#f8f9fa", borderRadius: 8, borderWidth: 1, borderColor: "#e2e8f0" }}>
                <Text style={{ fontSize: rf(10), fontWeight: "700", color: "#6c757d", textTransform: "uppercase", marginBottom: 6 }}>
                  Report Target Scope / Equipment:
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  <TouchableOpacity
                    style={[
                      styles.btnOutlinePrimarySm,
                      reportTargetMachineId === "all" && { backgroundColor: "#0d6efd", borderColor: "#0d6efd" }
                    ]}
                    onPress={() => setReportTargetMachineId("all")}
                  >
                    <Text
                      style={[
                        styles.btnOutlinePrimarySmText,
                        { fontSize: rf(10) },
                        reportTargetMachineId === "all" && { color: "#ffffff" }
                      ]}
                    >
                      🌐 All Lines (Consolidated Fleet)
                    </Text>
                  </TouchableOpacity>

                  {machinesFleet.map((m) => (
                    <TouchableOpacity
                      key={m.machineId}
                      style={[
                        styles.btnOutlinePrimarySm,
                        reportTargetMachineId === m.machineId && { backgroundColor: "#0d6efd", borderColor: "#0d6efd" }
                      ]}
                      onPress={() => setReportTargetMachineId(m.machineId)}
                    >
                      <Text
                        style={[
                          styles.btnOutlinePrimarySmText,
                          { fontSize: rf(10) },
                          reportTargetMachineId === m.machineId && { color: "#ffffff" }
                        ]}
                      >
                        {m.machineName}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Generate Buttons for Selected Day */}
              <View style={{ marginTop: 10, gap: 8 }}>
                <TouchableOpacity
                  style={styles.btnSuccessBlock}
                  onPress={() => generatePdf("hourly", selectedDate, reportTargetMachineId)}
                  disabled={isLoading}
                  activeOpacity={0.85}
                >
                  {isLoading ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Text style={[styles.btnSuccessBlockText, { fontSize: rf(12) }]}>
                      📄 Generate Hourly Cuts PDF ({selectedDate})
                    </Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.btnWarningBlock}
                  onPress={() => generatePdf("downtime", selectedDate, reportTargetMachineId)}
                  disabled={isLoading}
                  activeOpacity={0.85}
                >
                  <Text style={[styles.btnWarningBlockText, { fontSize: rf(12) }]}>
                    ⚠️ Generate Downtime Logs PDF ({selectedDate})
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Quick Previous Day Row */}
              <View style={[styles.previousDayBox, { marginTop: 12 }]}>
                <Text style={[styles.previousDayTitle, { fontSize: rf(11) }]}>
                  Previous Day Reports ({yesterdayStr}):
                </Text>
                <View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>
                  <TouchableOpacity
                    style={[styles.btnOutlineSuccessSm, { flex: 1, alignItems: "center" }]}
                    onPress={() => generatePdf("hourly", yesterdayStr, reportTargetMachineId)}
                    disabled={isLoading}
                  >
                    <Text style={[styles.btnOutlineSuccessSmText, { fontSize: rf(10) }]}>
                      + Hourly PDF
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.btnOutlineWarningSm, { flex: 1, alignItems: "center" }]}
                    onPress={() => generatePdf("downtime", yesterdayStr, reportTargetMachineId)}
                    disabled={isLoading}
                  >
                    <Text style={[styles.btnOutlineWarningSmText, { fontSize: rf(10) }]}>
                      + Downtime PDF
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Date Range Filter Bar */}
              <View style={{ marginTop: 12, padding: 10, backgroundColor: "#ffffff", borderRadius: 8, borderWidth: 1, borderColor: "#cbd5e1" }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                  <Text style={{ fontSize: rf(10), fontWeight: "700", color: "#475569", textTransform: "uppercase" }}>
                    Filter Reports by Date Range:
                  </Text>
                  <View style={{ backgroundColor: "#e0f2fe", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 10 }}>
                    <Text style={{ fontSize: rf(9), color: "#0369a1", fontWeight: "700" }}>
                      {filteredStoredReports.length} in range
                    </Text>
                  </View>
                </View>

                {/* Quick Preset Chips (strictly date-range bounded; no All Reports dump) */}
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 5, marginBottom: 8 }}>
                  {[
                    { id: "today", label: "Today", from: selectedDate, to: selectedDate },
                    { id: "yesterday", label: "Yesterday", from: yesterdayStr, to: yesterdayStr },
                    {
                      id: "7days",
                      label: "Last 7 Days",
                      from: new Date(Date.now() - 7 * 86400000).toISOString().split("T")[0],
                      to: new Date().toISOString().split("T")[0]
                    },
                    {
                      id: "30days",
                      label: "Last 30 Days",
                      from: new Date(Date.now() - 30 * 86400000).toISOString().split("T")[0],
                      to: new Date().toISOString().split("T")[0]
                    }
                  ].map((preset) => (
                    <TouchableOpacity
                      key={preset.id}
                      style={[
                        styles.btnOutlinePrimarySm,
                        { paddingHorizontal: 8, paddingVertical: 3 },
                        reportDatePreset === preset.id && { backgroundColor: "#0d6efd", borderColor: "#0d6efd" }
                      ]}
                      onPress={() => {
                        setReportDatePreset(preset.id);
                        if (preset.from) setReportFromDate(preset.from);
                        if (preset.to) setReportToDate(preset.to);
                      }}
                    >
                      <Text
                        style={[
                          styles.btnOutlinePrimarySmText,
                          { fontSize: rf(9) },
                          reportDatePreset === preset.id && { color: "#ffffff" }
                        ]}
                      >
                        {preset.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* From / To Date Inputs */}
                <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: rf(9), color: "#64748b", marginBottom: 2 }}>From Date:</Text>
                    <TextInput
                      style={[styles.formControl, { paddingVertical: 4, fontSize: rf(11), fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace" }]}
                      value={reportFromDate}
                      onChangeText={(t) => {
                        setReportFromDate(t);
                        setReportDatePreset("custom");
                      }}
                      placeholder="YYYY-MM-DD"
                      placeholderTextColor="#94a3b8"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: rf(9), color: "#64748b", marginBottom: 2 }}>To Date:</Text>
                    <TextInput
                      style={[styles.formControl, { paddingVertical: 4, fontSize: rf(11), fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace" }]}
                      value={reportToDate}
                      onChangeText={(t) => {
                        setReportToDate(t);
                        setReportDatePreset("custom");
                      }}
                      placeholder="YYYY-MM-DD"
                      placeholderTextColor="#94a3b8"
                    />
                  </View>
                </View>
              </View>

              {filteredStoredReports.length === 0 ? (
                <Text style={[styles.emptyTableText, { fontSize: rf(12), marginTop: 14 }]}>
                  No PDF reports found for the selected scope and date range ({reportFromDate} to {reportToDate}).
                </Text>
              ) : (
                <View style={{ marginTop: 14, gap: 10 }}>
                  {filteredStoredReports.map((rep) => {
                    const isDowntime =
                      rep.reportType === "downtime" ||
                      (rep.fileName && rep.fileName.includes("Downtime"));
                    const isFleet =
                      rep.machineId === "all" ||
                      (rep.title && rep.title.includes("Fleet")) ||
                      (rep.fileName && rep.fileName.includes("Fleet"));
                    const matchedMach = machinesFleet.find((m) => m.machineId === rep.machineId);
                    const machineBadgeLabel = isFleet
                      ? "🌐 Consolidated Fleet"
                      : rep.machineName || matchedMach?.machineName || rep.machineId || "—";

                    return (
                      <View key={rep.id} style={styles.pdfReportCard}>
                        <View style={styles.pdfReportHeader}>
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flex: 1, flexWrap: "wrap" }}>
                            <View
                              style={[
                                styles.badgeReportType,
                                isDowntime ? styles.badgeDt : styles.badgeHourly
                              ]}
                            >
                              <Text
                                style={[
                                  styles.badgeReportTypeText,
                                  { fontSize: rf(9) },
                                  isDowntime && { color: "#212529" }
                                ]}
                              >
                                {isDowntime ? "⚠️ DOWNTIME" : "📊 HOURLY"}
                              </Text>
                            </View>
                            <View style={[styles.badgeReportType, { backgroundColor: isFleet ? "#e0f2fe" : "#f1f5f9", maxWidth: "70%" }]}>
                              <Text style={[styles.badgeReportTypeText, { fontSize: rf(9), color: "#0369a1" }]} numberOfLines={1}>
                                {machineBadgeLabel}
                              </Text>
                            </View>
                          </View>
                          <Text style={[styles.pdfDateText, { fontSize: rf(11) }]}>
                            {rep.date}
                          </Text>
                        </View>

                        <Text style={[styles.pdfFileName, { fontSize: rf(11) }]} numberOfLines={1}>
                          {rep.fileName || "Cutter_Report.pdf"}
                        </Text>

                        <Text style={[styles.pdfMetaText, { fontSize: rf(9) }]}>
                          Size: {rep.fileSizeBytes ? `${(rep.fileSizeBytes / 1024).toFixed(1)} KB` : "—"} • Created: {rep.createdAtFormatted || rep.createdAt || "—"}
                        </Text>

                        <View style={styles.pdfActionsRow}>
                          <TouchableOpacity
                            style={[styles.btnOutlineSuccessSm, { flex: 1, alignItems: "center" }]}
                            onPress={() => handleDownloadReport(rep.id)}
                          >
                            <Text style={[styles.btnOutlineSuccessSmText, { fontSize: rf(11) }]}>
                              View / Download PDF
                            </Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            style={[styles.btnOutlineDangerSm, { paddingHorizontal: 12, alignItems: "center" }]}
                            onPress={() => handleDeleteReport(rep.id, rep.fileName)}
                          >
                            <Text style={[styles.btnOutlineDangerSmText, { fontSize: rf(11) }]}>
                              🗑️ Delete
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          )}

          {/* =============================================================== */}
          {/* TAB 5: ARCHIVED CUTS EXPLORER & HOURLY VOLUME MODAL             */}
          {/* =============================================================== */}
          {activeTab === "archive" && (
            <View style={styles.sectionContainer}>
              {/* Archive Query Control Card */}
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Ionicons name="archive-outline" size={20} color="#0d6efd" />
                    <View>
                      <Text style={[styles.cardTitle, { fontSize: rf(15) }]}>
                        Archived Cuts Explorer
                      </Text>
                      <Text style={[styles.cardSubtitle, { fontSize: rf(11) }]}>
                        Query historical production cuts by date range & machine
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Target Machine Filter */}
                <Text style={[styles.formLabel, { fontSize: rf(11), marginTop: 8 }]}>
                  SELECT MACHINE FLEET
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    <TouchableOpacity
                      style={[
                        styles.archiveMachinePill,
                        archiveMachineId === "all" && styles.archiveMachinePillActive
                      ]}
                      onPress={() => setArchiveMachineId("all")}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          styles.archiveMachinePillText,
                          { fontSize: rf(11) },
                          archiveMachineId === "all" && styles.archiveMachinePillTextActive
                        ]}
                      >
                        🌐 Fleet Consolidated
                      </Text>
                    </TouchableOpacity>
                    {machinesFleet.map((mach) => {
                      const isSel = archiveMachineId === mach.machineId;
                      return (
                        <TouchableOpacity
                          key={mach.machineId}
                          style={[
                            styles.archiveMachinePill,
                            isSel && styles.archiveMachinePillActive
                          ]}
                          onPress={() => setArchiveMachineId(mach.machineId)}
                          activeOpacity={0.8}
                        >
                          <Text
                            style={[
                              styles.archiveMachinePillText,
                              { fontSize: rf(11) },
                              isSel && styles.archiveMachinePillTextActive
                            ]}
                          >
                            {mach.machineName}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ScrollView>

                {/* Quick Date Presets */}
                <Text style={[styles.formLabel, { fontSize: rf(11) }]}>
                  QUICK DATE RANGE PRESETS
                </Text>
                <View style={{ flexDirection: "row", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
                  <TouchableOpacity
                    style={styles.archivePresetChip}
                    onPress={() => {
                      setArchiveFromDate(todayStr);
                      setArchiveToDate(todayStr);
                    }}
                  >
                    <Text style={[styles.archivePresetChipText, { fontSize: rf(10.5) }]}>
                      Today ({todayStr})
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.archivePresetChip}
                    onPress={() => {
                      const d7 = new Date(currentTimeSLST.date.getTime() - 7 * 24 * 60 * 60 * 1000);
                      const pad = (n) => String(n).padStart(2, "0");
                      const dStr = `${d7.getFullYear()}-${pad(d7.getMonth() + 1)}-${pad(d7.getDate())}`;
                      setArchiveFromDate(dStr);
                      setArchiveToDate(todayStr);
                    }}
                  >
                    <Text style={[styles.archivePresetChipText, { fontSize: rf(10.5) }]}>
                      Last 7 Days
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.archivePresetChip}
                    onPress={() => {
                      const d30 = new Date(currentTimeSLST.date.getTime() - 30 * 24 * 60 * 60 * 1000);
                      const pad = (n) => String(n).padStart(2, "0");
                      const dStr = `${d30.getFullYear()}-${pad(d30.getMonth() + 1)}-${pad(d30.getDate())}`;
                      setArchiveFromDate(dStr);
                      setArchiveToDate(todayStr);
                    }}
                  >
                    <Text style={[styles.archivePresetChipText, { fontSize: rf(10.5) }]}>
                      Last 30 Days
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Date Inputs Row */}
                <View style={{ flexDirection: "row", gap: 12, marginBottom: 16 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.formLabel, { fontSize: rf(11) }]}>FROM DATE (SLST)</Text>
                    <TextInput
                      style={[styles.formControl, { fontSize: rf(12) }]}
                      value={archiveFromDate}
                      onChangeText={setArchiveFromDate}
                      placeholder="YYYY-MM-DD"
                      placeholderTextColor="#94a3b8"
                      autoCapitalize="none"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.formLabel, { fontSize: rf(11) }]}>TO DATE (SLST)</Text>
                    <TextInput
                      style={[styles.formControl, { fontSize: rf(12) }]}
                      value={archiveToDate}
                      onChangeText={setArchiveToDate}
                      placeholder="YYYY-MM-DD"
                      placeholderTextColor="#94a3b8"
                      autoCapitalize="none"
                    />
                  </View>
                </View>

                {/* Retrieve Button */}
                <TouchableOpacity
                  style={[styles.btnPrimary, { paddingVertical: 12 }]}
                  onPress={() => handleRetrieveArchivedCuts()}
                  disabled={isLoadingArchive}
                  activeOpacity={0.85}
                >
                  {isLoadingArchive ? (
                    <ActivityIndicator color="#ffffff" size="small" />
                  ) : (
                    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}>
                      <Ionicons name="search" size={16} color="#ffffff" />
                      <Text style={[styles.btnPrimaryText, { fontSize: rf(13) }]}>
                        Retrieve Historical Cuts
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              </View>

              {/* Archive KPI Summary Bar */}
              {archivedCutsList.length > 0 && (
                <View style={styles.archiveKpiRow}>
                  <View style={styles.archiveKpiCard}>
                    <Text style={[styles.archiveKpiVal, { fontSize: rf(16) }]}>
                      {archiveSummary.totalCuts.toLocaleString()}
                    </Text>
                    <Text style={[styles.archiveKpiLabel, { fontSize: rf(9.5) }]}>
                      TOTAL CUTS
                    </Text>
                  </View>
                  <View style={styles.archiveKpiCard}>
                    <Text style={[styles.archiveKpiVal, { fontSize: rf(16), color: "#059669" }]}>
                      {archiveSummary.totalLinearMeters.toLocaleString()} m
                    </Text>
                    <Text style={[styles.archiveKpiLabel, { fontSize: rf(9.5) }]}>
                      LINEAR METERS
                    </Text>
                  </View>
                  <View style={styles.archiveKpiCard}>
                    <Text style={[styles.archiveKpiVal, { fontSize: rf(16), color: "#0284c7" }]}>
                      {archiveSummary.distinctOrdersCount}
                    </Text>
                    <Text style={[styles.archiveKpiLabel, { fontSize: rf(9.5) }]}>
                      ORDERS
                    </Text>
                  </View>
                  <View style={styles.archiveKpiCard}>
                    <Text style={[styles.archiveKpiVal, { fontSize: rf(16), color: "#d97706" }]}>
                      {archivedCutsList.length.toLocaleString()}
                    </Text>
                    <Text style={[styles.archiveKpiLabel, { fontSize: rf(9.5) }]}>
                      RECORDS
                    </Text>
                  </View>
                </View>
              )}

              {/* Sub-view switcher: Daily Summary Cards vs Raw Telemetry List */}
              {archivedCutsList.length > 0 && (
                <View style={styles.archiveViewToggleRow}>
                  <TouchableOpacity
                    style={[
                      styles.archiveViewToggleBtn,
                      archiveViewMode === "cards" && styles.archiveViewToggleBtnActive
                    ]}
                    onPress={() => setArchiveViewMode("cards")}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name="grid-outline"
                      size={15}
                      color={archiveViewMode === "cards" ? "#ffffff" : "#475569"}
                    />
                    <Text
                      style={[
                        styles.archiveViewToggleBtnText,
                        { fontSize: rf(11.5) },
                        archiveViewMode === "cards" && styles.archiveViewToggleBtnTextActive
                      ]}
                    >
                      Daily Summary Cards ({dailySummaryList.length})
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.archiveViewToggleBtn,
                      archiveViewMode === "table" && styles.archiveViewToggleBtnActive
                    ]}
                    onPress={() => setArchiveViewMode("table")}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name="list-outline"
                      size={15}
                      color={archiveViewMode === "table" ? "#ffffff" : "#475569"}
                    />
                    <Text
                      style={[
                        styles.archiveViewToggleBtnText,
                        { fontSize: rf(11.5) },
                        archiveViewMode === "table" && styles.archiveViewToggleBtnTextActive
                      ]}
                    >
                      Raw Telemetry ({filteredArchivedCuts.length})
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              {/* VIEW 1: DAILY SUMMARY CARDS GRID */}
              {archiveViewMode === "cards" && (
                <View style={{ gap: 12 }}>
                  {dailySummaryList.length === 0 ? (
                    <View style={[styles.card, { alignItems: "center", paddingVertical: 32 }]}>
                      <Ionicons name="calendar-outline" size={38} color="#94a3b8" />
                      <Text style={[styles.emptyTitle, { fontSize: rf(14), marginTop: 8 }]}>
                        {archiveHasSearched
                          ? "No historical records found for this range."
                          : "No archive data loaded yet."}
                      </Text>
                      <Text style={[styles.emptySub, { fontSize: rf(11) }]}>
                        Select a date range and tap Retrieve Historical Cuts.
                      </Text>
                    </View>
                  ) : (
                    dailySummaryList.map((entry) => (
                      <View key={entry.date} style={styles.dailyArchiveCard}>
                        {/* Daily Card Top Row */}
                        <View style={styles.dailyArchiveCardHeader}>
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                            <View style={styles.dailyCalendarBadge}>
                              <Ionicons name="calendar" size={15} color="#0d6efd" />
                            </View>
                            <View>
                              <Text style={[styles.dailyCardDate, { fontSize: rf(14) }]}>
                                {entry.date}
                              </Text>
                              <Text style={[styles.dailyCardDayName, { fontSize: rf(10.5) }]}>
                                {entry.dayName}
                              </Text>
                            </View>
                          </View>

                          <View style={styles.dailyRecordCountBadge}>
                            <Text style={[styles.dailyRecordCountText, { fontSize: rf(10) }]}>
                              {entry.recordsCount} {entry.recordsCount === 1 ? "pulse" : "pulses"}
                            </Text>
                          </View>
                        </View>

                        {/* Volume Output Metrics */}
                        <View style={styles.dailyMetricsRow}>
                          <View style={styles.dailyMetricCol}>
                            <Text style={[styles.dailyMetricLabel, { fontSize: rf(9.5) }]}>
                              LINEAR OUTPUT (METERS)
                            </Text>
                            <Text style={[styles.dailyMetricValMeters, { fontSize: rf(18) }]}>
                              {entry.totalLinearMeters.toFixed(2)}{" "}
                              <Text style={{ fontSize: rf(11), color: "#059669", fontWeight: "700" }}>m</Text>
                            </Text>
                          </View>

                          <View style={styles.dailyMetricCol}>
                            <Text style={[styles.dailyMetricLabel, { fontSize: rf(9.5) }]}>
                              TOTAL CUT PULSES
                            </Text>
                            <Text style={[styles.dailyMetricValCuts, { fontSize: rf(18) }]}>
                              {entry.totalCuts}{" "}
                              <Text style={{ fontSize: rf(11), color: "#475569", fontWeight: "700" }}>cuts</Text>
                            </Text>
                          </View>
                        </View>

                        {/* Peak Hour & Production Orders Info */}
                        <View style={styles.dailyMetaBox}>
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 4 }}>
                            <Ionicons name="flash-outline" size={13} color="#f59e0b" />
                            <Text style={[styles.dailyMetaText, { fontSize: rf(10.5) }]}>
                              Peak Hour:{" "}
                              <Text style={{ fontWeight: "800", color: "#b45309" }}>
                                {String(entry.peakHour).padStart(2, "0")}:00 - {String(entry.peakHour + 1).padStart(2, "0")}:00
                              </Text>{" "}
                              ({entry.peakMeters} m)
                            </Text>
                          </View>

                          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                            <Ionicons name="document-text-outline" size={13} color="#64748b" />
                            <Text style={[styles.dailyMetaText, { fontSize: rf(10.5) }]}>
                              Orders:{" "}
                              <Text style={{ fontWeight: "700", color: "#1e293b" }}>
                                {entry.distinctOrders.length > 0 ? entry.distinctOrders.join(", ") : "None assigned"}
                              </Text>
                            </Text>
                          </View>
                        </View>

                        {/* Interactive Graph Popup Button */}
                        <TouchableOpacity
                          style={styles.dailyViewGraphBtn}
                          onPress={() => setSelectedDailyForModal(entry)}
                          activeOpacity={0.85}
                        >
                          <Ionicons name="trending-up-outline" size={16} color="#ffffff" />
                          <Text style={[styles.dailyViewGraphBtnText, { fontSize: rf(12) }]}>
                            View 24h Hourly Volume Line Graph
                          </Text>
                          <Ionicons name="chevron-forward" size={14} color="#ffffff" />
                        </TouchableOpacity>
                      </View>
                    ))
                  )}
                </View>
              )}

              {/* VIEW 2: RAW TELEMETRY LIST */}
              {archiveViewMode === "table" && (
                <View style={{ gap: 10 }}>
                  <View style={styles.archiveSearchBox}>
                    <Ionicons name="search" size={16} color="#64748b" style={{ marginRight: 6 }} />
                    <TextInput
                      style={[styles.archiveSearchInput, { fontSize: rf(12) }]}
                      placeholder="Search order, machine, status..."
                      placeholderTextColor="#94a3b8"
                      value={archiveSearchTerm}
                      onChangeText={setArchiveSearchTerm}
                    />
                    {archiveSearchTerm.length > 0 && (
                      <TouchableOpacity onPress={() => setArchiveSearchTerm("")}>
                        <Ionicons name="close-circle" size={16} color="#94a3b8" />
                      </TouchableOpacity>
                    )}
                  </View>

                  {filteredArchivedCuts.length === 0 ? (
                    <View style={[styles.card, { alignItems: "center", paddingVertical: 24 }]}>
                      <Text style={[styles.emptySub, { fontSize: rf(12) }]}>
                        No records match "{archiveSearchTerm}".
                      </Text>
                    </View>
                  ) : (
                    filteredArchivedCuts.slice(0, 150).map((cut, idx) => (
                      <View key={cut.id || idx} style={styles.archiveRawItem}>
                        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                          <Text style={[styles.archiveRawTime, { fontSize: rf(11.5) }]}>
                            {cut.date} · {cut.timeString || (cut.timestamp ? cut.timestamp.slice(11, 19) : "")}
                          </Text>
                          <View style={styles.badgeReportType}>
                            <Text style={[styles.archiveRawMetersBadge, { fontSize: rf(10.5) }]}>
                              +{cut.cutsAdded || 1} cut ({cut.linearMetersProduced !== undefined ? Number(cut.linearMetersProduced).toFixed(2) : ((cut.cutsAdded || 1) * Number(cut.meterCount)).toFixed(2)} m)
                            </Text>
                          </View>
                        </View>
                        <Text style={[styles.archiveRawMachine, { fontSize: rf(11) }]}>
                          {cut.machineName || cut.machineId}
                        </Text>
                        <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 2 }}>
                          <Text style={[styles.archiveRawOrder, { fontSize: rf(10) }]}>
                            Order: {cut.productionOrder || "None"}
                          </Text>
                          <Text style={[styles.archiveRawSource, { fontSize: rf(9.5) }]}>
                            {cut.source === "active_today" ? "⚡ Live Active" : "📦 cuts_archive"}
                          </Text>
                        </View>
                      </View>
                    ))
                  )}
                  {filteredArchivedCuts.length > 150 && (
                    <Text style={{ textAlign: "center", color: "#64748b", fontSize: rf(11), marginVertical: 8 }}>
                      Showing first 150 of {filteredArchivedCuts.length} records.
                    </Text>
                  )}
                </View>
              )}
            </View>
          )}

          {/* =============================================================== */}
          {/* TAB 6: API PERFORMANCE (MCS4302 MOBILE COMPUTING PROJECT)       */}
          {/* =============================================================== */}
          {activeTab === "performance" && <ApiPerformanceScreen embedded={true} />}
        </View>
      </ScrollView>

      {/* =============================================================== */}
      {/* POPUP MODAL: 24-HOUR HOURLY VOLUME IN METERS LINE GRAPH        */}
      {/* =============================================================== */}
      <Modal
        visible={!!selectedDailyForModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setSelectedDailyForModal(null)}
      >
        <View style={styles.modalRoot}>
          {/* Modal Header */}
          <View style={styles.modalHeader}>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Ionicons name="bar-chart" size={18} color="#0284c7" />
                <Text style={[styles.modalTitle, { fontSize: rf(16) }]}>
                  {selectedDailyForModal?.date} ({selectedDailyForModal?.dayName})
                </Text>
              </View>
              <Text style={[styles.modalSubtitle, { fontSize: rf(11) }]}>
                {archiveMachineId === "all" ? "Fleet Consolidated" : archiveMachineId} · 24-Hour Production Analysis
              </Text>
            </View>
            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => setSelectedDailyForModal(null)}
              activeOpacity={0.7}
            >
              <Ionicons name="close" size={22} color="#0f172a" />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
            showsVerticalScrollIndicator={false}
          >
            {/* Modal KPI Banner */}
            {selectedDailyForModal && (
              <View style={styles.modalKpiBanner}>
                <View style={styles.modalKpiCol}>
                  <Text style={[styles.modalKpiLabel, { fontSize: rf(9.5) }]}>TOTAL VOLUME</Text>
                  <Text style={[styles.modalKpiValMeters, { fontSize: rf(17) }]}>
                    {selectedDailyForModal.totalLinearMeters.toFixed(2)} m
                  </Text>
                </View>
                <View style={styles.modalKpiCol}>
                  <Text style={[styles.modalKpiLabel, { fontSize: rf(9.5) }]}>TOTAL CUTS</Text>
                  <Text style={[styles.modalKpiValCuts, { fontSize: rf(17) }]}>
                    {selectedDailyForModal.totalCuts}
                  </Text>
                </View>
                <View style={styles.modalKpiCol}>
                  <Text style={[styles.modalKpiLabel, { fontSize: rf(9.5) }]}>PEAK HOUR</Text>
                  <Text style={[styles.modalKpiValPeak, { fontSize: rf(17) }]}>
                    {String(selectedDailyForModal.peakHour).padStart(2, "0")}:00 ({selectedDailyForModal.peakMeters}m)
                  </Text>
                </View>
              </View>
            )}

            {/* 24-Hour Line Graph Component */}
            {selectedDailyForModal && (
              <DailyCutVolumeLineGraph
                customHourlyData={selectedDailyForModal.hourlyMeters}
                unit="meters"
                customTotal={selectedDailyForModal.totalLinearMeters}
                customTitle="Hourly Volume Trajectory (Meters)"
                customSubtitle="24-Hour cutting volume in meters (00:00 - 23:59)"
                hideOuterPadding={true}
                containerStyle={{ marginTop: 12, marginBottom: 16 }}
              />
            )}

            {/* 24-Hour Breakdown Table */}
            {selectedDailyForModal && (
              <View style={styles.hourlyBreakdownCard}>
                <View style={styles.hourlyBreakdownHeader}>
                  <Ionicons name="time-outline" size={16} color="#0284c7" />
                  <Text style={[styles.hourlyBreakdownTitle, { fontSize: rf(13) }]}>
                    24-Hour Hourly Volume Breakdown
                  </Text>
                </View>

                {/* Table Header Row */}
                <View style={styles.hourlyTableRowHeader}>
                  <Text style={[styles.hourlyColTh, { flex: 1.2, fontSize: rf(10.5) }]}>HOUR SLOT</Text>
                  <Text style={[styles.hourlyColTh, { flex: 1.2, textAlign: "right", fontSize: rf(10.5) }]}>VOLUME (M)</Text>
                  <Text style={[styles.hourlyColTh, { flex: 0.9, textAlign: "right", fontSize: rf(10.5) }]}>CUTS</Text>
                  <Text style={[styles.hourlyColTh, { flex: 1.2, textAlign: "right", fontSize: rf(10.5) }]}>ORDER</Text>
                </View>

                {Array.from({ length: 24 }).map((_, hr) => {
                  const meters = selectedDailyForModal.hourlyMeters[hr] || 0;
                  const cuts = selectedDailyForModal.hourlyCuts[hr] || 0;
                  const orders = selectedDailyForModal.hourlyOrders[hr] || [];
                  const isPeak = hr === selectedDailyForModal.peakHour && selectedDailyForModal.peakMeters > 0;

                  return (
                    <View
                      key={hr}
                      style={[
                        styles.hourlyTableRow,
                        isPeak && styles.hourlyTableRowPeak,
                        hr % 2 === 1 && !isPeak && { backgroundColor: "#f8fafc" }
                      ]}
                    >
                      <Text
                        style={[
                          styles.hourlyColSlot,
                          { flex: 1.2, fontSize: rf(11) },
                          isPeak && { fontWeight: "800", color: "#b45309" }
                        ]}
                      >
                        {String(hr).padStart(2, "0")}:00 - {String(hr + 1).padStart(2, "0")}:00
                      </Text>

                      <Text
                        style={[
                          styles.hourlyColMeters,
                          { flex: 1.2, fontSize: rf(11.5) },
                          meters > 0 && { color: "#059669", fontWeight: "800" },
                          isPeak && { color: "#b45309", fontWeight: "900" }
                        ]}
                      >
                        {meters.toFixed(2)} m
                      </Text>

                      <Text
                        style={[
                          styles.hourlyColCuts,
                          { flex: 0.9, fontSize: rf(11) },
                          cuts > 0 && { fontWeight: "700" }
                        ]}
                      >
                        {cuts}
                      </Text>

                      <Text
                        style={[
                          styles.hourlyColOrder,
                          { flex: 1.2, fontSize: rf(10.5) },
                          orders.length > 0 && { color: "#0284c7", fontWeight: "700" }
                        ]}
                        numberOfLines={1}
                      >
                        {orders.length > 0 ? orders.join(", ") : "—"}
                      </Text>
                    </View>
                  );
                })}
              </View>
            )}

            {/* Bottom Close Button */}
            <TouchableOpacity
              style={[styles.btnSecondary, { marginTop: 16, paddingVertical: 12 }]}
              onPress={() => setSelectedDailyForModal(null)}
              activeOpacity={0.8}
            >
              <Text style={[styles.btnSecondaryText, { fontSize: rf(13) }]}>
                Close Modal
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>

      {/* =============================================================== */}
      {/* POPUP MODAL: ADD NEW MACHINE (RATE LOCKED UPON CREATION)        */}
      {/* =============================================================== */}
      <Modal
        visible={showAddMachine}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowAddMachine(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalRoot}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.modalHeader}>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Ionicons name="add-circle" size={20} color="#0d6efd" />
                <Text style={[styles.modalTitle, { fontSize: rf(16) }]}>
                  Register New Machine Line
                </Text>
              </View>
              <Text style={[styles.modalSubtitle, { fontSize: rf(11) }]}>
                Define machine profile &amp; permanently locked cut rate (m/pulse)
              </Text>
            </View>
            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => setShowAddMachine(false)}
              activeOpacity={0.7}
            >
              <Ionicons name="close" size={22} color="#0f172a" />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}
            keyboardShouldPersistTaps="handled"
          >
            {!!addMachineError && (
              <View
                style={{
                  backgroundColor: "#fef2f2",
                  borderWidth: 1,
                  borderColor: "#fecaca",
                  borderRadius: 10,
                  padding: 10,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8
                }}
              >
                <Ionicons name="alert-circle" size={18} color="#dc2626" />
                <Text style={{ flex: 1, color: "#991b1b", fontSize: rf(11.5), fontWeight: "600" }}>
                  {addMachineError}
                </Text>
              </View>
            )}

            <View>
              <Text style={[styles.formLabel, { fontSize: rf(11) }]}>
                MACHINE CODE / IDENTIFIER *
              </Text>
              <TextInput
                style={[
                  styles.formControl,
                  { fontWeight: "700", fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace" }
                ]}
                value={newMachineId}
                onChangeText={setNewMachineId}
                placeholder="e.g. rubberised_coir_cutter_03"
                placeholderTextColor="#94a3b8"
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Text style={{ fontSize: rf(10), color: "#64748b", marginTop: 3 }}>
                Unique IoT key (lowercase letters, numbers, underscores).
              </Text>
            </View>

            <View>
              <Text style={[styles.formLabel, { fontSize: rf(11) }]}>
                MACHINE DISPLAY NAME *
              </Text>
              <TextInput
                style={[styles.formControl, { fontWeight: "700" }]}
                value={newMachineName}
                onChangeText={setNewMachineName}
                placeholder="e.g. Rubberised Coir Fleece Cutting Machine #3"
                placeholderTextColor="#94a3b8"
              />
            </View>

            <View>
              <Text style={[styles.formLabel, { fontSize: rf(11) }]}>
                MACHINE CUT RATE (METERS / PULSE) *
              </Text>
              <TextInput
                style={[
                  styles.formControl,
                  { fontWeight: "800", fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace", color: "#0d6efd" }
                ]}
                value={newMeterCount}
                onChangeText={setNewMeterCount}
                placeholder="e.g. 1.25"
                placeholderTextColor="#94a3b8"
                keyboardType="decimal-pad"
              />
              <View
                style={{
                  marginTop: 8,
                  padding: 10,
                  borderRadius: 10,
                  backgroundColor: "#fffbeb",
                  borderWidth: 1,
                  borderColor: "#fde68a",
                  flexDirection: "row",
                  alignItems: "flex-start",
                  gap: 8
                }}
              >
                <Ionicons name="lock-closed" size={16} color="#b45309" style={{ marginTop: 1 }} />
                <Text style={{ flex: 1, fontSize: rf(10.5), color: "#92400e", lineHeight: 15 }}>
                  <Text style={{ fontWeight: "800" }}>Rate Locking Policy: </Text>
                  Once created, this cut rate is permanently locked in the database and cannot be changed.
                </Text>
              </View>
            </View>

            <View>
              <Text style={[styles.formLabel, { fontSize: rf(11) }]}>
                ENGINEERING SPECIFICATIONS / NOTES (OPTIONAL)
              </Text>
              <TextInput
                style={[styles.formControl, { height: 80, textAlignVertical: "top" }]}
                value={newNotes}
                onChangeText={setNewNotes}
                placeholder="Blade stroke specs, motor details, line width..."
                placeholderTextColor="#94a3b8"
                multiline
              />
            </View>

            <View style={{ flexDirection: "row", gap: 10, marginTop: 6 }}>
              <TouchableOpacity
                style={[styles.btnSecondaryBlock, { flex: 1 }]}
                onPress={() => setShowAddMachine(false)}
                disabled={isCreatingMachine}
                activeOpacity={0.8}
              >
                <Text style={[styles.btnSecondaryText, { fontSize: rf(12.5) }]}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.btnPrimaryBlock, { flex: 1.6 }]}
                onPress={submitAddMachine}
                disabled={isCreatingMachine}
                activeOpacity={0.85}
              >
                {isCreatingMachine ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={[styles.btnPrimaryBlockText, { fontSize: rf(12.5) }]}>
                    🔒 Create &amp; Lock Rate
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#f1f5f9"
  },
  scrollContainer: {
    flex: 1
  },
  contentContainer: {
    paddingBottom: 32
  },
  downtimeBanner: {
    backgroundColor: "#fef2f2",
    borderWidth: 2,
    borderColor: "#ef4444",
    borderRadius: 16,
    gap: 6
  },
  bannerTopRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8
  },
  badgeDanger: {
    backgroundColor: "#dc3545",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6
  },
  badgeDangerText: {
    color: "#ffffff",
    fontWeight: "800"
  },
  startedDangerText: {
    color: "#dc3545",
    fontWeight: "700"
  },
  bannerReasonTitle: {
    color: "#212529",
    fontWeight: "800",
    marginTop: 2
  },
  bannerElapsedSub: {
    color: "#6c757d"
  },
  bannerElapsedBold: {
    color: "#dc3545",
    fontWeight: "900"
  },
  btnSuccessBanner: {
    marginTop: 6,
    backgroundColor: "#198754",
    borderRadius: 8,
    paddingVertical: 11,
    alignItems: "center",
    justifyContent: "center"
  },
  btnSuccessBannerText: {
    color: "#ffffff",
    fontWeight: "800"
  },
  kpiGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10
  },
  kpiCard: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 16,
    elevation: 2,
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6
  },
  kpiCol2: {
    width: "48%"
  },
  kpiCol4: {
    width: "23.5%"
  },
  kpiLabel: {
    color: "#64748b",
    fontWeight: "800",
    letterSpacing: 0.4
  },
  kpiValueSuccess: {
    color: "#198754",
    fontWeight: "900",
    marginTop: 4
  },
  kpiValuePrimary: {
    color: "#0d6efd",
    fontWeight: "900",
    marginTop: 4
  },
  kpiValueWarning: {
    color: "#ffc107",
    fontWeight: "900",
    marginTop: 4
  },
  kpiUnitMuted: {
    color: "#6c757d",
    fontWeight: "700"
  },
  kpiMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    marginTop: 6
  },
  kpiMetaText: {
    color: "#6c757d"
  },
  badgeSuccessSm: {
    backgroundColor: "#198754",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5
  },
  badgeSuccessSmText: {
    color: "#ffffff",
    fontWeight: "800"
  },
  btnSuccessBlock: {
    backgroundColor: "#198754",
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 6
  },
  btnSuccessBlockText: {
    color: "#ffffff",
    fontWeight: "800"
  },
  kpiEndpointHint: {
    color: "#6c757d",
    textAlign: "center"
  },
  codePink: {
    color: "#d63384",
    fontWeight: "700",
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace"
  },
  codePrimary: {
    color: "#0d6efd",
    fontWeight: "800",
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace"
  },
  navPillsRow: {
    flexDirection: "row",
    gap: 8,
    paddingVertical: 2
  },
  navPill: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 16
  },
  navPillActive: {
    backgroundColor: "#059669",
    borderColor: "#059669"
  },
  navPillText: {
    color: "#475569",
    fontWeight: "700"
  },
  navPillTextActive: {
    color: "#ffffff"
  },
  sectionCard: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 16,
    elevation: 2,
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6
  },
  cardHeaderFlex: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8
  },
  sectionTitle: {
    color: "#212529",
    fontWeight: "800"
  },
  sectionSub: {
    color: "#6c757d",
    marginTop: 2
  },
  btnOutlinePrimarySm: {
    borderWidth: 1,
    borderColor: "#0d6efd",
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6
  },
  btnOutlinePrimarySmText: {
    color: "#0d6efd",
    fontWeight: "700"
  },
  btnPrimarySm: {
    backgroundColor: "#0d6efd",
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6
  },
  btnPrimarySmText: {
    color: "#ffffff",
    fontWeight: "700"
  },
  formControl: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#ced4da",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: "#212529"
  },
  btnWarningBlock: {
    backgroundColor: "#ffc107",
    borderRadius: 8,
    paddingVertical: 11,
    alignItems: "center",
    justifyContent: "center"
  },
  btnWarningBlockText: {
    color: "#212529",
    fontWeight: "800"
  },
  btnPrimaryBlock: {
    backgroundColor: "#0d6efd",
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center"
  },
  btnPrimaryBlockText: {
    color: "#ffffff",
    fontWeight: "800"
  },
  formLabel: {
    color: "#475569",
    fontWeight: "700",
    marginBottom: 4
  },
  chipsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6
  },
  reasonChip: {
    borderWidth: 1,
    borderColor: "#6c757d",
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
    backgroundColor: "#ffffff"
  },
  reasonChipSelected: {
    backgroundColor: "#ffc107",
    borderColor: "#ffc107"
  },
  reasonChipText: {
    color: "#6c757d",
    fontWeight: "600"
  },
  reasonChipTextSelected: {
    color: "#212529",
    fontWeight: "700"
  },
  alertDangerInline: {
    marginTop: 12,
    backgroundColor: "#f8d7da",
    borderWidth: 1,
    borderColor: "#f5c2c7",
    borderRadius: 8,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8
  },
  alertDangerInlineText: {
    color: "#842029"
  },
  btnSuccessSm: {
    backgroundColor: "#198754",
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 7
  },
  btnSuccessSmText: {
    color: "#ffffff",
    fontWeight: "700"
  },
  btnOutlineSuccessSm: {
    borderWidth: 1,
    borderColor: "#198754",
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 5
  },
  btnOutlineSuccessSmText: {
    color: "#198754",
    fontWeight: "700"
  },
  badgeSuccessLg: {
    backgroundColor: "#198754",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8
  },
  badgeSuccessLgText: {
    color: "#ffffff",
    fontWeight: "800"
  },
  badgeSecondary: {
    backgroundColor: "#6c757d",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6
  },
  badgeSecondaryText: {
    color: "#ffffff",
    fontWeight: "700"
  },
  badgeWarning: {
    backgroundColor: "#ffc107",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6
  },
  badgeWarningText: {
    color: "#212529",
    fontWeight: "800"
  },
  hourlyChartBox: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 7,
    paddingTop: 20,
    paddingBottom: 10,
    paddingHorizontal: 10,
    marginTop: 12,
    marginBottom: 14,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 14
  },
  hourCol: {
    alignItems: "center",
    width: 22
  },
  hourValText: {
    color: "#059669",
    fontWeight: "800",
    marginBottom: 4
  },
  hourBar: {
    width: 18,
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5
  },
  hourLabelText: {
    color: "#64748b",
    fontWeight: "700",
    marginTop: 5
  },
  bsTable: {
    borderWidth: 1,
    borderColor: "#dee2e6",
    borderRadius: 8,
    overflow: "hidden"
  },
  bsTableHead: {
    flexDirection: "row",
    backgroundColor: "#f8f9fa",
    borderBottomWidth: 2,
    borderBottomColor: "#dee2e6",
    paddingVertical: 9,
    paddingHorizontal: 10
  },
  bsTh: {
    color: "#212529",
    fontWeight: "800"
  },
  bsTr: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#dee2e6",
    paddingVertical: 9,
    paddingHorizontal: 10,
    backgroundColor: "#ffffff"
  },
  bsTd: {
    color: "#212529"
  },
  bsTdBold: {
    color: "#212529",
    fontWeight: "700"
  },
  bsTdSuccess: {
    color: "#198754",
    fontWeight: "800"
  },
  bsTdWarning: {
    color: "#d97706",
    fontWeight: "800"
  },
  bsTdMuted: {
    color: "#6c757d"
  },
  emptyTableText: {
    color: "#6c757d",
    textAlign: "center",
    paddingVertical: 20
  },
  apiCheckBox: {
    marginTop: 12,
    backgroundColor: "#f8f9fa",
    borderWidth: 1,
    borderColor: "#dee2e6",
    borderRadius: 10,
    padding: 12
  },
  apiGridRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 8
  },
  apiGridItem: {
    width: "48%",
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#dee2e6",
    borderRadius: 8,
    padding: 8,
    alignItems: "center"
  },
  apiGridLabel: {
    color: "#6c757d"
  },
  apiGridValue: {
    fontWeight: "800",
    marginTop: 2
  },
  previousDayBox: {
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 12,
    padding: 10
  },
  previousDayTitle: {
    fontWeight: "800",
    color: "#1e293b"
  },
  btnOutlineWarningSm: {
    borderWidth: 1,
    borderColor: "#d97706",
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: "#fffbeb"
  },
  btnOutlineWarningSmText: {
    color: "#b45309",
    fontWeight: "800"
  },
  btnOutlineDangerSm: {
    borderWidth: 1,
    borderColor: "#dc3545",
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: "#fef2f2"
  },
  btnOutlineDangerSmText: {
    color: "#dc3545",
    fontWeight: "800"
  },
  pdfReportCard: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 12,
    padding: 12,
    gap: 4
  },
  pdfReportHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  badgeReportType: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6
  },
  badgeHourly: {
    backgroundColor: "#059669"
  },
  badgeDt: {
    backgroundColor: "#f59e0b"
  },
  badgeReportTypeText: {
    color: "#ffffff",
    fontWeight: "900"
  },
  pdfDateText: {
    fontWeight: "800",
    color: "#0f172a"
  },
  pdfFileName: {
    color: "#1e293b",
    fontWeight: "700",
    marginTop: 2
  },
  pdfMetaText: {
    color: "#64748b"
  },
  pdfActionsRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 6
  },
  // Archive Explorer Styles
  archiveMachinePill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: "#f1f5f9",
    borderWidth: 1,
    borderColor: "#e2e8f0"
  },
  archiveMachinePillActive: {
    backgroundColor: "#0d6efd",
    borderColor: "#0d6efd"
  },
  archiveMachinePillText: {
    color: "#334155",
    fontWeight: "700"
  },
  archiveMachinePillTextActive: {
    color: "#ffffff"
  },
  archivePresetChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#cbd5e1"
  },
  archivePresetChipText: {
    color: "#475569",
    fontWeight: "600"
  },
  archiveKpiRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 12
  },
  archiveKpiCard: {
    flex: 1,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 12,
    padding: 10,
    alignItems: "center"
  },
  archiveKpiVal: {
    fontWeight: "900",
    color: "#0f172a"
  },
  archiveKpiLabel: {
    color: "#64748b",
    fontWeight: "800",
    marginTop: 2
  },
  archiveViewToggleRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
    marginBottom: 4
  },
  archiveViewToggleBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 9,
    backgroundColor: "#f1f5f9",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 10
  },
  archiveViewToggleBtnActive: {
    backgroundColor: "#0284c7",
    borderColor: "#0284c7"
  },
  archiveViewToggleBtnText: {
    color: "#334155",
    fontWeight: "700"
  },
  archiveViewToggleBtnTextActive: {
    color: "#ffffff"
  },
  // Daily Summary Cards
  dailyArchiveCard: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 14,
    gap: 10,
    shadowColor: "#000",
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2
  },
  dailyArchiveCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center"
  },
  dailyCalendarBadge: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: "#eff6ff",
    alignItems: "center",
    justifyContent: "center"
  },
  dailyCardDate: {
    fontWeight: "800",
    color: "#0f172a"
  },
  dailyCardDayName: {
    color: "#64748b",
    fontWeight: "600"
  },
  dailyRecordCountBadge: {
    backgroundColor: "#f1f5f9",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6
  },
  dailyRecordCountText: {
    color: "#475569",
    fontWeight: "700"
  },
  dailyMetricsRow: {
    flexDirection: "row",
    backgroundColor: "#f8fafc",
    borderRadius: 10,
    padding: 10,
    gap: 12
  },
  dailyMetricCol: {
    flex: 1
  },
  dailyMetricLabel: {
    color: "#64748b",
    fontWeight: "700",
    marginBottom: 2
  },
  dailyMetricValMeters: {
    fontWeight: "900",
    color: "#059669"
  },
  dailyMetricValCuts: {
    fontWeight: "900",
    color: "#1e293b"
  },
  dailyMetaBox: {
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
    paddingTop: 8
  },
  dailyMetaText: {
    color: "#475569"
  },
  dailyViewGraphBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#0284c7",
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 2
  },
  dailyViewGraphBtnText: {
    color: "#ffffff",
    fontWeight: "800"
  },
  // Raw Telemetry List
  archiveSearchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    paddingHorizontal: 10,
    paddingVertical: 8
  },
  archiveSearchInput: {
    flex: 1,
    color: "#0f172a"
  },
  archiveRawItem: {
    backgroundColor: "#ffffff",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 10,
    gap: 4
  },
  archiveRawTime: {
    fontWeight: "800",
    color: "#0f172a"
  },
  archiveRawMetersBadge: {
    fontWeight: "800",
    color: "#059669"
  },
  archiveRawMachine: {
    color: "#475569",
    fontWeight: "600"
  },
  archiveRawOrder: {
    color: "#0284c7",
    fontWeight: "700"
  },
  archiveRawSource: {
    color: "#94a3b8"
  },
  // Popup Modal Styles
  modalRoot: {
    flex: 1,
    backgroundColor: "#f8fafc"
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0"
  },
  modalTitle: {
    fontWeight: "900",
    color: "#0f172a"
  },
  modalSubtitle: {
    color: "#64748b",
    marginTop: 2
  },
  modalCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#f1f5f9",
    alignItems: "center",
    justifyContent: "center"
  },
  modalKpiBanner: {
    flexDirection: "row",
    backgroundColor: "#ffffff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 12,
    gap: 8,
    marginBottom: 4
  },
  modalKpiCol: {
    flex: 1,
    alignItems: "center"
  },
  modalKpiLabel: {
    color: "#64748b",
    fontWeight: "700",
    marginBottom: 2
  },
  modalKpiValMeters: {
    fontWeight: "900",
    color: "#059669"
  },
  modalKpiValCuts: {
    fontWeight: "900",
    color: "#1e293b"
  },
  modalKpiValPeak: {
    fontWeight: "900",
    color: "#d97706"
  },
  hourlyBreakdownCard: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    overflow: "hidden",
    marginTop: 12
  },
  hourlyBreakdownHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
    backgroundColor: "#f8fafc"
  },
  hourlyBreakdownTitle: {
    fontWeight: "800",
    color: "#0f172a"
  },
  hourlyTableRowHeader: {
    flexDirection: "row",
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "#f1f5f9",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0"
  },
  hourlyColTh: {
    color: "#475569",
    fontWeight: "800"
  },
  hourlyTableRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9"
  },
  hourlyTableRowPeak: {
    backgroundColor: "#fef3c7",
    borderBottomColor: "#fde68a"
  },
  hourlyColSlot: {
    color: "#334155",
    fontWeight: "600"
  },
  hourlyColMeters: {
    textAlign: "right",
    color: "#334155",
    fontWeight: "600"
  },
  hourlyColCuts: {
    textAlign: "right",
    color: "#64748b"
  },
  hourlyColOrder: {
    textAlign: "right",
    color: "#64748b"
  },
  segmentControl: {
    flexDirection: "row",
    backgroundColor: "#e2e8f0",
    borderRadius: 12,
    padding: 3,
    gap: 3
  },
  segmentBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 9,
    borderRadius: 10
  },
  segmentBtnActive: {
    backgroundColor: "#ffffff",
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2
  },
  segmentBtnText: {
    fontWeight: "700",
    color: "#64748b"
  },
  segmentBtnTextActive: {
    color: "#047857",
    fontWeight: "800"
  },
  dateSwitchBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#ffffff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    paddingHorizontal: 12,
    paddingVertical: 8
  },
  dateChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "#f1f5f9"
  },
  dateChipActive: {
    backgroundColor: "#047857"
  },
  dateChipText: {
    fontWeight: "700",
    color: "#475569"
  },
  dateChipTextActive: {
    color: "#ffffff"
  }
});
