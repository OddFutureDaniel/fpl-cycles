"use client";

import { useState } from "react";
import { niceTicks, useWidth } from "./LineChart";

/** Vertical bars per gameweek with an optional reference line (e.g. actual season total). */
export function BarChart(props: {
  bars: { gw: number; value: number; highlight?: boolean }[];
  reference?: { value: number; label: string };
  format?: (v: number) => string;
  tooltip?: (gw: number, value: number) => string;
}) {
  const { bars, reference } = props;
  const [ref, width] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const fmt = props.format ?? String;

  const height = 260;
  const pad = { top: 16, right: 16, bottom: 28, left: 48 };
  const values = [...bars.map((b) => b.value), ...(reference ? [reference.value] : [])];
  // Start the axis near the data so small differences are visible
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 10;
  const minY = Math.max(0, Math.floor((lo - span * 0.5) / 10) * 10);
  const maxY = hi + span * 0.1;
  const iw = Math.max(width - pad.left - pad.right, 100);
  const ih = height - pad.top - pad.bottom;
  const slot = iw / bars.length;
  const bw = Math.max(4, Math.min(28, slot - 4));
  const y = (v: number) => pad.top + (1 - (v - minY) / (maxY - minY || 1)) * ih;

  return (
    <div ref={ref} className="relative">
      <svg width={width} height={height} role="img" aria-label="Bar chart by gameweek">
        {niceTicks(minY, maxY).map((t) => (
          <g key={t}>
            <line x1={pad.left} x2={pad.left + iw} y1={y(t)} y2={y(t)} stroke="var(--chart-grid)" />
            <text x={pad.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize={12} fill="var(--color-text-secondary)">
              {t}
            </text>
          </g>
        ))}
        {bars.map((b, i) => {
          const cx = pad.left + slot * i + slot / 2;
          const top = y(b.value);
          const r = Math.min(4, bw / 2);
          const h = Math.max(0, y(minY) - top);
          return (
            <g key={b.gw} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              {/* Rounded at the exposed top only */}
              <path
                d={`M${cx - bw / 2},${y(minY)} V${top + r} Q${cx - bw / 2},${top} ${cx - bw / 2 + r},${top} H${cx + bw / 2 - r} Q${cx + bw / 2},${top} ${cx + bw / 2},${top + r} V${y(minY)} Z`}
                fill={b.highlight ? "var(--color-gold)" : "var(--chart-3)"}
                opacity={hover === null || hover === i ? 1 : 0.55}
              />
              <rect x={cx - slot / 2} y={pad.top} width={slot} height={ih} fill="transparent" />
              {(bars.length - 1 - i) % Math.max(1, Math.ceil(bars.length / Math.max(2, Math.floor(iw / 32)))) === 0 && (
                <text x={cx} y={height - 8} textAnchor="middle" fontSize={12} fill="var(--color-text-secondary)">
                  {b.gw}
                </text>
              )}
            </g>
          );
        })}
        {reference && (
          <g>
            <line x1={pad.left} x2={pad.left + iw} y1={y(reference.value)} y2={y(reference.value)} stroke="var(--chart-1)" strokeWidth={2} strokeDasharray="6 5" />
            <text x={pad.left + iw} y={y(reference.value) - 6} textAnchor="end" fontSize={12} fontWeight={700} fill="var(--color-text-primary)">
              {reference.label}
            </text>
          </g>
        )}
      </svg>
      {hover !== null && (
        <div
          className="pointer-events-none absolute top-2 rounded-md bg-primary px-3 py-2 text-xs text-white shadow-md"
          style={hover > bars.length / 2 ? { right: width - (pad.left + slot * hover) + 8 } : { left: pad.left + slot * (hover + 1) + 8 }}
        >
          {props.tooltip ? props.tooltip(bars[hover].gw, bars[hover].value) : `GW${bars[hover].gw}: ${fmt(bars[hover].value)}`}
        </div>
      )}
    </div>
  );
}
