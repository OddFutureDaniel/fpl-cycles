import type { CycleStatus, GwScore } from "@/lib/types";

export const gwRange = (start: number, end: number) => `GW${start}–${end}`;

/* Shared class strings so every button, input and segmented control matches the spec */
export const btn = {
  primary:
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-brand-green px-5 text-sm font-bold text-primary transition-colors duration-150 hover:bg-brand-green-hover active:bg-brand-green-active disabled:cursor-not-allowed disabled:bg-disabled disabled:text-muted",
  secondary:
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary px-5 text-sm font-bold text-white transition-colors duration-150 hover:bg-primary/90 disabled:cursor-not-allowed disabled:bg-disabled disabled:text-muted",
  tertiary:
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-line px-4 text-sm font-bold text-primary transition-colors duration-150 hover:bg-surface-2 disabled:cursor-not-allowed disabled:text-muted",
};

export const input =
  "min-h-11 w-full rounded-md border border-line-strong bg-surface px-3.5 text-sm text-primary outline-none transition-colors duration-150 focus:border-primary disabled:bg-surface-3";

/** Segmented control for switching closely related views */
export function Segmented<T extends string>(props: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  size?: "sm" | "md";
}) {
  const h = props.size === "sm" ? "min-h-8 px-3 text-xs" : "min-h-10 px-4 text-sm";
  return (
    <div role="group" aria-label={props.label} className="inline-flex flex-wrap rounded-md bg-surface-3 p-1">
      {props.options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => props.onChange(o.value)}
          aria-pressed={props.value === o.value}
          className={`${h} rounded-[4px] font-bold transition-colors duration-150 ${
            props.value === o.value ? "bg-surface text-primary shadow-sm" : "text-secondary hover:text-primary"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const STATUS_STYLE: Record<CycleStatus, string> = {
  complete: "bg-success-bg text-success",
  live: "bg-live-bg text-live",
  upcoming: "bg-surface-3 text-muted",
};
const STATUS_LABEL: Record<CycleStatus, string> = { complete: "Final", live: "In progress", upcoming: "Upcoming" };

export function StatusBadge({ status }: { status: CycleStatus }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS_STYLE[status]}`}>
      {status === "live" && <span className="size-1.5 animate-pulse rounded-full bg-live" />}
      {STATUS_LABEL[status]}
    </span>
  );
}

/* Table cells: 12px 16px padding on larger screens, tighter on phones */
export const cell = "px-2 py-3 sm:px-4";

export function ManagerCell({ name, team }: { name: string; team: string }) {
  return (
    <td className={`${cell} text-left`}>
      <div className="leading-tight font-bold">{name}</div>
      <div className="text-xs leading-tight text-muted">{team}</div>
    </td>
  );
}

/** Rank; a winner gets the gold 1 badge from the Figma kit */
export function RankCell({ rank, highlight }: { rank: number; highlight?: boolean }) {
  return (
    <td className="w-10 py-3 pr-1 pl-3 text-right sm:pl-4">
      {highlight ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/icons/rank-1.png" alt={`${rank}`} width={22} height={22} className="ml-auto inline-block" />
      ) : (
        <span className="text-secondary">{rank}</span>
      )}
    </td>
  );
}

export function GapCell({ gap }: { gap: number }) {
  return <td className={`${cell} text-right text-muted`}>{gap === 0 ? "–" : `−${gap}`}</td>;
}

const CHIP_LABEL: Record<string, string> = { "3xc": "TC", bboost: "BB", freehit: "FH", wildcard: "WC", manager: "AM" };
export const chipLabel = (chip: string) => CHIP_LABEL[chip] ?? chip;

export function ChipTag({ chip }: { chip: string }) {
  return <span className="rounded-sm bg-primary px-1 py-px text-[10px] font-bold text-white">{chipLabel(chip)}</span>;
}

/** Net points, with hits and chips as small annotations. Pink while provisional. */
export function ScoreCell({ score, provisional }: { score: GwScore | null; provisional?: boolean }) {
  return (
    <td className={`hidden ${cell} text-right sm:table-cell`}>
      {score ? (
        <span className={provisional ? "text-live" : undefined}>
          {score.net}
          {score.hits > 0 && <sup className="ml-0.5 text-[10px] text-muted">−{score.hits}</sup>}
          {score.chip && (
            <span className="ml-1 align-middle">
              <ChipTag chip={score.chip} />
            </span>
          )}
        </span>
      ) : (
        <span className="text-line-strong">·</span>
      )}
    </td>
  );
}

/** Table header cell: 40px, 12px bold, sentence case, on the tertiary surface (see `thead`) */
export function Th({ children, className = "" }: { children?: React.ReactNode; className?: string }) {
  return <th className={`h-10 px-2 text-xs font-bold text-primary sm:px-4 ${className}`}>{children}</th>;
}

export const thead = "bg-surface-3";
export const row = "border-b border-line last:border-0 transition-colors duration-150 hover:bg-surface-2";

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <section className={`rounded-lg border border-line bg-surface ${className}`}>{children}</section>;
}

/** Section heading sizes from the type scale */
export const h2 = "text-2xl font-bold md:text-[32px] md:leading-[1.15]";
export const h3 = "text-xl font-bold md:text-2xl";

/** Statistic (spec section 12): big number first, then the label and context */
export function Stat({ label, value, sub, tone }: { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: "up" | "down" }) {
  return (
    <div className="min-w-0">
      <div className={`text-[32px] leading-[1.1] font-extrabold ${tone === "up" ? "text-success" : tone === "down" ? "text-error" : ""}`}>{value}</div>
      <div className="mt-1 text-[13px] font-medium text-secondary">{label}</div>
      {sub && <div className="text-xs text-muted">{sub}</div>}
    </div>
  );
}

/** "+12" / "−12" / "0", with a proper minus sign */
export const signed = (n: number) => (n > 0 ? `+${Math.round(n)}` : n < 0 ? `−${Math.abs(Math.round(n))}` : "0");
export const toneOf = (n: number) => (n > 0 ? "up" : n < 0 ? "down" : undefined) as "up" | "down" | undefined;
