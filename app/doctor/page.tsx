"use client";

import type { ReactNode } from "react";
import { AppShell, PageTitle } from "@/components/AppShell";
import { Badge, Banner, Button, Card, EmptyState, ProgressBar } from "@/components/ui";
import { PatientStatusBadge, TempValue, useWorkspace } from "@/components/workspace";
import { HIGH_FEVER_C, VISIT_OVERDUE_HOUR } from "@/lib/config";
import { currentHour } from "@/lib/date";
import {
  activePatients,
  awaitingAdminDischarge,
  awaitingDoctorConfirmation,
  feverFreeStreak,
  feverStreak,
  hasProlongedFever,
  readingOn,
  staffName,
  visitOn,
} from "@/lib/logic";
import { useStore } from "@/lib/store";
import type { Patient } from "@/lib/types";

function Row({ p, children }: { p: Patient; children?: ReactNode }) {
  const { state } = useStore();
  const ws = useWorkspace();
  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <span className="flex h-10 w-12 shrink-0 flex-col items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-500">
        Room<b className="text-sm text-slate-900">{p.room}</b>
      </span>
      <button onClick={() => ws.openPatient(p.id)} className="min-w-0 flex-1 text-left">
        <p className="truncate font-medium text-slate-900 hover:underline">{p.name}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <PatientStatusBadge state={state} patient={p} />
          <span>
            {p.age} yrs · {p.gender}
          </span>
        </div>
      </button>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </li>
  );
}

function DoctorRounds() {
  const { state } = useStore();
  const ws = useWorkspace();
  const patients = activePatients(state);

  const ready = patients.filter((p) => readingOn(state, p.id, state.today) && !visitOn(state, p.id, state.today));
  // Sickest first: high fever, then prolonged fever, then by room.
  ready.sort((a, b) => {
    const score = (p: Patient) => (readingOn(state, p.id, state.today)!.valueC >= HIGH_FEVER_C ? 2 : 0) + (hasProlongedFever(state, p.id) ? 1 : 0);
    return score(b) - score(a) || a.room - b.room;
  });
  const waitingTemp = patients.filter((p) => !readingOn(state, p.id, state.today));
  const visited = patients.filter((p) => visitOn(state, p.id, state.today));
  const eligible = patients.filter((p) => awaitingDoctorConfirmation(state, p));
  const confirmed = patients.filter(awaitingAdminDischarge);
  const prolonged = patients.filter((p) => hasProlongedFever(state, p.id));
  const notVisited = patients.length - visited.length;

  return (
    <>
      <PageTitle
        title="Today's rounds"
        subtitle="Only patients whose temperature has been recorded today are ready for a visit - no wasted trips."
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-4">
        <Card className="sm:col-span-2">
          <p className="text-sm text-slate-500">Visited today</p>
          <p className="text-3xl font-semibold tabular-nums">
            {visited.length}
            <span className="text-lg text-slate-400"> / {patients.length}</span>
          </p>
          <div className="mt-3">
            <ProgressBar value={visited.length} max={patients.length} tone={notVisited === 0 ? "good" : "info"} />
          </div>
        </Card>
        <Card>
          <p className="text-sm text-slate-500">Ready for visit</p>
          <p className="text-3xl font-semibold tabular-nums">{ready.length}</p>
          <p className="text-xs text-slate-500">{waitingTemp.length} awaiting temperature</p>
        </Card>
        <Card>
          <p className="text-sm text-slate-500">Eligible for discharge</p>
          <p className="text-3xl font-semibold tabular-nums text-emerald-700">{eligible.length}</p>
          <p className="text-xs text-slate-500">need your confirmation</p>
        </Card>
      </div>

      <div className="mb-5 space-y-3">
        {eligible.length > 0 && (
          <Banner tone="good" title={`${eligible.length} patient${eligible.length === 1 ? " has" : "s have"} completed 3 fever-free days`}>
            Confirm discharge so admin can free the bed today.
          </Banner>
        )}
        {prolonged.length > 0 && (
          <Banner tone="critical" title={`${prolonged.length} patient${prolonged.length === 1 ? "" : "s"} with prolonged fever (5+ days)`}>
            Consider reviewing treatment: {prolonged.map((p) => `Room ${p.room}`).join(", ")}.
          </Banner>
        )}
        {currentHour() >= VISIT_OVERDUE_HOUR && notVisited > 0 && (
          <Banner tone="warning" title={`${notVisited} patients not yet visited today`}>It is past {VISIT_OVERDUE_HOUR}:00.</Banner>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title={`Ready for visit (${ready.length})`} className="lg:col-span-1">
          {ready.length === 0 ? (
            <EmptyState>No patients waiting. New patients appear here as soon as a nurse records their temperature.</EmptyState>
          ) : (
            <ul className="divide-y divide-slate-100">
              {ready.map((p) => (
                <Row key={p.id} p={p}>
                  <TempValue r={readingOn(state, p.id, state.today)} />
                  <Button size="sm" onClick={() => ws.recordVisit(p)}>
                    Record visit
                  </Button>
                </Row>
              ))}
            </ul>
          )}
        </Card>

        <div className="space-y-5">
          <Card title={`Eligible for discharge (${eligible.length})`}>
            {eligible.length === 0 ? (
              <EmptyState>No patients have completed 3 consecutive fever-free days yet.</EmptyState>
            ) : (
              <ul className="divide-y divide-slate-100">
                {eligible.map((p) => (
                  <Row key={p.id} p={p}>
                    <span className="text-xs text-slate-500">{feverFreeStreak(state, p.id)} days fever-free</span>
                    <Button size="sm" variant="success" onClick={() => ws.confirmDischarge(p)}>
                      Confirm discharge
                    </Button>
                  </Row>
                ))}
              </ul>
            )}
          </Card>

          {confirmed.length > 0 && (
            <Card title={`Waiting for admin to discharge (${confirmed.length})`}>
              <ul className="divide-y divide-slate-100">
                {confirmed.map((p) => (
                  <Row key={p.id} p={p}>
                    <span className="text-xs text-slate-500">
                      confirmed by {staffName(state, p.dischargeConfirmed?.by)}
                      {p.dischargeConfirmed && p.dischargeConfirmed.date < state.today ? " · yesterday" : ` · ${p.dischargeConfirmed?.time}`}
                    </span>
                  </Row>
                ))}
              </ul>
            </Card>
          )}

          <Card title={`Awaiting temperature (${waitingTemp.length})`}>
            <p className="mb-2 text-xs text-slate-500">Visits are disabled until a nurse records today&apos;s reading.</p>
            {waitingTemp.length === 0 ? (
              <EmptyState>All temperatures recorded.</EmptyState>
            ) : (
              <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto pr-1">
                {waitingTemp.map((p) => (
                  <Row key={p.id} p={p}>
                    {hasProlongedFever(state, p.id) && <Badge tone="critical">{feverStreak(state, p.id)}d fever</Badge>}
                    <Button size="sm" variant="secondary" disabled title="Waiting for today's temperature">
                      Waiting for temp
                    </Button>
                  </Row>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <Card title={`Visited today (${visited.length})`} className="mt-5">
        {visited.length === 0 ? (
          <EmptyState>No visits recorded yet today.</EmptyState>
        ) : (
          <ul className="grid gap-x-6 divide-y divide-slate-100 md:grid-cols-2 md:divide-y-0">
            {visited.map((p) => {
              const v = visitOn(state, p.id, state.today)!;
              return (
                <Row key={p.id} p={p}>
                  <span className="text-xs text-slate-500">
                    {staffName(state, v.doctorId)} · {v.time}
                  </span>
                </Row>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}

export default function DoctorPage() {
  return (
    <AppShell roles={["doctor"]}>
      <DoctorRounds />
    </AppShell>
  );
}
