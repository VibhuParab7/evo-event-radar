// Some sites draw their page with JavaScript. This opens them in the Chrome already on the machine, with an empty profile.
// It is only used where robots.txt allows reading, and it never signs in, types or clicks. It may scroll, for lists that load as you go down.
import { spawn, type ChildProcess } from "node:child_process"; import { mkdtemp, rm } from "node:fs/promises"; import { existsSync, rmSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
import { AGENT, mayRead, sleep, useChrome, type Page } from "./net.ts";
const PLACES = [process.env.CHROME_PATH, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium"];
type Msg = { id?: number; result?: any; error?: { message: string }; method?: string; params?: any; sessionId?: string };
class Chrome {
  proc!: ChildProcess; ws!: WebSocket; dir = ""; n = 0; wait = new Map<number, { ok: (v: any) => void; no: (e: Error) => void }>(); on = new Set<(m: Msg) => void>();
  async open() {
    const bin = PLACES.find((p) => p && existsSync(p)); if (!bin) throw new Error("no Chrome on this machine"); this.dir = await mkdtemp(join(tmpdir(), "evo-read-"));
    this.proc = spawn(bin, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${this.dir}`, "--no-first-run", "--no-default-browser-check", "--mute-audio", "--disable-extensions", "--disable-sync", "--disable-dev-shm-usage", "--blink-settings=imagesEnabled=false", `--user-agent=Mozilla/5.0 (compatible; ${AGENT}/0.1)`, ...(process.env.CI ? ["--no-sandbox"] : []), "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
    const url = await new Promise<string>((ok, no) => { let log = ""; const t = setTimeout(() => no(new Error("Chrome did not start")), 20000); this.proc.stderr!.on("data", (d) => { log += d; const m = log.match(/ws:\/\/\S+/); if (m) { clearTimeout(t); ok(m[0]); } }); this.proc.on("exit", () => no(new Error("Chrome closed early"))); });
    this.ws = new WebSocket(url); await new Promise<void>((ok, no) => { this.ws.onopen = () => ok(); this.ws.onerror = () => no(new Error("could not talk to Chrome")); });
    this.ws.onmessage = (m) => { const d = JSON.parse(String(m.data)) as Msg; if (d.id) { const w = this.wait.get(d.id); this.wait.delete(d.id); if (d.error) w?.no(new Error(d.error.message)); else w?.ok(d.result); } else for (const f of this.on) f(d); };
    return this;
  }
  send(method: string, params = {}, sessionId?: string) { return new Promise<any>((ok, no) => { const id = ++this.n; this.wait.set(id, { ok, no }); this.ws.send(JSON.stringify({ id, method, params, sessionId })); }); }
  async read(url: string, settle: number, ms: number, scroll = false) {
    const { targetId } = await this.send("Target.createTarget", { url: "about:blank" }), { sessionId } = await this.send("Target.attachToTarget", { targetId, flatten: true }), s = (m: string, p = {}) => this.send(m, p, sessionId); let status = 200;
    const f = (d: Msg) => { if (d.sessionId === sessionId && d.method === "Network.responseReceived" && d.params.type === "Document") status = d.params.response.status; }; this.on.add(f);
    try {
      await Promise.all([s("Page.enable"), s("Network.enable")]); await s("Emulation.setDeviceMetricsOverride", { width: 1280, height: 2400, deviceScaleFactor: 1, mobile: false });
      const loaded = new Promise<void>((ok) => { const g = (d: Msg) => { if (d.sessionId === sessionId && d.method === "Page.loadEventFired") { this.on.delete(g); ok(); } }; this.on.add(g); });
      const nav = await s("Page.navigate", { url }); if (nav.errorText) throw new Error(nav.errorText); await Promise.race([loaded, sleep(ms)]);
      const size = async () => (await s("Runtime.evaluate", { expression: "[document.documentElement.outerHTML.length, document.body?.innerText.length ?? 0]", returnByValue: true })).result.value as [number, number]; let last = 0, still = 0;
      for (let t = 0; t < settle; t += 400) { await sleep(400); const [n, words] = await size(); still = n === last ? still + 1 : 0; last = n; if (still >= 3 && t > 1200 && words > 250) break; }      // a page with hardly a word on it is still loading
      /* A list that grows as you go down: scroll, then give it up to four seconds to add more. It ends when nothing new comes. */ if (scroll) for (let i = 0; i < 20; i++) { const [was] = await size(); await s("Runtime.evaluate", { expression: "scrollTo(0, 0); scrollTo(0, document.documentElement.scrollHeight)" }); let grew = false; for (let t = 0; t < 4000 && !grew; t += 400) { await sleep(400); grew = (await size())[0] > was + 400; } if (!grew) break; }
      const r = await s("Runtime.evaluate", { expression: "document.documentElement.outerHTML", returnByValue: true }), at = await s("Runtime.evaluate", { expression: "location.href", returnByValue: true }); return { status, body: r.result.value as string, url: at.result.value as string };
    } finally { this.on.delete(f); this.send("Target.closeTarget", { targetId }).catch(() => {}); }
  }
  async close() { try { await this.send("Browser.close"); } catch {} this.proc?.kill(); await sleep(300); await rm(this.dir, { recursive: true, force: true }).catch(() => {}); }
  /** For a program that ends without closing its browser: nothing may stay behind on the machine. */
  drop() { try { this.proc?.kill("SIGKILL"); } catch {} try { rmSync(this.dir, { recursive: true, force: true, maxRetries: 3 }); } catch {} }
}
let one: Promise<Chrome> | null = null, busy = 0, rest: ReturnType<typeof setTimeout> | null = null; const line: (() => void)[] = [], live = new Set<Chrome>();
process.on("exit", () => { for (const c of live) c.drop(); });
/** The browser closes by itself after 45 seconds without work, so a server that stays on doesn't keep one open. */
function idle() { if (rest) clearTimeout(rest); rest = busy ? null : setTimeout(() => { if (!busy) closeChrome(); }, 45_000); rest?.unref(); }
/** Reads a page the way a browser would. At most three at a time. */
export async function render(url: string, o: { settle?: number; ms?: number; scroll?: boolean } = {}): Promise<Page> {
  const ok = await mayRead(url); return ok.ok ? open(url, o) : { ok: false, status: 0, url, body: "", type: "", why: ok.why };
}
useChrome((url) => open(url, { settle: 1200, ms: 15000 }));
async function open(url: string, o: { settle?: number; ms?: number; scroll?: boolean }): Promise<Page> {
  if (busy >= 3) await new Promise<void>((r) => line.push(r)); busy++; idle();
  try { if (!one) { const c = new Chrome(); live.add(c); one = c.open(); } const r = await (await one).read(url, o.settle ?? 6000, o.ms ?? 20000, o.scroll); return { ok: r.status < 400, status: r.status, url: r.url, body: r.body, type: "text/html", why: r.status < 400 ? undefined : `answered ${r.status}` }; }
  catch (e) { return { ok: false, status: 0, url, body: "", type: "", why: (e as Error).message }; } finally { busy--; line.shift()?.(); idle(); }
}
export async function closeChrome() { if (one) { const c = one; one = null; const b = await c.catch(() => null); if (b) { await b.close(); live.delete(b); } else { for (const x of live) x.drop(); live.clear(); } } }
