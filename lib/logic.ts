// Pure business logic: queries + state transitions. No React here, so it is easy to test.
import {
  FEVER_FREE_DAYS_TO_DISCHARGE,
  FEVER_THRESHOLD_C,
  MAX_TEMP_C,
  MIN_TEMP_C,
  PROLONGED_FEVER_DAYS,
  TOTAL_BEDS,
} from "./config";
import { addDays, daysBetween } from "./date";
import type { AppState, Patient, Staff, TempReading, Visit } from "./types";

// ---------- Queries ----------

export const isFever = (c: number) => c >= FEVER_THRESHOLD_C;

export function staffById(s: AppState, id?: string): Staff | undefined {
  return s.staff.find((x) => x.id === id);
}

export function staffName(s: AppState, id?: string): string {
  return staffById(s, id)?.name ?? "Unknown";
}

export function activePatients(s: AppState): Patient[] {
  return s.patients.filter((p) => p.status === "admitted").sort((a, b) => a.room - b.room);
}

export function readingOn(s: AppState, patientId: string, date: string): TempReading | undefined {
  return s.readings.find((r) => r.patientId === patientId && r.date === date);
}

export function visitOn(s: AppState, patientId: string, date: string): Visit | undefined {
  return s.visits.find((v) => v.patientId === patientId && v.date === date);
}

export function readingsFor(s: AppState, patientId: string): TempReading[] {
  return s.readings.filter((r) => r.patientId === patientId).sort((a, b) => a.date.localeCompare(b.date));
}

export function visitsFor(s: AppState, patientId: string): Visit[] {
  return s.visits.filter((v) => v.patientId === patientId).sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * Consecutive fever-free days ending today (if today's reading exists) or yesterday.
 * A day with no reading breaks the streak - a missing reading is never assumed fever-free.
 */
export function feverFreeStreak(s: AppState, patientId: string): number {
  let day = readingOn(s, patientId, s.today) ? s.today : addDays(s.today, -1);
  let streak = 0;
  for (;;) {
    const r = readingOn(s, patientId, day);
    if (!r || isFever(r.valueC)) return streak;
    streak++;
    day = addDays(day, -1);
  }
}

/** Consecutive fever days, counted the same way as the fever-free streak. */
export function feverStreak(s: AppState, patientId: string): number {
  let day = readingOn(s, patientId, s.today) ? s.today : addDays(s.today, -1);
  let streak = 0;
  for (;;) {
    const r = readingOn(s, patientId, day);
    if (!r || !isFever(r.valueC)) return streak;
    streak++;
    day = addDays(day, -1);
  }
}

export function hasProlongedFever(s: AppState, patientId: string): boolean {
  return feverStreak(s, patientId) >= PROLONGED_FEVER_DAYS;
}

/** Meets the 3-day fever-free rule (whether or not a doctor has confirmed yet). */
export function meetsDischargeRule(s: AppState, p: Patient): boolean {
  return p.status === "admitted" && feverFreeStreak(s, p.id) >= FEVER_FREE_DAYS_TO_DISCHARGE;
}

/** Eligible and waiting for a doctor's confirmation. */
export function awaitingDoctorConfirmation(s: AppState, p: Patient): boolean {
  return meetsDischargeRule(s, p) && !p.dischargeConfirmed;
}

/** Confirmed by doctor, waiting for admin to complete the discharge. */
export function awaitingAdminDischarge(p: Patient): boolean {
  return p.status === "admitted" && !!p.dischargeConfirmed;
}

export function freeRooms(s: AppState): number[] {
  const taken = new Set(activePatients(s).map((p) => p.room));
  const rooms: number[] = [];
  for (let r = 1; r <= TOTAL_BEDS; r++) if (!taken.has(r)) rooms.push(r);
  return rooms;
}

export function lengthOfStay(s: AppState, p: Patient): number {
  return daysBetween(p.admittedOn, p.closedOn ?? s.today);
}

export interface Stats {
  active: number;
  occupancy: number;
  tempsToday: number;
  visitsToday: number;
  awaitingConfirmation: number;
  awaitingAdmin: number;
  dischargeOverdue: number;
  discharged: number;
  deceased: number;
  closed: number;
  recoveryRate: number | null;
  mortalityRate: number | null;
  avgStayDays: number | null;
  prolongedFever: number;
}

export function computeStats(s: AppState): Stats {
  const active = activePatients(s);
  const discharged = s.patients.filter((p) => p.status === "discharged");
  const deceased = s.patients.filter((p) => p.status === "deceased");
  const closed = discharged.length + deceased.length;
  const stays = discharged.map((p) => lengthOfStay(s, p));
  return {
    active: active.length,
    occupancy: active.length / TOTAL_BEDS,
    tempsToday: active.filter((p) => readingOn(s, p.id, s.today)).length,
    visitsToday: active.filter((p) => visitOn(s, p.id, s.today)).length,
    awaitingConfirmation: active.filter((p) => awaitingDoctorConfirmation(s, p)).length,
    awaitingAdmin: active.filter(awaitingAdminDischarge).length,
    dischargeOverdue: active.filter((p) => p.dischargeConfirmed && p.dischargeConfirmed.date < s.today).length,
    discharged: discharged.length,
    deceased: deceased.length,
    closed,
    recoveryRate: closed ? discharged.length / closed : null,
    mortalityRate: closed ? deceased.length / closed : null,
    avgStayDays: stays.length ? stays.reduce((a, b) => a + b, 0) / stays.length : null,
    prolongedFever: active.filter((p) => hasProlongedFever(s, p.id)).length,
  };
}

/** Closed cases per day for the last `days` days (oldest first), for the outcome trend chart. */
export function outcomesByDay(s: AppState, days: number): { date: string; recovered: number; deceased: number }[] {
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = addDays(s.today, -i);
    const closed = s.patients.filter((p) => p.closedOn === date);
    out.push({
      date,
      recovered: closed.filter((p) => p.status === "discharged").length,
      deceased: closed.filter((p) => p.status === "deceased").length,
    });
  }
  return out;
}

// ---------- Validation ----------

export function validateTemperature(raw: string): { ok: true; value: number } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: "Enter a temperature." };
  if (!/^\d{2}(\.\d)?$/.test(trimmed)) return { ok: false, error: "Use a number with at most one decimal, e.g. 37.4" };
  const value = Number(trimmed);
  if (value < MIN_TEMP_C || value > MAX_TEMP_C)
    return { ok: false, error: `Temperature must be between ${MIN_TEMP_C} and ${MAX_TEMP_C} °C. Please re-measure.` };
  return { ok: true, value };
}

// ---------- State transitions ----------
// Each returns either a new state or an error message. They never mutate the input.

type Transition = { ok: true; state: AppState } | { ok: false; error: string };

function newId(s: AppState, prefix: string): [string, number] {
  return [`${prefix}${s.nextId}`, s.nextId + 1];
}

function withAudit(s: AppState, staffId: string, time: string, action: string, patientId?: string): AppState {
  const [id, nextId] = newId(s, "a");
  return { ...s, nextId, audit: [...s.audit, { id, patientId, date: s.today, time, staffId, action }] };
}

function requireRole(s: AppState, staffId: string, role: Staff["role"]): string | null {
  const st = staffById(s, staffId);
  if (!st || st.role !== role) return `Only ${role}s can do this.`;
  return null;
}

function requireAdmitted(s: AppState, patientId: string): Patient | string {
  const p = s.patients.find((x) => x.id === patientId);
  if (!p) return "Patient not found.";
  if (p.status !== "admitted") return "This patient's record is closed and read-only.";
  return p;
}

export function recordTemperature(s: AppState, nurseId: string, patientId: string, raw: string, time: string): Transition {
  const roleErr = requireRole(s, nurseId, "nurse");
  if (roleErr) return { ok: false, error: roleErr };
  const p = requireAdmitted(s, patientId);
  if (typeof p === "string") return { ok: false, error: p };
  const v = validateTemperature(raw);
  if (!v.ok) return v;
  const existing = readingOn(s, patientId, s.today);
  if (existing)
    return {
      ok: false,
      error: `Already recorded today (${existing.valueC.toFixed(1)} °C by ${staffName(s, existing.nurseId)} at ${existing.time}). Use "Correct" to fix a mistake.`,
    };

  const [id, nextId] = newId(s, "r");
  let next: AppState = {
    ...s,
    nextId,
    readings: [...s.readings, { id, patientId, date: s.today, time, valueC: v.value, nurseId }],
  };
  next = withAudit(next, nurseId, time, `Recorded temperature ${v.value.toFixed(1)} °C`, patientId);
  next = revokeConfirmationIfFever(next, p, v.value, nurseId, time);
  return { ok: true, state: next };
}

export function correctTemperature(
  s: AppState,
  nurseId: string,
  readingId: string,
  raw: string,
  reason: string,
  time: string,
): Transition {
  const roleErr = requireRole(s, nurseId, "nurse");
  if (roleErr) return { ok: false, error: roleErr };
  const r = s.readings.find((x) => x.id === readingId);
  if (!r) return { ok: false, error: "Reading not found." };
  if (r.date !== s.today) return { ok: false, error: "Only today's reading can be corrected." };
  const p = requireAdmitted(s, r.patientId);
  if (typeof p === "string") return { ok: false, error: p };
  if (!reason.trim()) return { ok: false, error: "A reason is required for corrections." };
  const v = validateTemperature(raw);
  if (!v.ok) return v;
  if (v.value === r.valueC) return { ok: false, error: "The new value is the same as the saved one." };

  let next: AppState = {
    ...s,
    readings: s.readings.map((x) =>
      x.id === readingId
        ? { ...x, valueC: v.value, correction: { previousC: r.valueC, reason: reason.trim(), by: nurseId, time } }
        : x,
    ),
  };
  next = withAudit(
    next,
    nurseId,
    time,
    `Corrected temperature ${r.valueC.toFixed(1)} → ${v.value.toFixed(1)} °C (reason: ${reason.trim()})`,
    r.patientId,
  );
  next = revokeConfirmationIfFever(next, p, v.value, nurseId, time);
  return { ok: true, state: next };
}

/** A fever after discharge confirmation means the patient is no longer cured: cancel the confirmation. */
function revokeConfirmationIfFever(s: AppState, p: Patient, valueC: number, staffId: string, time: string): AppState {
  if (!p.dischargeConfirmed || !isFever(valueC)) return s;
  const next = { ...s, patients: s.patients.map((x) => (x.id === p.id ? { ...x, dischargeConfirmed: undefined } : x)) };
  return withAudit(next, staffId, time, "Discharge confirmation cancelled automatically: fever recorded", p.id);
}

export function recordVisit(
  s: AppState,
  doctorId: string,
  patientId: string,
  notes: string,
  treatment: string,
  time: string,
): Transition {
  const roleErr = requireRole(s, doctorId, "doctor");
  if (roleErr) return { ok: false, error: roleErr };
  const p = requireAdmitted(s, patientId);
  if (typeof p === "string") return { ok: false, error: p };
  if (!readingOn(s, patientId, s.today))
    return { ok: false, error: "Today's temperature has not been recorded yet. Ask a nurse to record it first." };
  const existing = visitOn(s, patientId, s.today);
  if (existing) return { ok: false, error: `Already visited today by ${staffName(s, existing.doctorId)} at ${existing.time}.` };
  if (!notes.trim()) return { ok: false, error: "Add visit notes." };

  const [id, nextId] = newId(s, "v");
  let next: AppState = {
    ...s,
    nextId,
    visits: [...s.visits, { id, patientId, date: s.today, time, doctorId, notes: notes.trim(), treatment: treatment.trim() }],
  };
  next = withAudit(next, doctorId, time, `Visited patient${treatment.trim() ? ` · treatment: ${treatment.trim()}` : ""}`, patientId);
  return { ok: true, state: next };
}

export function confirmDischarge(s: AppState, doctorId: string, patientId: string, time: string): Transition {
  const roleErr = requireRole(s, doctorId, "doctor");
  if (roleErr) return { ok: false, error: roleErr };
  const p = requireAdmitted(s, patientId);
  if (typeof p === "string") return { ok: false, error: p };
  if (p.dischargeConfirmed) return { ok: false, error: "Discharge already confirmed." };
  if (!meetsDischargeRule(s, p))
    return { ok: false, error: `Patient needs ${FEVER_FREE_DAYS_TO_DISCHARGE} consecutive fever-free days before discharge.` };
  let next: AppState = {
    ...s,
    patients: s.patients.map((x) => (x.id === p.id ? { ...x, dischargeConfirmed: { by: doctorId, date: s.today, time } } : x)),
  };
  next = withAudit(next, doctorId, time, "Confirmed patient is fit for discharge · admin notified", p.id);
  return { ok: true, state: next };
}

export function completeDischarge(s: AppState, adminId: string, patientId: string, time: string): Transition {
  const roleErr = requireRole(s, adminId, "admin");
  if (roleErr) return { ok: false, error: roleErr };
  const p = requireAdmitted(s, patientId);
  if (typeof p === "string") return { ok: false, error: p };
  if (!p.dischargeConfirmed) return { ok: false, error: "A doctor must confirm the discharge first." };
  let next: AppState = {
    ...s,
    patients: s.patients.map((x) =>
      x.id === p.id ? { ...x, status: "discharged" as const, closedOn: s.today, closedBy: adminId } : x,
    ),
  };
  next = withAudit(next, adminId, time, `Discharged · room ${p.room} is now free`, p.id);
  return { ok: true, state: next };
}

export function recordDeath(s: AppState, doctorId: string, patientId: string, time: string): Transition {
  const roleErr = requireRole(s, doctorId, "doctor");
  if (roleErr) return { ok: false, error: roleErr };
  const p = requireAdmitted(s, patientId);
  if (typeof p === "string") return { ok: false, error: p };
  let next: AppState = {
    ...s,
    patients: s.patients.map((x) =>
      x.id === p.id
        ? { ...x, status: "deceased" as const, closedOn: s.today, closedBy: doctorId, dischargeConfirmed: undefined }
        : x,
    ),
  };
  next = withAudit(next, doctorId, time, `Recorded death · room ${p.room} is now free`, p.id);
  return { ok: true, state: next };
}

export interface AdmitInput {
  name: string;
  age: string;
  gender: Patient["gender"] | "";
  room: string;
}

export function admitPatient(s: AppState, adminId: string, input: AdmitInput, time: string): Transition {
  const roleErr = requireRole(s, adminId, "admin");
  if (roleErr) return { ok: false, error: roleErr };
  const free = freeRooms(s);
  if (free.length === 0) return { ok: false, error: `No beds available - all ${TOTAL_BEDS} rooms are occupied.` };
  const name = input.name.trim();
  if (name.length < 2) return { ok: false, error: "Enter the patient's full name." };
  const age = Number(input.age);
  if (!Number.isInteger(age) || age < 0 || age > 120) return { ok: false, error: "Enter a valid age (0-120)." };
  if (!input.gender) return { ok: false, error: "Select a gender." };
  const room = Number(input.room);
  if (!free.includes(room)) return { ok: false, error: `Room ${input.room || "?"} is not free.` };

  const [id, nextId] = newId(s, "p");
  let next: AppState = {
    ...s,
    nextId,
    patients: [...s.patients, { id, name, age, gender: input.gender, room, admittedOn: s.today, status: "admitted" }],
  };
  next = withAudit(next, adminId, time, `Admitted to room ${room}`, id);
  return { ok: true, state: next };
}
