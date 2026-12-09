"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { addDays, nowTime } from "./date";
import * as logic from "./logic";
import { createSeedState } from "./seed";
import type { AppState, Result, Staff } from "./types";

const STATE_KEY = "qc-state-v1";
const SESSION_KEY = "qc-session-v1";

export type Toast = { id: number; kind: "success" | "error" | "info"; message: string };

interface Store {
  state: AppState;
  user: Staff | null;
  login: (staffId: string) => void;
  logout: () => void;
  recordTemperature: (patientId: string, raw: string) => Result;
  correctTemperature: (readingId: string, raw: string, reason: string) => Result;
  recordVisit: (patientId: string, notes: string, treatment: string) => Result;
  confirmDischarge: (patientId: string) => Result;
  completeDischarge: (patientId: string) => Result;
  recordDeath: (patientId: string) => Result;
  admitPatient: (input: logic.AdmitInput) => Result;
  advanceDay: () => void;
  resetDemo: () => void;
  toasts: Toast[];
  notify: (kind: Toast["kind"], message: string) => void;
  dismissToast: (id: number) => void;
}

const Ctx = createContext<Store | null>(null);

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed?.version === 1 && Array.isArray(parsed.patients)) return parsed;
    }
  } catch {
    // corrupt storage - fall through to a fresh seed
  }
  return createSeedState();
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  // Load from localStorage after mount (avoids server/client hydration mismatch).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from browser storage
    setState(loadState());
    setUserId(localStorage.getItem(SESSION_KEY));
  }, []);

  useEffect(() => {
    if (state) localStorage.setItem(STATE_KEY, JSON.stringify(state));
  }, [state]);

  const notify = useCallback((kind: Toast["kind"], message: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, kind, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);
  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const store = useMemo<Store | null>(() => {
    if (!state) return null;
    const user = state.staff.find((s) => s.id === userId) ?? null;

    /** Runs a pure transition; commits the new state on success and reports errors as toasts. */
    const run = (fn: (s: AppState, actor: string, time: string) => ReturnType<typeof logic.recordVisit>, success: string): Result => {
      if (!user) return { ok: false, error: "Please choose a user first." };
      const res = fn(state, user.id, nowTime());
      if (!res.ok) {
        notify("error", res.error);
        return res;
      }
      setState(res.state);
      notify("success", success);
      return { ok: true };
    };

    return {
      state,
      user,
      login: (staffId) => {
        localStorage.setItem(SESSION_KEY, staffId);
        setUserId(staffId);
      },
      logout: () => {
        localStorage.removeItem(SESSION_KEY);
        setUserId(null);
      },
      recordTemperature: (pid, raw) => run((s, a, t) => logic.recordTemperature(s, a, pid, raw, t), "Temperature recorded"),
      correctTemperature: (rid, raw, reason) =>
        run((s, a, t) => logic.correctTemperature(s, a, rid, raw, reason, t), "Reading corrected"),
      recordVisit: (pid, notes, tr) => run((s, a, t) => logic.recordVisit(s, a, pid, notes, tr, t), "Visit recorded"),
      confirmDischarge: (pid) =>
        run((s, a, t) => logic.confirmDischarge(s, a, pid, t), "Discharge confirmed - admin has been notified"),
      completeDischarge: (pid) => run((s, a, t) => logic.completeDischarge(s, a, pid, t), "Patient discharged - bed is free"),
      recordDeath: (pid) => run((s, a, t) => logic.recordDeath(s, a, pid, t), "Death recorded"),
      admitPatient: (input) => run((s, a, t) => logic.admitPatient(s, a, input, t), `Patient admitted to room ${input.room}`),
      advanceDay: () => {
        setState({ ...state, today: addDays(state.today, 1) });
        notify("info", "Moved to the next day. Today's checklists have reset.");
      },
      resetDemo: () => {
        setState(createSeedState());
        notify("info", "Demo data reset");
      },
      toasts,
      notify,
      dismissToast,
    };
  }, [state, userId, toasts, notify, dismissToast]);

  if (!store) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-500">
        <span className="animate-pulse">Loading CareTrack…</span>
      </div>
    );
  }
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be used inside StoreProvider");
  return s;
}
