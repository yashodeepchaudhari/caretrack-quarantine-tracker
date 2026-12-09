"use client";

import { useState } from "react";
import { FEVER_THRESHOLD_C, HIGH_FEVER_C, MAX_TEMP_C, MIN_TEMP_C } from "@/lib/config";
import { readingOn, staffName, validateTemperature, freeRooms, feverFreeStreak } from "@/lib/logic";
import { useStore } from "@/lib/store";
import type { Patient, TempReading } from "@/lib/types";
import { Banner, Button, Field, Modal, inputClass } from "./ui";

function TempHint({ raw }: { raw: string }) {
  const v = validateTemperature(raw);
  if (!raw.trim() || !v.ok) return null;
  if (v.value >= HIGH_FEVER_C)
    return <Banner tone="critical" title="High fever">This will be highlighted for the doctor on rounds.</Banner>;
  if (v.value >= FEVER_THRESHOLD_C) return <Banner tone="warning" title="Fever">Reading is at or above {FEVER_THRESHOLD_C} °C.</Banner>;
  return <Banner tone="good" title="Normal">No fever.</Banner>;
}

export function RecordTempModal({ patient, onClose }: { patient: Patient | null; onClose: () => void }) {
  const { state, recordTemperature } = useStore();
  const [raw, setRaw] = useState("");
  const [touched, setTouched] = useState(false);
  if (!patient) return null;
  const existing = readingOn(state, patient.id, state.today);
  const v = validateTemperature(raw);
  const streak = feverFreeStreak(state, patient.id);

  const submit = () => {
    setTouched(true);
    if (!v.ok) return;
    if (recordTemperature(patient.id, raw).ok) onClose();
  };

  return (
    <Modal open onClose={onClose} title={`Record temperature · Room ${patient.room}`}>
      <p className="mb-4 text-sm text-slate-600">
        <span className="font-medium text-slate-900">{patient.name}</span>, {patient.age} yrs · {patient.gender} · fever-free streak: {streak} day{streak === 1 ? "" : "s"}
      </p>
      {existing ? (
        <Banner tone="warning" title="Already recorded today">
          {existing.valueC.toFixed(1)} °C by {staffName(state, existing.nurseId)} at {existing.time}. Only one reading per day is allowed - use
          &quot;Correct&quot; if it was entered wrongly.
        </Banner>
      ) : (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <Field label="Temperature (°C)" hint={`Valid range ${MIN_TEMP_C}–${MAX_TEMP_C} °C`} error={touched && !v.ok ? v.error : null}>
            <input
              autoFocus
              inputMode="decimal"
              placeholder="e.g. 37.4"
              className={inputClass + " text-lg"}
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              onBlur={() => setTouched(true)}
            />
          </Field>
          <TempHint raw={raw} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">Save reading</Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

export function CorrectTempModal({ reading, onClose }: { reading: TempReading | null; onClose: () => void }) {
  const { state, correctTemperature } = useStore();
  const [raw, setRaw] = useState(reading ? reading.valueC.toFixed(1) : "");
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  if (!reading) return null;
  const patient = state.patients.find((p) => p.id === reading.patientId);
  const v = validateTemperature(raw);
  return (
    <Modal open onClose={onClose} title={`Correct today's reading · Room ${patient?.room}`}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          setTouched(true);
          if (!v.ok || !reason.trim()) return;
          if (correctTemperature(reading.id, raw, reason).ok) onClose();
        }}
      >
        <p className="text-sm text-slate-600">
          Saved: <b>{reading.valueC.toFixed(1)} °C</b> by {staffName(state, reading.nurseId)} at {reading.time}. Corrections are logged.
        </p>
        <Field label="Correct temperature (°C)" error={touched && !v.ok ? v.error : null}>
          <input inputMode="decimal" className={inputClass} value={raw} onChange={(e) => setRaw(e.target.value)} />
        </Field>
        <Field label="Reason for correction" error={touched && !reason.trim() ? "A reason is required." : null}>
          <input className={inputClass} placeholder="e.g. typo, re-measured" value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        <TempHint raw={raw} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Save correction</Button>
        </div>
      </form>
    </Modal>
  );
}

export function VisitModal({ patient, onClose }: { patient: Patient | null; onClose: () => void }) {
  const { state, recordVisit } = useStore();
  const [notes, setNotes] = useState("");
  const [treatment, setTreatment] = useState("");
  const [touched, setTouched] = useState(false);
  if (!patient) return null;
  const today = readingOn(state, patient.id, state.today);
  return (
    <Modal open onClose={onClose} title={`Record visit · Room ${patient.room}`}>
      <p className="mb-3 text-sm text-slate-600">
        <span className="font-medium text-slate-900">{patient.name}</span> · today&apos;s temperature:{" "}
        {today ? <b className={today.valueC >= FEVER_THRESHOLD_C ? "text-red-700" : "text-emerald-700"}>{today.valueC.toFixed(1)} °C</b> : "not recorded"}
      </p>
      {!today ? (
        <Banner tone="warning" title="Temperature not recorded yet">
          A nurse must record today&apos;s temperature before the visit can be logged.
        </Banner>
      ) : (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            setTouched(true);
            if (!notes.trim()) return;
            if (recordVisit(patient.id, notes, treatment).ok) onClose();
          }}
        >
          <Field label="Clinical notes" error={touched && !notes.trim() ? "Add visit notes." : null}>
            <textarea rows={3} className={inputClass} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Condition, symptoms, observations" />
          </Field>
          <Field label="Treatment administered / prescribed" hint="Optional">
            <input className={inputClass} value={treatment} onChange={(e) => setTreatment(e.target.value)} placeholder="e.g. Paracetamol 650 mg TDS" />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">Save visit</Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

export function AdmitModal({ open, defaultRoom, onClose }: { open: boolean; defaultRoom?: number; onClose: () => void }) {
  const { state, admitPatient } = useStore();
  const free = freeRooms(state);
  const [form, setForm] = useState({ name: "", age: "", gender: "" as "" | "M" | "F" | "O", room: defaultRoom ? String(defaultRoom) : "" });
  if (!open) return null;
  return (
    <Modal open onClose={onClose} title="Admit patient">
      {free.length === 0 ? (
        <Banner tone="critical" title="No beds available">All rooms are occupied. A patient must be discharged before a new admission.</Banner>
      ) : (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (admitPatient(form).ok) onClose();
          }}
        >
          <Field label="Full name">
            <input autoFocus className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Age">
              <input inputMode="numeric" className={inputClass} value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} />
            </Field>
            <Field label="Gender">
              <select className={inputClass} value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value as typeof form.gender })}>
                <option value="">Select</option>
                <option value="M">Male</option>
                <option value="F">Female</option>
                <option value="O">Other</option>
              </select>
            </Field>
          </div>
          <Field label="Room" hint={`${free.length} free room${free.length === 1 ? "" : "s"}`}>
            <select className={inputClass} value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })}>
              <option value="">Select a free room</option>
              {free.map((r) => (
                <option key={r} value={r}>
                  Room {r}
                </option>
              ))}
            </select>
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">Admit</Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  danger,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  body: React.ReactNode;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <div className="space-y-4 text-sm text-slate-600">
        {body}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            className={danger ? "bg-red-600 hover:bg-red-700" : undefined}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
