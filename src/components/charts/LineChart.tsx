"use client";

import { useEffect, useId, useRef, useState } from "react";

export function niceTicks(min: number, max: number, count = 5) {
  const span = max - min || 1;
  const step = 10 ** Math.floor(Math.log10(span / count));
  const nice = [1, 2, 5, 10].map((m) => m * step).find((s) => span / s <= count) ?? step * 10;
  const ticks = [];
  for (let v = Math.ceil(min / nice) * nice; v <= max; v += nice) ticks.push(Math.round(v));
  return ticks;
}

export function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(700);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

export function LineChart(props: {
  gws: number[];
  /** A series with a colour is highlighted and labelled; without one it's a grey context line */
  series: { id: number | string; name: string; values: number[]; color?: string; dashed?: boolean }[];
  invert?: boolean;
  integerTicks?: boolean;
  minY?: number;
  maxY?: number;
  unit: string;
  /** Emphasise the zero line (for "vs average" and "gap" views) */
  zeroLine?: boolean;
  /** Scale the axis to the highlighted lines only; grey context lines are clipped at the edges */
  fitSelected?: boolean;
}) {
  const { gws, series, invert, unit } = props;
  const [ref, width] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const clipId = useId();

  // On phones the end-of-line name labels go; the colour key above the chart does that job
  const narrow = width < 560;
  const height = narrow ? 260 : 320;
  const pad = { top: 12, right: narrow ? 12 : 96, bottom: 28, left: 44 };
  const scaled = props.fitSelected && series.some((s) => s.color) ? series.filter((s) => s.color) : series;
  const all = [...scaled.flatMap((s) => s.values), ...(props.zeroLine ? [0] : [])];
  const minY = props.minY ?? Math.min(...all);
  const maxY = props.maxY ?? Math.max(...all);
  const ticks = props.integerTicks
    ? Array.from({ length: maxY - minY + 1 }, (_, i) => minY + i).filter((v, _, a) => a.length <= 12 || v === 1 || v % 2 === 0)
    : niceTicks(minY, maxY);

  const iw = Math.max(width - pad.left - pad.right, 100);
  const ih = height - pad.top - pad.bottom;
  const x = (i: number) => pad.left + (gws.length === 1 ? iw / 2 : (i / (gws.length - 1)) * iw);
  const y = (v: number) => {
    const t = (v - minY) / (maxY - minY || 1);
    return pad.top + (invert ? t : 1 - t) * ih;
  };
  // Thin the gameweek labels to fit: roughly one per 36px, always keeping the latest week
  const tickStep = Math.max(1, Math.ceil(gws.length / Math.max(2, Math.floor(iw / 36))));
  const path = (vals: number[]) => vals.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");

  const selected = series.filter((s) => s.color);
  const rest = series.filter((s) => !s.color);
  const last = gws.length - 1;

  // Direct labels at the line ends, nudged apart so they don't overlap
  const labels = selected
    .map((s) => ({ s, y: y(s.values[last]) }))
    .sort((a, b) => a.y - b.y)
    .reduce<{ s: (typeof selected)[number]; y: number }[]>((acc, l) => {
      const prev = acc.at(-1);
      acc.push({ ...l, y: prev && l.y - prev.y < 14 ? prev.y + 14 : l.y });
      return acc;
    }, []);

  const onMove = (e: React.MouseEvent<SVGRectElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - box.left) / box.width) * last);
    setHover(Math.max(0, Math.min(last, i)));
  };

  const tip =
    hover === null
      ? null
      : [...selected].sort((a, b) => (invert ? a.values[hover] - b.values[hover] : b.values[hover] - a.values[hover]));

  return (
    <div ref={ref} className="relative">
      <svg width={width} height={height} role="img" aria-label="Line chart by gameweek">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.left} x2={pad.left + iw} y1={y(t)} y2={y(t)} stroke="var(--chart-grid)" strokeWidth={1} />
            <text x={pad.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize={12} fill="var(--color-text-secondary)">
              {t}
            </text>
          </g>
        ))}
        {props.zeroLine && minY < 0 && maxY > 0 && (
          <line x1={pad.left} x2={pad.left + iw} y1={y(0)} y2={y(0)} stroke="var(--color-text-muted)" strokeWidth={1.5} />
        )}
        {gws.map((g, i) =>
          (last - i) % tickStep === 0 ? (
            <text key={g} x={x(i)} y={height - 8} textAnchor="middle" fontSize={12} fill="var(--color-text-secondary)">
              {g}
            </text>
          ) : null,
        )}
        <clipPath id={clipId}>
          <rect x={0} y={pad.top - 4} width={width} height={ih + 8} />
        </clipPath>
        <g clipPath={`url(#${clipId})`}>
          {rest.map((s) => (
            <path key={s.id} d={path(s.values)} fill="none" stroke="var(--color-border-default)" strokeWidth={1.5} />
          ))}
        </g>
        {selected.map((s) => (
          <g key={s.id}>
            <path d={path(s.values)} fill="none" stroke={s.color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.dashed ? "6 5" : undefined} />
            <circle cx={x(last)} cy={y(s.values[last])} r={4} fill={s.color} stroke="var(--color-surface)" strokeWidth={2} />
          </g>
        ))}
        {!narrow && labels.map(({ s, y: ly }) => (
          <text key={s.id} x={x(last) + 10} y={ly} dy="0.32em" fontSize={12} fontWeight={700} fill="var(--color-text-primary)">
            {s.name}
          </text>
        ))}
        {hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={pad.top} y2={pad.top + ih} stroke="var(--color-primary)" strokeOpacity={0.25} />
            {selected.map((s) => (
              <circle key={s.id} cx={x(hover)} cy={y(s.values[hover])} r={4} fill={s.color} stroke="var(--color-surface)" strokeWidth={2} />
            ))}
          </g>
        )}
        <rect
          x={pad.left}
          y={pad.top}
          width={iw}
          height={ih}
          fill="transparent"
          onMouseMove={onMove}
          onMouseLeave={() => setHover(null)}
        />
      </svg>
      {tip && hover !== null && tip.length > 0 && (
        <div
          className="pointer-events-none absolute top-2 rounded-md bg-primary px-3 py-2 text-xs text-white shadow-md"
          style={x(hover) > width / 2 ? { right: width - x(hover) + 12 } : { left: x(hover) + 12 }}
        >
          <div className="mb-1 font-bold">GW{gws[hover]}</div>
          {tip.map((s) => (
            <div key={s.id} className="flex items-center gap-2">
              <span className="size-2 rounded-full ring-1 ring-white/60" style={{ background: s.color }} />
              <span className="flex-1">{s.name}</span>
              <span className="font-bold">
                {invert ? ordinal(s.values[hover]) : `${s.values[hover]}${unit}`}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ordinal(n: number) {
  if (n % 100 >= 11 && n % 100 <= 13) return `${n}th`;
  return n + ({ 1: "st", 2: "nd", 3: "rd" }[n % 10] ?? "th");
}

