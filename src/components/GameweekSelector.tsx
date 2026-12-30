"use client";

/** Gameweek selector (design spec section 20): chevrons either side, full width on mobile. */
export function GameweekSelector({ gws, value, onChange, note }: { gws: number[]; value: number; onChange: (gw: number) => void; note?: string }) {
  const i = gws.indexOf(value);
  const chevron = (dir: -1 | 1) => {
    const target = gws[i + dir];
    return (
      <button
        type="button"
        onClick={() => target !== undefined && onChange(target)}
        disabled={target === undefined}
        aria-label={dir < 0 ? "Previous gameweek" : "Next gameweek"}
        className="flex size-11 items-center justify-center rounded-md text-primary transition-colors duration-150 hover:bg-surface-2 disabled:cursor-not-allowed disabled:text-line-strong disabled:hover:bg-transparent"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d={dir < 0 ? "M15 18l-6-6 6-6" : "M9 18l6-6-6-6"} />
        </svg>
      </button>
    );
  };
  return (
    <div className="flex min-h-12 w-full items-center justify-between rounded-lg border border-line bg-surface px-1 sm:w-80">
      {chevron(-1)}
      <div className="text-center">
        <label className="sr-only" htmlFor="gw-select">
          Gameweek
        </label>
        <select
          id="gw-select"
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="cursor-pointer appearance-none bg-transparent text-center text-base font-bold text-primary outline-none"
        >
          {gws.map((g) => (
            <option key={g} value={g}>
              Gameweek {g}
            </option>
          ))}
        </select>
        {note && <div className="text-xs text-muted">{note}</div>}
      </div>
      {chevron(1)}
    </div>
  );
}
