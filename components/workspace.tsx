"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { FEVER_FREE_DAYS_TO_DISCHARGE, FEVER_THRESHOLD_C } from "@/lib/config";
import { formatDate, formatShortDate } from "@/lib/date";
import {
  awaitingAdminDischarge,
  awaitingDoctorConfirmation,
  feverFreeStreak,
  feverStreak,
  hasProlongedFever,
  lengthOfStay,
  readingOn,
  readingsFor,
  staffName,
  visitOn,
  visitsFor,
} from "@/lib/logic";
import { useStore } from "@/lib/store";
import type { AppState, Patient, TempReading } from "@/lib/types";
import { AdmitModal, ConfirmDialog, CorrectTempModal, RecordTempModal, VisitModal } from "./forms";
import { TempChart } from "./TempChart";
import { Badge, Button, cx } from "./ui";

/** The single most relevant status for a patient, with tone + label (never colour alone). */
export function PatientStatusBadge({ state, patient }: { state: AppState; patient: Patient }) {
  if (patient.status === "discharged") return <Badge tone="good">Discharged</Badge>;
  if (patient.status === "deceased") return <Badge tone="neutral">Deceased</Badge>;
  if (awaitingAdminDischarge(patient)) return <Badge tone="info">Discharge confirmed</Badge>;
  if (awaitingDoctorConfirmation(state, patient)) return <Badge tone="good">Eligible for discharge</Badge>;
  if (hasProlongedFever(state, patient.id)) return <Badge tone="critical">Prolonged fever · {feverStreak(state, patient.id)}d</Badge>;
  const streak = feverFreeStreak(state, patient.id);
  if (streak > 0)
    return (
      <Badge tone="neutral">
        Fever-free {streak}/{FEVER_FREE_DAYS_TO_DISCHARGE} days
      </Badge>
    );
  return <Badge tone="warning">Under treatment</Badge>;
}

export function TempValue({ r }: { r?: TempReading }) {
  if (!r) return <span className="text-slate-400">—</span>;
  const fever = r.valueC >= FEVER_THRESHOLD_C;
  return (
    <span className={cx("font-semibold tabular-nums", fever ? "text-red-700" : "text-emerald-700")}>
      {r.valueC.toFixed(1)} °C{fever ? " ▲" : ""}
    </span>
  );
}

interface Workspace {
  openPatient: (id: string) => void;
  recordTemp: (p: Patient) => void;
  correctTemp: (r: TempReading) => void;
  recordVisit: (p: Patient) => void;
  confirmDischarge: (p: Patient) => void;
  completeDischarge: (p: Patient) => void;
  recordDeath: (p: Patient) => void;
  admit: (room?: number) => void;
}

const Ctx = createContext<Workspace | null>(null);
export const useWorkspace = () => {
  const w = useContext(Ctx);
  if (!w) throw new Error("useWorkspace outside provider");
  return w;
};

type Dialog =
  | { kind: "temp"; patient: Patient }
  | { kind: "correct"; reading: TempReading }
  | { kind: "visit"; patient: Patient }
  | { kind: "confirm"; patient: Patient }
  | { kind: "discharge"; patient: Patient }
  | { kind: "death"; patient: Patient }
  | { kind: "admit"; room?: number };

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const store = useStore();
  const [patientId, setPatientId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const close = () => setDialog(null);

  const ws: Workspace = {
    openPatient: setPatientId,
    recordTemp: (patient) => setDialog({ kind: "temp", patient }),
    correctTemp: (reading) => setDialog({ kind: "correct", reading }),
    recordVisit: (patient) => setDialog({ kind: "visit", patient }),
    confirmDischarge: (patient) => setDialog({ kind: "confirm", patient }),
    completeDischarge: (patient) => setDialog({ kind: "discharge", patient }),
    recordDeath: (patient) => setDialog({ kind: "death", patient }),
    admit: (room) => setDialog({ kind: "admit", room }),
  };

  const patient = patientId ? store.state.patients.find((p) => p.id === patientId) : undefined;

  return (
    <Ctx.Provider value={ws}>
      {children}
      {patient && <PatientDrawer patient={patient} onClose={() => setPatientId(null)} />}
      {dialog?.kind === "temp" && <RecordTempModal key={dialog.patient.id} patient={dialog.patient} onClose={close} />}
      {dialog?.kind === "correct" && <CorrectTempModal key={dialog.reading.id} reading={dialog.reading} onClose={close} />}
      {dialog?.kind === "visit" && <VisitModal key={dialog.patient.id} patient={dialog.patient} onClose={close} />}
      {dialog?.kind === "admit" && <AdmitModal open defaultRoom={dialog.room} onClose={close} />}
      {dialog?.kind === "confirm" && (
        <ConfirmDialog
          open
          title="Confirm discharge"
          confirmLabel="Confirm & notify admin"
          onClose={close}
          onConfirm={() => store.confirmDischarge(dialog.patient.id)}
          body={
            <p>
              <b>{dialog.patient.name}</b> (Room {dialog.patient.room}) has {feverFreeStreak(store.state, dialog.patient.id)} consecutive fever-free days.
              Admin staff will be notified to complete the discharge.
            </p>
          }
        />
      )}
      {dialog?.kind === "discharge" && (
        <ConfirmDialog
          open
          title="Complete discharge"
          confirmLabel="Discharge & free bed"
          onClose={close}
          onConfirm={() => store.completeDischarge(dialog.patient.id)}
          body={
            <p>
              Discharge <b>{dialog.patient.name}</b> and mark Room {dialog.patient.room} as free? Confirmed by{" "}
              {staffName(store.state, dialog.patient.dischargeConfirmed?.by)}.
            </p>
          }
        />
      )}
      {dialog?.kind === "death" && (
        <ConfirmDialog
          open
          danger
          title="Record death"
          confirmLabel="Record death"
          onClose={close}
          onConfirm={() => store.recordDeath(dialog.patient.id)}
          body={
            <p>
              This will close <b>{dialog.patient.name}</b>&apos;s record (Room {dialog.patient.room}) permanently and count towards the centre&apos;s mortality
              rate. This cannot be undone.
            </p>
          }
        />
      )}
    </Ctx.Provider>
  );
}

function PatientDrawer({ patient, onClose }: { patient: Patient; onClose: () => void }) {
  const { state, user } = useStore();
  const ws = useWorkspace();
  const readings = readingsFor(state, patient.id);
  const visits = visitsFor(state, patient.id);
  const audit = state.audit.filter((a) => a.patientId === patient.id).slice().reverse();
  const todayReading = readingOn(state, patient.id, state.today);
  const todayVisit = visitOn(state, patient.id, state.today);
  const open = patient.status === "admitted";

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/30" onClick={onClose}>
      <aside className="h-full w-full max-w-xl overflow-y-auto bg-slate-50 shadow-2xl" onClick={(e) => e.stopPropagation()} aria-label="Patient details">
        <div className="sticky top-0 z-10 border-b border-slate-200 bg-white px-5 py-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Room {patient.room}</p>
              <h2 className="text-xl font-semibold text-slate-900">{patient.name}</h2>
              <p className="text-sm text-slate-600">
                {patient.age} yrs · {patient.gender === "M" ? "Male" : patient.gender === "F" ? "Female" : "Other"} · admitted {formatDate(patient.admittedOn)} · day{" "}
                {lengthOfStay(state, patient) + (open ? 1 : 0)}
              </p>
            </div>
            <button onClick={onClose} aria-label="Close" className="rounded-md px-2 text-2xl leading-none text-slate-400 hover:bg-slate-100">
              ×
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <PatientStatusBadge state={state} patient={patient} />
            {open && (todayReading ? <Badge tone="good">Temp done today</Badge> : <Badge tone="warning">Temp pending today</Badge>)}
            {open && (todayVisit ? <Badge tone="good">Visited today</Badge> : <Badge tone="neutral">Not visited today</Badge>)}
          </div>
          {open && user && (
            <div className="mt-3 flex flex-wrap gap-2">
              {user.role === "nurse" &&
                (todayReading ? (
                  <Button size="sm" variant="secondary" onClick={() => ws.correctTemp(todayReading)}>
                    Correct today&apos;s reading
                  </Button>
                ) : (
                  <Button size="sm" onClick={() => ws.recordTemp(patient)}>
                    Record temperature
                  </Button>
                ))}
              {user.role === "doctor" && (
                <>
                  <Button size="sm" disabled={!todayReading || !!todayVisit} onClick={() => ws.recordVisit(patient)} title={!todayReading ? "Waiting for today's temperature" : undefined}>
                    {todayVisit ? "Visited today" : "Record visit"}
                  </Button>
                  {awaitingDoctorConfirmation(state, patient) && (
                    <Button size="sm" variant="success" onClick={() => ws.confirmDischarge(patient)}>
                      Confirm discharge
                    </Button>
                  )}
                  <Button size="sm" variant="danger" onClick={() => ws.recordDeath(patient)}>
                    Record death
                  </Button>
                </>
              )}
              {user.role === "admin" && awaitingAdminDischarge(patient) && (
                <Button size="sm" variant="success" onClick={() => ws.completeDischarge(patient)}>
                  Complete discharge
                </Button>
              )}
            </div>
          )}
          {!open && <p className="mt-3 text-xs text-slate-500">Closed on {patient.closedOn && formatDate(patient.closedOn)} · record is read-only.</p>}
        </div>

        <div className="space-y-4 p-5">
          <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <h3 className="mb-2 text-sm font-semibold text-slate-900">Temperature trend</h3>
            <TempChart readings={readings} />
          </section>

          <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <h3 className="mb-2 text-sm font-semibold text-slate-900">Daily readings</h3>
            {readings.length === 0 ? (
              <p className="text-sm text-slate-500">No readings recorded.</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-slate-500">
                  <tr>
                    <th className="py-1 font-medium">Date</th>
                    <th className="py-1 font-medium">Temp</th>
                    <th className="py-1 font-medium">Recorded by</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {readings
                    .slice()
                    .reverse()
                    .map((r) => (
                      <tr key={r.id}>
                        <td className="py-1.5 text-slate-700">
                          {formatShortDate(r.date)}
                          {r.date === state.today && <span className="ml-1 text-xs text-teal-700">(today)</span>}
                        </td>
                        <td className="py-1.5">
                          <TempValue r={r} />
                          {r.correction && (
                            <span className="ml-1 text-xs text-slate-500" title={r.correction.reason}>
                              (corrected from {r.correction.previousC.toFixed(1)})
                            </span>
                          )}
                        </td>
                        <td className="py-1.5 text-slate-600">
                          {staffName(state, r.nurseId)}, {r.time}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}
          </section>

          <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <h3 className="mb-2 text-sm font-semibold text-slate-900">Doctor visits</h3>
            {visits.length === 0 ? (
              <p className="text-sm text-slate-500">No visits yet.</p>
            ) : (
              <ul className="space-y-3">
                {visits.map((v) => (
                  <li key={v.id} className="text-sm">
                    <p className="text-xs text-slate-500">
                      {formatShortDate(v.date)}, {v.time} · {staffName(state, v.doctorId)}
                    </p>
                    <p className="text-slate-800">{v.notes}</p>
                    {v.treatment && <p className="text-slate-600">Rx: {v.treatment}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <h3 className="mb-2 text-sm font-semibold text-slate-900">Activity log</h3>
            {audit.length === 0 ? (
              <p className="text-sm text-slate-500">No activity in this demo session yet.</p>
            ) : (
              <ul className="space-y-1.5 text-sm">
                {audit.map((a) => (
                  <li key={a.id} className="text-slate-700">
                    <span className="text-xs text-slate-500">
                      {formatShortDate(a.date)} {a.time} · {staffName(state, a.staffId)}:
                    </span>{" "}
                    {a.action}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
}
