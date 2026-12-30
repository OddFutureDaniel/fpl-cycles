import "server-only";
import { Redis } from "@upstash/redis";

// Vercel's Upstash integration sets KV_*; a manual Upstash setup uses UPSTASH_*
const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;

/** Shared Upstash client, or null locally without credentials (callers fall back to memory). */
export const redis = url && token ? new Redis({ url, token }) : null;

export const SEASON = process.env.FPL_SEASON ?? "2026-27";
export const LEAGUE = process.env.FPL_LEAGUE_ID ?? "1447874";
