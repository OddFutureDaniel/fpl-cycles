import "server-only";
import { getAllTransfers, getLive, getPicksBatch } from "./fpl/client";
import * as fx from "./fpl/fixture";
import type { FplLive, FplPicks, FplTransfer } from "./fpl/types";
import type { LeagueData } from "./league";
import { useFixture } from "./league";
import { LEAGUE, redis, SEASON } from "./redis";
import { realisticDefaults, scoreGw } from "./retro";
import type { RetroData, RetroManager, Snapshot } from "./retro-types";

/*
 * Snapshots are recorded permanently once a gameweek is confirmed: each finished week is fetched
 * from FPL once, then read back from Redis. The current week is always fetched fresh.
 *   retro:<season>:pts:<gw>                  player points and minutes for a gameweek
 *   retro:<league>:<season>:snap:<entry>:<gw> a manager's squad for a gameweek
 */
const ptsKey = (gw: number) => `retro:${SEASON}:pts:${gw}`;
const snapKey = (entry: number, gw: number) => `retro:${LEAGUE}:${SEASON}:snap:${entry}:${gw}`;

type GwPoints = Record<number, [number, number]>;

// Local fallback without Redis, kept across hot reloads
const g = globalThis as unknown as { __retro?: Map<string, unknown> };
const memory = (g.__retro ??= new Map());

async function readMany<T>(keys: string[]): Promise<(T | null)[]> {
  if (!keys.length) return [];
  if (!redis) return keys.map((k) => (memory.get(k) as T) ?? null);
  const out: (T | null)[] = [];
  try {
    for (let i = 0; i < keys.length; i += 100) out.push(...(await redis.mget<(T | null)[]>(...keys.slice(i, i + 100))));
    return out;
  } catch (err) {
    console.error("retro: read failed", err);
    return keys.map(() => null);
  }
}

async function writeMany(entries: [string, unknown][]) {
  if (!entries.length) return;
  if (!redis) return entries.forEach(([k, v]) => memory.set(k, v));
  try {
    for (let i = 0; i < entries.length; i += 50) {
      const p = redis.pipeline();
      for (const [k, v] of entries.slice(i, i + 50)) p.set(k, v);
      await p.exec();
    }
  } catch (err) {
    console.error("retro: write failed", err); // recording is best-effort; the page still renders
  }
}

const trimLive = (live: FplLive): GwPoints =>
  Object.fromEntries(live.elements.map((e) => [e.id, [e.stats.total_points, e.stats.minutes] as [number, number]]));

const toSnapshot = (gw: number, p: FplPicks): Snapshot => ({
  gw,
  chip: p.active_chip,
  picks: p.picks.map((x) => ({ el: x.element, pos: x.position, c: x.is_captain, vc: x.is_vice_captain })),
  autoSubs: p.automatic_subs.map((s) => ({ in: s.element_in, out: s.element_out })),
});

/** Run async jobs a few at a time, to stay polite to the FPL API. */
async function inBatches<T, R>(items: T[], size: number, fn: (t: T) => Promise<R>) {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) out.push(...(await Promise.all(items.slice(i, i + size).map(fn))));
  return out;
}

export async function loadRetro(data: LeagueData): Promise<RetroData> {
  const gws = data.gameweeks.filter((w) => w.started).map((w) => w.id);
  const final = new Set(data.gameweeks.filter((w) => w.final).map((w) => w.id));
  const finalUpTo = Math.max(0, ...final);

  // Player points per gameweek
  const cachedPts = await readMany<GwPoints>(gws.map(ptsKey));
  const points: Record<number, GwPoints> = {};
  const missing = gws.filter((gw, i) => !(final.has(gw) && cachedPts[i]));
  gws.forEach((gw, i) => final.has(gw) && cachedPts[i] && (points[gw] = cachedPts[i]!));
  const fetched = await inBatches(missing, 4, async (gw) => [gw, trimLive(useFixture ? fx.fixtureGwLive(gw) : await getLive(gw))] as const);
  for (const [gw, p] of fetched) points[gw] = p;
  await writeMany(fetched.filter(([gw]) => final.has(gw)).map(([gw, p]) => [ptsKey(gw), p]));

  // Squad snapshots per manager per gameweek
  const firstGw = (i: number) => data.histories[i].current[0]?.event ?? gws[0] ?? 1;
  const wanted = data.managers.flatMap((m, i) => gws.filter((gw) => gw >= firstGw(i)).map((gw) => ({ entry: m.entry, gw, final: final.has(gw) })));
  const cachedSnaps = await readMany<Snapshot>(wanted.map((w) => snapKey(w.entry, w.gw)));
  const snaps = new Map<string, Snapshot>();
  const toFetch = wanted.filter((w, i) => {
    if (w.final && cachedSnaps[i]) snaps.set(`${w.entry}:${w.gw}`, cachedSnaps[i]!);
    return !(w.final && cachedSnaps[i]);
  });
  const picks = useFixture
    ? toFetch.map((w) => fx.fixtureRetro(w.entry, firstGw(data.managers.findIndex((m) => m.entry === w.entry))).picks[w.gw] ?? null)
    : await getPicksBatch(toFetch);
  const record: [string, unknown][] = [];
  toFetch.forEach((w, i) => {
    const p = picks[i];
    if (!p) return;
    const snap = toSnapshot(w.gw, p);
    snaps.set(`${w.entry}:${w.gw}`, snap);
    if (w.final) record.push([snapKey(w.entry, w.gw), snap]);
  });
  await writeMany(record);

  const ids = data.managers.map((m) => m.entry);
  const transferLists: FplTransfer[][] = useFixture
    ? data.managers.map((m, i) => fx.fixtureRetro(m.entry, firstGw(i)).transfers)
    : await getAllTransfers(ids).catch(() => ids.map(() => []));

  const managers: RetroManager[] = data.managers.map((m, i) => {
    const snapshots: Record<number, Snapshot> = {};
    for (const gw of gws) {
      const s = snaps.get(`${m.entry}:${gw}`);
      if (s) snapshots[gw] = s;
    }
    return {
      entry: m.entry,
      name: m.name,
      team: m.team,
      firstGw: firstGw(i),
      snapshots,
      actual: Object.fromEntries(Object.values(m.scores).map((s) => [s.gw, { gross: s.gross, hits: s.hits, net: s.net }])),
      transfers: transferLists[i].map((t) => ({ gw: t.event, in: t.element_in, out: t.element_out })).sort((a, b) => a.gw - b.gw),
    };
  });

  // Only send the players that appear in someone's squad or transfers
  const used = new Set<number>();
  for (const m of managers) {
    for (const s of Object.values(m.snapshots)) for (const p of s.picks) used.add(p.el);
    for (const t of m.transfers) used.add(t.in), used.add(t.out);
  }
  const team = new Map(data.bootstrap.teams.map((t) => [t.id, t.short_name]));
  const players: RetroData["players"] = {};
  for (const e of data.bootstrap.elements) {
    if (used.has(e.id)) players[e.id] = { name: e.web_name, team: team.get(e.team) ?? "", pos: e.element_type };
  }
  const pruned: RetroData["points"] = {};
  for (const gw of gws) pruned[gw] = Object.fromEntries([...used].filter((id) => points[gw]?.[id]).map((id) => [id, points[gw][id]]));

  const result: RetroData = { gws, finalUpTo, players, points: pruned, managers };

  // Sample data: make "actual" match the sample squads so comparisons are meaningful
  if (useFixture) {
    const s = realisticDefaults(0, 99);
    for (const m of managers) {
      for (const gw of gws) {
        const snap = m.snapshots[gw];
        if (!snap) continue;
        const gross = scoreGw(snap, gw, result, s, snap.chip).points;
        const hits = fx.fixtureRetro(m.entry, m.firstGw).picks[gw]?.entry_history.event_transfers_cost ?? 0;
        m.actual[gw] = { gross, hits, net: gross - hits };
      }
    }
  }
  return result;
}
