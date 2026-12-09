"use client";

import { useState, type ReactNode } from "react";
import { AppShell, PageTitle } from "@/components/AppShell";
import { Badge, Banner, Button, Card, EmptyState, ProgressBar, cx } from "@/components/ui";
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

type Tab = "ready" | "discharge" | "awaiting" | "visited";

function Row({ p, children }: { p: Patient; children?: ReactNode }) {
  const { state } = useStore();
  const ws = useWorkspace();
  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <span className="flex h-10 w-12 shrink-0 flex-col items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-500">
        Room<b className="text-sm text-slate-900">{p.room}</b>
      </span>
      <button onClick={() => ws.openPatient(p.id)} className="min-w-0 flex-1 basis-48 text-left">
        <p className="truncate font-medium text-slate-900 hover:underline">{p.name}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <PatientStatusBadge state={state} patient={p} />
          <span>
            {p.age} yrs · {p.gender}
          </span>
        </div>
      </button>
      <div className="ml-auto flex flex-wrap items-center gap-2">{children}</div>
    </li>
  );
}

function DoctorRounds() {
  const { state } = useStore();
  const ws = useWorkspace();
  const [tab, setTab] = useState<Tab>("ready");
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

  const tabs: { id: Tab; label: string; count: number; attention?: boolean }[] = [
    { id: "ready", label: "Ready for visit", count: ready.length },
    { id: "discharge", label: "Discharge", count: eligible.length, attention: eligible.length > 0 },
    { id: "awaiting", label: "Awaiting temperature", count: waitingTemp.length },
    { id: "visited", label: "Visited today", count: visited.length },
  ];

  return (
    <>
      <PageTitle
        title="Today's rounds"
        subtitle="Only patients whose temperature has been recorded today are ready for a visit - no wasted trips."
      />

      <div className="mb-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card className="col-span-2">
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
        {eligible.length > 0 && tab !== "discharge" && (
          <Banner tone="good" title={`${eligible.length} patient${eligible.length === 1 ? " has" : "s have"} completed 3 fever-free days`}>
            Confirm discharge so admin can free the bed today.{" "}
            <button onClick={() => setTab("discharge")} className="font-semibold underline underline-offset-2">
              Review now →
            </button>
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

      <Card>
        <div role="tablist" aria-label="Rounds" className="-mx-1 mb-2 flex gap-1 overflow-x-auto border-b border-slate-200 px-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={cx(
                "-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors",
                tab === t.id ? "border-teal-700 text-teal-800" : "border-transparent text-slate-500 hover:text-slate-800",
              )}
            >
              {t.label}
              <span
                className={cx(
                  "rounded-full px-2 py-0.5 text-xs tabular-nums",
                  t.attention ? "bg-emerald-600 text-white" : tab === t.id ? "bg-teal-50 text-teal-800" : "bg-slate-100 text-slate-600",
                )}
              >
                {t.count}
              </span>
            </button>
          ))}
        </div>

        {tab === "ready" &&
          (ready.length === 0 ? (
            <EmptyState>No patients waiting. Patients appear here as soon as a nurse records their temperature.</EmptyState>
          ) : (
            <>
              <p className="pt-2 text-xs text-slate-500">Sorted with the sickest patients first (high fever, then prolonged fever).</p>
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
            </>
          ))}

        {tab === "discharge" && (
          <div className="space-y-6 pt-2">
            <section>
              <h3 className="text-sm font-semibold text-slate-900">Eligible - needs your confirmation ({eligible.length})</h3>
              {eligible.length === 0 ? (
                <div className="mt-2">
                  <EmptyState>No patients have completed 3 consecutive fever-free days yet.</EmptyState>
                </div>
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
            </section>
            <section>
              <h3 className="text-sm font-semibold text-slate-900">Confirmed - waiting for admin ({confirmed.length})</h3>
              {confirmed.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">Nothing waiting for admin.</p>
              ) : (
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
              )}
            </section>
          </div>
        )}

        {tab === "awaiting" && (
          <>
            <p className="pt-2 text-xs text-slate-500">Visits are disabled until a nurse records today&apos;s reading.</p>
            {waitingTemp.length === 0 ? (
              <div className="mt-2">
                <EmptyState>All temperatures recorded.</EmptyState>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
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
          </>
        )}

        {tab === "visited" &&
          (visited.length === 0 ? (
            <div className="mt-2">
              <EmptyState>No visits recorded yet today.</EmptyState>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {visited.map((p) => {
                const v = visitOn(state, p.id, state.today)!;
                return (
                  <Row key={p.id} p={p}>
                    <TempValue r={readingOn(state, p.id, state.today)} />
                    <span className="text-xs text-slate-500">
                      {staffName(state, v.doctorId)} · {v.time}
                    </span>
                  </Row>
                );
              })}
            </ul>
          ))}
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
