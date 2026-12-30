import { Suspense } from "react";
import { loadLive, type LeagueData, type LiveRow } from "@/lib/league";
import { headToHead, type H2HRow } from "@/lib/live";
import { Card, h2, h3 } from "../ui";
import { H2HPicker } from "./H2HPicker";

const CHIP: Record<string, string> = { bboost: "Bench Boost", "3xc": "Triple Captain", freehit: "Free Hit", wildcard: "Wildcard" };

export async function H2HView({ data, a, b }: { data: LeagueData; a?: number; b?: number }) {
  let live;
  try {
    live = await loadLive(data);
  } catch {
    live = null;
  }
  if (!live) return <p className="py-10 text-center text-muted">Live data is unavailable right now.</p>;

  // Default pair: top two in the live table
  const byEntry = new Map(live.table.map((r) => [r.entry, r]));
  const [first, second] = live.table;
  const A = byEntry.get(a ?? 0) ?? first;
  const B = byEntry.get(b ?? 0) && b !== A.entry ? byEntry.get(b!)! : A === first ? second : first;
  if (!A || !B) return <p className="py-10 text-center text-muted">Needs at least two managers.</p>;

  const { shared, diffs } = headToHead(A.squad, B.squad);
  const gwGap = A.net - B.net;
  const toPlay = (rows: H2HRow[], side: "a" | "b") =>
    rows.filter((r) => r[side] > r[side === "a" ? "b" : "a"] && (r.player.status === "to-play" || r.player.status === "playing")).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className={h2}>Head to head</h2>
        <span className="text-secondary">Gameweek {live.gw}</span>
      </div>

      <Suspense>
        <H2HPicker managers={data.managers.map(({ entry, name }) => ({ entry, name }))} a={A.entry} b={B.entry} />
      </Suspense>

      <div className="grid grid-cols-2 gap-3">
        <Side row={A} edge={toPlay(diffs, "a")} />
        <Side row={B} edge={toPlay(diffs, "b")} />
      </div>

      <div className="rounded-lg bg-surface-2 px-4 py-4 text-center">
        <div className="text-[13px] text-secondary">This gameweek</div>
        <div className="text-xl font-bold">
          {gwGap === 0 ? "Level" : `${gwGap > 0 ? A.name : B.name} up by ${Math.abs(gwGap)}`}
        </div>
        <div className="text-[13px] text-secondary">
          Season: {A.total === B.total ? "level" : `${A.total > B.total ? A.name : B.name} ahead by ${Math.abs(A.total - B.total)}`}
        </div>
      </div>

      <section className="space-y-3">
        <h3 className={h3}>Differentials</h3>
        <p className="text-sm text-secondary">Players who count for one side more than the other, including captaincy. Swing is the points difference they make.</p>
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-surface-3 text-xs">
              <tr>
                <th className="h-10 pl-3 text-left font-bold sm:pl-4">Player</th>
                <th className="px-2 text-right font-bold sm:px-4">Pts</th>
                <th className="px-2 text-center font-bold sm:px-4">{A.name.split(" ")[0]}</th>
                <th className="px-2 text-center font-bold sm:px-4">{B.name.split(" ")[0]}</th>
                <th className="pr-3 text-right font-bold sm:pr-4">Swing</th>
              </tr>
            </thead>
            <tbody>
              {diffs.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-secondary">Identical teams this week.</td>
                </tr>
              )}
              {diffs.map((r) => (
                <tr key={r.player.id} className="border-b border-line last:border-0">
                  <td className="py-3 pl-3 sm:pl-4">
                    <div className="font-bold">{r.player.name}</div>
                    <div className="text-xs text-muted">
                      {r.player.team} · {r.player.status === "to-play" ? "yet to play" : r.player.benched ? "not on" : `${r.player.minutes}′`}
                    </div>
                  </td>
                  <td className="px-2 text-right sm:px-4">{r.player.points}</td>
                  <td className="px-2 text-center sm:px-4">{mult(r.a)}</td>
                  <td className="px-2 text-center sm:px-4">{mult(r.b)}</td>
                  <td className={`pr-3 text-right font-extrabold sm:pr-4 ${r.swing > 0 ? "text-success" : r.swing < 0 ? "text-error" : "text-muted"}`}>
                    {r.swing > 0 ? `+${r.swing}` : r.swing}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="text-xs text-secondary">Swing is from {A.name}’s side: plus (green) helps them, minus (pink) helps {B.name}. Hits aren’t included here.</p>
      </section>

      {shared.length > 0 && (
        <section className="space-y-3">
          <h3 className={h3}>Shared ({shared.length})</h3>
          <p className="text-sm text-secondary">Cancel each other out.</p>
          <div className="flex flex-wrap gap-1.5">
            {shared.map((r) => (
              <span key={r.player.id} className="rounded-sm bg-surface-3 px-2 py-1 text-xs">
                <span className="font-bold">{r.player.name}</span> <span className="text-secondary">{r.player.points * r.a}</span>
              </span>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

const mult = (m: number) =>
  m === 0 ? (
    <span className="text-muted">–</span>
  ) : m === 1 ? (
    "✓"
  ) : (
    <span className="inline-flex items-center gap-0.5 font-bold">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icons/captain.png" alt="Captain" width={16} height={16} />×{m}
    </span>
  );

function Side({ row, edge }: { row: LiveRow; edge: number }) {
  return (
    <Card className="p-4 sm:p-6">
      <div data-entry={row.entry} className="truncate text-lg font-bold">{row.name}</div>
      <div className="truncate text-xs text-secondary">{row.team}</div>
      <div className="mt-3 text-[32px] leading-none font-extrabold sm:text-5xl">{row.net}</div>
      <div className="mt-1 text-xs text-secondary">
        GW pts{row.hits > 0 && ` (after −${row.hits})`} · rank {row.rank}
      </div>
      <dl className="mt-3 space-y-1 text-[13px]">
        <div>
          <dt className="inline text-secondary">Captain </dt>
          <dd className="inline font-bold">
            {row.captain}
            {row.viceActive && (row.viceProvisional ? " (VC?)" : " (VC)")}
          </dd>
        </div>
        {row.chip && (
          <div>
            <dt className="inline text-secondary">Chip </dt>
            <dd className="inline font-bold">{CHIP[row.chip] ?? row.chip}</dd>
          </div>
        )}
        <div>
          <dt className="inline text-secondary">Left to play </dt>
          <dd className="inline font-bold">
            {row.toPlay + row.playing}
            {edge > 0 && <span className="font-normal text-secondary"> ({edge} differential{edge > 1 ? "s" : ""})</span>}
          </dd>
        </div>
      </dl>
    </Card>
  );
}
