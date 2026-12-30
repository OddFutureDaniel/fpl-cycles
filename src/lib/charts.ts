import type { Manager } from "./types";

export interface ChartSeries {
  entry: number;
  name: string;
  weekly: (number | null)[];
  total: number[];
  gap: number[];
  vsAvg: number[];
  position: number[];
}

/**
 * Per manager, per gameweek: net score, season total, gap to the leader, total vs the
 * league average and league position.
 *
 * The average is built week by week from the managers who actually played that week,
 * then added up, so a late joiner's missing weeks never drag everyone else's baseline down.
 */
export function chartSeries(managers: Manager[], gws: number[]): ChartSeries[] {
  const totals = managers.map((m) => {
    let run = 0;
    return gws.map((g) => (run += m.scores[g]?.net ?? 0));
  });
  const leaders = gws.map((_, i) => Math.max(...totals.map((t) => t[i])));

  let avgRun = 0;
  const averages = gws.map((g) => {
    const played = managers.flatMap((m) => (m.scores[g] ? [m.scores[g].net] : []));
    return (avgRun += played.length ? played.reduce((a, b) => a + b, 0) / played.length : 0);
  });

  return managers.map((m, mi) => ({
    entry: m.entry,
    name: m.name,
    weekly: gws.map((g) => m.scores[g]?.net ?? null),
    total: totals[mi],
    gap: totals[mi].map((t, i) => t - leaders[i]),
    vsAvg: totals[mi].map((t, i) => Math.round(t - averages[i])),
    position: totals[mi].map((t, i) => 1 + totals.filter((o) => o[i] > t).length),
  }));
}
