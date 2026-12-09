"use client";

import { useEffect, useRef, useState } from "react";
import { formatShortDate } from "@/lib/date";
import { cx } from "./ui";

type Day = { date: string; recovered: number; deceased: number };

// Categorical slots 1 and 2 of the validated palette (fixed order). Orange is < 3:1 on white,
// so the chart always ships with a legend, hover values and a table view.
const SERIES = [
  { key: "recovered", label: "Recovered & discharged", color: "#257de0" },
  { key: "deceased", label: "Deceased", color: "#f47230" },
] as const;

const H = 220;
const PAD = { l: 28, r: 8, t: 12, b: 26 };
const GAP = 2; // surface gap between stacked segments

/** Path for a bar segment; only the top end is rounded, the baseline end stays square. */
function segment(x: number, y: number, w: number, h: number, roundTop: boolean) {
  const r = roundTop ? Math.min(4, h, w / 2) : 0;
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`;
}

export function OutcomeTrend({ days }: { days: Day[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const [view, setView] = useState<"chart" | "table">("chart");
  // Draw at the real pixel width so text and bars keep their size on any screen.
  const boxRef = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [view]);
  const totals = { recovered: days.reduce((a, d) => a + d.recovered, 0), deceased: days.reduce((a, d) => a + d.deceased, 0) };
  const max = Math.max(3, ...days.map((d) => d.recovered + d.deceased));
  const step = max > 6 ? 2 : 1;
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);
  const iw = W - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const slot = iw / days.length;
  const bw = Math.min(28, slot * 0.6);
  const y = (v: number) => PAD.t + ih - (v / top) * ih;
  const h = hover !== null ? days[hover] : null;
  const labelEvery = W < 480 ? 4 : 2;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-4 text-xs text-slate-700">
          {SERIES.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} aria-hidden />
              {s.label} <b className="tabular-nums">{totals[s.key]}</b>
            </span>
          ))}
        </div>
        <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs">
          {(["chart", "table"] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={cx("rounded-md px-2.5 py-1 font-medium capitalize", view === v ? "bg-white text-slate-900 shadow-sm" : "text-slate-600")}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      {view === "chart" ? (
        <div className="relative" ref={boxRef}>
          <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block" role="img" aria-label="Recovered and deceased patients per day, last 14 days" onMouseLeave={() => setHover(null)}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#c2c2c2" : "#e7e7e7"} strokeWidth={1} />
                <text x={PAD.l - 6} y={y(t) + 4} textAnchor="end" fontSize={11} fill="#666666">
                  {t}
                </text>
              </g>
            ))}
            {days.map((d, i) => {
              const cx0 = PAD.l + slot * i + slot / 2;
              const x = cx0 - bw / 2;
              const recH = (d.recovered / top) * ih;
              const decH = (d.deceased / top) * ih;
              const base = y(0);
              return (
                <g key={d.date} opacity={hover === null || hover === i ? 1 : 0.45}>
                  {d.recovered > 0 && <path d={segment(x, base - recH, bw, recH, d.deceased === 0)} fill={SERIES[0].color} />}
                  {d.deceased > 0 && (
                    // Stacked on top of the recovered segment, with a 2px surface gap between them.
                    <path d={segment(x, base - recH - decH, bw, decH - (d.recovered ? GAP : 0), true)} fill={SERIES[1].color} />
                  )}
                  {((days.length - 1 - i) % labelEvery === 0) && (
                    <text x={cx0} y={H - 8} textAnchor="middle" fontSize={11} fill="#666666">
                      {i === days.length - 1 ? "Today" : formatShortDate(d.date)}
                    </text>
                  )}
                  <rect x={PAD.l + slot * i} y={PAD.t} width={slot} height={ih} fill="transparent" onMouseEnter={() => setHover(i)} />
                </g>
              );
            })}
          </svg>
          {h && hover !== null && (
            <div
              className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs text-white shadow-lg"
              style={{ left: `${((PAD.l + slot * hover + slot / 2) / W) * 100}%` }}
            >
              <p className="font-semibold">{formatShortDate(h.date)}</p>
              {SERIES.map((s) => (
                <p key={s.key} className="flex items-center gap-1.5 whitespace-nowrap">
                  <span className="h-2 w-2 rounded-sm" style={{ background: s.color }} aria-hidden />
                  {s.label}: <b className="tabular-nums">{h[s.key]}</b>
                </p>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="max-h-64 overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-white text-left text-xs text-slate-500">
              <tr className="border-b border-slate-200">
                <th className="py-1.5 font-medium">Date</th>
                <th className="py-1.5 text-right font-medium">Recovered</th>
                <th className="py-1.5 text-right font-medium">Deceased</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {days
                .slice()
                .reverse()
                .map((d) => (
                  <tr key={d.date}>
                    <td className="py-1.5 text-slate-700">{formatShortDate(d.date)}</td>
                    <td className="py-1.5 text-right tabular-nums">{d.recovered}</td>
                    <td className="py-1.5 text-right tabular-nums">{d.deceased}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
