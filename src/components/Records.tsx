import Link from "next/link";
import { cycleStatus } from "@/lib/cycles";
import type { LeagueData } from "@/lib/league";
import { forfeitLeaders } from "@/lib/forfeits";
import { cycleStandings, cycleWinners, gameweekTopScorers } from "@/lib/scoring";
import { Card, gwRange, h2, h3, StatusBadge } from "./ui";

export async function Records({ data }: { data: LeagueData }) {
  const champions = new Map(cycleWinners(data.managers, data.cycles, data.gwMap).map((c) => [c.cycle.number, c]));
  const forfeits = await forfeitLeaders([...champions.keys()]).catch(() => new Map());
  // Bottom of each completed cycle, joint if tied
  const losers = new Map(
    [...champions.keys()].map((n) => {
      const rows = cycleStandings(data.managers, data.cycles[n - 1], data.gwMap);
      const bottom = Math.max(...rows.map((r) => r.rank));
      return [n, rows.filter((r) => r.rank === bottom).map((r) => r.name).join(" & ")];
    }),
  );
  const topScorers = gameweekTopScorers(data.managers, data.gameweeks).reverse();

  const winCounts = new Map<string, number>();
  for (const { winners } of champions.values()) {
    for (const w of winners) winCounts.set(w.name, (winCounts.get(w.name) ?? 0) + 1);
  }
  const leaderboard = [...winCounts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

  return (
    <div className="space-y-12">
      <section className="space-y-3">
        <h2 className={h2}>Cycle champions</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.cycles.map((cycle) => {
            const status = cycleStatus(cycle, data.gwMap);
            const champ = champions.get(cycle.number);
            const leader = status === "live" ? cycleStandings(data.managers, cycle, data.gwMap)[0] : null;
            return (
              <Link key={cycle.number} href={`/?view=cycle-${cycle.number}`} className="block">
                <Card className={`h-full p-4 transition-colors duration-150 hover:bg-surface-2 ${champ ? "border-gold/40" : ""}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold">
                      Cycle {cycle.number} <span className="font-normal text-secondary">{gwRange(cycle.start, cycle.end)}</span>
                    </span>
                    <StatusBadge status={status} />
                  </div>
                  <div className="mt-2 min-h-12">
                    {champ ? (
                      <>
                        <div className="flex items-center gap-2 text-lg font-bold">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src="/icons/rank-1.png" alt="Winner" width={20} height={20} />
                          {champ.winners.map((w) => w.name).join(" & ")}
                        </div>
                        <div className="text-[13px] text-secondary">{champ.score} pts{champ.winners.length > 1 && " · joint"}</div>
                        <div className="mt-2 border-t border-line pt-2 text-xs">
                          <span className="font-bold text-error">Forfeit: {losers.get(cycle.number)}</span>
                          <div className="text-secondary">{forfeits.get(cycle.number)?.text ?? "No forfeit voted"}</div>
                        </div>
                      </>
                    ) : leader ? (
                      <>
                        <div className="text-[13px] text-secondary">Currently leading</div>
                        <div className="font-bold">{leader.name} · {leader.total}</div>
                      </>
                    ) : (
                      <div className="text-[13px] text-muted">Not started</div>
                    )}
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-2">
        <section className="space-y-3">
          <h3 className={h3}>Most cycle wins</h3>
          <Card className="divide-y divide-line">
            {leaderboard.length === 0 && <p className="px-4 py-6 text-center text-secondary">No completed cycles yet.</p>}
            {leaderboard.map(([name, wins]) => (
              <div key={name} className="flex min-h-12 items-center justify-between px-4 text-sm">
                <span className="font-bold">{name}</span>
                <span className="font-extrabold text-gold">
                  {wins} <span className="text-xs font-bold">{wins === 1 ? "win" : "wins"}</span>
                </span>
              </div>
            ))}
          </Card>
        </section>

        <section className="space-y-3">
          <h3 className={h3}>Manager of the gameweek</h3>
          <Card className="divide-y divide-line">
            {topScorers.map((t) => (
              <div key={t.gw} className="flex min-h-12 items-center justify-between gap-3 px-4 text-sm">
                <span className="w-12 text-secondary">GW{t.gw}</span>
                <span className="flex-1 font-bold">{t.managers.map((m) => m.name).join(" & ")}</span>
                <span className={`font-extrabold ${t.final ? "" : "text-live"}`}>{t.score}</span>
              </div>
            ))}
          </Card>
        </section>
      </div>
    </div>
  );
}
