# MCS4302 Mobile Computing Project — Final Group Report (Draft)

---

## Cover Page

| Field | Details |
| :--- | :--- |
| **Module** | MCS4302 — Mobile Computing |
| **Project Title** | **Katana Industrial IoT Hub: A Real-Time Mobile Computing & Cloud Telemetry Platform for Multi-Machine Coir Fleece Cutting Operations** |
| **Industry Context** | Toyo Cushion Lanka — Hayleys Eco Solutions Sector (Katana Manufacturing Plant) |
| **Group Member 1** | `[Student 1 Full Name]` (`[Student ID 1]`) |
| **Group Member 2** | `[Student 2 Full Name]` (`[Student ID 2]`) |
| **GitHub Repository** | `https://github.com/sanjeyasir/katanaiotapplication_sourcecode` *(Remember to ensure private repo naming format `MobileComputing26_StudentID1_StudentID2` and tag `v1.0-final` before final submission)* |
| **Web Portal URL** | `https://msc-mobile-computing-project.web.app` |
| **Cloud Functions API** | `https://api-auc2wpy33q-uc.a.run.app` |
| **Demo Video (Unlisted YouTube)** | `[Insert Unlisted YouTube Link]` |
| **Date** | December 2026 |

---

## Abstract

Industrial manufacturing environments increasingly rely on mobile computing platforms to deliver real-time visibility, operational control, and audit-compliant reporting to plant operators and managers on the shop floor. Traditional desktop-bound telemetry dashboards fail to support operator mobility, suffer from high bandwidth overhead when polling large historical datasets, and frequently lack strict data-integrity controls for production auditing.

This project designs, implements, and experimentally evaluates the **Katana Industrial IoT Hub**, a cross-platform mobile and cloud computing solution built for Toyo Cushion Lanka (Hayleys Eco Solutions Sector). The system integrates an Expo / React Native Android mobile application, a React web portal, and a serverless Firebase Cloud Functions v2 (Node.js 22 / Express) backend backed by Cloud Firestore. Key technical contributions include: (1) a real-time multi-machine telemetry architecture supporting dynamic machine registration with permanently database-locked cut rates ($m/\text{pulse}$); (2) a three-tier Firestore telemetry lifecycle (`cuts`, `cuts_archive`, `cutter_logs`) with automated midnight archive rotation and single-page audit PDF generation; (3) strict hourly production order isolation to prevent cross-shift audit contamination; and (4) an event-driven hourly machine run-start mobile notification engine (`expo-notifications` + `AsyncStorage`).

Experimental evaluation against the live cloud deployment measures response latency, serverless cold-start vs. warm-start overhead, payload size, bandwidth consumption, packet delivery ratio, and processing accuracy across 18 live API benchmark trials and 8,585 archived production cut records. Results show that warm Cloud Run instances reduce response latency by **92.2%** compared to cold starts (`271 ms` vs. `3,483 ms` on `/api/health`), while comparing full-day REST polling against Firestore real-time delta synchronization demonstrates a **>99% reduction in hourly mobile bandwidth** (~`63.0 MB/hr` down to `<0.3 MB/hr`).

---

## 1. Project Problem and Motivation

### 1.1 Industrial Context
At Toyo Cushion Lanka's Katana manufacturing facility (Hayleys Eco Solutions Sector), multiple industrial cutting lines — including Rubberised Coir Fleece Cutting Machines and Rotary Edge Trimming Machines — operate continuously across 24-hour shifts. Each machine generates discrete rotary-encoder cut pulses where linear production output is determined by:

$$\text{Linear Output (m)} = \text{Cut Pulses} \times \text{Machine Cut Rate (m/pulse)}$$

### 1.2 Identified Mobile Computing Problem
Prior to this system, monitoring and reporting across cutting lines presented several critical technical and operational challenges:

1. **Lack of Shop-Floor Mobility & Real-Time Visibility**: Supervisors and maintenance engineers move continuously across the plant floor and cannot remain tethered to a fixed desktop terminal to monitor live cut volumes, active downtime stoppages, or hourly run starts.
2. **Mobile Bandwidth & Latency Bottlenecks on Growing Telemetry Logs**: Continuously polling a stateless REST API that returns full daily telemetry arrays (over 1,700–2,800 cut records per shift, exceeding `1.05 MB` per response) rapidly degrades responsiveness, battery life, and cellular data usage on mobile devices.
3. **Audit Integrity & Rate Drift**: Allowing arbitrary default/hardcoded cut-rate fallbacks or editable rates during order entry introduces historical reporting discrepancies. Similarly, auto-populating production order numbers from previous hours or previous days contaminates hourly audit records.
4. **Delayed Operational Awareness**: Without proactive mobile alerts, supervisors must manually inspect the dashboard to verify whether a specific cutting line has commenced production during a given hourly shift window.

Addressing these issues requires going well beyond a basic mobile UI: it demands a carefully engineered mobile-cloud architecture combining real-time delta synchronization, bounded data-lifecycle management, strict database-enforced invariants, and experimental performance validation.

---

## 2. Objectives

Following the **Design → Implement → Measure → Compare → Analyse → Conclude** methodology, the project establishes six core objectives:

1. **Design** a scalable Mobile IoT & Cloud Computing architecture integrating mobile clients, a web portal, serverless REST APIs, and a three-tier Firestore telemetry storage lifecycle.
2. **Implement** a cross-platform Android mobile application (React Native / Expo) with real-time multi-machine fleet monitoring, dynamic machine creation/deletion with permanently locked cut rates, downtime logging, historical archive exploration, and audit-ready PDF report access.
3. **Implement** an event-driven local notification engine that alerts mobile operators when a specific machine records its first cut pulse for the current hourly window, with per-machine user preferences persisted locally.
4. **Enforce** strict audit integrity policies across mobile, web, and backend services: zero hardcoded cut-rate defaults and strict hourly production-order isolation.
5. **Measure** key mobile computing performance characteristics — specifically **Response Latency** (cold vs. warm), **Payload Size & Bandwidth Consumption**, **Packet Delivery Ratio / Reliability**, and **Data Processing Accuracy** — via both a built-in mobile benchmark module and automated multi-round live API experiments.
6. **Compare and Analyse** serverless cold-start behavior and full REST polling vs. real-time delta synchronization (`onSnapshot`) + midnight archive rotation, identifying architectural trade-offs and limitations.

---

## 3. Relevant Mobile Computing Concepts

This project combines five core areas from the MCS4302 Mobile Computing curriculum:

| Mobile Computing Area | Application in Katana Industrial IoT Hub |
| :--- | :--- |
| **Mobile IoT** | Ingestion of discrete sensor/encoder cut pulses (`POST /api/signal`) per machine line, timestamped in Sri Lanka Standard Time (`Asia/Colombo`, UTC+05:30), alongside a modular portal architecture designed for future ESP32 Wireless Sensor Network (WSN) expansion (Rubber IoT upcoming initiative). |
| **Mobile Cloud Computing** | Compute-intensive operations — including 24-hour aggregation across multi-machine fleets, scheduled midnight PDF report generation (`PDFKit`), and weekly archive cleanup — are offloaded to Google Cloud Functions v2 (Cloud Run, Node.js 22) to preserve mobile battery and CPU resources. |
| **Mobile Client-Server & Real-Time Data Synchronization** | Hybrid communication model: Firestore real-time WebSocket/gRPC listeners (`onSnapshot`) push lightweight incremental deltas to mobile clients for live shift monitoring, while RESTful HTTPS endpoints handle telemetry ingestion, machine management, report downloads, and API benchmarking. |
| **Local Storage & Context-Aware Notifications** | Per-machine alert preferences are persisted on-device using `@react-native-async-storage/async-storage`. The app maintains temporal context (current SLST hour window) and triggers native local alerts (`expo-notifications`) strictly on the first cut pulse of an active hour, suppressing historical back-fill noise. |
| **Mobile Security & Audit Integrity** | End-to-end TLS 1.3 transport encryption, Firebase Authentication (email/password) with Firestore-backed role lookup (`users/{uid}`), immutable append-only audit logging (`cutter_logs`), and permanently locked machine cut rates (`meterCountLocked: true`). |

---

## 4. System Architecture and Design

### 4.1 High-Level Architecture

```mermaid
flowchart LR
    subgraph Edge["Shop-Floor Telemetry & Sensors"]
        IOT["Rotary Encoder / IoT Signal<br/>(POST /api/signal)"]
    end

    subgraph Cloud["Firebase / Google Cloud Platform (us-central1)"]
        API["Cloud Functions v2 (Node.js 22 / Express)<br/>REST API & PDFKit Engine"]
        CRON["Cloud Scheduler<br/>00:00 SLST Midnight Reports & Rotation<br/>02:00 Mon Archive Cleanup"]
        AUTH["Firebase Authentication"]
        subgraph DB["Cloud Firestore (3-Tier Telemetry Lifecycle)"]
            LIVE["cuts<br/>(Active 24h Shift Buffer)"]
            ARCH["cuts_archive<br/>(Historical Daily Store)"]
            AUDIT["cutter_logs<br/>(Immutable Audit Ledger)"]
            META["machines / downtime /<br/>daily_production_plan / reports"]
        end
    end

    subgraph Clients["Operator & Management Clients"]
        MOB["Android Mobile App<br/>(React Native / Expo SDK 51)<br/>onSnapshot + expo-notifications + AsyncStorage"]
        WEB["Web Operations Portal<br/>(React 18 / Vite / Firebase Hosting)"]
    end

    IOT -->|HTTPS JSON| API
    API -->|Dual-write| LIVE
    API -->|Immutable copy| AUDIT
    API <--> META
    CRON -->|Generate PDFs & Rotate| LIVE
    CRON -->|Migrate| ARCH
    CRON -->|Store PDF metadata| META

    MOB <-->|Auth| AUTH
    WEB <-->|Auth| AUTH
    MOB <-->|Real-time Deltas| LIVE
    MOB <-->|Historical Fallback| ARCH
    MOB <-->|Fleet & Reports| META
    MOB <-->|REST / Benchmark| API
    WEB <-->|Real-time & Archive| DB
    WEB <-->|REST| API
```

### 4.2 Three-Tier Telemetry Data Lifecycle
To keep mobile query latency low while preserving complete auditability, cut telemetry is partitioned across three Firestore collections:

1. **`cuts` (Active Working Buffer)**: Holds only the current day's live cut events. Mobile and web dashboards attach real-time `onSnapshot` listeners here for minimal latency and bandwidth.
2. **`cuts_archive` (Structured Historical Archive)**: At `00:00 Asia/Colombo` daily, `dailyMidnightReportScheduler` generates canonical PDF reports and migrates the completed day's documents from `cuts` into `cuts_archive`, keeping `cuts` empty for the new shift.
3. **`cutter_logs` (Permanent Audit Ledger)**: Written simultaneously with `cuts` on ingestion and never rotated or purged by daily jobs, guaranteeing zero-loss audit recovery.

When querying any historical date, both backend report generators and mobile/web clients execute a deterministic fallback cascade:
`cuts` $\rightarrow$ (if empty) `cuts_archive` $\rightarrow$ (if empty) `cutter_logs`.

### 4.3 Dynamic Fleet & Rate-Locking Policy
Rather than hardcoding machine lists or default cut factors, the system reads all monitored lines dynamically from the Firestore `machines` collection (`GET /api/machines`, `POST /api/machines`, `DELETE /api/machines/:machineId`):
- **Creation**: An operator defines a unique `machineId`, display name, notes, and cut rate (`meterCount` in $m/\text{pulse}$).
- **Permanent Lock**: Upon creation, `meterCountLocked: true` is persisted. Subsequent master profile updates (`POST /api/machines/master`) and production order updates strictly preserve the stored database rate and disallow modification.
- **Hourly Order Isolation**: Production orders are stored per machine per hourly slot (`daily_production_plan/{YYYY-MM-DD}_{machineId}`). Unassigned slots remain blank (`""`) rather than auto-populating previous orders or synthetic defaults.

---

## 5. Technology Stack and Justification

| Layer | Selected Technology | Justification |
| :--- | :--- | :--- |
| **Mobile Client** | React Native `0.74.5`, Expo SDK `51.0.0`, Hermes JS Engine, React Navigation v6 | Enables native Android APK compilation via Expo EAS (`buildType: apk`), high-performance Hermes bytecode execution, shared JavaScript/React patterns with the web portal, and direct access to native notifications (`expo-notifications`) and persistent local storage (`AsyncStorage`). |
| **Web Portal** | React `18.3.1`, Vite `6.2.0`, React-Bootstrap `2.10`, Chart.js `4.4.8` | Provides fast HMR development, optimized production bundling for Firebase Hosting, and desktop-grade tabular analytics for plant managers. |
| **Backend & Scheduler** | Firebase Cloud Functions v2 (Node.js `22`, Express `4.21`), Cloud Scheduler | Serverless auto-scaling eliminates dedicated server maintenance for intermittent industrial bursts while supporting cron-scheduled midnight report pipelines (`Asia/Colombo` timezone) and server-side PDF generation (`PDFKit 0.20.2`). |
| **Database & Auth** | Cloud Firestore, Firebase Authentication (`firebase 10.12` / `11.4`) | Native real-time `onSnapshot` delta streaming dramatically lowers mobile network overhead compared to polling; built-in auth and security rules enforce role-based access. |
| **Mobile Benchmarking & Distribution** | Built-in `ApiPerformanceScreen`, Node.js live HTTP benchmark script, Expo EAS Build | Enables reproducible on-device and automated measurements of latency, payload bytes, bandwidth, and reliability directly against production endpoints. |

---

## 6. Implementation

### 6.1 Mobile Application (`mobile/`)
- **Unified Context Layer ([CutterContext.js](file:///d:/firebaselearning/msc-mobile-computing-project/mobile/src/context/CutterContext.js))**: Manages Firebase Authentication, SLST clock ticking, real-time `machines` fleet subscription, date-aware `cuts` / `cuts_archive` / `cutter_logs` fallback loading, downtime tracking, PDF report listing, and hourly run-start alert listeners.
- **Modular Navigation & Clean UI ([App.js](file:///d:/firebaselearning/msc-mobile-computing-project/mobile/App.js), [BrandHeader.jsx](file:///d:/firebaselearning/msc-mobile-computing-project/mobile/src/components/BrandHeader.jsx))**:
  - Bottom tab navigator streamlined into four focused views: **Overview**, **Downtime**, **Reports**, and **System**.
  - Overview screen ([DashboardScreen.jsx](file:///d:/firebaselearning/msc-mobile-computing-project/mobile/src/screens/DashboardScreen.jsx)) uses a 3-segment control (**Overview** | **Machines** | **Archive**), pull-to-refresh (`RefreshControl`), a **Today / Yesterday** quick shift-date switcher, a horizontal multi-machine fleet selector, and modals for registering new machines (with locked cut-rate policy warning) and deleting existing machines.
  - Consistent emerald-accented header design across **Login** ([LoginScreen.jsx](file:///d:/firebaselearning/msc-mobile-computing-project/mobile/src/screens/LoginScreen.jsx)), **Katana Portal Hub** ([PortalHubScreen.jsx](file:///d:/firebaselearning/msc-mobile-computing-project/mobile/src/screens/PortalHubScreen.jsx)), **Toyo Cutter** (`BrandHeader.jsx`), and **Rubber IoT** ([RubberTelemetryScreen.jsx](file:///d:/firebaselearning/msc-mobile-computing-project/mobile/src/screens/RubberTelemetryScreen.jsx), presented as an upcoming integration).
- **Hourly Run-Start Notification Engine ([notificationService.js](file:///d:/firebaselearning/msc-mobile-computing-project/mobile/src/services/notificationService.js), [RunAlertsModal.jsx](file:///d:/firebaselearning/msc-mobile-computing-project/mobile/src/components/RunAlertsModal.jsx))**:
  - Seeds existing cuts on initial snapshot load into an in-memory `Set` keyed by `{date}_{hour}_{machineId}` so historical records never trigger duplicate alerts.
  - On any newly added cut document matching the active SLST hour (`Number(c.hour) === nowHour`), verifies user preferences via `isMachineAlertOn()`, dispatches a high-importance Android notification channel alert (`machine-run-alerts`), records the event in an in-app **Recent Hourly Start Alerts** log, and increments the header bell unread badge.
  - Includes a **Send Test Run Alert** control for immediate on-device verification.
- **Built-in API Performance Screen ([ApiPerformanceScreen.jsx](file:///d:/firebaselearning/msc-mobile-computing-project/mobile/src/screens/ApiPerformanceScreen.jsx))**: Runs live sequential HTTP probes against production endpoints directly from the mobile device and computes RTT latency, estimated server execution time vs. communication delay, payload size (bytes/KB), bandwidth (Kbps), throughput (req/s), and packet delivery ratio.

### 6.2 Cloud Backend (`functions/index.js`)
- **REST API Endpoints**:
  - `POST /api/signal` — Dual-writes incoming cut pulses into `cuts` and `cutter_logs` using the machine's locked database rate and slot-specific production order.
  - `GET /api/machines`, `POST /api/machines`, `POST /api/machines/master`, `DELETE /api/machines/:machineId` — Dynamic fleet CRUD with strict `meterCountLocked` enforcement.
  - `GET /api/dashboard`, `GET /api/downtime/status`, `POST /api/downtime/start`, `POST /api/downtime/end` — Telemetry and downtime operations.
  - `GET /api/reports`, `POST /api/reports/generate`, `GET /api/reports/download/file/:fileName` — Canonical single-page PDF generation and retrieval (stored with Base64 fallback in Firestore for zero-loss availability).
  - `GET /api/health`, `GET /api/date` — Baseline health and SLST server clock synchronization.
- **Scheduled Cloud Functions**:
  - `dailyMidnightReportScheduler` (`0 0 * * *`, `Asia/Colombo`): Generates individual machine and consolidated fleet Hourly & Downtime PDF reports, rotates `cuts` to `cuts_archive`, and resets daily order fields.
  - `weeklyMondayArchiveCleanupScheduler` (`0 2 * * 1`, `Asia/Colombo`): Maintains archive storage hygiene while preserving recent operational days.

---

## 7. Experimental Setup

### 7.1 Environment & Deployment Configuration
| Parameter | Specification |
| :--- | :--- |
| **Cloud Backend** | Firebase Cloud Functions v2 (Google Cloud Run), Node.js 22, region `us-central1` (`https://api-auc2wpy33q-uc.a.run.app`) |
| **Database** | Cloud Firestore (production instance `msc-mobile-computing-project`) |
| **Mobile Build** | Android APK built via Expo EAS (`sdkVersion: 51.0.0`, Hermes engine, internal distribution profile `apk`) |
| **Client Location & Network** | Sri Lanka (`Asia/Colombo`, UTC+05:30) over standard broadband/mobile HTTPS (TLS) to `us-central1` |
| **Production Dataset Used** | Real archived shift telemetry for `rubberised_coir_cutter` (locked rate `0.45 m/pulse`): `2026-11-20` (2,500 cuts), `2026-11-21` (1,716 cuts), `2026-11-22` (1,541 cuts), `2026-11-24` (2,828 cuts) — **8,585 total cuts** |

### 7.2 Experimental Variables
- **Independent Variables**:
  1. **Instance Thermal State**: Cold Start (Round 1, first request after idle) vs. Warm Instance (Rounds 2 & 3).
  2. **Endpoint Payload Complexity**: Lightweight metadata endpoints (`/api/health`, `/api/date`, `/api/downtime/status`, `/api/machines`), moderate list endpoint (`/api/reports`), and heavy telemetry aggregation endpoint (`/api/dashboard?date=2026-11-21`, returning 1,716 cuts).
  3. **Synchronization Strategy**: Stateless REST polling (periodic full-day fetch) vs. Firestore real-time `onSnapshot` delta sync with midnight archive rotation.
- **Controlled Variables**: Same target date (`2026-11-21`), same cloud deployment revision, sequential single-client execution over HTTPS, identical JSON response schemas.

---

## 8. Evaluation Measures

Four technical evaluation measures were selected as directly relevant to industrial mobile computing:

1. **End-to-End Response Latency (ms)**: Wall-clock round-trip time from HTTP request dispatch to full response body receipt. Critical for interactive shop-floor responsiveness and quantifying serverless cold-start penalties.
2. **Payload Size (Bytes / KB) & Bandwidth Consumption (MB/hr)**: Exact serialized byte volume transferred per request and projected hourly bandwidth under different synchronization strategies. Directly impacts mobile cellular data cost and battery drain.
3. **Packet Delivery Ratio (PDR) & Reliability (%)**: Percentage of HTTP requests returning `200 OK` with valid JSON payloads across repeated rounds. Essential for industrial operational dependability.
4. **Data Processing & Audit Accuracy (%)**: Verification that computed daily linear meters strictly satisfy $\text{Total Cuts} \times \text{DB Locked Rate}$ across `cuts_archive`, `cutter_logs`, and generated PDF reports with zero rate drift or duplicate reports.

---

## 9. Experimental Results

### 9.1 Live Cloud API Benchmark (3 Consecutive Rounds, 18 Total Requests)

| Endpoint | Payload Size | Round 1 (Cold/Initial) | Round 2 (Warm) | Round 3 (Warm) | Warm Avg Latency | HTTP Status |
| :--- | ---: | ---: | ---: | ---: | ---: | :---: |
| `GET /api/health` | 276 B | **3,483 ms** | 276 ms | 266 ms | **271.0 ms** | 200 OK |
| `GET /api/date` | 259 B | 366 ms | 270 ms | 272 ms | **271.0 ms** | 200 OK |
| `GET /api/machines` | 3,041 B | 317 ms | 321 ms | 331 ms | **326.0 ms** | 200 OK |
| `GET /api/downtime/status?date=2026-11-21` | 277 B | 446 ms | 302 ms | 335 ms | **318.5 ms** | 200 OK |
| `GET /api/reports?date=2026-11-21` | 69,100 B (67.5 KB) | 457 ms | 650 ms | 641 ms | **645.5 ms** | 200 OK |
| `GET /api/dashboard?date=2026-11-21` | **1,101,024 B (1.05 MB)** | 2,666 ms | 2,154 ms | 2,474 ms | **2,314.0 ms** | 200 OK |

- **Overall Packet Delivery Ratio (PDR)**: **18 / 18 (100.0%)** `200 OK` responses across all three rounds.
- **Cold-Start Penalty (`/api/health`)**: `3,483 ms` (cold) vs. `271.0 ms` (warm average) — a **+3,212 ms** cold-start overhead (**12.85× slower** on cold start; **92.2% latency reduction** once warm).

### 9.2 Production Telemetry Audit & Data Processing Accuracy
Verification of canonical reports rebuilt from `cuts_archive` / `cutter_logs` for `rubberised_coir_cutter` (database-locked rate: `0.45 m/pulse`):

| Shift Date | Archived Cuts | Locked DB Rate | Expected Output (m) | Reported Output (m) | Accuracy | Canonical Reports Stored |
| :---: | ---: | ---: | ---: | ---: | :---: | :---: |
| `2026-11-20` | 2,500 | 0.45 m/pulse | 1,125.00 m | 1,125.00 m | 100.0% | 8 (0 duplicates) |
| `2026-11-21` | 1,716 | 0.45 m/pulse | 772.20 m | 772.20 m | 100.0% | 8 (0 duplicates) |
| `2026-11-22` | 1,541 | 0.45 m/pulse | 693.45 m | 693.45 m | 100.0% | 8 (0 duplicates) |
| `2026-11-23` | 0 | 0.45 m/pulse | 0.00 m | 0.00 m | 100.0% | 8 (0 duplicates) |
| `2026-11-24` | 2,828 | 0.45 m/pulse | 1,272.60 m | 1,272.60 m | 100.0% | 8 (0 duplicates) |
| `2026-11-25` | 0 | 0.45 m/pulse | 0.00 m | 0.00 m | 100.0% | 8 (0 duplicates) |
| **Total** | **8,585** | **Immutable** | **3,863.25 m** | **3,863.25 m** | **100.0%** | **48 Canonical Reports** |

### 9.3 Dynamic Machine Lifecycle & Rate-Locking Verification
Automated integration tests against Firestore verified:
1. Creating a new machine (`test_shear_cutter_99`) with `meterCount = 1.85` persisted `meterCount: 1.85` and `meterCountLocked: true`.
2. Updating machine display name and engineering notes preserved `meterCount === 1.85` with zero mutation.
3. Deleting the machine removed the document cleanly (`exists === false`) and updated real-time mobile/web fleet listeners without crashing active selections.

---

## 10. Comparison and Analysis

### 10.1 Serverless Cold-Start vs. Warm-Instance Behavior
In Round 1, the very first request (`GET /api/health`) experienced `3,483 ms` latency despite transferring only `276 bytes`. Because Cloud Functions v2 runs on Google Cloud Run containers that scale to zero when idle, the first request pays container initialization, Node.js runtime startup, Express route registration, and Firebase Admin SDK boot overhead. Immediately afterward, subsequent requests (`/api/date` at `366 ms`, `/api/machines` at `317 ms`, and Rounds 2–3 `/api/health` at `276 ms` and `266 ms`) stabilized around **~270–330 ms**, which closely reflects the baseline intercontinental TLS RTT between Sri Lanka and Google Cloud `us-central1` (~240–270 ms) plus `<60 ms` of server execution time.

### 10.2 Payload Size Impact on Mobile Latency
Comparing warm endpoints reveals a strong correlation between response payload size and end-to-end mobile latency:
- **Lightweight JSON (`<3.1 KB`)**: `/api/health`, `/api/date`, `/api/downtime/status`, and `/api/machines` consistently complete in **271–326 ms**.
- **Medium List (`67.5 KB`)**: `/api/reports` (returning metadata for 48 canonical reports) averages **645.5 ms** (~2.4× baseline RTT due to Firestore collection read + larger TLS transfer).
- **Heavy Raw Telemetry (`1.05 MB`)**: `/api/dashboard?date=2026-11-21` averages **2,314 ms** (~8.5× baseline RTT) because it queries 1,716 raw cut documents from `cuts_archive`, aggregates them, and serializes the full `cutsList` array over the network.

### 10.3 Architecture Comparison: Stateless REST Polling vs. Firestore Real-Time Delta Sync
Using the measured payload of `1,101,024 bytes` (`1.05 MB`) for `/api/dashboard` and ~`450 bytes` per individual cut document in Firestore:

| Synchronization Strategy | Payload per Update | Projected 1-Hour Data (200 cuts/hr, 1-min poll) | Latency to Mobile UI | Battery & Radio Impact |
| :--- | ---: | ---: | :---: | :--- |
| **Stateless REST Polling** (`GET /api/dashboard` every 60s) | ~1.05 MB | **~63.0 MB / hour** | Up to 60s delay + 2.3s RTT | High (repeated full-payload TLS transfers & JSON parsing) |
| **Firestore `onSnapshot` Delta Sync** (active `cuts` buffer + midnight rotation) | ~0.45 KB / cut event | **~0.09 MB / hour** *(+ initial sync)* | Sub-second push (<500 ms) | Low (persistent multiplexed connection, tiny incremental frames) |

**Key Architectural Insight**: Switching live shift monitoring to Firestore `onSnapshot` over the bounded daily `cuts` buffer (kept small by midnight rotation to `cuts_archive`) reduces hourly mobile network transfer by **>99%** compared to periodic full-day REST polling, while simultaneously improving update freshness from 60 seconds to sub-second delivery.

---

## 11. Limitations

1. **Local vs. Server-Pushed Notifications**: The current hourly run-start notification system uses `expo-notifications` driven by the client's live Firestore `onSnapshot` listener. Alerts fire reliably while the app is open or active in the background, but will not wake a completely force-closed mobile app unless extended with server-side Firebase Cloud Messaging (FCM) triggers.
2. **Intercontinental Cloud Region RTT**: Deploying Cloud Functions in `us-central1` introduces a ~240–270 ms baseline network RTT from Sri Lanka (`Asia/Colombo`), inflating warm REST response times compared to a South Asian region.
3. **Serverless Cold Starts**: After periods of inactivity, the first REST API request incurs a ~3.2 s cold-start delay because `minInstances` is set to `0` to stay within free/low-cost cloud quotas.
4. **Hardware Simulation & Upcoming Module**: While real archived shift logs (8,585 cuts) and a physical Android APK were used for evaluation, live encoder pulses can also be simulated via REST calls when physical shop-floor PLCs/ESP32 boards are not attached. The **Rubber IoT** WSN module is currently scoped as an upcoming integration and does not stream live sensor telemetry yet.
5. **Intermittent Connectivity Write Queue**: Read caching is supported by Firestore, but explicit offline-first mutation queuing for downtime logging during prolonged Wi-Fi outages was not experimentally stress-tested under simulated packet loss.

---

## 12. Conclusions

This project successfully designed, implemented, and experimentally evaluated a production-ready mobile computing platform for industrial IoT monitoring at Toyo Cushion Lanka. By combining React Native / Expo on Android with Firebase Cloud Functions v2 and a three-tier Firestore telemetry lifecycle (`cuts`, `cuts_archive`, `cutter_logs`), the system solves real shop-floor mobility, audit integrity, and mobile bandwidth challenges.

Experimental measurements confirmed **100% API reliability** across live trials, quantified the **92.2% latency penalty of serverless cold starts**, verified **100% calculation accuracy** across 8,585 archived production cuts with permanently locked machine cut rates, and demonstrated why real-time delta synchronization with automated midnight archive rotation achieves a **>99% bandwidth reduction** over stateless REST polling for mobile devices.

---

## 13. Future Improvements

1. **Server-Side FCM Push Notifications**: Store Expo/FCM device tokens in Firestore and dispatch hourly run-start alerts directly from `POST /api/signal` in Cloud Functions so operators receive alerts even when the app is terminated.
2. **Regional Cloud Deployment (`asia-south1`)**: Migrate Cloud Functions and Firestore to Mumbai (`asia-south1`) to cut baseline Sri Lanka RTT from ~270 ms down to ~40–60 ms, and configure `minInstances: 1` for critical ingestion routes to eliminate cold starts.
3. **Offline-First Edge Synchronization**: Add a local SQLite / AsyncStorage write-ahead queue for operator downtime logs and order updates with automatic conflict resolution upon reconnection, and benchmark behavior under simulated intermittent connectivity (e.g., Android Emulator network throttling).
4. **Rubber IoT WSN Integration**: Complete ESP32-WROOM-32 sensor integration for Katana Rubber Processing (chamber temperature, RSSI, battery telemetry) using MQTT-to-Firestore bridging.
5. **On-Device Anomaly Detection (TinyML)**: Run lightweight pulse-interval anomaly models on mobile or edge ESP32 nodes to predict blade wear or impending mechanical jams before downtime occurs.

---

## Appendix A: Final Submission Deliverables Checklist (Per MCS4302 Spec)

- [ ] **Project Report**: Export this draft (`MCS4302_Project_Report_Draft.md`) to Word/PDF, fill in Student 1 & Student 2 names/IDs, and insert screenshots of the mobile app (Login, Portal Hub, Toyo Cutter Overview, Machine Master with locked rate, Run Alerts Modal, and API Performance Benchmark).
- [ ] **GitHub Repository**: Ensure private repository matches `MobileComputing26_StudentID1_StudentID2`, both group members are collaborators, and final commit is tagged `v1.0-final`.
- [ ] **Project Demonstration Video**: Record demo (architecture, live mobile APK walkthrough, Add/Delete machine with locked rate, hourly run-start notification test, API benchmark results) and upload to YouTube as **Unlisted**.
- [ ] **Presentation Slides**: Create concise slide deck covering Problem, Objectives, Architecture, Stack, Live Demo, Experimental Setup, Results & Comparison, Limitations, and Future Work.
- [ ] **`project_info.txt`**: Prepare plain text file using the template below:

```text
Project Title: Katana Industrial IoT Hub: A Real-Time Mobile Computing & Cloud Telemetry Platform for Multi-Machine Coir Fleece Cutting Operations
Group Member 1: [Name] - [Student ID 1]
Group Member 2: [Name] - [Student ID 2]
GitHub Repository: https://github.com/sanjeyasir/katanaiotapplication_sourcecode
Demo Video (Unlisted YouTube): [Insert Unlisted YouTube URL]
```
