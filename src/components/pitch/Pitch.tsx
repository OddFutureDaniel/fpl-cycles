// Shared football pitch (design spec section 16): used by the Live squad view and Review squad history.
import { kitSrc } from "@/lib/kits";

export type Pos = 1 | 2 | 3 | 4;
const POS_LABEL: Record<Pos, string> = { 1: "GK", 2: "DEF", 3: "MID", 4: "FWD" };

export interface PitchPlayer {
  id: number;
  name: string;
  team: string;
  pos: Pos;
  /** Points before any multiplier */
  points: number;
  multiplier: number;
  isCaptain: boolean;
  isVice: boolean;
  subIn?: boolean;
  subOut?: boolean;
  /** Cross the name out (e.g. benched mid-match) */
  struck?: boolean;
  /** Small line under the points, e.g. "LEE · 90′ · 2b*" */
  meta: string;
  /** Live status dot; omit for past gameweeks */
  status?: "to-play" | "playing" | "done" | "blank";
  /** Slot 1–15 as picked */
  position: number;
}

const DOT = { "to-play": "bg-white/40", playing: "bg-[var(--color-pink)] animate-pulse", done: "bg-brand-green", blank: "bg-white/20" };

/** One player: kit, purple name bar, white points bar */
export function PlayerTile({ p, onClick }: { p: PitchPlayer; onClick?: () => void }) {
  const badge = p.subIn || p.subOut ? "substitute" : p.isCaptain ? "captain" : p.isVice ? "vice-captain" : null;
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      onClick={onClick}
      className={`group relative flex max-w-[7.5rem] min-w-0 flex-1 basis-0 flex-col items-center text-center ${p.subOut ? "opacity-50" : ""}`}
    >
      {badge && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/icons/${badge}.png`}
          alt={badge === "substitute" ? (p.subIn ? "Subbed in" : "Subbed out") : badge === "captain" ? "Captain" : "Vice-captain"}
          width={20}
          height={20}
          className="absolute top-0 left-0 z-10 size-4 sm:left-1 sm:size-5"
        />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={kitSrc(p.team, p.pos === 1)}
        alt=""
        width={64}
        height={84}
        className={`h-11 w-auto drop-shadow-sm sm:h-16 ${onClick ? "transition-transform duration-150 group-hover:-translate-y-0.5" : ""}`}
      />
      <span className="mt-0.5 flex w-full min-w-0 items-center justify-center gap-1 rounded-t-sm bg-primary px-1 py-0.5 text-[11px] font-bold text-white sm:text-sm">
        {p.status && <span className={`size-1.5 shrink-0 rounded-full ${DOT[p.status]}`} />}
        <span className={`truncate ${p.struck ? "line-through decoration-[var(--color-pink)]" : ""}`}>{p.name}</span>
      </span>
      <span className="w-full rounded-b-sm bg-surface px-1 py-0.5 leading-tight">
        <span className="block text-sm font-bold sm:text-base">
          {p.points * Math.max(p.multiplier, 1)}
          {p.multiplier > 1 && <span className="ml-0.5 text-[10px] font-normal text-secondary">×{p.multiplier}</span>}
        </span>
        <span className="block truncate text-[9px] text-secondary sm:text-[11px]">{p.meta}</span>
      </span>
    </Tag>
  );
}

/** Starting XI on a striped pitch, formation taken from the squad itself, bench below */
export function Pitch({ players, onPlayer, benchNote }: { players: PitchPlayer[]; onPlayer?: (p: PitchPlayer) => void; benchNote?: string }) {
  const starters = players.filter((p) => p.position <= 11);
  const bench = players.filter((p) => p.position > 11).sort((a, b) => a.position - b.position);
  return (
    <div className="min-w-0 overflow-hidden rounded-lg">
      <div className="space-y-3 bg-[repeating-linear-gradient(180deg,var(--pitch-green)_0_44px,var(--pitch-green-alternate)_44px_88px)] px-1.5 py-4 sm:px-4 sm:py-6">
        {([1, 2, 3, 4] as const).map((pos) => (
          <div key={pos} className="flex justify-center gap-1 sm:gap-3" aria-label={POS_LABEL[pos]}>
            {starters
              .filter((p) => p.pos === pos)
              .map((p) => (
                <PlayerTile key={p.id} p={p} onClick={onPlayer && (() => onPlayer(p))} />
              ))}
          </div>
        ))}
      </div>
      <div className="bg-bench px-1.5 pt-2 pb-3 sm:px-4">
        <div className="mb-2 text-center text-xs font-bold text-secondary">
          Bench{benchNote && ` · ${benchNote}`}
        </div>
        <div className="flex justify-center gap-1 sm:gap-3">
          {bench.map((p) => (
            <PlayerTile key={p.id} p={p} onClick={onPlayer && (() => onPlayer(p))} />
          ))}
        </div>
      </div>
    </div>
  );
}
