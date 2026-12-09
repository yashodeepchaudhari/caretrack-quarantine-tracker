"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { FEVER_FREE_DAYS_TO_DISCHARGE, FEVER_THRESHOLD_C, MORTALITY_BENCHMARK, TOTAL_BEDS } from "@/lib/config";
import { formatDate } from "@/lib/date";
import { activePatients, computeStats, readingOn, visitOn } from "@/lib/logic";
import { useStore } from "@/lib/store";
import type { AppState, Role } from "@/lib/types";
import { ConfirmDialog } from "./forms";
import { WorkspaceProvider } from "./workspace";
import { cx } from "./ui";

type NavItem = { href: string; label: string; short: string };

const NAV: Record<Role, NavItem[]> = {
  nurse: [
    { href: "/nurse", label: "Today's checklist", short: "Checklist" },
    { href: "/patients", label: "All patients", short: "Patients" },
  ],
  doctor: [
    { href: "/doctor", label: "Rounds", short: "Rounds" },
    { href: "/dashboard", label: "Outcomes", short: "Outcomes" },
    { href: "/patients", label: "All patients", short: "Patients" },
  ],
  admin: [
    { href: "/admin", label: "Beds & discharges", short: "Beds" },
    { href: "/dashboard", label: "Outcomes", short: "Outcomes" },
    { href: "/patients", label: "All patients", short: "Patients" },
  ],
};

export const HOME: Record<Role, string> = { nurse: "/nurse", doctor: "/doctor", admin: "/admin" };

const ROLE_LABEL: Record<Role, string> = { nurse: "Nurse", doctor: "Doctor", admin: "Admin staff" };

/** What needs attention on each page, shown as a count next to the menu item. */
function navBadge(href: string, state: AppState): { text: string; tone: "attention" | "alert" } | null {
  const s = computeStats(state);
  const pendingTemps = s.active - s.tempsToday;
  switch (href) {
    case "/nurse":
      return pendingTemps > 0 ? { text: String(pendingTemps), tone: "attention" } : null;
    case "/doctor": {
      const ready = activePatients(state).filter((p) => readingOn(state, p.id, state.today) && !visitOn(state, p.id, state.today)).length;
      const total = ready + s.awaitingConfirmation;
      return total > 0 ? { text: String(total), tone: "attention" } : null;
    }
    case "/admin":
      return s.awaitingAdmin > 0 ? { text: String(s.awaitingAdmin), tone: s.dischargeOverdue ? "alert" : "attention" } : null;
    case "/dashboard":
      return s.mortalityRate !== null && s.mortalityRate > MORTALITY_BENCHMARK ? { text: "!", tone: "alert" } : null;
    default:
      return null;
  }
}

function CountBadge({ badge, className }: { badge: ReturnType<typeof navBadge>; className?: string }) {
  if (!badge) return null;
  return (
    <span
      className={cx(
        "inline-flex min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold leading-5 tabular-nums",
        badge.tone === "alert" ? "bg-red-600 text-white" : "bg-amber-400 text-amber-950",
        className,
      )}
    >
      {badge.text}
    </span>
  );
}

function DemoMenu({ onAdvance, onReset }: { onAdvance: () => void; onReset: () => void }) {
  const { state } = useStore();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900 ring-1 ring-amber-200 hover:bg-amber-100"
      >
        Demo tools <span aria-hidden className="text-[10px]">▾</span>
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-40 mt-2 w-64 rounded-xl bg-white p-1.5 text-sm shadow-lg ring-1 ring-slate-200">
          <p className="px-3 pb-1 pt-2 text-xs text-slate-500">
            Simulated date: <b className="text-slate-700">{formatDate(state.today)}</b>
          </p>
          <button
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onAdvance();
            }}
            className="block w-full rounded-lg px-3 py-2 text-left font-medium text-slate-800 hover:bg-slate-100"
          >
            Advance to next day →
            <span className="block text-xs font-normal text-slate-500">Start the next day&apos;s rounds</span>
          </button>
          <button
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onReset();
            }}
            className="block w-full rounded-lg px-3 py-2 text-left font-medium text-slate-800 hover:bg-slate-100"
          >
            Reset demo data
            <span className="block text-xs font-normal text-slate-500">Restore the sample patients</span>
          </button>
          <p className="border-t border-slate-100 px-3 pb-1 pt-2 text-xs text-slate-400">Data is stored in this browser only.</p>
        </div>
      )}
    </div>
  );
}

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
  const nav = NAV[user.role];
  const switchUser = () => {
    logout();
    router.push("/");
  };

  return (
    <WorkspaceProvider>
      <div className="min-h-screen bg-slate-50 pb-20 sm:pb-0">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2.5 sm:gap-6 sm:py-3">
            <Link href={HOME[user.role]} className="flex shrink-0 items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-sm font-bold text-white">CT</span>
              <span className="hidden font-semibold text-slate-900 sm:inline">CareTrack</span>
            </Link>

            <nav className="hidden gap-1 sm:flex">
              {nav.map((n) => (
                <Link
                  key={n.href}
                  href={n.href}
                  className={cx(
                    "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium",
                    path === n.href ? "bg-teal-50 text-teal-800" : "text-slate-600 hover:bg-slate-100",
                  )}
                >
                  {n.label}
                  <CountBadge badge={navBadge(n.href, state)} />
                </Link>
              ))}
            </nav>

            <div className="ml-auto flex min-w-0 items-center gap-2 text-sm sm:gap-3">
              <DemoMenu onAdvance={() => setConfirm("day")} onReset={() => setConfirm("reset")} />
              <div className="min-w-0 text-right leading-tight">
                <p className="truncate font-medium text-slate-900">{user.name.replace(" (Admin)", "")}</p>
                <p className="truncate text-xs text-slate-500">
                  {ROLE_LABEL[user.role]} · {formatDate(state.today)}
                </p>
              </div>
              <button
                onClick={switchUser}
                title="Switch user"
                className="shrink-0 rounded-lg px-2.5 py-1.5 text-sm text-slate-600 ring-1 ring-slate-300 hover:bg-slate-50 sm:px-3"
              >
                <span className="hidden sm:inline">Switch user</span>
                <span className="sm:hidden" aria-label="Switch user">
                  ⇄
                </span>
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-5 sm:py-6">{children}</main>

        <footer className="mx-auto max-w-6xl px-4 pb-8 text-xs text-slate-500">
          Rules in this prototype: fever = temperature ≥ {FEVER_THRESHOLD_C.toFixed(1)} °C · discharge after {FEVER_FREE_DAYS_TO_DISCHARGE} consecutive fever-free
          days with a reading on each day · {TOTAL_BEDS} single-patient rooms.
        </footer>

        {/* Bottom navigation on phones */}
        <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-slate-200 bg-white/95 backdrop-blur sm:hidden" aria-label="Main">
          {nav.map((n) => {
            const active = path === n.href;
            return (
              <Link
                key={n.href}
                href={n.href}
                className={cx("flex flex-1 flex-col items-center gap-0.5 py-2.5 text-xs font-medium", active ? "text-teal-800" : "text-slate-500")}
              >
                <span className={cx("h-1 w-8 rounded-full", active ? "bg-teal-700" : "bg-transparent")} aria-hidden />
                <span className="flex items-center gap-1">
                  {n.short}
                  <CountBadge badge={navBadge(n.href, state)} />
                </span>
              </Link>
            );
          })}
        </nav>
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
    <div className="pointer-events-none fixed bottom-20 left-1/2 z-[60] flex w-full max-w-md -translate-x-1/2 flex-col gap-2 px-4 sm:bottom-4" aria-live="polite">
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
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
