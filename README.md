# Toyo Cushion Lanka | Rubberised Coir Fleece Cutting Machine
### Hayleys Eco Solutions Sector Banner

Production monitoring, cut sequence measurement, 24-hour hourly audit, and OEE analytics system.

---

## ⚡ Revamped Signal Architecture & Logic

The system operates on a unified single ingestion API supporting **Post 1** and **Post 2** events:

### 1. Ingestion Endpoint
- **URL**: `POST /api/signal` (aliases: `/api/post`, `/api/arduino`, `/api/cut`)
- **Query / JSON Body**: `{ "post": 1 }` or `{ "post": 2 }` (also supports `?post=1` or `?post=2`)

### 2. Timestamp Logging
- Each time a post arrives, the current timestamp is logged in **Sri Lanka Standard Time (Asia/Colombo UTC+05:30)** (`iso`, `date`, `hour`, `minute`, `second`, `timestampMs`).

### 3. Duration Calculation
- **Initial Entry**: If this is the initial entry, `duration = 0s`.
- **Subsequent Posts**: `duration = current_timestamp - previous_timestamp` (in seconds).

### 4. Parameterized Idle Threshold Table
- The threshold is parameterized in Firestore table: `parameters/cutter_config` (and `settings/cutter_config`).
- **Default value**: `20 seconds` (`idleThresholdSeconds: 20`).
- Configurable directly from the **Web Dashboard**, **Mobile App**, or via `POST /api/parameters`.

### 5. Idle Column (1 or 0)
- **If duration <= 20s (threshold)**: The cutter has arrived to origin back again normally &rarr; **`idle = 0`**.
- **If duration > 20s (threshold)**: The cycle took longer than expected &rarr; **`idle = 1`** (stoppage incident logged).

### 6. Volume Achieved (Summation of all "1s" in an Hour)
- **POST 1**: Cutter returned to origin (completed cut operation) &rarr; **`cutsAdded = 1`**.
  - **Volume Achieved in an Hour** = Summation of all Post 1s in that hour (`hourlyCuts[hour]`).
  - Total cuts for the day = Total count of all Post 1s.
- **POST 2 (Special Case)**: Cutter hasn't moved from origin &rarr; **`cutsAdded = 0`**.
  - Current & previous timestamp difference is calculated as the duration.
  - If duration > 20s &rarr; `idle = 1`, else `0`.
  - Does **NOT** add cuts; does **NOT** increment volume.

---

## 🏗️ System Components

1. **Web Dashboard (`src/`)**:
   - Built with **React 18**, **Vite**, and **Ant Design**.
   - Real-time listeners for machine status, 24-hour volume distribution, and live audit feed.
   - Dedicated **Threshold Settings Card** to edit and save the 20s parameter in `parameters/cutter_config`.
   - **Signal Simulator** with one-click buttons for `POST 1` and `POST 2` with live duration and idle feedback.
   - 4-sheet formatted Excel workbook export with on-demand download.

2. **Mobile & Web Application (`mobile/`)**:
   - Built with **React Native**, **Expo SDK 51**, and **react-native-web**.
   - `SignalControllerScreen`: Clean interface for posting 1 or 2, parameterizing the 20s threshold, and viewing real-time duration and idle flags.
   - `HourlyBarChart`: Visualizes volume achieved (sum of 1s) across all 24 hours.
   - `IdleCountdownBanner`: Live indicator showing current state (Idle = 1 vs Normal = 0).

3. **Cloud Functions Backend (`functions/`)**:
   - Express REST API on Google Cloud Functions v2.
   - `POST /api/signal`: Handles Post 1 & Post 2 ingestion, duration calculation, and idle determination.
   - `GET /api/parameters` & `POST /api/parameters`: Parameterizes idle threshold in Firestore.
   - `dailyMidnightReportScheduler` firing at **00:00 Asia/Colombo**: Compiles 4-sheet Excel report, archives day's data.
   - `weeklyMondayArchiveCleanupScheduler` firing at **02:00 Asia/Colombo (Monday)**: Cleans older data while preserving the previous day.

---

## ⚡ Quick Start

### 1. Run Root Web Dashboard
```bash
npm run dev      # Launches Vite dev server at http://localhost:5173
npm run build    # Compiles production web bundle to dist/
```

### 2. Run React Native Mobile & Web
```bash
cd mobile
npm run web      # Starts React Native Web at http://localhost:8081
npm run android  # Launches Android application
```

### 3. Deploy Cloud Functions & Hosting
```bash
firebase deploy --only functions
firebase deploy --only hosting,firestore:rules
```
