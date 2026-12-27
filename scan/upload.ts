// Carries the finished list to your private database, and brings back the choices you made in the app. Does nothing until the database exists.
import { existsSync, readFileSync, writeFileSync } from "node:fs"; import { pathToFileURL } from "node:url"; import { createClient, type SupabaseClient } from "@supabase/supabase-js"; import type { AccountPick, Choices, Colleges } from "../src/lib/choices.ts"; import { NONE, tidy } from "../src/lib/choices.ts"; import { bell } from "../src/lib/bell.ts"; import type { Use } from "../src/lib/control.ts"; import type { Feed } from "../src/lib/types.ts";
const here = import.meta.url, file = (n: string) => (process.env.EVO_DATA ? pathToFileURL(`${process.env.EVO_DATA}/${n}`) : new URL(`../data/${n}`, here)), read = <T>(n: string, or: T): T => { try { return existsSync(file(n)) ? (JSON.parse(readFileSync(file(n), "utf8")) as T) : or; } catch { return or; } }, save = (n: string, v: unknown) => writeFileSync(file(n), JSON.stringify(v, null, 1) + "\n");
type Env = Record<string, string | undefined>;
export const database = (e: Env): SupabaseClient | null => (e.NEXT_PUBLIC_SUPABASE_URL && e.SUPABASE_SECRET_KEY ? createClient(e.NEXT_PUBLIC_SUPABASE_URL, e.SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } }) : null);
/** Accounts and colleges you switched on or off in the app. Only these two lists are read, never your plans, people or notes. */
export async function bringChoices(db: SupabaseClient | null, log: (s: string) => void) {
  if (!db) return; const [{ data: a, error }, { data: c }] = await Promise.all([db.from("mine").select("id,data").eq("kind", "watch").eq("gone", false).limit(1000), db.from("mine").select("data").eq("kind", "settings").eq("id", "colleges").eq("gone", false).limit(1)]); if (error) { log(`choices: ${error.message}`); return; }
  const old = tidy(read("choices.json", NONE)), next: Choices = tidy({ watch: { ...old.watch, ...Object.fromEntries((a ?? []).map((r) => [r.id, r.data as AccountPick])) }, colleges: (c?.[0]?.data as Colleges | undefined) ?? old.colleges }); save("choices.json", next);
}
/** Sends the list, the Control room's books and the short list for alerts. */
export async function upload(db: SupabaseClient | null, now: Date, log: (s: string) => void): Promise<boolean> {
  if (!db) return false; const size = await db.rpc("db_size"); if (typeof size.data === "number") save("use.json", { ...read<Use>("use.json", {}), database: { mb: Math.round(size.data / 104857.6) / 10, limit: 500, at: now.toISOString() } });
  const feed = read<Feed | null>("feed.json", null); if (!feed) return false; const runs = read("runs.json", []), keys = read("keys.json", {}), updated = now.toISOString();
  const control = { last: read("last-scan.json", null), health: read("health.json", {}), routes: read("routes.json", {}), ai: read("ai-use.json", null), search: read("search-use.json", null), runs, keys, use: read("use.json", {}), watch: read("watchlist.json", []) };
  for (const [key, data] of Object.entries({ feed, control, bell: bell(feed, now), last: { runs: (runs as unknown[]).slice(-40), keys } })) { let ok = false; for (let i = 0; i < 3 && !ok; i++) { const { error } = await db.from("feed").upsert({ key, data, updated }); ok = !error; if (error) { log(`database: ${key} didn't go up (${error.message.slice(0, 120)})`); await new Promise((r) => setTimeout(r, 1500 * (i + 1))); } } if (!ok) return false; }
  log("The new list is in your database."); return true;
}
