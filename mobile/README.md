# Toyo Cushion Lanka - Rubberised Coir Fleece Cutting Machine
### Hayleys Eco Solutions Sector Banner

Comprehensive IoT Monitoring, Cut Cycle Tracking, 24-Hour Production Audit & OEE Analytics application for **Toyo Cushion Lanka (Pvt) Ltd**.

---

## 🏭 Operational Overview & Blade Mechanics

### 1. Cut Detection Principle: Blade Leaves & Blade Arrives
- **Blade Leaves (`1 -> 0`):**
  - Occurs when the cutting blade initiates its descent from its resting position.
  - If the machine was in an idle/downtime state, this event **automatically concludes downtime**, calculates the exact downtime duration, and transitions machine status to **`RUNNING / OPERATIONAL`**.
  - Initiates the stroke cycle timer.
- **Blade Arrives (`0 -> 1`):**
  - Occurs when the cutting blade arrives back at its top dead center / resting position.
  - Duration is recorded in seconds and milliseconds.
  - **Each complete stroke cycle produces exactly 2 cuts** of rubberised coir fleece sheets.
  - Automatically updates the 24-hour hourly production bucket.

### 2. 2-Minute Inactivity Watchdog
- If the blade stroke pattern does not occur for **more than 2 minutes (120 seconds)**:
  - Machine status is automatically flagged as **`IDLE / DOWNTIME`**.
  - A downtime incident is recorded in Firestore.
  - Machine remains in downtime until the next time the **Blade Leaves (`1 -> 0`)**.

### 3. OEE (Overall Equipment Effectiveness) Formulation
- **Planned Time:** 24 Hours = 1,440 Operating Minutes.
- **Availability (A):** $\frac{\text{Actual Operating Uptime (minutes)}}{1,440} \times 100\%$
- **Performance (P):** $\frac{\text{Actual Cuts}}{\text{Rated Standard Target Capacity}} \times 100\%$
- **Quality (Q):** First-pass conforming coir sheets (100% baseline).
- **OEE:** $\text{Availability} \times \text{Performance} \times \text{Quality}$
- **Zero-Data Inactivity Rule:** If no cutting activity is logged for a day, the system evaluates the day as **100% idle (0h Uptime, 24h Downtime) with 0% OEE**.

### 4. 12:00 AM (Midnight) Automated Excel Generation & Firestore Storage
- Runs every night at **12:00 AM (00:00 Asia/Colombo Time)** via Cloud Function `dailyMidnightReportScheduler`.
- Compiles the previous 24 hours of production into a structured 4-sheet Excel (.xlsx) workbook:
  - **Sheet 1:** 01_Executive_OEE_Summary (total cuts, uptime, downtime, OEE breakdown).
  - **Sheet 2:** 02_24Hour_Hourly_Breakdown (hourly cut counts, stroke cycles, % of daily total).
  - **Sheet 3:** 03_Downtime_Idle_Audit_Log (all stoppages > 2 mins with start, end, duration).
  - **Sheet 4:** 04_Blade_Stroke_Events_Log (stroke timestamps, durations, and cuts).
- Permanently preserved in Firestore (`/reports/`) for instant retrieval and direct download anytime.

---

## 🚀 Running the React Native Application

### Run for Web
```bash
cd mobile
npm run web
```

### Build Production Web Export
```bash
cd mobile
npm run build:web
```

### Run for Android
```bash
cd mobile
npm run android
```

### Build Standalone Android APK (.apk)
```bash
cd mobile
npx eas build -p android --profile preview
```

---

## 📡 Microcontroller / PLC API Reference

Base API URL: `https://api-auc2wpy33q-uc.a.run.app`

### 1. Trigger Blade Leaves (1 &rarr; 0)
```bash
curl -X POST https://api-auc2wpy33q-uc.a.run.app/api/signal \
  -H "Content-Type: application/json" \
  -d '{"action": "blade_leaves"}'
```

### 2. Trigger Blade Arrives (0 &rarr; 1, completes stroke & adds 2 cuts)
```bash
curl -X POST https://api-auc2wpy33q-uc.a.run.app/api/signal \
  -H "Content-Type: application/json" \
  -d '{"action": "blade_arrives"}'
```

### 3. Report Inactivity Timeout (> 2 mins)
```bash
curl -X POST https://api-auc2wpy33q-uc.a.run.app/api/downtime/start \
  -H "Content-Type: application/json" \
  -d '{"reason": "No cut pattern for > 2 minutes (Machine Idle)"}'
```

### 4. Generate & Store Daily Excel in Firestore
```bash
curl -X POST https://api-auc2wpy33q-uc.a.run.app/api/reports/generate \
  -H "Content-Type: application/json" \
  -d '{"date": "2026-10-19"}'
```

### 5. Download Stored Excel Report
```bash
curl -X GET https://api-auc2wpy33q-uc.a.run.app/api/reports/download/latest --output report.xlsx
```
