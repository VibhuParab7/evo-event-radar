// Leave this running on your Mac:  npm run keep
// It opens EVO, keeps the Mac awake, and reads the sites that answer your Mac but not GitHub's computers.
// If GitHub misses a night, it does the whole scan itself. Nothing is installed on the Mac: close the window and it stops.
import { execFile, spawn } from "node:child_process"; import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs"; import { join } from "node:path"; import { fileURLToPath } from "node:url"; import { promisify } from "node:util";
import { health } from "../src/lib/control.ts"; import { dayKey, f } from "../src/lib/time.ts";
/** These allow reading but turn GitHub's machines away. */
export const MAC = ["district", "skycity", "mumbaihikers", "greatruns", "csmvs", "aquasail"];
/** After the cloud's own scans, even when GitHub starts them late. */
export const TIMES = ["04:30", "14:00"];
/** What to do now: read the Mac's sites, do the whole scan, or wait. */
export function job(now, state, runs) {
  const last = state.last ? +new Date(state.last) : 0, slots = [-1, 0].flatMap((d) => TIMES.map((t) => +new Date(`${dayKey(new Date(+now + d * 864e5))}T${t}:00+05:30`))).filter((x) => x <= +now), slot = Math.max(...slots);
  if (state.failed && +now - +new Date(state.failed) < 36e5) return null;                                              // try again in an hour, not at once
  if (last >= slot) return null; return health(runs, now).late ? "all" : "mac";
}
export const broken = (dir) => ["", "hand"].flatMap((d) => readdirSync(join(dir, d)).filter((n) => n.endsWith(".json")).map((n) => join(d, n))).filter((n) => { try { JSON.parse(readFileSync(join(dir, n), "utf8")); return false; } catch { return true; } });

const root = process.env.EVO_KEEP_ROOT ?? fileURLToPath(new URL("..", import.meta.url)), data = join(root, "data"), sh = promisify(execFile), box = join(data, "private/keep.json");
const git = (...a) => sh("git", a, { cwd: root, maxBuffer: 2e7, timeout: 12e4 }), read = (p, or) => { try { return JSON.parse(readFileSync(p, "utf8")); } catch { return or; } }, say = (t) => console.log(`${f.time(new Date().toISOString())}  ${t}`);
const keep = (s) => { mkdirSync(join(data, "private"), { recursive: true }); writeFileSync(box, `${JSON.stringify({ ...read(box, {}), ...s }, null, 1)}\n`); };
/** Only the data folder is ever saved from here. */
async function commit(what) { await git("add", "data"); try { await git("diff", "--cached", "--quiet"); return false; } catch { await git("commit", "-q", "-m", `${what}, ${f.date(new Date().toISOString())}, ${f.time(new Date().toISOString())}`, "--", "data"); return true; } }
const pull = () => git("pull", "-q", "--rebase", "--autostash", "-X", "theirs", "origin", "main");
async function push() { for (let i = 0; i < 3; i++) { try { await git("push", "-q", "origin", "HEAD:main"); return true; } catch { await pull().catch(() => {}); } } return false; }
const scan = (all) => new Promise((ok) => { const [cmd, ...a] = process.env.EVO_KEEP_SCAN ? process.env.EVO_KEEP_SCAN.split(" ") : ["node", "scan/run.ts", "full"], p = spawn(cmd, all ? a : [...a, `--only=${MAC.join(",")}`], { cwd: root, stdio: ["ignore", "ignore", "inherit"], env: { ...process.env, UV_THREADPOOL_SIZE: "24" } }), t = setTimeout(() => p.kill(), 20 * 6e4); p.on("exit", (c) => { clearTimeout(t); ok(c === 0); }); p.on("error", () => { clearTimeout(t); ok(false); }); });
export async function turn(now = new Date()) {
  const bad = broken(data); if (bad.length) { say(`${bad.join(" and ")} has a typing mistake, so nothing was saved. Undo your last change there.`); return "bad"; }
  try { await commit("Changes on the Mac"); await pull(); } catch { say("No internet, or GitHub didn't answer. EVO tries again in an hour."); keep({ failed: now.toISOString() }); return "offline"; }
  const what = job(now, { ...read(box, {}), failed: undefined }, read(join(data, "runs.json"), [])); if (!what) { await push(); return null; }
  say(what === "all" ? "GitHub missed its night scan, so your Mac is doing it. This takes about five minutes." : "Reading the sites that only answer your Mac."); const ok = await scan(what === "all");
  if (!ok) { await git("checkout", "--", "data").catch(() => {}); say("The scan stopped half-way, so the old list stays. EVO tries again in an hour."); keep({ failed: now.toISOString() }); return "failed"; }
  await commit(what === "all" ? "Full scan on the Mac" : "Mac scan"); const sent = await push(); keep({ last: now.toISOString(), failed: undefined, ...(sent ? {} : { unsent: true }) }); say(`Done. ${read(join(data, "feed.json"), { events: [] }).events.length} plans.${sent ? "" : " They'll go to GitHub when the internet is back."}`); return what;
}
if (import.meta.main) {
  if (process.argv.includes("--once")) { keep({ last: undefined, failed: undefined }); await turn(); process.exit(0); }
  if (process.platform === "darwin") spawn("caffeinate", ["-ims", "-w", String(process.pid)], { stdio: "ignore" }).on("error", () => {});
  const port = process.argv.find((x) => x.startsWith("--port="))?.slice(7) ?? "3026"; let app, falls = 0, over = false;
  const open = () => { app = spawn("npm", ["run", "-s", "dev", "--", "-p", port], { cwd: root, stdio: ["ignore", "ignore", "inherit"] }); app.on("exit", () => { if (!over && falls++ < 5) setTimeout(open, 4000); }); };
  if (!process.argv.includes("--no-app")) { open(); say(`EVO is opening at http://127.0.0.1:${port}`); } say("Leave this window open and the charger in. Press Control and C to stop.");
  for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => { over = true; app?.kill(); process.exit(0); });
  let busy = false; const tick = async () => { if (busy) return; busy = true; try { if (job(new Date(), read(box, {}), read(join(data, "runs.json"), []))) await turn(); } catch (e) { say(`Something went wrong: ${String(e.message ?? e).split("\n")[0].slice(0, 160)}`); keep({ failed: new Date().toISOString() }); } busy = false; };
  setInterval(tick, 5 * 6e4); setTimeout(tick, 15e3);
}
