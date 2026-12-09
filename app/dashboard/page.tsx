"use client";

import { AppShell, PageTitle } from "@/components/AppShell";
import { OutcomeTrend } from "@/components/OutcomeTrend";
import { Banner, Card, ProgressBar, cx } from "@/components/ui";
import { MIN_SAMPLE_FOR_RATES, MORTALITY_BENCHMARK, RECOVERY_BENCHMARK, TOTAL_BEDS } from "@/lib/config";
import { computeStats, outcomesByDay } from "@/lib/logic";
import { useStore } from "@/lib/store";

const pct = (v: number | null) => (v === null ? "—" : `${(v * 100).toFixed(1)}%`);

/** Horizontal meter with a benchmark tick. Status is carried by icon + label as well as colour. */
function BenchmarkMeter({ label, value, benchmark, higherIsBetter }: { label: string; value: number | null; benchmark: number; higherIsBetter: boolean }) {
  const ok = value === null ? null : higherIsBetter ? value >= benchmark : value <= benchmark;
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <p className="text-sm font-medium text-slate-700">{label}</p>
        <p className="text-xs text-slate-500">benchmark {higherIsBetter ? "≥" : "≤"} {(benchmark * 100).toFixed(0)}%</p>
      </div>
      <p className="mt-1 text-4xl font-semibold tabular-nums text-slate-900">{pct(value)}</p>
      <div className="relative mt-3 h-3 rounded-full bg-slate-100">
        {value !== null && (
          <div
            className={cx("h-full rounded-full", ok ? "bg-emerald-500" : "bg-red-500")}
            style={{ width: `${Math.min(100, value * 100)}%` }}
          />
        )}
        <div className="absolute -top-1 h-5 w-0.5 bg-slate-800" style={{ left: `${benchmark * 100}%` }} aria-hidden />
      </div>
      <p className={cx("mt-2 text-sm font-medium", ok === null ? "text-slate-500" : ok ? "text-emerald-700" : "text-red-700")}>
        {ok === null ? "No closed cases yet" : ok ? "✓ Within benchmark" : "▲ Outside benchmark - review needed"}
      </p>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <Card>
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-3xl font-semibold tabular-nums text-slate-900">{value}</p>
      {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
    </Card>
  );
}

function Dashboard() {
  const { state } = useStore();
  const s = computeStats(state);
  const mortalityAlert = s.mortalityRate !== null && s.mortalityRate > MORTALITY_BENCHMARK;
  const lowSample = s.closed < MIN_SAMPLE_FOR_RATES;

  return (
    <>
      <PageTitle title="Outcomes & operations" subtitle="Treatment quality against the 85% recovery benchmark, plus today's operational status." />

      <div className="mb-5 space-y-3">
        {mortalityAlert && (
          <Banner tone="critical" title={`Mortality rate ${pct(s.mortalityRate)} is above the expected ${MORTALITY_BENCHMARK * 100}%`}>
            Review treatment protocols and recent cases with the medical team.
          </Banner>
        )}
        {lowSample && (
          <Banner tone="info" title="Small sample">
            Only {s.closed} closed cases so far - rates may swing a lot until at least {MIN_SAMPLE_FOR_RATES} cases are closed.
          </Banner>
        )}
      </div>

      <div className="mb-5 grid gap-4 md:grid-cols-2">
        <Card>
          <BenchmarkMeter label="Recovery rate" value={s.recoveryRate} benchmark={RECOVERY_BENCHMARK} higherIsBetter />
        </Card>
        <Card>
          <BenchmarkMeter label="Mortality rate" value={s.mortalityRate} benchmark={MORTALITY_BENCHMARK} higherIsBetter={false} />
        </Card>
      </div>

      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Closed cases</h2>
      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        <Stat label="Total closed" value={s.closed} sub="discharged + deceased" />
        <Stat label="Recovered & discharged" value={s.discharged} />
        <Stat label="Deceased" value={s.deceased} />
        <Stat label="Avg. stay (recovered)" value={s.avgStayDays === null ? "—" : `${s.avgStayDays.toFixed(1)} d`} sub="admission → discharge" />
      </div>

      <Card title="Outcomes per day · last 14 days" className="mb-6">
        <OutcomeTrend days={outcomesByDay(state, 14)} />
      </Card>

      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Today</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <p className="text-sm text-slate-500">Bed occupancy</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums">
            {s.active}
            <span className="text-lg text-slate-400"> / {TOTAL_BEDS}</span>
          </p>
          <div className="mt-3">
            <ProgressBar value={s.active} max={TOTAL_BEDS} />
          </div>
        </Card>
        <Card>
          <p className="text-sm text-slate-500">Temperatures recorded</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums">
            {s.tempsToday}
            <span className="text-lg text-slate-400"> / {s.active}</span>
          </p>
          <div className="mt-3">
            <ProgressBar value={s.tempsToday} max={s.active} />
          </div>
        </Card>
        <Card>
          <p className="text-sm text-slate-500">Doctor visits done</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums">
            {s.visitsToday}
            <span className="text-lg text-slate-400"> / {s.active}</span>
          </p>
          <div className="mt-3">
            <ProgressBar value={s.visitsToday} max={s.active} />
          </div>
        </Card>
        <Stat
          label="Discharge pipeline"
          value={s.awaitingConfirmation + s.awaitingAdmin}
          sub={`${s.awaitingConfirmation} need doctor · ${s.awaitingAdmin} need admin${s.dischargeOverdue ? ` · ${s.dischargeOverdue} late` : ""}`}
        />
      </div>
      <p className="mt-4 text-xs text-slate-500">
        Rates use closed cases only (patients still under treatment are excluded). {s.prolongedFever} current patient{s.prolongedFever === 1 ? " has" : "s have"}{" "}
        prolonged fever (5+ days).
      </p>
    </>
  );
}

export default function DashboardPage() {
  return (
    <AppShell roles={["doctor", "admin"]}>
      <Dashboard />
    </AppShell>
  );
}
