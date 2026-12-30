import type { LeagueData } from "@/lib/league";
import { loadRetro } from "@/lib/retro-data";
import { RetroClient } from "./RetroClient";

export async function RetroView({ data }: { data: LeagueData }) {
  try {
    return <RetroClient data={await loadRetro(data)} />;
  } catch (err) {
    console.error(err);
    return (
      <div className="py-10 text-center">
        <p className="font-bold">Couldn’t load the season review</p>
        <p className="mt-1 text-sm text-secondary">FPL may be busy. Refresh in a minute; weeks already loaded are saved.</p>
      </div>
    );
  }
}

/** Skeleton shaped like the review while squads load (first visit fetches every week) */
export function RetroSkeleton() {
  const bar = "animate-pulse rounded-md bg-surface-3";
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Loading season review">
      <div className={`${bar} h-9 w-64`} />
      <div className="grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="space-y-2">
            <div className={`${bar} h-8 w-20`} />
            <div className={`${bar} h-3 w-28`} />
          </div>
        ))}
      </div>
      <div className={`${bar} h-96 w-full`} />
      <p className="text-sm text-secondary">Loading every squad this season. The first visit takes a little longer.</p>
    </div>
  );
}
