import { describe, expect, it } from "vitest";
import {
  captaincy,
  frozenAfter,
  hitsSummary,
  isRealistic,
  leagueScenario,
  realisticDefaults,
  scoreGw,
  stability,
  transferAnalysis,
  whatIf,
} from "./retro";
import type { RetroData, RetroManager, Snapshot } from "./retro-types";

// Squad ids: 1–2 GK, 3–7 DEF, 8–12 MID, 13–15 FWD. 4-4-2 with bench GK 2, DEF 7, MID 12, FWD 15.
const POS: Record<number, 1 | 2 | 3 | 4> = Object.fromEntries(
  Array.from({ length: 20 }, (_, i) => [i + 1, i < 2 ? 1 : i < 7 ? 2 : i < 12 ? 3 : i < 15 ? 4 : 3]),
);
const ORDER = [1, 3, 4, 5, 6, 8, 9, 10, 11, 13, 14, 2, 7, 12, 15];
const snap = (gw: number, opts: { swap?: [number, number]; chip?: string; cap?: number; vice?: number } = {}): Snapshot => ({
  gw,
  chip: opts.chip ?? null,
  autoSubs: [],
  picks: ORDER.map((el, i) => {
    const id = opts.swap && el === opts.swap[0] ? opts.swap[1] : el;
    return { el: id, pos: i + 1, c: id === (opts.cap ?? 13), vc: id === (opts.vice ?? 14) };
  }),
});

/** Everyone scores 2 and plays 90 unless overridden: points[gw][el] = [pts, mins] */
function data(overrides: Record<number, Record<number, [number, number]>>, gws = [1, 2, 3]): RetroData {
  const points: RetroData["points"] = {};
  for (const gw of gws) {
    points[gw] = {};
    for (let el = 1; el <= 20; el++) points[gw][el] = overrides[gw]?.[el] ?? [2, 90];
  }
  return {
    gws,
    finalUpTo: gws.at(-1)!,
    players: Object.fromEntries(Object.entries(POS).map(([id, pos]) => [id, { name: `P${id}`, team: "AAA", pos }])),
    points,
    managers: [],
  };
}

const manager = (snapshots: Snapshot[], actual: Record<number, number>, hits: Record<number, number> = {}, transfers: RetroManager["transfers"] = []): RetroManager => ({
  entry: 1,
  name: "Ann",
  team: "Ann FC",
  firstGw: snapshots[0].gw,
  snapshots: Object.fromEntries(snapshots.map((s) => [s.gw, s])),
  actual: Object.fromEntries(Object.entries(actual).map(([gw, gross]) => [gw, { gross, hits: hits[+gw] ?? 0, net: gross - (hits[+gw] ?? 0) }])),
  transfers,
});

describe("scoreGw", () => {
  const s = realisticDefaults(1, 3);

  it("scores the XI with the captain doubled", () => {
    const r = scoreGw(snap(1), 1, data({ 1: { 13: [10, 90] } }), s, null);
    expect(r.points).toBe(10 * 2 + 10 * 2);
    expect(r.captain).toBe(13);
  });

  it("auto-subs a non-playing starter and hands the armband to the vice", () => {
    const d = data({ 1: { 13: [0, 0], 7: [6, 90] } });
    const r = scoreGw(snap(1), 1, d, s, null);
    expect(r.subs).toEqual([{ in: 7, out: 13 }]); // FWD out, DEF 7 in: 5-4-1 is legal
    const r2 = scoreGw(snap(1), 1, data({ 1: { 13: [0, 0], 12: [6, 90] } }), s, null);
    expect(r2.captain).toBe(14);
  });

  it("subs in the first legal bench player", () => {
    const r = scoreGw(snap(1), 1, data({ 1: { 3: [0, 0], 7: [5, 90] } }), s, null);
    expect(r.subs).toEqual([{ in: 7, out: 3 }]);
    expect(r.points).toBe(9 * 2 + 5 + 2 * 2);
  });

  it("can use the best bench player instead of bench order (hindsight)", () => {
    const d = data({ 1: { 8: [0, 0], 7: [1, 90], 12: [9, 90] } });
    expect(scoreGw(snap(1), 1, d, s, null).subs).toEqual([{ in: 7, out: 8 }]);
    expect(scoreGw(snap(1), 1, d, { ...s, bench: "best" }, null).subs).toEqual([{ in: 12, out: 8 }]);
  });

  it("optimises the XI and captain with hindsight", () => {
    const d = data({ 1: { 15: [12, 90], 12: [8, 90], 7: [7, 90] } });
    const r = scoreGw(snap(1), 1, d, { ...s, xi: "optimised", captain: "optimised" }, null);
    expect(r.counted).toEqual(expect.arrayContaining([15, 12, 7]));
    expect(r.captain).toBe(15);
    expect(r.points).toBe(12 + 8 + 7 + 8 * 2 + 12);
  });

  it("applies chips only when included", () => {
    const d = data({});
    expect(scoreGw(snap(1), 1, d, s, "bboost").counted).toHaveLength(15);
    expect(scoreGw(snap(1), 1, d, { ...s, chips: false }, "bboost").counted).toHaveLength(11);
    expect(scoreGw(snap(1), 1, d, s, "3xc").captainExtra).toBe(4);
  });

  it("labels hindsight settings", () => {
    expect(isRealistic(s)).toBe(true);
    expect(isRealistic({ ...s, captain: "optimised" })).toBe(false);
  });
});

describe("whatIf and frozenAfter", () => {
  // GW2 transfer: MID 11 out, 16 in, with a 4-point hit. 16 scores 10 a week, 11 scores 2.
  const d = data({ 2: { 16: [10, 90] }, 3: { 16: [10, 90] } });
  const m = manager([snap(1), snap(2, { swap: [11, 16] }), snap(3, { swap: [11, 16] })], { 1: 24, 2: 32, 3: 32 }, { 2: 4 }, [{ gw: 2, in: 16, out: 11 }]);
  const s = realisticDefaults(1, 3);

  it("compares keeping the GW1 squad with what actually happened", () => {
    const r = whatIf(m, 1, d, s);
    expect(r.hypo).toBe(72);
    expect(r.actual).toBe(24 + 28 + 32);
    expect(r.diff).toBe(-12);
    expect(r.series.map((x) => x.hypo)).toEqual([24, 48, 72]);
  });

  it("charges the hit taken to build a frozen squad, unless hits are excluded", () => {
    expect(whatIf(m, 2, d, { ...s, from: 2 }).hypo).toBe(64 - 4);
    expect(whatIf(m, 2, d, { ...s, from: 2, hits: false }).hypo).toBe(64);
  });

  it("finds the best week to have stopped transferring", () => {
    const rows = frozenAfter(m, d, s);
    expect(rows.map((r) => r.total)).toEqual([72, 24 + 60, 24 + 28 + 32]);
  });
});

describe("decision analytics", () => {
  const d = data({ 2: { 16: [10, 90] }, 3: { 16: [1, 90], 11: [9, 90] } });
  // 16 bought in GW2, sold back for 11 in GW3
  const m = manager(
    [snap(1), snap(2, { swap: [11, 16] }), snap(3)],
    { 1: 24, 2: 32, 3: 31 },
    { 2: 4 },
    [{ gw: 2, in: 16, out: 11 }, { gw: 3, in: 11, out: 16 }],
  );

  it("judges a transfer over the weeks the player was kept, minus its hit", () => {
    const [first, second] = transferAnalysis(m, d, 3);
    expect(first).toMatchObject({ heldFor: 1, inWhileHeld: 10, outOverSamePeriod: 2, hitShare: 4, net: 4, outSince: 11 });
    expect(second).toMatchObject({ heldFor: 1, inWhileHeld: 9, outOverSamePeriod: 1, net: 8 });
  });

  it("summarises hits and their return", () => {
    const h = hitsSummary(m, transferAnalysis(m, d, 3), 3);
    expect(h).toMatchObject({ spent: 4, returned: 8, roi: 1 });
  });

  it("measures captaincy against the best option", () => {
    const caps = captaincy(m, data({ 1: { 14: [9, 90] } }), 1);
    expect(caps[0]).toMatchObject({ captain: 13, extra: 2, best: 14, bestExtra: 9, lost: 7 });
  });

  it("counts squad stability", () => {
    expect(stability(m, d, 3)).toEqual({ transfers: 2, perWeek: 1, keptFromFirst: 15 });
  });

  it("builds a no-transfers league table", () => {
    const d2 = { ...d, managers: [m, { ...m, entry: 2, name: "Ben", transfers: [], snapshots: { 1: snap(1), 2: snap(1), 3: snap(1) }, actual: { 1: { gross: 24, hits: 0, net: 24 }, 2: { gross: 24, hits: 0, net: 24 }, 3: { gross: 31, hits: 0, net: 31 } } }] };
    const table = leagueScenario(d2, { kind: "frozen", fromGw: "first" }, realisticDefaults(1, 3));
    const ann = table.find((r) => r.name === "Ann")!;
    expect(ann.actual).toBe(24 + 28 + 31);
    expect(ann.alt).toBe(24 + 24 + 31); // GW1 squad kept: 11 still there for his 9 in GW3
  });
});
