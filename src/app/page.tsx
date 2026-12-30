import Link from "next/link";
import { CycleTable } from "@/components/CycleTable";
import { OverallTable } from "@/components/OverallTable";
import { Records } from "@/components/Records";
import { Charts } from "@/components/charts/Charts";
import { H2HView } from "@/components/h2h/H2HView";
import { LiveView } from "@/components/live/LiveView";
import { RetroSkeleton, RetroView } from "@/components/retro/RetroView";
import { Suspense } from "react";
import { MeSelect } from "@/components/me";
import { RoundupButton } from "@/components/RoundupButton";
import { headers } from "next/headers";
import { cycleStatus } from "@/lib/cycles";
import { forfeitLeaders } from "@/lib/forfeits";
import { applyLiveScores, LEAGUE_ID, loadLeague, loadLive, type LeagueData } from "@/lib/league";
import { AutoRefresh } from "@/components/live/AutoRefresh";
import { buildRoundup } from "@/lib/roundup";

// Rendered per request; the FPL fetches underneath are cached for 5 minutes
export const dynamic = "force-dynamic";

type Search = Promise<{ view?: string; a?: string; b?: string }>;

export default async function Page({ searchParams }: { searchParams: Search }) {
  const { view, a, b } = await searchParams;

  let data: LeagueData;
  try {
    data = await loadLeague();
  } catch (err) {
    console.error(err);
    return (
      <main className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-xl font-bold">Couldn’t reach Fantasy Premier League</h1>
        <p className="mt-2 text-muted">
          The FPL API may be updating between gameweeks or rate limiting requests. Try again in a few minutes.
        </p>
      </main>
    );
  }

  // Unconfirmed gameweek: every tab uses live scores and refreshes itself
  const gwOpen = !!data.currentGw && !data.currentGw.final;
  if (gwOpen) {
    const live = await loadLive(data).catch((err) => (console.error(err), null));
    if (live) applyLiveScores(data, live);
  }

  // Default to Live while a gameweek is being played, otherwise the latest cycle
  const latestCycle =
    data.cycles.find((c) => cycleStatus(c, data.gwMap) === "live") ??
    [...data.cycles].reverse().find((c) => cycleStatus(c, data.gwMap) === "complete");
  const active =
    view ?? (data.currentGw && !data.currentGw.final ? "live" : latestCycle ? `cycle-${latestCycle.number}` : "overall");
  const cycle = data.cycles.find((c) => `cycle-${c.number}` === active);

  const tabs = [
    { id: "live", label: "Live" },
    { id: "h2h", label: "H2H" },
    { id: "overall", label: "Overall" },
    ...data.cycles.map((c) => ({ id: `cycle-${c.number}`, label: `C${c.number}`, status: cycleStatus(c, data.gwMap) })),
    { id: "charts", label: "Charts" },
    { id: "review", label: "Review" },
    { id: "records", label: "Records" },
  ];

  // WhatsApp round-up for the latest gameweek with points
  let roundup: string | null = null;
  if (data.lastGw) {
    const gwCycle = data.cycles.find((c) => data.lastGw! >= c.start && data.lastGw! <= c.end);
    const leaders = gwCycle ? await forfeitLeaders([gwCycle.number]).catch(() => new Map()) : new Map();
    const host = (await headers()).get("host");
    roundup = buildRoundup({
      league: data.name,
      managers: data.managers,
      cycles: data.cycles,
      gwMap: data.gwMap,
      gw: data.lastGw,
      forfeit: gwCycle ? (leaders.get(gwCycle.number) ?? null) : null,
      url: process.env.SITE_URL ?? (host ? `https://${host}` : undefined),
    });
  }

  return (
    <>
      <AutoRefresh active={gwOpen} />
      {/* Vercel sets VERCEL_ENV: "preview" on the staging branch and any non-main branch */}
      {process.env.VERCEL_ENV === "preview" && (
        <div className="bg-warning-bg px-4 py-1.5 text-center text-xs font-bold text-warning">
          Test site · forfeit votes here don’t touch the live board
        </div>
      )}

      {/* Primary navigation: deep purple band, white type, neon green active tab */}
      <header className="bg-primary text-white">
        <div className="mx-auto max-w-[var(--container-max)] px-4 pt-5 md:px-6 lg:px-8 lg:pt-8">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div>
              <h1 className="text-[28px] leading-[1.1] font-extrabold md:text-[40px]">{data.name}</h1>
              <p className="mt-1 text-[13px] text-white/70">
                {data.currentGw && (
                  <span className="font-bold text-white">
                    Gameweek {data.currentGw.id} {data.currentGw.final ? "· final" : "· live"}
                  </span>
                )}
                {data.currentGw && " · "}
                Updated {data.updatedAt.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" })}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <MeSelect managers={data.managers.map(({ entry, name }) => ({ entry, name }))} />
              {roundup && <RoundupButton text={roundup} />}
            </div>
          </div>

          <nav className="-mx-4 mt-4 overflow-x-auto px-4 md:-mx-6 md:px-6 lg:-mx-8 lg:px-8" aria-label="Views">
            <div className="flex w-max">
              {tabs.map((t) => {
                const on = t.id === active;
                const upcoming = "status" in t && t.status === "upcoming";
                return (
                  <Link
                    key={t.id}
                    href={`/?view=${t.id}`}
                    aria-current={on ? "page" : undefined}
                    className={`relative flex min-h-11 items-center gap-1.5 border-b-[3px] px-4 text-sm font-bold transition-colors duration-150 md:px-5 ${
                      on ? "border-brand-green text-white" : `border-transparent hover:text-white ${upcoming ? "text-white/40" : "text-white/75"}`
                    }`}
                  >
                    {t.label}
                    {"status" in t && t.status === "live" && (
                      <span className="size-1.5 rounded-full bg-[var(--color-pink)]" aria-label="in progress" />
                    )}
                  </Link>
                );
              })}
            </div>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-[var(--container-max)] px-4 py-6 md:px-6 md:py-8 lg:px-8">
      {active === "live" ? (
        <LiveView data={data} />
      ) : active === "h2h" ? (
        <H2HView data={data} a={Number(a) || undefined} b={Number(b) || undefined} />
      ) : active === "review" ? (
        <Suspense fallback={<RetroSkeleton />}>
          <RetroView data={data} />
        </Suspense>
      ) : active === "charts" ? (
        <Charts managers={data.managers} lastGw={data.lastGw ?? 0} />
      ) : active === "records" ? (
        <Records data={data} />
      ) : cycle ? (
        <CycleTable data={data} cycle={cycle} />
      ) : (
        <OverallTable data={data} />
      )}

      <footer className="mt-12 text-xs text-muted">
        Classic league {LEAGUE_ID} · Scores are net of transfer hits · Ties share the cycle win
      </footer>
      </main>
    </>
  );
}
