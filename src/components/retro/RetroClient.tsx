"use client";

import { useEffect, useMemo, useState } from "react";
import { captaincy, frozenAfter, hitsSummary, realisticDefaults, stability, transferAnalysis, whatIf, type SimSettings } from "@/lib/retro";
import type { RetroData, RetroManager } from "@/lib/retro-types";
import { GameweekSelector } from "../GameweekSelector";
import { BarChart } from "../charts/BarChart";
import { LineChart } from "../charts/LineChart";
import { useMe } from "../me";
import { Pitch, type PitchPlayer } from "../pitch/Pitch";
import { ChipTag, h2, h3, input, Segmented, signed, Stat, toneOf } from "../ui";
import { RetroLeague } from "./RetroLeague";
import { RealismTag, SettingsPanel } from "./Settings";

export function RetroClient({ data }: { data: RetroData }) {
  const me = useMe();
  const [entry, setEntry] = useState(data.managers[0]?.entry ?? 0);
  useEffect(() => {
    if (me && data.managers.some((m) => m.entry === me)) setEntry(me);
  }, [me, data.managers]);
  const [view, setView] = useState<"season" | "league">("season");
  const last = data.gws.at(-1) ?? 1;
  const [settings, setSettings] = useState<SimSettings>(() => realisticDefaults(data.gws[0] ?? 1, last));
  const manager = data.managers.find((m) => m.entry === entry) ?? data.managers[0];

  if (!manager || !data.gws.length) return <p className="py-10 text-center text-secondary">The review fills in once the first gameweek has been played.</p>;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className={h2}>Season review</h2>
          <p className="mt-1 text-sm text-secondary">Every squad, every transfer and what might have been</p>
        </div>
        <Segmented label="Review" value={view} onChange={setView} options={[{ value: "season", label: "Your season" }, { value: "league", label: "League" }]} />
      </div>

      {view === "season" ? (
        <>
          <label className="block max-w-sm">
            <span className="mb-1 block text-sm font-bold">Manager</span>
            <select value={manager.entry} onChange={(e) => setEntry(Number(e.target.value))} className={`${input} font-bold`}>
              {data.managers.map((m) => (
                <option key={m.entry} value={m.entry}>
                  {m.name} · {m.team}
                </option>
              ))}
            </select>
          </label>
          <SeasonView data={data} m={manager} s={settings} setS={setSettings} />
        </>
      ) : (
        <RetroLeague data={data} s={settings} setS={setSettings} />
      )}
    </div>
  );
}

const name = (data: RetroData, el: number | null | undefined) => (el ? (data.players[el]?.name ?? "Unknown") : "None");

function SeasonView({ data, m, s, setS }: { data: RetroData; m: RetroManager; s: SimSettings; setS: (s: SimSettings) => void }) {
  const weeks = data.gws.filter((g) => g >= m.firstGw && m.snapshots[g]);
  const [squadGw, setSquadGw] = useState(weeks.at(-1) ?? m.firstGw);
  const [startGw, setStartGw] = useState(m.firstGw);
  // Reset when switching manager
  useEffect(() => {
    setSquadGw(weeks.at(-1) ?? m.firstGw);
    setStartGw(m.firstGw);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.entry]);

  const sim = { ...s, from: startGw };
  const result = useMemo(() => whatIf(m, startGw, data, sim), [m, startGw, data, s]); // eslint-disable-line react-hooks/exhaustive-deps
  const frozen = useMemo(() => frozenAfter(m, data, s), [m, data, s]);
  const transfers = useMemo(() => transferAnalysis(m, data, s.to), [m, data, s.to]);
  const caps = useMemo(() => captaincy(m, data, s.to), [m, data, s.to]);
  const hits = hitsSummary(m, transfers, s.to);
  const stab = stability(m, data, s.to);

  const actualTotal = frozen[0] ? frozen[0].total - frozen[0].diff : 0;
  const best = frozen.reduce<(typeof frozen)[number] | null>((a, b) => (!a || b.total > a.total ? b : a), null);
  const fromFirst = frozen.find((f) => f.gw === m.firstGw);
  const transferNet = transfers.reduce((sum, t) => sum + t.net, 0);
  const capLost = caps.reduce((sum, c) => sum + c.lost, 0);

  return (
    <div className="space-y-12">
      {/* Headline numbers */}
      <section className="grid grid-cols-2 gap-x-6 gap-y-6 md:grid-cols-3 lg:grid-cols-6">
        <Stat label="Actual points" value={actualTotal} sub={`GW${m.firstGw}–${s.to}${s.hits ? ", after hits" : ", before hits"}`} />
        <Stat label={`Kept GW${m.firstGw} squad`} value={fromFirst?.total ?? "–"} sub={fromFirst ? `${signed(fromFirst.diff)} vs actual` : undefined} />
        <Stat label="Best squad to freeze" value={best ? `GW${best.gw}` : "–"} sub={best ? `${best.total} pts, ${signed(best.diff)}` : undefined} />
        <Stat label="Net from transfers" value={signed(transferNet)} tone={toneOf(transferNet)} sub={`${transfers.length} transfers`} />
        <Stat label="Captaincy points lost" value={capLost} sub="vs best captain each week" />
        <Stat label="Hits taken" value={hits.spent ? `−${hits.spent}` : "0"} sub={hits.roi === null ? "No hits" : `${signed(hits.returned - hits.spent)} return`} />
      </section>

      <SquadHistory data={data} m={m} weeks={weeks} gw={squadGw} setGw={setSquadGw} />

      {/* What if */}
      <section className="space-y-4">
        <div>
          <h3 className={h3}>What if you’d kept a squad?</h3>
          <p className="mt-1 text-sm text-secondary">Pick a gameweek. Its squad plays on unchanged, no transfers, against what you actually scored.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-bold">Keep the squad from</span>
          <GameweekSelector gws={weeks} value={startGw} onChange={setStartGw} />
          <span className="text-sm font-bold">to GW{s.to}</span>
        </div>
        <SettingsPanel s={s} set={setS} gws={data.gws} />
        <div className="grid grid-cols-3 gap-6 rounded-lg bg-surface-2 p-4 sm:p-6">
          <Stat label="Squad kept" value={result.hypo} />
          <Stat label="Actual" value={result.actual} />
          <Stat label={result.diff >= 0 ? "Better by keeping it" : "Better as you played it"} value={signed(result.diff)} tone={toneOf(result.diff)} />
        </div>
        <div className="rounded-lg border border-line bg-surface p-4 sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-secondary">Running total from GW{startGw}</p>
            <RealismTag s={sim} />
          </div>
          {result.series.length > 1 ? (
            <LineChart
              gws={result.series.map((r) => r.gw)}
              unit=" pts"
              series={[
                { id: "actual", name: "Actual", values: result.series.map((r) => r.actual), color: "var(--chart-1)" },
                {
                  id: "hypo",
                  name: `GW${startGw} squad`,
                  values: result.series.map((r) => r.hypo),
                  color: startGw === m.firstGw ? "var(--chart-2)" : "var(--chart-3)",
                  dashed: true,
                },
              ]}
            />
          ) : (
            <p className="py-6 text-center text-sm text-secondary">Pick an earlier gameweek to see a trend.</p>
          )}
          <p className="mt-2 text-xs text-secondary">Solid: actual. Dashed: squad kept unchanged.</p>
        </div>
      </section>

      {/* Best historical squad */}
      {frozen.length > 1 && (
        <section className="space-y-4">
          <div>
            <h3 className={h3}>Best week to stop transferring</h3>
            <p className="mt-1 text-sm text-secondary">Season total if you’d made no more transfers after each gameweek. Gold is the best; the dashed line is what you actually scored.</p>
          </div>
          <div className="rounded-lg border border-line bg-surface p-4 sm:p-6">
            <BarChart
              bars={frozen.map((f) => ({ gw: f.gw, value: f.total, highlight: f.gw === best?.gw }))}
              reference={{ value: actualTotal, label: `Actual ${actualTotal}` }}
              tooltip={(gw, v) => `Frozen after GW${gw}: ${v} pts (${signed(v - actualTotal)})`}
            />
          </div>
        </section>
      )}

      <TransfersSection data={data} transfers={transfers} hits={hits} />
      <CaptaincySection data={data} caps={caps} />

      <section className="space-y-4">
        <h3 className={h3}>Squad stability</h3>
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
          <Stat label="Transfers made" value={stab.transfers} sub="Excluding wildcard and free hit weeks" />
          <Stat label="Per gameweek" value={stab.perWeek.toFixed(1)} />
          <Stat label={`Still here from GW${m.firstGw}`} value={`${stab.keptFromFirst}/15`} />
        </div>
      </section>
    </div>
  );
}

function SquadHistory({ data, m, weeks, gw, setGw }: { data: RetroData; m: RetroManager; weeks: number[]; gw: number; setGw: (g: number) => void }) {
  const snap = m.snapshots[gw];
  const a = m.actual[gw];
  const ins = m.transfers.filter((t) => t.gw === gw);
  const pts = (el: number) => data.points[gw]?.[el] ?? [0, 0];
  const subIn = new Set(snap?.autoSubs.map((x) => x.in));
  const subOut = new Set(snap?.autoSubs.map((x) => x.out));
  const players: PitchPlayer[] = (snap?.picks ?? []).map((p) => {
    const pl = data.players[p.el];
    const [points, mins] = pts(p.el);
    const counted = (p.pos <= 11 && !subOut.has(p.el)) || subIn.has(p.el) || snap.chip === "bboost";
    return {
      id: p.el,
      name: pl?.name ?? "Unknown",
      team: pl?.team ?? "",
      pos: pl?.pos ?? 3,
      points,
      multiplier: !counted ? 0 : p.c ? (snap.chip === "3xc" ? 3 : 2) : 1,
      isCaptain: p.c,
      isVice: p.vc,
      subIn: subIn.has(p.el),
      subOut: subOut.has(p.el),
      meta: `${pl?.team ?? ""} · ${mins}′`,
      position: p.pos,
    };
  });

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className={h3}>Squad history</h3>
          <p className="mt-1 text-sm text-secondary">Your team exactly as it was each week</p>
        </div>
        <GameweekSelector gws={weeks} value={gw} onChange={setGw} />
      </div>
      {snap ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_17rem]">
          <Pitch players={players} benchNote={snap.chip === "bboost" ? "Bench Boost played" : undefined} />
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 self-start rounded-lg border border-line bg-surface p-4 text-sm lg:grid-cols-1">
            <div>
              <dt className="text-xs text-secondary">Points</dt>
              <dd className="text-2xl font-extrabold">{a?.net ?? "–"}</dd>
              {a && a.hits > 0 && <dd className="text-xs text-error">{a.gross} − {a.hits} hit</dd>}
            </div>
            <div>
              <dt className="text-xs text-secondary">Chip</dt>
              <dd className="font-bold">{snap.chip ? <ChipTag chip={snap.chip} /> : "None"}</dd>
            </div>
            <div>
              <dt className="text-xs text-secondary">Captain</dt>
              <dd className="font-bold">
                {name(data, snap.picks.find((p) => p.c)?.el)}
                <span className="font-normal text-secondary"> · vice {name(data, snap.picks.find((p) => p.vc)?.el)}</span>
              </dd>
            </div>
            <div className="col-span-2 lg:col-span-1">
              <dt className="text-xs text-secondary">Transfers</dt>
              <dd className="font-bold">
                {ins.length ? (
                  <ul className="space-y-0.5">
                    {ins.map((t, i) => (
                      <li key={i}>
                        <span className="text-error">↓ {name(data, t.out)}</span> <span className="text-success">↑ {name(data, t.in)}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  "None"
                )}
              </dd>
            </div>
            {snap.autoSubs.length > 0 && (
              <div className="col-span-2 lg:col-span-1">
                <dt className="text-xs text-secondary">Auto-subs</dt>
                <dd className="font-bold">{snap.autoSubs.map((x) => `${name(data, x.out)} → ${name(data, x.in)}`).join(", ")}</dd>
              </div>
            )}
          </dl>
        </div>
      ) : (
        <p className="py-6 text-center text-sm text-secondary">No squad recorded for this gameweek.</p>
      )}
    </section>
  );
}

function TransfersSection({ data, transfers, hits }: { data: RetroData; transfers: ReturnType<typeof transferAnalysis>; hits: ReturnType<typeof hitsSummary> }) {
  const [all, setAll] = useState(false);
  const sorted = [...transfers].sort((a, b) => b.net - a.net);
  const shown = all ? [...transfers].sort((a, b) => a.gw - b.gw) : [...sorted.slice(0, 3), ...sorted.slice(-3).filter((t) => !sorted.slice(0, 3).includes(t))];
  const cumulative = transfers.reduce((s, t) => s + t.net, 0);

  return (
    <section className="space-y-4">
      <div>
        <h3 className={h3}>Transfers</h3>
        <p className="mt-1 text-sm text-secondary">Each transfer judged over the weeks you kept the new player: his points minus what the player you sold scored in the same weeks, less any hit.</p>
      </div>
      <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
        <Stat label="Cumulative impact" value={signed(cumulative)} tone={toneOf(cumulative)} />
        <Stat label="Points spent on hits" value={hits.spent ? `−${hits.spent}` : "0"} sub={`${hits.hitWeeks} hit week${hits.hitWeeks === 1 ? "" : "s"}`} />
        <Stat label="Hit weeks returned" value={signed(hits.returned)} sub="from those weeks’ transfers" />
        <Stat
          label="Return on hits"
          value={hits.roi === null ? "–" : `${hits.roi >= 0 ? "+" : "−"}${Math.abs(Math.round(hits.roi * 100))}%`}
          tone={hits.roi === null ? undefined : toneOf(hits.roi)}
        />
      </div>
      {transfers.length === 0 ? (
        <p className="text-sm text-secondary">No transfers yet.</p>
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="bg-surface-3 text-xs">
                <tr>
                  <th className="h-10 pl-4 text-left font-bold">GW</th>
                  <th className="px-3 text-left font-bold">Out</th>
                  <th className="px-3 text-left font-bold">In</th>
                  <th className="px-3 text-right font-bold" title="Points while you kept the new player">In pts</th>
                  <th className="px-3 text-right font-bold" title="What the sold player scored in those weeks">Out pts</th>
                  <th className="px-3 text-right font-bold" title="Sold player's points since he left">Out since</th>
                  <th className="pr-4 text-right font-bold">Net</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((t, i) => (
                  <tr key={`${t.gw}-${t.in}-${i}`} className="border-b border-line last:border-0">
                    <td className="h-12 pl-4 text-secondary">
                      {t.gw}
                      {t.chip === "wildcard" || t.chip === "freehit" ? (
                        <span className="ml-1 align-middle">
                          <ChipTag chip={t.chip} />
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3 font-bold text-error">↓ {name(data, t.out)}</td>
                    <td className="px-3 font-bold text-success">↑ {name(data, t.in)}</td>
                    <td className="px-3 text-right">
                      {t.inWhileHeld} <span className="text-xs text-muted">({t.heldFor} GW)</span>
                    </td>
                    <td className="px-3 text-right">{t.outOverSamePeriod}</td>
                    <td className="px-3 text-right text-secondary">{t.outSince}</td>
                    <td className={`pr-4 text-right font-extrabold ${t.net > 0 ? "text-success" : t.net < 0 ? "text-error" : ""}`}>
                      {signed(t.net)}
                      {t.hitShare > 0 && <sup className="ml-0.5 text-[10px] font-normal text-muted">−{Math.round(t.hitShare * 10) / 10}</sup>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {transfers.length > 6 && (
            <button onClick={() => setAll(!all)} className="text-sm font-bold underline decoration-2 underline-offset-4">
              {all ? "Show best and worst only" : `Show all ${transfers.length} transfers`}
            </button>
          )}
          {!all && transfers.length > 3 && <p className="text-xs text-secondary">Showing your three best and three most regrettable.</p>}
        </>
      )}
    </section>
  );
}

function CaptaincySection({ data, caps }: { data: RetroData; caps: ReturnType<typeof captaincy> }) {
  const gained = caps.reduce((s, c) => s + c.extra, 0);
  const lost = caps.reduce((s, c) => s + c.lost, 0);
  const spotOn = caps.filter((c) => c.lost === 0).length;
  return (
    <section className="space-y-4">
      <div>
        <h3 className={h3}>Captaincy</h3>
        <p className="mt-1 text-sm text-secondary">Points the armband added, against the best captain you had in your team that week.</p>
      </div>
      <div className="grid grid-cols-3 gap-6">
        <Stat label="Points from the armband" value={gained} />
        <Stat label="Points left on the table" value={lost} tone={lost > 0 ? "down" : undefined} />
        <Stat label="Best pick made" value={`${spotOn}/${caps.length}`} sub="weeks" />
      </div>
      <div className="overflow-x-auto rounded-lg border border-line">
        <table className="w-full min-w-[480px] text-sm">
          <thead className="bg-surface-3 text-xs">
            <tr>
              <th className="h-10 pl-4 text-left font-bold">GW</th>
              <th className="px-3 text-left font-bold">Captain</th>
              <th className="px-3 text-right font-bold">Added</th>
              <th className="px-3 text-left font-bold">Best option</th>
              <th className="pr-4 text-right font-bold">Lost</th>
            </tr>
          </thead>
          <tbody>
            {[...caps].reverse().map((c) => (
              <tr key={c.gw} className="border-b border-line last:border-0">
                <td className="h-12 pl-4 text-secondary">{c.gw}</td>
                <td className="px-3 font-bold">{name(data, c.captain)}</td>
                <td className="px-3 text-right">{c.extra}</td>
                <td className="px-3">{c.lost > 0 ? name(data, c.best) : <span className="text-success">✓ Spot on</span>}</td>
                <td className={`pr-4 text-right font-extrabold ${c.lost > 0 ? "text-error" : "text-muted"}`}>{c.lost > 0 ? `−${c.lost}` : "0"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
