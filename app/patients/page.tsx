"use client";

import { useState } from "react";
import { AppShell, PageTitle } from "@/components/AppShell";
import { Card, EmptyState, cx, inputClass } from "@/components/ui";
import { PatientStatusBadge, TempValue, useWorkspace } from "@/components/workspace";
import { formatShortDate } from "@/lib/date";
import { lengthOfStay, readingOn } from "@/lib/logic";
import { useStore } from "@/lib/store";
import type { PatientStatus } from "@/lib/types";

function PatientList() {
  const { state } = useStore();
  const ws = useWorkspace();
  const [status, setStatus] = useState<PatientStatus>("admitted");
  const [q, setQ] = useState("");
  const count = (s: PatientStatus) => state.patients.filter((p) => p.status === s).length;

  const list = state.patients
    .filter((p) => p.status === status)
    .filter((p) => {
      const s = q.trim().toLowerCase();
      return !s || p.name.toLowerCase().includes(s) || String(p.room) === s;
    })
    .sort((a, b) => (status === "admitted" ? a.room - b.room : (b.closedOn ?? "").localeCompare(a.closedOn ?? "")));

  return (
    <>
      <PageTitle title="All patients" subtitle="Search current and past patients. Closed records are read-only." />
      <Card>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="flex rounded-lg bg-slate-100 p-1 text-sm">
            {(
              [
                ["admitted", "Admitted"],
                ["discharged", "Discharged"],
                ["deceased", "Deceased"],
              ] as [PatientStatus, string][]
            ).map(([s, label]) => (
              <button
                key={s}
                onClick={() => setStatus(s)}
                className={cx("rounded-md px-3 py-1.5 font-medium", status === s ? "bg-white text-slate-900 shadow-sm" : "text-slate-600")}
              >
                {label} ({count(s)})
              </button>
            ))}
          </div>
          <input className={inputClass + " max-w-xs"} placeholder="Search name or room no." value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {list.length === 0 ? (
          <EmptyState>No patients match.</EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-slate-500">
                <tr className="border-b border-slate-200">
                  <th className="py-2 pr-3 font-medium">Room</th>
                  <th className="py-2 pr-3 font-medium">Name</th>
                  <th className="py-2 pr-3 font-medium">Age</th>
                  <th className="py-2 pr-3 font-medium">Admitted</th>
                  <th className="py-2 pr-3 font-medium">{status === "admitted" ? "Today's temp" : "Closed"}</th>
                  <th className="py-2 pr-3 font-medium">Stay</th>
                  <th className="py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.map((p) => (
                  <tr key={p.id} onClick={() => ws.openPatient(p.id)} className="cursor-pointer hover:bg-slate-50">
                    <td className="py-2 pr-3 font-semibold tabular-nums">{p.room}</td>
                    <td className="py-2 pr-3 font-medium text-slate-900">{p.name}</td>
                    <td className="py-2 pr-3 text-slate-600">
                      {p.age} · {p.gender}
                    </td>
                    <td className="py-2 pr-3 text-slate-600">{formatShortDate(p.admittedOn)}</td>
                    <td className="py-2 pr-3">
                      {status === "admitted" ? <TempValue r={readingOn(state, p.id, state.today)} /> : p.closedOn && formatShortDate(p.closedOn)}
                    </td>
                    <td className="py-2 pr-3 tabular-nums text-slate-600">{lengthOfStay(state, p)} d</td>
                    <td className="py-2">
                      <PatientStatusBadge state={state} patient={p} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}

export default function PatientsPage() {
  return (
    <AppShell roles={["nurse", "doctor", "admin"]}>
      <PatientList />
    </AppShell>
  );
}
