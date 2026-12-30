import { cycleGameweeks, cycleStatus } from "@/lib/cycles";
import type { LeagueData } from "@/lib/league";
import { cycleStandings } from "@/lib/scoring";
import type { Cycle } from "@/lib/types";
import { listForfeits, usingMemoryStore } from "@/lib/forfeits";
import { useFixture } from "@/lib/league";
import { readVoter } from "@/lib/voter";
import { ForfeitBoard } from "./forfeits/ForfeitBoard";
import { Card, GapCell, gwRange, h2, RankCell, row, ScoreCell, StatusBadge, Th, thead } from "./ui";

export async function CycleTable({ data, cycle }: { data: LeagueData; cycle: Cycle }) {
  const status = cycleStatus(cycle, data.gwMap);
  const rows = cycleStandings(data.managers, cycle, data.gwMap);
  const gwIds = cycleGameweeks(cycle);
  const winners = rows.filter((r) => r.winner);
  const remaining = gwIds.filter((id) => !data.gwMap.get(id)?.final).length;
  // Bottom of the cycle does the forfeit (joint if tied)
  const bottomRank = Math.max(...rows.map((r) => r.rank));
  const losers = status === "upcoming" ? [] : rows.filter((r) => r.rank === bottomRank && rows.length > 1);
  const forfeits = await listForfeits(cycle.number, await readVoter()).catch(() => []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 className={h2}>Cycle {cycle.number}</h2>
        <span className="text-secondary">{gwRange(cycle.start, cycle.end)}</span>
        <StatusBadge status={status} />
        {status === "live" && (
          <span className="text-[13px] text-secondary">
            {remaining} gameweek{remaining === 1 ? "" : "s"} to go
            {/* Gameweek columns (and so pink scores) only show from the sm breakpoint */}
            <span className="hidden sm:inline"> · <span className="text-live">pink</span> scores are provisional</span>
          </span>
        )}
      </div>

      {winners.length > 0 && (
        <div className="flex items-center gap-3 rounded-lg bg-gold-bg px-4 py-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/rank-1.png" alt="" width={32} height={32} />
          <div>
            <div className="text-xs font-bold text-gold">{winners.length > 1 ? "Joint winners" : "Winner"}</div>
            <div className="text-lg font-bold">
              {winners.map((w) => w.name).join(" & ")} <span className="font-normal text-secondary">· {winners[0].total} pts</span>
            </div>
          </div>
        </div>
      )}

      {status === "upcoming" ? (
        <Card className="px-4 py-10 text-center text-secondary">
          This cycle starts at the GW{cycle.start} deadline.
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead className={thead}>
              <tr>
                <Th className="text-right">#</Th>
                <Th className="text-left">Manager</Th>
                {gwIds.map((id) => (
                  <Th key={id} className="hidden text-right sm:table-cell">
                    GW{id}
                  </Th>
                ))}
                <Th className="text-right">Pts</Th>
                <Th className="text-right">Gap</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.entry} data-entry={r.entry} className={`${row} ${r.winner ? "bg-gold-bg/60" : ""}`}>
                  <RankCell rank={r.rank} highlight={r.winner} />
                  <td className="px-2 py-3 sm:px-4">
                    <div className="leading-tight font-bold">{r.name}</div>
                    <div className="text-xs text-muted leading-tight">
                      {r.team}
                      {r.missed > 0 && <span className="ml-1.5 text-live">· joined late ({r.missed} GW missed)</span>}
                      {status === "complete" && losers.includes(r) && (
                        <span className="ml-1.5 rounded-sm bg-error-bg px-1 text-[10px] font-bold text-error">Forfeit</span>
                      )}
                    </div>
                  </td>
                  {r.gws.map((s, i) => (
                    <ScoreCell key={gwIds[i]} score={s} provisional={!data.gwMap.get(gwIds[i])?.final} />
                  ))}
                  <td className="px-2 py-3 text-right text-base font-extrabold sm:px-4">{r.total}</td>
                  <GapCell gap={r.gap} />
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {usingMemoryStore && !useFixture && process.env.NODE_ENV === "production" && (
        <p className="rounded-md bg-warning-bg px-3 py-2 text-sm text-warning">
          Forfeit storage isn’t connected, so suggestions won’t be saved. Add the Upstash Redis integration in Vercel.
        </p>
      )}
      <ForfeitBoard
        key={cycle.number}
        cycle={cycle.number}
        endGw={cycle.end}
        open={status !== "complete"}
        initial={forfeits}
        loser={losers.length ? losers.map((l) => l.name).join(" & ") : null}
      />
    </div>
  );
}
