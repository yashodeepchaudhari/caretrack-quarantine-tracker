export type Role = "nurse" | "doctor" | "admin";

export interface Staff {
  id: string;
  name: string;
  role: Role;
}

export type PatientStatus = "admitted" | "discharged" | "deceased";

export interface Patient {
  id: string;
  name: string;
  age: number;
  gender: "M" | "F" | "O";
  room: number;
  /** Calendar date (YYYY-MM-DD) of admission. */
  admittedOn: string;
  status: PatientStatus;
  /** Set when a doctor confirms the patient can go home. */
  dischargeConfirmed?: { by: string; date: string; time: string };
  /** Date the case was closed (discharged or deceased). */
  closedOn?: string;
  closedBy?: string;
}

export interface TempReading {
  id: string;
  patientId: string;
  date: string;
  time: string;
  valueC: number;
  nurseId: string;
  /** Present if the reading was corrected after it was first saved. */
  correction?: { previousC: number; reason: string; by: string; time: string };
}

export interface Visit {
  id: string;
  patientId: string;
  date: string;
  time: string;
  doctorId: string;
  notes: string;
  treatment: string;
}

export interface AuditEntry {
  id: string;
  patientId?: string;
  date: string;
  time: string;
  staffId: string;
  action: string;
}

export interface AppState {
  version: 1;
  /** Simulated "today" so the multi-day workflow can be demonstrated. */
  today: string;
  staff: Staff[];
  patients: Patient[];
  readings: TempReading[];
  visits: Visit[];
  audit: AuditEntry[];
  nextId: number;
}

export type Result = { ok: true } | { ok: false; error: string };
