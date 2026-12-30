// Data shapes for the Review (retrospective) tab. Shared by server loader and client engine.

export type Pos = 1 | 2 | 3 | 4;

/** One squad slot as picked: position 1–11 starters, 12–15 bench in order */
export interface SnapPick {
  el: number;
  pos: number;
  c: boolean;
  vc: boolean;
}

/** A manager's squad exactly as it was for one gameweek */
export interface Snapshot {
  gw: number;
  chip: string | null;
  picks: SnapPick[];
  /** Auto-subs FPL actually made that week */
  autoSubs: { in: number; out: number }[];
}

export interface ActualGw {
  /** Points before hits */
  gross: number;
  hits: number;
  /** Points after hits */
  net: number;
}

export interface RetroManager {
  entry: number;
  name: string;
  team: string;
  firstGw: number;
  snapshots: Record<number, Snapshot>;
  actual: Record<number, ActualGw>;
  transfers: { gw: number; in: number; out: number }[];
}

export interface RetroPlayer {
  name: string;
  team: string;
  pos: Pos;
}

export interface RetroData {
  /** Gameweeks with points, ascending */
  gws: number[];
  /** Latest gameweek FPL has confirmed */
  finalUpTo: number;
  players: Record<number, RetroPlayer>;
  /** points[gw][elementId] = [points, minutes] */
  points: Record<number, Record<number, [number, number]>>;
  managers: RetroManager[];
}
