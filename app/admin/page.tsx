"use client";

import { AppShell, PageTitle } from "@/components/AppShell";
import { Badge, Banner, Button, Card, EmptyState, ProgressBar, cx } from "@/components/ui";
import { useWorkspace } from "@/components/workspace";
import { TOTAL_BEDS } from "@/lib/config";
import { formatShortDate } from "@/lib/date";
import { activePatients, awaitingAdminDischarge, awaitingDoctorConfirmation, freeRooms, staffName } from "@/lib/logic";
import { useStore } from "@/lib/store";

function AdminBoard() {
  const { state } = useStore();
  const ws = useWorkspace();
  const patients = activePatients(state);
  const byRoom = new Map(patients.map((p) => [p.room, p]));
  const free = freeRooms(state);
  const queue = patients
    .filter(awaitingAdminDischarge)
    .sort((a, b) => `${a.dischargeConfirmed!.date}${a.dischargeConfirmed!.time}`.localeCompare(`${b.dischargeConfirmed!.date}${b.dischargeConfirmed!.time}`));
  const overdue = queue.filter((p) => p.dischargeConfirmed!.date < state.today);
  const upcoming = patients.filter((p) => awaitingDoctorConfirmation(state, p));

  return (
    <>
      <PageTitle
        title="Beds & discharges"
        subtitle="Discharge doctor-approved patients promptly to free beds for new admissions."
        action={
          <Button onClick={() => ws.admit()} disabled={free.length === 0} title={free.length === 0 ? "No beds available" : undefined}>
            + Admit patient
          </Button>
        }
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-sm text-slate-500">Occupancy</p>
          <p className="text-3xl font-semibold tabular-nums">
            {patients.length}
            <span className="text-lg text-slate-400"> / {TOTAL_BEDS}</span>
          </p>
          <div className="mt-3">
            <ProgressBar value={patients.length} max={TOTAL_BEDS} />
          </div>
        </Card>
        <Card>
          <p className="text-sm text-slate-500">Free beds</p>
          <p className={cx("text-3xl font-semibold tabular-nums", free.length === 0 ? "text-red-700" : "text-emerald-700")}>{free.length}</p>
          <p className="text-xs text-slate-500">{free.length ? `Rooms ${free.slice(0, 6).join(", ")}${free.length > 6 ? "…" : ""}` : "Centre is full"}</p>
        </Card>
        <Card>
          <p className="text-sm text-slate-500">Ready to discharge</p>
          <p className="text-3xl font-semibold tabular-nums text-sky-700">{queue.length}</p>
          <p className="text-xs text-slate-500">+ {upcoming.length} awaiting doctor confirmation</p>
        </Card>
      </div>

      <div className="mb-5 space-y-3">
        {overdue.length > 0 && (
          <Banner tone="critical" title={`${overdue.length} discharge${overdue.length === 1 ? "" : "s"} waiting more than a day`}>
            These patients were cleared by a doctor before today - please discharge them now.
          </Banner>
        )}
        {free.length === 0 && <Banner tone="warning" title="All beds occupied">New admissions are blocked until a patient is discharged.</Banner>}
      </div>

      <Card title={`Discharge queue (${queue.length})`} className="mb-5">
        {queue.length === 0 ? (
          <EmptyState>No doctor-approved discharges pending.</EmptyState>
        ) : (
          <ul className="divide-y divide-slate-100">
            {queue.map((p) => {
              const late = p.dischargeConfirmed!.date < state.today;
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-3 py-3">
                  <span className="flex h-10 w-12 shrink-0 flex-col items-center justify-center rounded-lg bg-sky-50 text-xs text-sky-700">
                    Room<b className="text-sm text-sky-900">{p.room}</b>
                  </span>
                  <button onClick={() => ws.openPatient(p.id)} className="min-w-0 flex-1 text-left">
                    <p className="font-medium text-slate-900 hover:underline">{p.name}</p>
                    <p className="text-xs text-slate-500">
                      Confirmed by {staffName(state, p.dischargeConfirmed!.by)} on {formatShortDate(p.dischargeConfirmed!.date)}, {p.dischargeConfirmed!.time}
                    </p>
                  </button>
                  {late ? <Badge tone="critical">Waiting &gt; 1 day</Badge> : <Badge tone="info">Confirmed today</Badge>}
                  <Button size="sm" variant="success" onClick={() => ws.completeDischarge(p)}>
                    Complete discharge
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Card
        title="Bed board"
        action={
          <div className="flex flex-wrap gap-3 text-xs text-slate-600">
            <Legend className="bg-white ring-1 ring-slate-300" label="Occupied" />
            <Legend className="bg-emerald-100 ring-1 ring-emerald-300" label="Free" />
            <Legend className="bg-sky-100 ring-1 ring-sky-300" label="Discharge confirmed" />
          </div>
        }
      >
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-8 lg:grid-cols-10">
          {Array.from({ length: TOTAL_BEDS }, (_, i) => i + 1).map((room) => {
            const p = byRoom.get(room);
            const confirmed = p && awaitingAdminDischarge(p);
            return (
              <button
                key={room}
                onClick={() => (p ? ws.openPatient(p.id) : ws.admit(room))}
                title={p ? `${p.name}${confirmed ? " - discharge confirmed" : ""}` : `Room ${room} is free - click to admit`}
                className={cx(
                  "flex h-16 flex-col justify-between rounded-lg p-1.5 text-left text-xs ring-1 transition hover:shadow-md",
                  !p && "bg-emerald-50 text-emerald-800 ring-emerald-300",
                  p && !confirmed && "bg-white text-slate-700 ring-slate-200",
                  confirmed && "bg-sky-50 text-sky-900 ring-sky-300",
                )}
              >
                <span className="font-semibold">{room}</span>
                <span className="truncate">{p ? p.name.split(" ")[0] : "Free +"}</span>
              </button>
            );
          })}
        </div>
      </Card>
    </>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cx("h-3 w-3 rounded", className)} />
      {label}
    </span>
  );
}

export default function AdminPage() {
  return (
    <AppShell roles={["admin"]}>
      <AdminBoard />
    </AppShell>
  );
}
