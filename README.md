# CareTrack: Quarantine Centre Temperature & Discharge Tracker

**Live demo:** https://caretrack-quarantine-tracker.vercel.app

A working prototype for a 74-bed virus quarantine & treatment centre. It replaces the paper temperature journal with a shared, real-time view of:

- **who still needs a temperature reading today** (nurses)
- **who is ready for a doctor visit** (only patients whose temperature is already recorded)
- **who can go home** (auto-flagged after 3 consecutive fever-free days → doctor confirms → admin discharges)
- **how the centre is performing** against the 85% recovery / 15% mortality benchmark

## Roles

| Role | Main screen | Key actions |
|---|---|---|
| Nurse | Today's checklist | Record one temperature per patient per day, correct a reading (with reason), view history |
| Doctor | Rounds | Visit patients whose temperature is done, record notes & treatment, confirm discharges, record deaths, view outcomes |
| Admin staff | Beds & discharges | Admit patients into free rooms, complete doctor-approved discharges, monitor occupancy & outcomes |

Sign in from the landing page by choosing a demo staff member (no password).

## Try the core workflow

1. **Nurse** → record a normal temperature (e.g. `37.0`) for a patient tagged *Fever-free 2/3 days*.
2. **Doctor** → the patient appears in *Ready for visit* and *Eligible for discharge*. Record the visit, then **Confirm discharge**.
3. **Admin** → the patient appears in the *Discharge queue*. **Complete discharge** → the bed turns free and the dashboard updates.
4. Use **Demo tools → Advance to next day** (top right) to simulate the next day's rounds, or **Reset demo data** to start over.

## Business rules (assumptions)

All in [`lib/config.ts`](lib/config.ts):

- Fever = temperature **≥ 38.0 °C**; accepted input range 34.0–43.0 °C (one decimal).
- Exactly **one reading per patient per calendar day**; corrections need a reason and are logged.
- A doctor visit can only be recorded **after** today's temperature exists, at most once per day.
- **Discharge eligibility:** 3 consecutive calendar days, each with a recorded reading below 38.0 °C. A missing day breaks the streak.
- Admin can only discharge after a doctor's confirmation; a fever recorded after confirmation cancels it automatically.
- Admission is blocked when all 74 rooms are occupied; one patient per room.
- Mortality / recovery rates use **closed cases only** (discharged + deceased).

## Tech

Next.js (App Router) · TypeScript · Tailwind CSS. Data is sample data stored in the browser's `localStorage` (no backend), so each visitor gets their own copy.

```
lib/        config, types, pure business logic (logic.ts), seed data, React store
components/ shared UI, patient drawer, forms, temperature chart
app/        pages: / (sign-in), /nurse, /doctor, /admin, /dashboard, /patients
scripts/    check-logic.ts: sanity checks for the business rules
```

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
npm run check      # business-rule checks
```
