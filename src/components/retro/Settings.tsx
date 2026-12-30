"use client";

import { isRealistic, type SimSettings } from "@/lib/retro";
import { Segmented } from "../ui";

export function RealismTag({ s }: { s: SimSettings }) {
  return isRealistic(s) ? (
    <span className="rounded-full bg-[var(--color-info-bg)] px-2.5 py-0.5 text-xs font-bold text-[var(--color-info)]">Realistic: decisions made at the time</span>
  ) : (
    <span className="rounded-full bg-selected px-2.5 py-0.5 text-xs font-bold text-brand-purple">Hindsight: optimised after the fact</span>
  );
}

/** How hypothetical results are worked out. Shared by every simulation on the Review tab. */
export function SettingsPanel({ s, set, gws }: { s: SimSettings; set: (s: SimSettings) => void; gws: number[] }) {
  const row = (label: string, control: React.ReactNode, hint?: string) => (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
      <div>
        <div className="text-sm font-bold">{label}</div>
        {hint && <div className="text-xs text-muted">{hint}</div>}
      </div>
      {control}
    </div>
  );
  const onOff = (v: boolean, f: (v: boolean) => void, label: string) => (
    <Segmented size="sm" label={label} value={v ? "on" : "off"} onChange={(x) => f(x === "on")} options={[{ value: "on", label: "On" }, { value: "off", label: "Off" }]} />
  );
  return (
    <details className="group rounded-lg border border-line bg-surface">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 text-sm font-bold">
        <span className="flex flex-wrap items-center gap-2">
          Simulation settings <RealismTag s={s} />
        </span>
        <svg className="shrink-0 transition-transform duration-150 group-open:rotate-180" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <path d="M6 9l6 6 6-6" />
        </svg>
      </summary>
      <div className="divide-y divide-line border-t border-line px-4 pb-2">
        {row(
          "End gameweek",
          <select value={s.to} onChange={(e) => set({ ...s, to: Number(e.target.value) })} className="min-h-9 rounded-md border border-line-strong bg-surface px-2 text-sm font-bold">
            {gws.map((g) => (
              <option key={g} value={g}>
                GW{g}
              </option>
            ))}
          </select>,
          "Simulations and league tables stop here",
        )}
        {row(
          "Captaincy",
          <Segmented size="sm" label="Captaincy" value={s.captain} onChange={(v) => set({ ...s, captain: v })} options={[{ value: "fixed", label: "As picked" }, { value: "optimised", label: "Best each week" }]} />,
        )}
        {row(
          "Starting XI",
          <Segmented size="sm" label="Starting XI" value={s.xi} onChange={(v) => set({ ...s, xi: v })} options={[{ value: "fixed", label: "As picked" }, { value: "optimised", label: "Best each week" }]} />,
        )}
        {row("Automatic substitutions", onOff(s.autoSubs, (v) => set({ ...s, autoSubs: v }), "Automatic substitutions"), "For an XI as picked")}
        {row(
          "Bench order",
          <Segmented size="sm" label="Bench order" value={s.bench} onChange={(v) => set({ ...s, bench: v })} options={[{ value: "original", label: "As picked" }, { value: "best", label: "Best first" }]} />,
        )}
        {row("Chips", onOff(s.chips, (v) => set({ ...s, chips: v }), "Chips"), "Triple Captain and Bench Boost in the weeks they were played")}
        {row("Transfer hits", onOff(s.hits, (v) => set({ ...s, hits: v }), "Transfer hits"), "Deduct hits from actual points")}
      </div>
    </details>
  );
}
