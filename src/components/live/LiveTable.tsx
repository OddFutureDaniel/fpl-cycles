"use client";

import { Fragment, useCallback, useMemo, useState } from "react";
import type { LiveRow } from "@/lib/league";
import type { SquadPlayer } from "@/lib/live";
import { Pitch, type PitchPlayer } from "../pitch/Pitch";
import { ChipTag, Segmented } from "../ui";
import { PlayerModal } from "./PlayerModal";

const left = (r: LiveRow) => r.toPlay + r.playing;

type Key = "rank" | "movement" | "name" | "net" | "total" | "gap" | "captain" | "chip" | "autoSubs" | "bps" | "defcon" | "status" | "overallRank";

// Sort value per column; the first click sorts the "best" way round for each
const COLUMNS: { key: Key; label: string; title?: string; align?: "left"; value: (r: LiveRow) => number | string; desc?: boolean; hide?: string }[] = [
  { key: "rank", label: "#", value: (r) => r.rank },
  { key: "movement", label: "", title: "Places moved this gameweek", value: (r) => r.movement, desc: true },
  { key: "name", label: "Team", align: "left", value: (r) => r.name.toLowerCase() },
  { key: "net", label: "GW", title: "Live gameweek points, net of hits", value: (r) => r.net, desc: true },
  { key: "total", label: "Total", value: (r) => r.total, desc: true },
  { key: "gap", label: "Gap", value: (r) => r.gap },
  { key: "captain", label: "Cpt", align: "left", value: (r) => r.captain.toLowerCase(), hide: "hidden sm:table-cell" },
  { key: "chip", label: "Chip", value: (r) => r.chip ?? "", desc: true, hide: "hidden sm:table-cell" },
  { key: "autoSubs", label: "Auto-sub", value: (r) => r.autoSubs.length, desc: true, hide: "hidden md:table-cell" },
  { key: "bps", label: "BPS", value: (r) => r.bps, desc: true, hide: "hidden md:table-cell" },
  { key: "defcon", label: "DEFCON", value: (r) => r.defcon, desc: true, hide: "hidden md:table-cell" },
  { key: "status", label: "Status", title: "Players still to play or playing", value: (r) => left(r), desc: true, hide: "hidden sm:table-cell" },
  { key: "overallRank", label: "OR", title: "Overall rank", value: (r) => r.overallRank ?? Infinity, hide: "hidden lg:table-cell" },
];

const fmtRank = (n: number | null) => (n == null ? "–" : n >= 1e6 ? `${(n / 1e6).toFixed(2)}m` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n));

export function LiveTable({ rows: liveRows, final }: { rows: LiveRow[]; final: boolean }) {
  // "Confirmed only" strips unconfirmed bonus so the table matches FPL's own league page
  const [confirmedOnly, setConfirmedOnly] = useState(false);
  const rows = useMemo(() => (confirmedOnly ? withoutProvisionalBonus(liveRows) : liveRows), [liveRows, confirmedOnly]);
  const hasProvisional = liveRows.some((r) => r.provisionalBonus > 0);
  const [sort, setSort] = useState<{ key: Key; desc: boolean }>({ key: "rank", desc: false });
  const [open, setOpen] = useState<number | null>(null);
  const [player, setPlayer] = useState<SquadPlayer | null>(null);
  const closePlayer = useCallback(() => setPlayer(null), []);

  const sorted = useMemo(() => {
    const col = COLUMNS.find((c) => c.key === sort.key)!;
    return [...rows].sort((a, b) => {
      const [x, y] = [col.value(a), col.value(b)];
      const cmp = typeof x === "string" ? x.localeCompare(String(y)) : x - (y as number);
      return (sort.desc ? -cmp : cmp) || a.rank - b.rank;
    });
  }, [rows, sort]);

  const toggleSort = (key: Key) =>
    setSort((s) => (s.key === key ? { key, desc: !s.desc } : { key, desc: !!COLUMNS.find((c) => c.key === key)?.desc }));

  return (
    <>
      {hasProvisional && (
        <div className="mb-3 flex items-center justify-end gap-2 text-xs">
          <span className="font-bold text-secondary">Bonus</span>
          <Segmented
            size="sm"
            label="Bonus"
            value={confirmedOnly ? "confirmed" : "live"}
            onChange={(v) => setConfirmedOnly(v === "confirmed")}
            options={[
              { value: "live", label: "Live" },
              { value: "confirmed", label: "Confirmed only" },
            ]}
          />
        </div>
      )}
      <div className="overflow-hidden rounded-lg border border-line bg-surface">
        <table className="w-full text-sm">
          <thead className="bg-surface-3">
            <tr>
              {COLUMNS.map((c) => (
                <th
                  key={c.key}
                  title={c.title}
                  aria-sort={sort.key === c.key ? (sort.desc ? "descending" : "ascending") : undefined}
                  className={`h-10 px-2 text-xs font-bold sm:px-3 ${c.align === "left" ? "text-left" : "text-right"} ${c.hide ?? ""}`}
                >
                  <button
                    onClick={() => toggleSort(c.key)}
                    className={`whitespace-nowrap hover:text-primary ${sort.key === c.key ? "text-primary underline decoration-2 underline-offset-4" : "text-secondary"}`}
                  >
                    {c.label}
                    {sort.key === c.key && (sort.desc ? " ↓" : " ↑")}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((r) => (
              <Fragment key={r.entry}>
                <tr
                  data-entry={r.entry}
                  onClick={() => setOpen(open === r.entry ? null : r.entry)}
                  className={`cursor-pointer border-b border-line transition-colors duration-150 hover:bg-surface-2 ${open === r.entry ? "bg-selected" : ""}`}
                  aria-expanded={open === r.entry}
                >
                  <td className="w-8 py-3 pr-1 pl-3 text-right text-secondary">{r.rank}</td>
                  <td className="w-8 px-1 text-right text-xs font-bold">
                    {r.movement > 0 ? (
                      <span className="text-success" aria-label={`up ${r.movement}`}>▲{r.movement}</span>
                    ) : r.movement < 0 ? (
                      <span className="text-error" aria-label={`down ${-r.movement}`}>▼{-r.movement}</span>
                    ) : null}
                  </td>
                  <td className="py-3 pr-2 pl-1">
                    <div className="leading-tight font-bold">{r.name}</div>
                    <div className="text-xs leading-tight text-muted">{r.team}</div>
                  </td>
                  <td className={`px-2 text-right font-bold sm:px-3 ${final ? "" : "text-live"}`}>
                    {r.net}
                    {r.hits > 0 && <sup className="ml-0.5 text-[10px] font-normal text-muted">−{r.hits}</sup>}
                  </td>
                  <td className="px-2 text-right text-base font-extrabold sm:px-3">{r.total}</td>
                  <td className="px-2 text-right text-muted sm:px-3">{r.gap ? `−${r.gap}` : "–"}</td>
                  <td className="hidden px-2 sm:table-cell sm:px-3">
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      {r.captain}
                      {r.viceActive && (
                        <span
                          className="inline-flex items-center gap-0.5 text-xs font-bold text-secondary"
                          title={r.viceProvisional ? "Captain not on the pitch: vice has the armband unless he comes on" : "Vice-captain activated"}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src="/icons/vice-captain.png" alt="Vice-captain" width={16} height={16} />
                          {r.viceProvisional && "?"}
                        </span>
                      )}
                    </span>
                  </td>
                  <td className="hidden px-2 text-right sm:table-cell sm:px-3">{r.chip && <ChipTag chip={r.chip} />}</td>
                  <td className="hidden px-2 text-right text-xs md:table-cell sm:px-3" title={r.autoSubs.map((s) => `${s.out} → ${s.in}`).join(", ")}>
                    {r.autoSubs.length ? `${r.autoSubs.length} ${r.autoSubsConfirmed ? "" : "(pred.)"}` : "–"}
                  </td>
                  <td className="hidden px-2 text-right md:table-cell sm:px-3">{r.bps}</td>
                  <td className="hidden px-2 text-right md:table-cell sm:px-3">{r.defcon || "–"}</td>
                  <td className="hidden px-2 text-right text-xs sm:table-cell sm:px-3">
                    {left(r) === 0 ? (
                      <span className="text-muted">Done</span>
                    ) : (
                      <span className="whitespace-nowrap">
                        {r.playing > 0 && <span className="text-live">{r.playing} live</span>}
                        {r.playing > 0 && r.toPlay > 0 && " · "}
                        {r.toPlay > 0 && <span>{r.toPlay} to play</span>}
                      </span>
                    )}
                  </td>
                  <td className="hidden py-3 pr-4 pl-2 text-right text-muted lg:table-cell">{fmtRank(r.overallRank)}</td>
                </tr>
                {open === r.entry && (
                  <tr>
                    <td colSpan={COLUMNS.length} className="border-b border-line bg-surface-2 px-1.5 py-4 sm:px-4">
                      <Breakdown row={r} onPlayer={setPlayer} />
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-secondary">
        Tap a row for the squad, then a player for their last five gameweeks. Bonus marked * and auto-subs marked (pred.) are predicted until FPL confirms them.
      </p>
      {player && <PlayerModal player={player} onClose={closePlayer} />}
    </>
  );
}

const toPitch = (p: SquadPlayer): PitchPlayer => ({
  ...p,
  struck: p.benched && p.multiplier > 0,
  meta: `${p.team} · ${p.benched ? "not on" : `${p.minutes}′`}${p.bonus > 0 ? ` · ${p.bonus}b${p.bonusProvisional ? "*" : ""}` : ""}${p.defcon > 0 ? " · DC" : ""}`,
});

function Breakdown({ row, onPlayer }: { row: LiveRow; onPlayer: (p: SquadPlayer) => void }) {
  return (
    // contain:inline-size stops the squad from widening the table; it fits whatever width the row has
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 [contain:inline-size] lg:grid-cols-[minmax(0,1fr)_17rem]">
      <Pitch
        players={row.squad.map(toPitch)}
        onPlayer={(p) => onPlayer(row.squad.find((x) => x.id === p.id)!)}
        benchNote={row.chip === "bboost" ? "Bench Boost active" : undefined}
      />

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 self-start rounded-lg border border-line bg-surface p-4 text-sm lg:grid-cols-1">
        <Item label="Gameweek">
          {row.points} pts{row.hits > 0 && ` − ${row.hits} hit = ${row.net}`}
        </Item>
        <Item label="Captain">
          {row.captain}
          {row.viceActive && (row.viceProvisional ? " (vice, captain not on yet)" : " (vice activated)")}
        </Item>
        <Item label="Bonus">{row.bonus} pts</Item>
        <Item label="Auto-subs">
          {row.autoSubs.length
            ? row.autoSubs.map((s) => `${s.out} → ${s.in}`).join(", ") + (row.autoSubsConfirmed ? "" : " (predicted)")
            : "None"}
        </Item>
        <Item label="Transfers this GW">
          {row.transfers.length ? (
            <ul>
              {row.transfers.map((t, i) => (
                <li key={i}>
                  <span className="text-error" aria-label="out">↓ {t.out}</span> <span className="text-success" aria-label="in">↑ {t.in}</span>
                </li>
              ))}
            </ul>
          ) : (
            "None"
          )}
        </Item>
        <Item label="Free transfers next GW">
          {row.freeTransfers} <span className="text-xs font-normal text-muted">(estimate)</span>
        </Item>
      </dl>
    </div>
  );
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-secondary">{label}</dt>
      <dd className="font-bold">{children}</dd>
    </div>
  );
}

/** Re-ranks the table with unconfirmed bonus taken off; movement keeps its pre-gameweek baseline. */
function withoutProvisionalBonus(rows: LiveRow[]): LiveRow[] {
  const adjusted = rows.map((r) => ({
    ...r,
    net: r.net - r.provisionalBonus,
    points: r.points - r.provisionalBonus,
    total: r.total - r.provisionalBonus,
    bonus: r.bonus - r.provisionalBonus,
    before: r.rank + r.movement,
  }));
  const leader = Math.max(...adjusted.map((r) => r.total));
  return adjusted.map(({ before, ...r }) => {
    const rank = 1 + adjusted.filter((o) => o.total > r.total).length;
    return { ...r, rank, gap: leader - r.total, movement: before - rank };
  });
}
