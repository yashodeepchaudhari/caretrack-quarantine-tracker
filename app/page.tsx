"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { HOME } from "@/components/AppShell";
import { computeStats } from "@/lib/logic";
import { formatDate } from "@/lib/date";
import { useStore } from "@/lib/store";
import type { Role } from "@/lib/types";
import { FEVER_FREE_DAYS_TO_DISCHARGE, FEVER_THRESHOLD_C, TOTAL_BEDS } from "@/lib/config";

const ROLES: { role: Role; title: string; desc: string; does: string[] }[] = [
  {
    role: "nurse",
    title: "Nurse",
    desc: "Daily temperature rounds",
    does: ["See who still needs a temperature today", "Record & correct readings", "View patient history"],
  },
  {
    role: "doctor",
    title: "Doctor",
    desc: "Rounds, treatment & discharge decisions",
    does: ["Visit patients whose temperature is done", "Record notes & treatment", "Confirm discharges, track outcomes"],
  },
  {
    role: "admin",
    title: "Admin staff",
    desc: "Beds, admissions & discharges",
    does: ["Admit patients into free rooms", "Complete doctor-approved discharges", "Monitor occupancy & outcomes"],
  },
];

export default function Home() {
  const { state, user, login } = useStore();
  const router = useRouter();
  const stats = computeStats(state);

  useEffect(() => {
    if (user) router.replace(HOME[user.role]);
  }, [user, router]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-teal-50 to-slate-50">
      <div className="mx-auto max-w-5xl px-4 py-10 sm:py-16">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 font-bold text-white">CT</span>
          <span className="text-lg font-semibold text-slate-900">CareTrack</span>
        </div>
        <h1 className="mt-6 max-w-2xl text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          Temperature tracking &amp; discharge management for the quarantine centre
        </h1>
        <p className="mt-3 max-w-2xl text-slate-600">
          Everyone sees, in real time, who has had their temperature taken, who is ready for the doctor, and who can go home - so no patient stays a day
          longer than needed.
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-xs text-slate-600">
          <span className="rounded-full bg-white px-3 py-1 ring-1 ring-slate-200">{formatDate(state.today)}</span>
          <span className="rounded-full bg-white px-3 py-1 ring-1 ring-slate-200">
            {stats.active}/{TOTAL_BEDS} beds occupied
          </span>
          <span className="rounded-full bg-white px-3 py-1 ring-1 ring-slate-200">
            {stats.tempsToday}/{stats.active} temperatures recorded today
          </span>
        </div>

        <h2 className="mt-10 text-sm font-semibold uppercase tracking-wide text-slate-500">Sign in as (demo)</h2>
        <div className="mt-3 grid gap-4 md:grid-cols-3">
          {ROLES.map((r) => (
            <div key={r.role} className="flex flex-col rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
              <h3 className="text-lg font-semibold text-slate-900">{r.title}</h3>
              <p className="text-sm text-slate-500">{r.desc}</p>
              <ul className="mt-3 flex-1 space-y-1 text-sm text-slate-700">
                {r.does.map((d) => (
                  <li key={d} className="flex gap-2">
                    <span className="text-teal-700">✓</span>
                    {d}
                  </li>
                ))}
              </ul>
              <div className="mt-4 space-y-2">
                {state.staff
                  .filter((s) => s.role === r.role)
                  .map((s) => (
                    <button
                      key={s.id}
                      onClick={() => login(s.id)}
                      className="flex w-full items-center justify-between rounded-lg bg-teal-700 px-3 py-2 text-left text-sm font-medium text-white hover:bg-teal-800"
                    >
                      Continue as {s.name.replace(" (Admin)", "")}
                      <span aria-hidden>→</span>
                    </button>
                  ))}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-10 rounded-2xl bg-white p-5 text-sm text-slate-600 ring-1 ring-slate-200">
          <p className="font-semibold text-slate-900">How to try the workflow</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>As a <b>Nurse</b>, record a temperature for a pending patient (try a patient marked &quot;Fever-free 2/3 days&quot; with a normal reading).</li>
            <li>As a <b>Doctor</b>, that patient now appears in &quot;Ready for visit&quot; and &quot;Eligible for discharge&quot; - record the visit and confirm discharge.</li>
            <li>As <b>Admin</b>, complete the discharge from the queue; the bed frees up and the outcome dashboard updates.</li>
            <li>Use <b>Demo tools → Advance to next day</b> (top right) to simulate the next day&apos;s rounds.</li>
          </ol>
          <p className="mt-3 text-xs text-slate-500">
            Assumptions: fever = ≥ {FEVER_THRESHOLD_C.toFixed(1)} °C; a patient is eligible for discharge after {FEVER_FREE_DAYS_TO_DISCHARGE} consecutive
            calendar days with a recorded, fever-free reading. Data is sample data stored only in your browser.
          </p>
        </div>
      </div>
    </div>
  );
}
