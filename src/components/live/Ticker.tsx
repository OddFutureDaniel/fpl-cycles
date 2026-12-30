import type { TickerMatch } from "@/lib/live";

const kickoff = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("en-GB", { weekday: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" })
    : "TBC";

function Side({ events }: { events: TickerMatch["events"] }) {
  const goals = events.filter((e) => e.kind !== "assist");
  const assists = events.filter((e) => e.kind === "assist");
  return (
    <div className="min-w-0 space-y-0.5">
      {goals.map((g) => (
        <div key={g.name + g.kind} className="truncate">
          {g.name}
          {g.kind === "og" ? " (OG)" : ""}{" "}
          <span className="text-[10px] font-bold" aria-label={`${g.count} goal${g.count > 1 ? "s" : ""}`}>
            G{g.count > 1 ? `×${g.count}` : ""}
          </span>
        </div>
      ))}
      {assists.map((a) => (
        <div key={a.name} className="truncate text-secondary">
          {a.name} <span className="text-[10px] font-bold">A{a.count > 1 ? `×${a.count}` : ""}</span>
        </div>
      ))}
    </div>
  );
}

export function Ticker({ matches }: { matches: TickerMatch[] }) {
  return (
    <div className="-mx-4 overflow-x-auto px-4 pb-1">
      <div className="flex w-max gap-2">
        {matches.map((m) => (
          <div
            key={m.id}
            className={`w-56 shrink-0 rounded-lg border bg-surface p-3 text-xs ${m.state === "live" ? "border-live" : "border-line"}`}
          >
            <div className="mb-2 flex items-center justify-between text-xs font-bold">
              {m.state === "live" ? (
                <span className="flex items-center gap-1.5 text-live">
                  <span className="size-1.5 animate-pulse rounded-full bg-live" />
                  {m.minutes}′
                </span>
              ) : (
                <span className="text-secondary">{m.state === "ft" ? "Full time" : kickoff(m.kickoff)}</span>
              )}
            </div>
            <div className="flex items-center justify-between text-base font-bold">
              <span>{m.home}</span>
              <span className="text-xl font-extrabold">
                {m.state === "upcoming" ? "v" : `${m.homeScore} – ${m.awayScore}`}
              </span>
              <span>{m.away}</span>
            </div>
            {m.events.length > 0 && (
              <div className="mt-2 grid grid-cols-2 gap-2 border-t border-line pt-2">
                <Side events={m.events.filter((e) => e.side === "h")} />
                <div className="text-right">
                  <Side events={m.events.filter((e) => e.side === "a")} />
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
