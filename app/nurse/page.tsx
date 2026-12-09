"use client";

import { useState } from "react";
import { AppShell, PageTitle } from "@/components/AppShell";
import { Badge, Banner, Button, Card, EmptyState, ProgressBar, cx, inputClass } from "@/components/ui";
import { PatientStatusBadge, TempValue, useWorkspace } from "@/components/workspace";
import { TEMP_OVERDUE_HOUR } from "@/lib/config";
import { currentHour } from "@/lib/date";
import { activePatients, isFever, readingOn, staffName } from "@/lib/logic";
import { useStore } from "@/lib/store";

type Filter = "pending" | "done" | "all";

function NurseChecklist() {
  const { state } = useStore();
  const ws = useWorkspace();
  const [filter, setFilter] = useState<Filter>("pending");
  const [q, setQ] = useState("");

  const patients = activePatients(state);
  const done = patients.filter((p) => readingOn(state, p.id, state.today));
  const pending = patients.length - done.length;
  const overdue = currentHour() >= TEMP_OVERDUE_HOUR && pending > 0;

  const shown = patients
    .filter((p) => {
      const has = !!readingOn(state, p.id, state.today);
      if (filter === "pending" && has) return false;
      if (filter === "done" && !has) return false;
      const s = q.trim().toLowerCase();
      return !s || p.name.toLowerCase().includes(s) || String(p.room) === s;
    })
    .sort((a, b) => Number(!!readingOn(state, a.id, state.today)) - Number(!!readingOn(state, b.id, state.today)) || a.room - b.room);

  return (
    <>
      <PageTitle title="Today's temperature checklist" subtitle="Every admitted patient needs exactly one reading per day. Pending patients are listed first." />

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <Card className="sm:col-span-2">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-sm text-slate-500">Recorded today</p>
              <p className="text-3xl font-semibold tabular-nums text-slate-900">
                {done.length}
                <span className="text-lg text-slate-400"> / {patients.length}</span>
              </p>
            </div>
            <p className="text-sm text-slate-600">{pending} pending</p>
          </div>
          <div className="mt-3">
            <ProgressBar value={done.length} max={patients.length} tone={pending === 0 ? "good" : "info"} />
          </div>
        </Card>
        <Card>
          <p className="text-sm text-slate-500">Fever today</p>
          <p className="text-3xl font-semibold tabular-nums text-slate-900">{done.filter((p) => isFever(readingOn(state, p.id, state.today)!.valueC)).length}</p>
          <p className="text-xs text-slate-500">of {done.length} recorded</p>
        </Card>
      </div>

      {overdue && (
        <div className="mb-4">
          <Banner tone="warning" title={`${pending} patient${pending === 1 ? "" : "s"} still without a temperature today`}>
            It is past {TEMP_OVERDUE_HOUR}:00 - please complete these so doctors can finish rounds.
          </Banner>
        </div>
      )}
      {pending === 0 && (
        <div className="mb-4">
          <Banner tone="good" title="All temperatures recorded for today">Doctors can now complete their rounds.</Banner>
        </div>
      )}

      <Card>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="flex rounded-lg bg-slate-100 p-1 text-sm">
            {(
              [
                ["pending", `Pending (${pending})`],
                ["done", `Done (${done.length})`],
                ["all", `All (${patients.length})`],
              ] as [Filter, string][]
            ).map(([f, label]) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={cx("rounded-md px-3 py-1.5 font-medium", filter === f ? "bg-white text-slate-900 shadow-sm" : "text-slate-600")}
              >
                {label}
              </button>
            ))}
          </div>
          <input className={inputClass + " max-w-xs"} placeholder="Search name or room no." value={q} onChange={(e) => setQ(e.target.value)} />
        </div>

        {shown.length === 0 ? (
          <EmptyState>{filter === "pending" ? "Nothing pending - all temperatures are recorded." : "No patients match."}</EmptyState>
        ) : (
          <ul className="divide-y divide-slate-100">
            {shown.map((p) => {
              const r = readingOn(state, p.id, state.today);
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-3 py-3">
                  <span className="flex h-10 w-12 shrink-0 flex-col items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-500">
                    Room<b className="text-sm text-slate-900">{p.room}</b>
                  </span>
                  <button onClick={() => ws.openPatient(p.id)} className="min-w-0 flex-1 text-left">
                    <p className="truncate font-medium text-slate-900 hover:underline">{p.name}</p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2">
                      <PatientStatusBadge state={state} patient={p} />
                    </div>
                  </button>
                  {r ? (
                    <div className="ml-auto flex items-center gap-3">
                      <div className="text-right">
                        <TempValue r={r} />
                        <p className="text-xs text-slate-500">
                          {staffName(state, r.nurseId).replace("Nurse ", "")} · {r.time}
                        </p>
                      </div>
                      <span className="hidden sm:inline-flex"><Badge tone="good">Done</Badge></span>
                      <Button size="sm" variant="ghost" onClick={() => ws.correctTemp(r)}>
                        Correct
                      </Button>
                    </div>
                  ) : (
                    <div className="ml-auto flex items-center gap-3">
                      <span className="hidden sm:inline-flex"><Badge tone="warning">Pending</Badge></span>
                      <Button size="sm" onClick={() => ws.recordTemp(p)}>
                        Record temp
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}

export default function NursePage() {
  return (
    <AppShell roles={["nurse"]}>
      <NurseChecklist />
    </AppShell>
  );
}
