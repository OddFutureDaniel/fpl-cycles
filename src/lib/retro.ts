// Retrospective engine: replays squads against real player scores. Pure, so it runs in the browser
// (settings update instantly) and is easy to test.
import type { ActualGw, Pos, RetroData, RetroManager, SnapPick, Snapshot } from "./retro-types";

export interface SimSettings {
  from: number;
  to: number;
  /** fixed: the captain and vice as picked; optimised: best scorer each week (hindsight) */
  captain: "fixed" | "optimised";
  /** fixed: the XI as picked; optimised: best legal XI from the 15 each week (hindsight) */
  xi: "fixed" | "optimised";
  autoSubs: boolean;
  /** original: subs come off the bench in the order picked; best: highest scorer first (hindsight) */
  bench: "original" | "best";
  /** Apply the Triple Captain and Bench Boost the manager actually played in those weeks */
  chips: boolean;
  /** Count transfer hits in actual points (and in a frozen squad's starting week) */
  hits: boolean;
}

export const realisticDefaults = (from: number, to: number): SimSettings => ({
  from,
  to,
  captain: "fixed",
  xi: "fixed",
  autoSubs: true,
  bench: "original",
  chips: true,
  hits: true,
});

/** Realistic = only decisions the manager could have made at the time */
export const isRealistic = (s: SimSettings) => s.captain === "fixed" && s.xi === "fixed" && s.bench === "original";

export interface GwResult {
  gw: number;
  points: number;
  counted: number[];
  captain: number | null;
  /** Extra points the armband added */
  captainExtra: number;
  /** Extra points the best possible captain in the counted players would have added */
  bestCaptainExtra: number;
  bestCaptain: number | null;
  subs: { in: number; out: number }[];
}

type PtsFn = (el: number) => [number, number];

const posOf = (data: RetroData, el: number): Pos => data.players[el]?.pos ?? 3;

function validXi(ids: number[], data: RetroData) {
  const n = (p: Pos) => ids.filter((id) => posOf(data, id) === p).length;
  return n(1) === 1 && n(2) >= 3 && n(3) >= 2 && n(4) >= 1;
}

/**
 * Best legal XI by points. Taking the best keeper, then the best of each outfield
 * position's minimum (3 DEF, 2 MID, 1 FWD), then the best 4 of the rest is optimal:
 * a 2/5/5/3 squad can't break the upper limits.
 */
function bestXi(picks: SnapPick[], pts: PtsFn, data: RetroData) {
  const byPts = (a: number, b: number) => pts(b)[0] - pts(a)[0];
  const of = (p: Pos) => picks.map((x) => x.el).filter((el) => posOf(data, el) === p).sort(byPts);
  const chosen = [...of(1).slice(0, 1), ...of(2).slice(0, 3), ...of(3).slice(0, 2), ...of(4).slice(0, 1)];
  const rest = picks.map((x) => x.el).filter((el) => posOf(data, el) !== 1 && !chosen.includes(el)).sort(byPts);
  return [...chosen, ...rest.slice(0, 4)];
}

/** Score one squad for one gameweek under the given settings. */
export function scoreGw(snap: Pick<Snapshot, "picks" | "chip">, gw: number, data: RetroData, s: SimSettings, chip: string | null): GwResult {
  const table = data.points[gw] ?? {};
  const pts: PtsFn = (el) => table[el] ?? [0, 0];
  const sorted = [...snap.picks].sort((a, b) => a.pos - b.pos);
  const subs: { in: number; out: number }[] = [];
  const useChip = s.chips ? chip : null;

  let counted: number[];
  if (useChip === "bboost") {
    counted = sorted.map((p) => p.el);
  } else if (s.xi === "optimised") {
    counted = bestXi(sorted, pts, data);
  } else {
    counted = sorted.filter((p) => p.pos <= 11).map((p) => p.el);
    if (s.autoSubs) {
      let bench = sorted.filter((p) => p.pos > 11).map((p) => p.el);
      if (s.bench === "best") bench = [...bench].sort((a, b) => pts(b)[0] - pts(a)[0]);
      const used = new Set<number>();
      for (let i = 0; i < counted.length; i++) {
        const out = counted[i];
        if (pts(out)[1] > 0) continue;
        const keeper = posOf(data, out) === 1;
        const sub = bench.find(
          (b) => !used.has(b) && (posOf(data, b) === 1) === keeper && pts(b)[1] > 0 && validXi(counted.with(i, b), data),
        );
        if (sub === undefined) continue;
        counted[i] = sub;
        used.add(sub);
        subs.push({ in: sub, out });
      }
    }
  }

  const mult = useChip === "3xc" ? 3 : 2;
  const played = (el?: number) => el !== undefined && counted.includes(el) && pts(el)[1] > 0;
  const cap = sorted.find((p) => p.c)?.el;
  const vice = sorted.find((p) => p.vc)?.el;
  const best = counted.length ? counted.reduce((a, b) => (pts(b)[0] > pts(a)[0] ? b : a)) : null;
  const captain = s.captain === "optimised" ? best : played(cap) ? cap! : played(vice) ? vice! : null;

  const base = counted.reduce((sum, el) => sum + pts(el)[0], 0);
  const captainExtra = captain === null ? 0 : pts(captain)[0] * (mult - 1);
  const bestCaptainExtra = best === null ? 0 : pts(best)[0] * (mult - 1);
  return { gw, points: base + captainExtra, counted, captain, captainExtra, bestCaptainExtra, bestCaptain: best, subs };
}

const gwsIn = (data: RetroData, from: number, to: number) => data.gws.filter((g) => g >= from && g <= to);

/** Keep one squad unchanged from `s.from` to `s.to`: points per gameweek. */
export function simulate(manager: RetroManager, startGw: number, data: RetroData, s: SimSettings) {
  const snap = manager.snapshots[startGw];
  if (!snap) return [];
  return gwsIn(data, Math.max(startGw, s.from), s.to).map((gw) => scoreGw(snap, gw, data, s, manager.snapshots[gw]?.chip ?? null));
}

export const actualPoints = (a: ActualGw | undefined, s: SimSettings) => (a ? (s.hits ? a.net : a.gross) : 0);

/** Hypothetical vs actual over the same weeks, with running totals for charting. */
export function whatIf(manager: RetroManager, startGw: number, data: RetroData, s: SimSettings) {
  const sim = simulate(manager, startGw, data, s);
  // A frozen squad still paid for the hits taken to build it that week
  const startHits = s.hits && s.from <= startGw ? (manager.actual[startGw]?.hits ?? 0) : 0;
  let hypo = -startHits;
  let actual = 0;
  const series = sim.map((r) => {
    hypo += r.points;
    actual += actualPoints(manager.actual[r.gw], s);
    return { gw: r.gw, hypo, actual };
  });
  return { series, hypo, actual, diff: hypo - actual };
}

/**
 * "What if I'd stopped making transfers after GW k?" for every k: actual points up to k−1,
 * then the GW k squad unchanged to the end of the range.
 */
export function frozenAfter(manager: RetroManager, data: RetroData, s: SimSettings) {
  const weeks = gwsIn(data, manager.firstGw, s.to);
  const actualTotal = weeks.reduce((sum, g) => sum + actualPoints(manager.actual[g], s), 0);
  return weeks
    .filter((k) => manager.snapshots[k])
    .map((k) => {
      const before = weeks.filter((g) => g < k).reduce((sum, g) => sum + actualPoints(manager.actual[g], s), 0);
      const after = whatIf(manager, k, data, { ...s, from: k }).hypo;
      return { gw: k, total: before + after, diff: before + after - actualTotal };
    });
}

const inSquad = (snap: Snapshot | undefined, el: number) => !!snap?.picks.some((p) => p.el === el);

export interface TransferRow {
  gw: number;
  in: number;
  out: number;
  chip: string | null;
  /** Gameweeks the incoming player stayed in the squad */
  heldFor: number;
  inWhileHeld: number;
  outOverSamePeriod: number;
  inSince: number;
  outSince: number;
  hitShare: number;
  /** Points the swap gained over the period it was kept, minus its share of any hit */
  net: number;
}

/**
 * Each transfer judged over the weeks the new player was actually kept: his points minus the
 * points the sold player scored in those same weeks. Raw player points (no captaincy or benching),
 * so it measures the pick, not team selection. Hits are split evenly across that week's transfers.
 */
export function transferAnalysis(manager: RetroManager, data: RetroData, upTo: number): TransferRow[] {
  const weeks = data.gws.filter((g) => g <= upTo);
  const perGw = new Map<number, number>();
  for (const t of manager.transfers) perGw.set(t.gw, (perGw.get(t.gw) ?? 0) + 1);
  const p = (gw: number, el: number) => data.points[gw]?.[el]?.[0] ?? 0;

  return manager.transfers
    .filter((t) => t.gw <= upTo)
    .map((t) => {
      const chip = manager.snapshots[t.gw]?.chip ?? null;
      const after = weeks.filter((g) => g >= t.gw);
      const firstGone = after.find((g) => g > t.gw && manager.snapshots[g] && !inSquad(manager.snapshots[g], t.in));
      const held = after.filter((g) => firstGone === undefined || g < firstGone);
      const inWhileHeld = held.reduce((s, g) => s + p(g, t.in), 0);
      const outOverSamePeriod = held.reduce((s, g) => s + p(g, t.out), 0);
      const free = chip === "wildcard" || chip === "freehit";
      const hitShare = free ? 0 : (manager.actual[t.gw]?.hits ?? 0) / (perGw.get(t.gw) ?? 1);
      return {
        gw: t.gw,
        in: t.in,
        out: t.out,
        chip,
        heldFor: held.length,
        inWhileHeld,
        outOverSamePeriod,
        inSince: after.reduce((s, g) => s + p(g, t.in), 0),
        outSince: after.reduce((s, g) => s + p(g, t.out), 0),
        hitShare,
        net: inWhileHeld - outOverSamePeriod - hitShare,
      };
    });
}

/** Captaincy as it happened: armband points vs the best captain available in the counted players. */
export function captaincy(manager: RetroManager, data: RetroData, upTo: number) {
  const s = realisticDefaults(0, upTo);
  return data.gws
    .filter((g) => g <= upTo && manager.snapshots[g])
    .map((gw) => {
      const snap = manager.snapshots[gw];
      const r = scoreGw(snap, gw, data, s, snap.chip);
      return { gw, captain: r.captain, extra: r.captainExtra, best: r.bestCaptain, bestExtra: r.bestCaptainExtra, lost: r.bestCaptainExtra - r.captainExtra };
    });
}

/** Points spent on hits and what the hit weeks' transfers returned. */
export function hitsSummary(manager: RetroManager, transfers: TransferRow[], upTo: number) {
  const hitWeeks = Object.entries(manager.actual).filter(([gw, a]) => +gw <= upTo && a.hits > 0);
  const spent = hitWeeks.reduce((s, [, a]) => s + a.hits, 0);
  const weeks = new Set(hitWeeks.map(([gw]) => +gw));
  const returned = transfers.filter((t) => weeks.has(t.gw)).reduce((s, t) => s + t.inWhileHeld - t.outOverSamePeriod, 0);
  return { spent, returned, roi: spent ? (returned - spent) / spent : null, hitWeeks: hitWeeks.length };
}

/** How settled the squad was: transfers per week (wildcards and free hits aside) and players kept from the first squad. */
export function stability(manager: RetroManager, data: RetroData, upTo: number) {
  const weeks = data.gws.filter((g) => g > manager.firstGw && g <= upTo);
  const regular = manager.transfers.filter((t) => {
    const chip = manager.snapshots[t.gw]?.chip;
    return t.gw <= upTo && chip !== "wildcard" && chip !== "freehit";
  }).length;
  const first = manager.snapshots[manager.firstGw];
  const latestGw = [...data.gws].reverse().find((g) => g <= upTo && manager.snapshots[g]);
  const latest = latestGw ? manager.snapshots[latestGw] : undefined;
  const kept = first && latest ? first.picks.filter((p) => inSquad(latest, p.el)).length : 0;
  return { transfers: regular, perWeek: weeks.length ? regular / weeks.length : 0, keptFromFirst: kept };
}

export type Scenario = { kind: "frozen"; fromGw: number | "first" } | { kind: "bestCaptain" } | { kind: "noHits" };

/** League table under a scenario, alongside the actual table over the same weeks. */
export function leagueScenario(data: RetroData, scenario: Scenario, s: SimSettings) {
  const rows = data.managers.map((m) => {
    const weeks = gwsIn(data, m.firstGw, s.to);
    const actual = weeks.reduce((sum, g) => sum + actualPoints(m.actual[g], s), 0);
    let alt = actual;
    if (scenario.kind === "frozen") {
      const k = scenario.fromGw === "first" ? m.firstGw : Math.max(scenario.fromGw, m.firstGw);
      const row = frozenAfter(m, data, s).find((r) => r.gw === k);
      alt = row ? row.total : actual;
    } else if (scenario.kind === "bestCaptain") {
      alt = actual + captaincy(m, data, s.to).reduce((sum, c) => sum + c.lost, 0);
    } else {
      alt = weeks.reduce((sum, g) => sum + (m.actual[g]?.gross ?? 0), 0);
    }
    return { entry: m.entry, name: m.name, team: m.team, actual, alt, diff: alt - actual };
  });
  const rank = (key: "actual" | "alt") => (v: number) => 1 + rows.filter((r) => r[key] > v).length;
  return rows
    .map((r) => ({ ...r, actualRank: rank("actual")(r.actual), altRank: rank("alt")(r.alt) }))
    .sort((a, b) => a.altRank - b.altRank || a.name.localeCompare(b.name));
}

/** Season awards from the decisions each manager made. */
export function leagueAwards(data: RetroData, s: SimSettings) {
  const per = data.managers.map((m) => {
    const transfers = transferAnalysis(m, data, s.to);
    const caps = captaincy(m, data, s.to);
    const hits = hitsSummary(m, transfers, s.to);
    const frozen = frozenAfter(m, data, s).find((r) => r.gw === m.firstGw);
    const actual = gwsIn(data, m.firstGw, s.to).reduce((sum, g) => sum + actualPoints(m.actual[g], s), 0);
    const transferNet = transfers.reduce((sum, t) => sum + t.net, 0);
    const capLost = caps.reduce((sum, c) => sum + c.lost, 0);
    const badTransfers = transfers.filter((t) => t.net < 0).reduce((sum, t) => sum - t.net, 0);
    return {
      m,
      activeGain: frozen ? actual - frozen.total : 0,
      initial: frozen?.total ?? 0,
      transferNet,
      capLost,
      decisionLoss: capLost + badTransfers + hits.spent,
      stability: stability(m, data, s.to),
      actual,
    };
  });
  const top = <K extends keyof (typeof per)[number]>(key: K, dir: 1 | -1) =>
    [...per].sort((a, b) => dir * ((b[key] as number) - (a[key] as number)))[0];
  return {
    per,
    mostFromTransfersActive: top("activeGain", 1),
    betterDoingNothing: per.filter((p) => p.activeGain < 0).sort((a, b) => a.activeGain - b.activeGain),
    bestTransfers: top("transferNet", 1),
    strongestInitial: top("initial", 1),
    bestCaptaincy: top("capLost", -1),
    mostLost: top("decisionLoss", 1),
  };
}

/** Pearson correlation; used for "does a settled squad score more?" */
export function correlation(xs: number[], ys: number[]) {
  const n = xs.length;
  if (n < 3) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my);
    sxx += (xs[i] - mx) ** 2;
    syy += (ys[i] - my) ** 2;
  }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null;
}
