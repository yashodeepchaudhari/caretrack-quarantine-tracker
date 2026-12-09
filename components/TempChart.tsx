"use client";

import { useState } from "react";
import { FEVER_THRESHOLD_C } from "@/lib/config";
import { formatShortDate } from "@/lib/date";
import type { TempReading } from "@/lib/types";

const W = 560;
const H = 200;
const PAD = { l: 40, r: 16, t: 14, b: 28 };

/** Single-series temperature line with the fever threshold as a reference line. */
export function TempChart({ readings }: { readings: TempReading[] }) {
  const [hover, setHover] = useState<number | null>(null);
  if (readings.length === 0) return <p className="py-6 text-center text-sm text-slate-500">No readings yet.</p>;

  const vals = readings.map((r) => r.valueC);
  const yMin = Math.min(36, Math.floor(Math.min(...vals) - 0.5));
  const yMax = Math.max(40, Math.ceil(Math.max(...vals) + 0.5));
  const iw = W - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const x = (i: number) => PAD.l + (readings.length === 1 ? iw / 2 : (i / (readings.length - 1)) * iw);
  const y = (v: number) => PAD.t + (1 - (v - yMin) / (yMax - yMin)) * ih;
  const ticks: number[] = [];
  for (let t = yMin; t <= yMax; t++) ticks.push(t);
  const path = readings.map((r, i) => `${i ? "L" : "M"}${x(i)},${y(r.valueC)}`).join(" ");
  const labelEvery = Math.ceil(readings.length / 7);
  const h = hover !== null ? readings[hover] : null;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Daily temperature chart" onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="#e7e7e7" strokeWidth={1} />
            <text x={PAD.l - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fill="#64748b">
              {t}°
            </text>
          </g>
        ))}
        <line x1={PAD.l} x2={W - PAD.r} y1={y(FEVER_THRESHOLD_C)} y2={y(FEVER_THRESHOLD_C)} stroke="#dc3c3d" strokeWidth={1.5} strokeDasharray="5 4" />
        <text x={W - PAD.r} y={y(FEVER_THRESHOLD_C) - 5} textAnchor="end" fontSize={11} fill="#b91c1c">
          Fever ≥ {FEVER_THRESHOLD_C.toFixed(1)} °C
        </text>
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={H - PAD.b} stroke="#c2c2c2" strokeWidth={1} />}
        <path d={path} fill="none" stroke="#0f766e" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {readings.map((r, i) => (
          <g key={r.id}>
            <circle
              cx={x(i)}
              cy={y(r.valueC)}
              r={hover === i ? 6 : 4.5}
              fill={r.valueC >= FEVER_THRESHOLD_C ? "#dc3c3d" : "#0f766e"}
              stroke="#fff"
              strokeWidth={2}
            />
            {i % labelEvery === 0 || i === readings.length - 1 ? (
              <text x={x(i)} y={H - 8} textAnchor="middle" fontSize={11} fill="#64748b">
                {formatShortDate(r.date)}
              </text>
            ) : null}
            {/* Larger invisible hit target than the mark */}
            <rect
              x={x(i) - iw / Math.max(readings.length, 2) / 2}
              y={PAD.t}
              width={iw / Math.max(readings.length, 2)}
              height={ih}
              fill="transparent"
              onMouseEnter={() => setHover(i)}
            />
          </g>
        ))}
      </svg>
      {h && hover !== null && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs text-white shadow-lg"
          style={{ left: `${(x(hover) / W) * 100}%`, top: 0 }}
        >
          <div className="font-semibold">
            {h.valueC.toFixed(1)} °C {h.valueC >= FEVER_THRESHOLD_C ? "· fever" : "· normal"}
          </div>
          <div className="text-slate-300">
            {formatShortDate(h.date)}, {h.time}
          </div>
        </div>
      )}
    </div>
  );
}
