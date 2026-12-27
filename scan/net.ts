// Polite fetching: robots.txt first, one request at a time per website, and nothing re-read that hasn't changed.
// A page is only ever data. Nothing here follows instructions found inside it.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { setDefaultAutoSelectFamilyAttemptTimeout } from "node:net"; import { unsafe } from "../src/lib/unsafe.ts"; import { closed } from "./closed.ts";

/** Node gives up on an address after a quarter of a second. Many college servers need longer than that to say hello. */
setDefaultAutoSelectFamilyAttemptTimeout(4000);

export const AGENT = "personal-event-reader";
const HEAD = { "user-agent": `Mozilla/5.0 (compatible; ${AGENT}/0.1)`, "accept-language": "en-IN,en;q=0.8" };
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ---- robots.txt, following RFC 9309
type Rule = { allow: boolean; path: string }; type Group = { agents: string[]; rules: Rule[]; delay: number | null };
export function parseRobots(text: string) {
  const groups: Group[] = []; let cur: Group | null = null, lastAgent = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim(), i = line.indexOf(":"); if (!line || i < 0) continue;
    const k = line.slice(0, i).trim().toLowerCase(), v = line.slice(i + 1).trim();
    if (k === "user-agent") { if (!lastAgent) groups.push((cur = { agents: [], rules: [], delay: null })); cur!.agents.push(v.toLowerCase()); lastAgent = true; continue; }
    if (k === "sitemap") continue;
    lastAgent = false; if (!cur) continue;
    if (k === "allow" || k === "disallow") cur.rules.push({ allow: k === "allow", path: v });
    if (k === "crawl-delay") cur.delay = Number(v) || null;
  }
  return groups;
}
const toRe = (p: string) => new RegExp("^" + (p.endsWith("$") ? p.slice(0, -1) : p).replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + (p.endsWith("$") ? "$" : ""));
export function allowed(groups: Group[], path: string, agent = AGENT) {
  const mine = groups.filter((g) => g.agents.some((a) => a !== "*" && a && agent.includes(a))), use = mine.length ? mine : groups.filter((g) => g.agents.includes("*"));
  let best: { len: number; allow: boolean } | null = null;
  for (const g of use) for (const r of g.rules) { if (!r.path || !toRe(r.path).test(path)) continue; if (!best || r.path.length > best.len || (r.path.length === best.len && r.allow)) best = { len: r.path.length, allow: r.allow }; }
  return { ok: best ? best.allow : true, delay: use.map((g) => g.delay).find(Boolean) ?? null };
}

// ---- What was read before
type Seen = { hash: string; etag?: string; modified?: string; at: string };
export class Memory {
  file: string; seen: Record<string, Seen> = {}; kept: Record<string, { hash: string; v: unknown; at: string }> = {};
  constructor(file: string) { this.file = file; if (existsSync(file)) { try { const j = JSON.parse(readFileSync(file, "utf8")); this.seen = j.seen ?? {}; this.kept = j.kept ?? {}; } catch {} } }
  /** Runs `make` only when the text is new. The last result is reused otherwise, so nothing is worked out twice. */
  async once<T>(key: string, text: string, make: () => Promise<T> | T): Promise<T> {
    const hash = md5(text), k = this.kept[key]; if (k?.hash === hash) { k.at = new Date().toISOString(); return k.v as T; }
    const v = await make(); this.kept[key] = { hash, v, at: new Date().toISOString() }; return v;
  }
  save() { const old = Date.now() - 45 * 864e5; for (const box of [this.seen, this.kept]) for (const k of Object.keys(box)) if (+new Date(box[k].at) < old) delete box[k]; writeFileSync(this.file, JSON.stringify({ seen: this.seen, kept: this.kept })); }
}
export const md5 = (s: string) => createHash("md5").update(s).digest("hex").slice(0, 16);

// ---- Fetching
export type Page = { ok: boolean; status: number; url: string; body: string; type: string; why?: string; /** a PDF as it came, for the readers that need to know where each word sits */ file?: Uint8Array };
type Host = { robots?: Promise<{ groups: Group[]; reachable: boolean; why?: string }>; tail: Promise<unknown>; n: number };
const hosts = new Map<string, Host>();
const hostOf = (u: string) => { const h = new URL(u).host; let x = hosts.get(h); if (!x) hosts.set(h, (x = { tail: Promise.resolve(), n: 0 })); return x; };

/** Some sites forget to send their full security certificate. Chrome can complete the chain and check it properly, so those pages are read there instead. */
let chrome: ((url: string) => Promise<Page>) | null = null; export const useChrome = (f: typeof chrome) => { chrome = f; };
const CERT = /LEAF_SIGNATURE|UNABLE_TO_GET_ISSUER|SELF_SIGNED_CERT_IN_CHAIN/, SLIP = /CONNECT_TIMEOUT|ETIMEDOUT|ECONNRESET|EAI_AGAIN|UND_ERR_SOCKET|EPIPE|TimeoutError|ERR_SSL_TLSV1_ALERT_INTERNAL/;
/** For links you paste yourself: every address on the way is checked first, so a link can never reach a private machine. The nightly scan only opens its own list, so it leaves this off. */
let guard: ((url: string) => Promise<boolean>) | null = null; export const useGuard = (f: typeof guard) => { guard = f; };
async function hop(url: string, init: RequestInit): Promise<Response> { if (!guard) return fetch(url, init); for (let i = 0, u = url; i < 6; i++) { if (!(await guard(u))) throw Object.assign(new Error("private"), { name: "Private" }); const r = await fetch(u, { ...init, redirect: "manual" }), to = r.headers.get("location"); if (r.status < 300 || r.status > 399 || !to) return r; await r.body?.cancel().catch(() => {}); u = new URL(to, u).href; } throw Object.assign(new Error("loop"), { name: "TooManyTurns" }); }
/** PDFs come back as plain rows of text, one paragraph each. The app itself leaves this off. */
let pdf: ((b: Uint8Array) => Promise<string[]>) | null = null; export const usePdf = (f: typeof pdf) => { pdf = f; }; const plain = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** At most 18 sites are being opened at any moment, so a home connection isn't swamped. */
let open = 0; const waiting: (() => void)[] = [];
async function raw(url: string, init: RequestInit = {}, ms = 20000, enough?: RegExp): Promise<Page> {
  // A dropped connection gets two more tries, a little later each time. A site that answers "no" is never asked again.
  for (let i = 0; ; i++) { if (open >= 18) await new Promise<void>((r) => waiting.push(r)); open++; let p: Page; try { p = await once(url, init, ms, enough); } finally { open--; waiting.shift()?.(); } if (p.status || i >= 2 || !SLIP.test(p.why ?? "")) return p; await sleep(1500 * (i + 1) + Math.random() * 800); }
}
/** Takes a page only as far as the part that's needed, so a heavy page costs its website a fraction of a full visit. */
async function upTo(r: Response, enough: RegExp) { const d = new TextDecoder(); let s = ""; for await (const b of r.body as unknown as AsyncIterable<Uint8Array>) { s += d.decode(b, { stream: true }); if (s.length > 4e6 || enough.test(s)) break; } return s; }
async function once(url: string, init: RequestInit, ms: number, enough?: RegExp): Promise<Page> {
  try {
    const r = await hop(url, { ...init, headers: { ...HEAD, accept: "text/html,application/json,text/calendar,*/*", ...(init.headers as Record<string, string>) }, redirect: "follow", signal: AbortSignal.timeout(ms) });
    const size = Number(r.headers.get("content-length") ?? 0); if (size > 8e6) return { ok: false, status: r.status, url, body: "", type: "", why: "page too large" }; const type = r.headers.get("content-type") ?? "";
    if (pdf && r.ok && (/\bpdf\b/i.test(type) || (/octet-stream/i.test(type) && /\.pdf(\?|$)/i.test(url)))) { const b = new Uint8Array(await r.arrayBuffer()); if (b.length > 8e6) return { ok: false, status: r.status, url, body: "", type, why: "page too large" }; const rows = await pdf(b.slice()).catch(() => null); return rows ? { file: b, ok: true, status: r.status, url: r.url, body: `<body>${rows.map((l) => `<p>${plain(l)}</p>`).join("\n")}</body>`, type: "application/pdf" } : { ok: false, status: r.status, url, body: "", type, why: "a PDF that couldn't be read" }; }
    return { ok: r.ok, status: r.status, url: r.url, body: enough && r.ok && r.body ? await upTo(r, enough) : await r.text(), type };
  } catch (e) { const x = e as Error & { cause?: { code?: string } }, why = x.cause?.code ?? x.name; if (chrome && CERT.test(why)) { const p = await chrome(url).catch(() => null); if (p) return /\/robots\.txt$/.test(url) ? { ...p, body: p.body.replace(/^[\s\S]*?<pre[^>]*>|<\/pre>[\s\S]*$/g, "") } : p; } return { ok: false, status: 0, url, body: "", type: "", why }; }
}
export async function mayRead(url: string) {
  if (unsafe(url)) return { ok: false, delay: null, why: "this address belongs to someone else now, so EVO doesn't open it" };
  if (closed(url)) return { ok: false, delay: null, why: "not opened, because it bans automated reading" };
  const u = new URL(url), h = hostOf(url);
  h.robots ??= raw(new URL("/robots.txt", url).href, {}, 12000).then((p) => p.status === 0 || p.status >= 500 ? { groups: [], reachable: false, why: p.why ?? String(p.status) } : { groups: p.status === 200 && !/^\s*</.test(p.body) ? parseRobots(p.body) : [], reachable: true });
  const rb = await h.robots; if (!rb.reachable) return { ok: false, delay: null, why: `robots.txt didn't answer (${rb.why})` };
  const v = allowed(rb.groups, u.pathname + u.search); return { ...v, why: v.ok ? undefined : "robots.txt says no" };
}
/** One page, politely. Never throws. Reads are spaced out per website, while different websites run side by side. */
export async function get(url: string, o: { api?: boolean; headers?: Record<string, string>; gap?: number; ms?: number; /** stop downloading as soon as this has arrived */ enough?: RegExp } = {}): Promise<Page> {
  const say = o.api ? { ok: true, delay: null as number | null, why: undefined } : await mayRead(url);
  if (!say.ok) return { ok: false, status: 0, url, body: "", type: "", why: say.why };
  const h = hostOf(url), gap = Math.max(o.gap ?? 1200, Math.min(10, say.delay ?? 0) * 1000), turn = h.tail;
  let done!: () => void; h.tail = new Promise<void>((r) => (done = r)); await turn;
  try {
    if (h.n++) await sleep(gap);
    let p = await raw(url, { headers: o.headers }, o.ms, o.enough);
    if (p.status === 429 || p.status === 503) { await sleep(6000); p = await raw(url, { headers: o.headers }, o.ms, o.enough); }
    if (/just a moment|attention required|captcha|access denied/i.test(p.body.slice(0, 3000)) && p.status >= 400) return { ...p, ok: false, why: "the site blocks automated reading" };
    return p.ok ? p : { ...p, why: p.why ?? `answered ${p.status}` };
  } finally { done(); }
}
export const json = <T>(p: Page): T | null => { try { return JSON.parse(p.body) as T; } catch { return null; } };
