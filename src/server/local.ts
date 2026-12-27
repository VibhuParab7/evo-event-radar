// Used only when EVO runs on your own Mac. It reads the list from this folder and never answers anyone else.
import { execFile } from "node:child_process"; import { existsSync } from "node:fs"; import { readFile, writeFile } from "node:fs/promises"; import { join } from "node:path"; import { promisify } from "node:util"; import { joinRuns } from "../lib/control.ts"; import type { Keys } from "../lib/control.ts";
const sh = promisify(execFile), root = process.cwd(), data = join(/* turbopackIgnore: true */ root, "data");
const HOME = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;
/** True only for a page opened on this Mac, with no cloud database set up. */
export function mine(r: Request) {
  if (process.env.VERCEL || process.env.NEXT_PUBLIC_SUPABASE_URL || !HOME.test(r.headers.get("host") ?? "")) return false;
  const o = r.headers.get("origin"); return !o || HOME.test(new URL(o).host);
}
const file = async <T>(n: string, or: T): Promise<T> => { const p = join(/* turbopackIgnore: true */ data, n); try { return existsSync(p) ? (JSON.parse(await readFile(p, "utf8")) as T) : or; } catch { return or; } };
export const save = (n: string, v: unknown) => writeFile(join(/* turbopackIgnore: true */ data, n), JSON.stringify(v, null, 1) + "\n");

let asked = 0, cloud = false;
/** Looks at what the nightly job saved on GitHub, without touching the files here. */
async function newer(builtAt: string) {
  if (+new Date() - asked > 20 * 6e4) { asked = Date.now(); try { await sh("git", ["fetch", "-q", "origin", "main"], { cwd: root, timeout: 15000 }); cloud = true; } catch { /* no signal: use what is here */ } }
  if (!cloud) return false; try { const { stdout } = await sh("git", ["show", "origin/main:data/last-scan.json"], { cwd: root, maxBuffer: 5e6 }); return JSON.parse(stdout).endedAt > builtAt; } catch { return false; }
}
const theirs = async <T>(n: string, or: T): Promise<T> => { try { return JSON.parse((await sh("git", ["show", `origin/main:data/${n}`], { cwd: root, maxBuffer: 4e7 })).stdout) as T; } catch { return or; } };
/** Keys pasted on this Mac show up at once. Only yes or no leaves this function, never the key. */
const here = (): Keys => { const e = process.env, has = (...k: string[]) => k.every((x) => !!e[x]), k: Keys = { instagram: has("INSTAGRAM_TOKEN", "INSTAGRAM_USER_ID"), gemini: has("GEMINI_API_KEY"), tavily: has("TAVILY_API_KEY"), youtube: has("YOUTUBE_API_KEY"), database: has("NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SECRET_KEY"), site: has("SITE_URL"), ...(has("INSTAGRAM_TOKEN", "INSTAGRAM_TOKEN_EXPIRES") ? { expires: e.INSTAGRAM_TOKEN_EXPIRES } : {}) }; return Object.fromEntries(Object.entries(k).filter(([, v]) => v)); };
export async function bundle() {
  const scan = await file<{ endedAt: string } | null>("last-scan.json", null), get = (await newer(scan?.endedAt ?? "")) ? theirs : file;
  const [feed, last, health, routes, ai, search, runs, keys, use, watch] = await Promise.all([get("feed.json", null), get("last-scan.json", null), get("health.json", {}), get("routes.json", {}), get("ai-use.json", null), get("search-use.json", null), Promise.all([file<{ at: string }[]>("runs.json", []), cloud ? theirs<{ at: string }[]>("runs.json", []) : []]).then((l) => joinRuns(...l)), get<Keys>("keys.json", {}), get("use.json", null), file("watchlist.json", [])]);
  return { feed, control: { last, health, routes, ai, search, runs, keys: { ...keys, ...here() }, use, watch }, me: await file("private/me.json", null) };
}
export { file };
