"use client";

import { useMemo, useState } from "react";
import { correlation, leagueAwards, leagueScenario, type Scenario, type SimSettings } from "@/lib/retro";
import type { RetroData } from "@/lib/retro-types";
import { useMe } from "../me";
import { h3, Segmented, signed } from "../ui";
import { SettingsPanel } from "./Settings";

type Kind = "none" | "frozen" | "captain" | "hits";

export function RetroLeague({ data, s, setS }: { data: RetroData; s: SimSettings; setS: (s: SimSettings) => void }) {
  const me = useMe();
  const [kind, setKind] = useState<Kind>("none");
  const [fromGw, setFromGw] = useState(data.gws[Math.min(4, data.gws.length - 1)] ?? 1);

  const scenario: Scenario =
    kind === "none" ? { kind: "frozen", fromGw: "first" } : kind === "frozen" ? { kind: "frozen", fromGw } : kind === "captain" ? { kind: "bestCaptain" } : { kind: "noHits" };
  const table = useMemo(() => leagueScenario(data, scenario, s), [data, s, kind, fromGw]); // eslint-disable-line react-hooks/exhaustive-deps
  const awards = useMemo(() => leagueAwards(data, s), [data, s]);
  const r = correlation(
    awards.per.map((p) => p.stability.perWeek),
    awards.per.map((p) => p.actual),
  );

  const label: Record<Kind, string> = {
    none: "If nobody had made a transfer",
    frozen: `If everyone had stopped transferring after GW${fromGw}`,
    captain: "If everyone had picked the best captain every week",
    hits: "If nobody had taken a hit",
  };

  const award = (title: string, who: string | undefined, value: string, note?: string) => (
    <div className="flex min-h-14 items-center justify-between gap-3 px-4 py-2">
      <div className="min-w-0">
        <div className="text-xs text-secondary">{title}</div>
        <div className="truncate font-bold">{who ?? "–"}</div>
        {note && <div className="text-xs text-muted">{note}</div>}
      </div>
      <div className="shrink-0 text-lg font-extrabold">{value}</div>
    </div>
  );

  return (
    <div className="space-y-12">
      <section className="space-y-4">
        <div>
          <h3 className={h3}>Alternative league tables</h3>
          <p className="mt-1 text-sm text-secondary">Where everyone would finish under each scenario, against the real table over GW{data.gws[0]}–{s.to}.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Segmented
            label="Scenario"
            value={kind}
            onChange={setKind}
            options={[
              { value: "none", label: "No transfers" },
              { value: "frozen", label: "Stopped after…" },
              { value: "captain", label: "Best captain" },
              { value: "hits", label: "No hits" },
            ]}
          />
          {kind === "frozen" && (
            <select value={fromGw} onChange={(e) => setFromGw(Number(e.target.value))} className="min-h-10 rounded-md border border-line-strong bg-surface px-3 text-sm font-bold">
              {data.gws.map((g) => (
                <option key={g} value={g}>
                  GW{g}
                </option>
              ))}
            </select>
          )}
        </div>
        {(kind === "none" || kind === "frozen") && <SettingsPanel s={s} set={setS} gws={data.gws} />}
        <p className="text-sm font-bold">{label[kind]}</p>
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full min-w-[520px] text-sm">
            <thead className="bg-surface-3 text-xs">
              <tr>
                <th className="h-10 w-10 pl-4 text-right font-bold">#</th>
                <th className="px-3 text-left font-bold">Manager</th>
                <th className="px-3 text-right font-bold">Scenario</th>
                <th className="px-3 text-right font-bold">Actual</th>
                <th className="px-3 text-right font-bold">Diff</th>
                <th className="pr-4 text-right font-bold">Real rank</th>
              </tr>
            </thead>
            <tbody>
              {table.map((row) => {
                const moved = row.actualRank - row.altRank;
                return (
                  <tr key={row.entry} data-entry={row.entry} className={`border-b border-line last:border-0 ${row.entry === me ? "" : ""}`}>
                    <td className="h-12 pl-4 text-right text-secondary">{row.altRank}</td>
                    <td className="px-3">
                      <div className="leading-tight font-bold">{row.name}</div>
                      <div className="text-xs leading-tight text-muted">{row.team}</div>
                    </td>
                    <td className="px-3 text-right text-base font-extrabold">{row.alt}</td>
                    <td className="px-3 text-right text-secondary">{row.actual}</td>
                    <td className={`px-3 text-right font-bold ${row.diff > 0 ? "text-success" : row.diff < 0 ? "text-error" : "text-muted"}`}>{signed(row.diff)}</td>
                    <td className="pr-4 text-right">
                      {row.actualRank}
                      {moved !== 0 && (
                        <span className={`ml-1.5 text-xs font-bold ${moved > 0 ? "text-success" : "text-error"}`} aria-label={moved > 0 ? `${moved} places higher` : `${-moved} places lower`}>
                          {moved > 0 ? `▲${moved}` : `▼${-moved}`}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-secondary">Arrows show how the scenario table differs from the real one.</p>
      </section>

      <section className="space-y-4">
        <div>
          <h3 className={h3}>Decision awards</h3>
          <p className="mt-1 text-sm text-secondary">Up to GW{s.to}, using the simulation settings above.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="divide-y divide-line rounded-lg border border-line bg-surface">
            {(awards.mostFromTransfersActive?.activeGain ?? 0) > 0
              ? award("Gained most from active management", awards.mostFromTransfersActive?.m.name, signed(awards.mostFromTransfersActive!.activeGain), "vs keeping their first squad")
              : award("Gained most from active management", "Nobody", "", "everyone would have scored more keeping their first squad")}
            {award("Most effective transfers", awards.bestTransfers?.m.name, signed(awards.bestTransfers?.transferNet ?? 0), "net points from transfers")}
            {award("Strongest initial squad", awards.strongestInitial?.m.name, `${awards.strongestInitial?.initial ?? 0}`, "points if never changed")}
          </div>
          <div className="divide-y divide-line rounded-lg border border-line bg-surface">
            {award("Best captaincy", awards.bestCaptaincy?.m.name, awards.bestCaptaincy ? `−${awards.bestCaptaincy.capLost}` : "–", "fewest points lost to the armband")}
            {award("Lost most to decisions", awards.mostLost?.m.name, awards.mostLost ? `−${Math.round(awards.mostLost.decisionLoss)}` : "–", "captaincy, losing transfers and hits")}
            {award(
              "Would have done better doing nothing",
              awards.betterDoingNothing.length ? awards.betterDoingNothing.map((p) => p.m.name).join(", ") : "Nobody",
              awards.betterDoingNothing[0] ? signed(-awards.betterDoingNothing[0].activeGain) : "",
            )}
          </div>
        </div>
        {r !== null && (
          <p className="text-sm text-secondary">
            Squad stability: transfers per week vs points has a correlation of <span className="font-bold text-primary">{r.toFixed(2)}</span> in this league (
            {Math.abs(r) < 0.2 ? "no real link" : `${Math.abs(r) < 0.5 ? "a weak" : "a strong"} link: ${r > 0 ? "busier managers scored more" : "steadier squads scored more"}`}).
          </p>
        )}
      </section>
    </div>
  );
}
