"use client";

import { useEffect, useMemo, useState } from "react";
import { useMe } from "@/components/me";
import type { Manager } from "@/lib/types";
import { h2, Segmented } from "../ui";
import { LineChart } from "./LineChart";

// Design-system chart palette (--chart-1…6); the 6th reuses the neutral grey, as agreed.
// Slots stick to a manager while selected, so colour follows the person, not their rank.
const SERIES = [1, 2, 3, 4, 5, 6].map((n) => `var(--chart-${n})`);
const MAX_SELECTED = SERIES.length;

type Mode = "vsAvg" | "gap" | "weekly" | "position";
const MODES: { id: Mode; label: string; blurb: string }[] = [
  // Raw season totals bunch together as the season goes on; distance from the average keeps them apart
  { id: "vsAvg", label: "Vs average", blurb: "Season total compared with the league average after each gameweek" },
  { id: "gap", label: "Gap to leader", blurb: "Points behind whoever was top after each gameweek" },
  { id: "weekly", label: "Weekly scores", blurb: "Net points each gameweek; darker is higher" },
  { id: "position", label: "Position", blurb: "League position after each gameweek" },
];
const RECENT = 6;

export function Charts({ managers, lastGw }: { managers: Manager[]; lastGw: number }) {
  const gws = useMemo(() => Array.from({ length: lastGw }, (_, i) => i + 1), [lastGw]);

  // Per manager: weekly net, cumulative total, gap to leader, league position
  const series = useMemo(() => {
    const totals = managers.map((m) => {
      let run = 0;
      return gws.map((g) => (run += m.scores[g]?.net ?? 0));
    });
    const leaders = gws.map((_, i) => Math.max(...totals.map((t) => t[i])));
    const averages = gws.map((_, i) => totals.reduce((sum, t) => sum + t[i], 0) / (totals.length || 1));
    return managers.map((m, mi) => ({
      entry: m.entry,
      name: m.name,
      weekly: gws.map((g) => m.scores[g]?.net ?? null),
      total: totals[mi],
      gap: totals[mi].map((t, i) => t - leaders[i]),
      vsAvg: totals[mi].map((t, i) => Math.round(t - averages[i])),
      position: totals[mi].map((t, i) => 1 + totals.filter((o) => o[i] > t).length),
    }));
  }, [managers, gws]);

  const byFinal = useMemo(() => [...series].sort((a, b) => b.total.at(-1)! - a.total.at(-1)!), [series]);

  const [mode, setMode] = useState<Mode>("vsAvg");
  // Long seasons get crowded: default to the last few weeks once there are enough of them
  const [range, setRange] = useState<"recent" | "season">(gws.length > RECENT + 2 ? "recent" : "season");
  const start = range === "season" ? 0 : Math.max(0, gws.length - RECENT);
  const shownGws = gws.slice(start);
  // entry -> colour slot; the top three start selected
  const [slots, setSlots] = useState<Map<number, number>>(() => new Map(byFinal.slice(0, 3).map((s, i) => [s.entry, i])));

  // Once we know who "me" is, open on me vs the leader (or me vs second if I'm top)
  const me = useMe();
  useEffect(() => {
    if (!me || !byFinal.some((s) => s.entry === me)) return;
    const rival = byFinal.find((s) => s.entry !== me)!;
    setSlots(new Map([[me, 0], [rival.entry, 1]]));
  }, [me, byFinal]);

  const toggle = (entry: number) =>
    setSlots((prev) => {
      const next = new Map(prev);
      if (next.has(entry)) next.delete(entry);
      else if (next.size < MAX_SELECTED) {
        const used = new Set(next.values());
        next.set(entry, SERIES.findIndex((_, i) => !used.has(i)));
      }
      return next;
    });

  if (!lastGw) return <p className="py-10 text-center text-secondary">Charts appear after the first gameweek.</p>;
  const current = MODES.find((m) => m.id === mode)!;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <h2 className={h2}>Charts</h2>
        <Segmented label="Chart" value={mode} onChange={setMode} options={MODES.map((m) => ({ value: m.id, label: m.label }))} />
        {gws.length > RECENT && (
          <Segmented
            size="sm"
            label="Range"
            value={range}
            onChange={setRange}
            options={[
              { value: "recent", label: `Last ${RECENT}` },
              { value: "season", label: "Season" },
            ]}
          />
        )}
      </div>

      {mode !== "weekly" && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-bold text-secondary">Compare (up to {MAX_SELECTED}):</span>
          {byFinal.map((s) => {
            const slot = slots.get(s.entry);
            const on = slot !== undefined;
            return (
              <button
                key={s.entry}
                onClick={() => toggle(s.entry)}
                aria-pressed={on}
                className={`flex min-h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-bold transition-colors duration-150 ${
                  on ? "border-primary bg-surface text-primary" : "border-line text-secondary hover:bg-surface-2 hover:text-primary"
                }`}
              >
                <span className="size-2 rounded-full" style={{ background: on ? SERIES[slot] : "var(--color-border-default)" }} />
                {s.name}
              </button>
            );
          })}
        </div>
      )}

      <section className="rounded-lg border border-line bg-surface p-4 sm:p-6">
        <p className="mb-4 text-sm text-secondary">{current.blurb}</p>
        {mode === "weekly" ? (
          <Heatmap rows={byFinal.map((r) => ({ ...r, weekly: r.weekly.slice(start) }))} gws={shownGws} />
        ) : (
          <LineChart
            gws={shownGws}
            zeroLine={mode === "vsAvg" || mode === "gap"}
            fitSelected={mode !== "position"}
            series={series.map((s) => ({
              id: s.entry,
              name: s.name,
              values: s[mode].slice(start),
              color: slots.has(s.entry) ? SERIES[slots.get(s.entry)!] : undefined,
            }))}
            invert={mode === "position"}
            integerTicks={mode === "position"}
            maxY={mode === "position" ? series.length : undefined}
            minY={mode === "position" ? 1 : undefined}
            unit={mode === "position" ? "" : " pts"}
          />
        )}
      </section>
    </div>
  );
}

function Heatmap({ rows, gws }: { rows: { entry: number; name: string; weekly: (number | null)[] }[]; gws: number[] }) {
  const vals = rows.flatMap((r) => r.weekly).filter((v): v is number => v !== null);
  const [min, max] = [Math.min(...vals), Math.max(...vals)];
  // Best score each week gets a ring, so streaks and one-off hauls stand out
  const best = gws.map((_, i) => Math.max(...rows.map((r) => r.weekly[i] ?? -Infinity)));

  return (
    <div className="overflow-x-auto">
      <table className="border-separate border-spacing-0.5 text-xs">
        <thead>
          <tr>
            <th className="sticky left-0 z-10 bg-surface" />
            {gws.map((g) => (
              <th key={g} className="w-10 pb-1 text-center font-bold text-secondary">
                {g}
              </th>
            ))}
            <th className="pb-1 pl-2 text-right font-bold text-secondary">Avg</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const played = r.weekly.filter((v): v is number => v !== null);
            return (
              <tr key={r.entry}>
                <th className="sticky left-0 z-10 bg-surface pr-3 text-left font-bold whitespace-nowrap">{r.name}</th>
                {r.weekly.map((v, i) => {
                  const t = v === null ? 0 : (v - min) / (max - min || 1);
                  return (
                    <td
                      key={i}
                      title={v === null ? `GW${gws[i]}: didn't play` : `${r.name}, GW${gws[i]}: ${v} pts`}
                      className={`h-9 w-10 rounded-sm text-center ${v === best[i] ? "ring-2 ring-gold ring-inset" : ""}`}
                      style={{
                        background: v === null ? "transparent" : `color-mix(in oklab, var(--color-primary) ${Math.round(6 + t * 84)}%, var(--color-surface))`,
                        color: t > 0.45 ? "var(--color-text-inverse)" : "var(--color-text-primary)",
                      }}
                    >
                      {v ?? "·"}
                    </td>
                  );
                })}
                <td className="pl-2 text-right font-bold">
                  {played.length ? (played.reduce((a, b) => a + b, 0) / played.length).toFixed(1) : "–"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-secondary">Gold outline: top score of the week.</p>
    </div>
  );
}
