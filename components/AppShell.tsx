"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { FEVER_FREE_DAYS_TO_DISCHARGE, FEVER_THRESHOLD_C, TOTAL_BEDS } from "@/lib/config";
import { formatDate } from "@/lib/date";
import { useStore } from "@/lib/store";
import type { Role } from "@/lib/types";
import { ConfirmDialog } from "./forms";
import { WorkspaceProvider } from "./workspace";
import { cx } from "./ui";

const NAV: Record<Role, { href: string; label: string }[]> = {
  nurse: [
    { href: "/nurse", label: "Today's checklist" },
    { href: "/patients", label: "All patients" },
  ],
  doctor: [
    { href: "/doctor", label: "Rounds" },
    { href: "/dashboard", label: "Outcomes" },
    { href: "/patients", label: "All patients" },
  ],
  admin: [
    { href: "/admin", label: "Beds & discharges" },
    { href: "/dashboard", label: "Outcomes" },
    { href: "/patients", label: "All patients" },
  ],
};

export const HOME: Record<Role, string> = { nurse: "/nurse", doctor: "/doctor", admin: "/admin" };

const ROLE_LABEL: Record<Role, string> = { nurse: "Nurse", doctor: "Doctor", admin: "Admin staff" };

export function AppShell({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user, state, logout, advanceDay, resetDemo } = useStore();
  const router = useRouter();
  const path = usePathname();
  const [confirm, setConfirm] = useState<"day" | "reset" | null>(null);
  const allowed = !!user && roles.includes(user.role);

  useEffect(() => {
    if (!user) router.replace("/");
    else if (!roles.includes(user.role)) router.replace(HOME[user.role]);
  }, [user, roles, router]);

  if (!allowed || !user) return null;

  return (
    <WorkspaceProvider>
      <div className="min-h-screen bg-slate-50">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
            <Link href={HOME[user.role]} className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-sm font-bold text-white">CT</span>
              <span className="font-semibold text-slate-900">CareTrack</span>
            </Link>
            <nav className="flex flex-wrap gap-1">
              {NAV[user.role].map((n) => (
                <Link
                  key={n.href}
                  href={n.href}
                  className={cx(
                    "rounded-lg px-3 py-1.5 text-sm font-medium",
                    path === n.href ? "bg-teal-50 text-teal-800" : "text-slate-600 hover:bg-slate-100",
                  )}
                >
                  {n.label}
                </Link>
              ))}
            </nav>
            <div className="ml-auto flex items-center gap-3 text-sm">
              <div className="text-right leading-tight">
                <p className="font-medium text-slate-900">{user.name}</p>
                <p className="text-xs text-slate-500">
                  {ROLE_LABEL[user.role]} · {formatDate(state.today)}
                </p>
              </div>
              <button
                onClick={() => {
                  logout();
                  router.push("/");
                }}
                className="rounded-lg px-3 py-1.5 text-sm text-slate-600 ring-1 ring-slate-300 hover:bg-slate-50"
              >
                Switch user
              </button>
            </div>
          </div>
          <div className="border-t border-amber-200 bg-amber-50">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-1.5 text-xs text-amber-900">
              <span className="font-semibold">Demo tools:</span>
              <button onClick={() => setConfirm("day")} className="rounded px-2 py-0.5 font-medium underline-offset-2 hover:bg-amber-100 hover:underline">
                Advance to next day →
              </button>
              <button onClick={() => setConfirm("reset")} className="rounded px-2 py-0.5 font-medium underline-offset-2 hover:bg-amber-100 hover:underline">
                Reset demo data
              </button>
              <span className="ml-auto hidden text-amber-800/80 sm:inline">Data is stored in this browser only</span>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>

        <footer className="mx-auto max-w-6xl px-4 pb-8 text-xs text-slate-500">
          Rules in this prototype: fever = temperature ≥ {FEVER_THRESHOLD_C.toFixed(1)} °C · discharge after {FEVER_FREE_DAYS_TO_DISCHARGE} consecutive fever-free
          days with a reading on each day · {TOTAL_BEDS} single-patient rooms.
        </footer>
      </div>
      <ConfirmDialog
        open={confirm === "day"}
        title="Advance to next day?"
        confirmLabel="Go to next day"
        onClose={() => setConfirm(null)}
        onConfirm={advanceDay}
        body={<p>Simulates midnight: today&apos;s temperature checklist and doctor rounds start fresh. Use this to demo the 3-day discharge rule.</p>}
      />
      <ConfirmDialog
        open={confirm === "reset"}
        title="Reset demo data?"
        confirmLabel="Reset"
        danger
        onClose={() => setConfirm(null)}
        onConfirm={resetDemo}
        body={<p>All changes made in this browser will be lost and the sample data restored.</p>}
      />
    </WorkspaceProvider>
  );
}

export function Toasts() {
  const { toasts, dismissToast } = useStore();
  return (
    <div className="pointer-events-none fixed bottom-4 left-1/2 z-[60] flex w-full max-w-md -translate-x-1/2 flex-col gap-2 px-4" aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cx(
            "pointer-events-auto flex items-start gap-3 rounded-xl px-4 py-3 text-sm shadow-lg ring-1",
            t.kind === "success" && "bg-emerald-700 text-white ring-emerald-800",
            t.kind === "error" && "bg-red-700 text-white ring-red-800",
            t.kind === "info" && "bg-slate-900 text-white ring-slate-950",
          )}
        >
          <span aria-hidden className="font-bold">
            {t.kind === "success" ? "✓" : t.kind === "error" ? "!" : "i"}
          </span>
          <span className="flex-1">{t.message}</span>
          <button onClick={() => dismissToast(t.id)} aria-label="Dismiss" className="opacity-70 hover:opacity-100">
            ×
          </button>
        </div>
      ))}
    </div>
  );
}

export function PageTitle({ title, subtitle, action }: { title: string; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
