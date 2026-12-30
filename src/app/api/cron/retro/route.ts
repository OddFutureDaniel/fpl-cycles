import { NextResponse } from "next/server";
import { loadLeague } from "@/lib/league";
import { loadRetro } from "@/lib/retro-data";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Daily Vercel cron: loads the Review data so every finished gameweek's squads and
 * points are already stored, and the first person to open the tab doesn't wait.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }
  const retro = await loadRetro(await loadLeague());
  return NextResponse.json({ ok: true, finalUpTo: retro.finalUpTo, managers: retro.managers.length });
}
