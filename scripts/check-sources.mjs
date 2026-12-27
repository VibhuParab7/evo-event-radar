// Checks every source in data/sources.json, politely.
//   node scripts/check-sources.mjs            -> check all
//   node scripts/check-sources.mjs luma meetup -> check only these ids
//   node scripts/check-sources.mjs --shard 1/3 -> check one third (split by website, safe to run side by side)
//   node scripts/check-sources.mjs --merge     -> combine the parts into data/source-checks.json
// Order per source: robots.txt first. If robots.txt says no, the page is NOT fetched.
import { readFile, writeFile, mkdir, readdir, rm } from "node:fs/promises";
import { parseRobots, isAllowed } from "./lib-robots.mjs";

const AGENT_TOKEN = "personal-event-reader";
const UA = `Mozilla/5.0 (compatible; ${AGENT_TOKEN}/0.1)`;
const args = process.argv.slice(2);
const shardArg = args.includes("--shard") ? args[args.indexOf("--shard") + 1] : null;
const [shard, shards] = shardArg ? shardArg.split("/").map(Number) : [1, 1];
const only = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--shard");
const partsDir = new URL("../data/check-parts/", import.meta.url);
const sources = JSON.parse(await readFile(new URL("../data/sources.json", import.meta.url)));
const outPath = new URL("../data/source-checks.json", import.meta.url);
let previous = {};
try { previous = JSON.parse(await readFile(outPath)); } catch {}

if (args.includes("--merge")) {
  const files = (await readdir(partsDir).catch(() => [])).filter((f) => f.endsWith(".json"));
  for (const f of files) Object.assign(previous, JSON.parse(await readFile(new URL(f, partsDir))));
  const known = new Set(sources.map((x) => x.id));
  for (const id of Object.keys(previous)) if (!known.has(id)) delete previous[id];
  await writeFile(outPath, JSON.stringify(previous, null, 1));
  await rm(partsDir, { recursive: true, force: true });
  console.log("merged", files.length, "parts ->", Object.keys(previous).length, "checks");
  process.exit(0);
}

// The same website always lands in the same part, so the polite gap between requests still holds.
const siteOf = (u) => new URL(u).hostname.split(".").slice(-2).join(".");
// A site that lands on a different domain may have expired and been taken over. Known renames are listed per source in "aliases".
const movedAway = (s, finalUrl) => {
  const to = siteOf(finalUrl);
  return to !== siteOf(s.url) && !(s.aliases ?? []).includes(to) ? to : null;
};
const bucket = (str) => [...str].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % shards;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lastHit = new Map();

async function get(url, { timeout = 25000, max = 4_000_000 } = {}) {
  const host = new URL(url).host;
  const wait = (lastHit.get(host) ?? 0) + 2500 - Date.now();
  if (wait > 0) await sleep(wait);
  lastHit.set(host, Date.now());
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeout);
  try {
    const res = await fetch(url, { headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml,application/xml,application/json,text/calendar;q=0.9,*/*;q=0.5", "accept-language": "en-IN,en;q=0.8" }, redirect: "follow", signal: ctl.signal });
    const buf = Buffer.from(await res.arrayBuffer());
    return { ok: res.ok, status: res.status, url: res.url, type: res.headers.get("content-type") ?? "", body: buf.subarray(0, max).toString("utf8"), bytes: buf.length };
  } catch (e) {
    return { ok: false, status: 0, url, type: "", body: "", bytes: 0, error: String(e.cause?.code ?? e.name ?? e) };
  } finally {
    clearTimeout(t);
  }
}

const robotsCache = new Map();
async function robotsFor(url) {
  const origin = new URL(url).origin;
  if (!robotsCache.has(origin)) {
    robotsCache.set(origin, (async () => {
      const r = await get(origin + "/robots.txt", { timeout: 15000 });
      const looksHtml = /^\s*</.test(r.body);
      if (r.ok && !looksHtml) return { state: "found", robots: parseRobots(r.body), text: r.body };
      if (r.status >= 500 || r.status === 0) return { state: `unreachable (${r.status || r.error})`, robots: null };
      if (r.status === 403 || r.status === 401 || r.status === 429) return { state: `refused (${r.status})`, robots: { groups: [], sitemaps: [] } };
      return { state: "none", robots: { groups: [], sitemaps: [] } };
    })());
  }
  return robotsCache.get(origin);
}

function ldTypes(html) {
  const found = {};
  const events = [];
  for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let data;
    try { data = JSON.parse(m[1].trim()); } catch { continue; }
    const walk = (n) => {
      if (Array.isArray(n)) return n.forEach(walk);
      if (!n || typeof n !== "object") return;
      for (const t of [n["@type"]].flat().filter(Boolean)) {
        found[t] = (found[t] ?? 0) + 1;
        if (/Event$/.test(t)) events.push({ name: n.name, startDate: n.startDate, url: n.url });
      }
      Object.values(n).forEach(walk);
    };
    walk(data);
  }
  return { found, events };
}

const AUTOMATION = /(scrap(e|ing|er)|crawl(er|ing)?|spider|robots?\b|automated (means|access|system|tool|script|quer)|data[- ]min(e|ing)|harvest|screen[- ]scrap)/i;
function termsClauses(html) {
  const text = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
  return text.split(/(?<=[.;])\s+/).filter((s) => AUTOMATION.test(s)).slice(0, 4).map((s) => s.slice(0, 260));
}

async function check(s) {
  const at = new Date().toISOString();
  const out = { id: s.id, checkedAt: at, url: s.url };
  const rb = await robotsFor(s.url);
  out.robots = rb.state;
  if (rb.robots) {
    const u = new URL(s.url);
    const verdict = isAllowed(rb.robots, AGENT_TOKEN, u.pathname + u.search);
    Object.assign(out, { robotsAllows: verdict.allowed, robotsRule: verdict.rule, crawlDelay: verdict.delay, sitemaps: rb.robots.sitemaps.slice(0, 5) });
    if (!verdict.allowed) return { ...out, result: "blocked by robots.txt" };
  }
  if (s.neverFetch) return { ...out, result: "not fetched (search only)" };
  const page = await get(s.url);
  Object.assign(out, { status: page.status, finalUrl: page.url, type: page.type, bytes: page.bytes });
  if (page.error) return { ...out, result: `failed: ${page.error}` };
  const moved = movedAway(s, page.url);
  if (moved) return { ...out, result: `MOVED to ${moved}: do not trust until checked` };
  if (!page.ok) return { ...out, result: `HTTP ${page.status}` };
  const html = page.body;
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/\s+/g, " ").trim().slice(0, 140);
  const ld = ldTypes(html);
  const visible = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  Object.assign(out, {
    title,
    jsonLd: ld.found,
    ldEvents: ld.events.length,
    ldSample: ld.events.slice(0, 3),
    feeds: [...html.matchAll(/<link[^>]+(application\/(rss|atom)\+xml|text\/calendar)[^>]*>/gi)].map((m) => m[0].match(/href=["']([^"']+)/)?.[1]).filter(Boolean).slice(0, 5),
    ics: /webcal:|\.ics\b/i.test(html),
    nextData: /__NEXT_DATA__|self\.__next_f/.test(html),
    visibleText: visible.length,
    challenge: /captcha-delivery|<title>\s*(Just a moment|Access Denied|Attention Required|Pardon Our Interruption)/i.test(html),
  });
  // Expired fest domains get bought by gambling and spam sites, sometimes without any redirect.
  const spam = /\b(togel|toto macau|slot gacor|judi online|casino online|bandar bola|situs slot)\b/i.test(html);
  const words = (s.mustMention ?? []).map((w) => w.toLowerCase());
  const mentions = !words.length || words.some((w) => html.toLowerCase().includes(w));
  if (spam) return { ...out, result: "HIJACKED: gambling or spam content" };
  // Pages drawn by JavaScript come back almost empty here. That is not suspicious, it only means a browser is needed.
  if (!mentions) return { ...out, result: out.visibleText < 500 ? "needs a browser (drawn by JavaScript)" : `SUSPECT: never mentions ${words.join(" / ")}` };
  const termsHref = [...html.matchAll(/<a[^>]+href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)].find((m) => /terms|conditions of use|t&amp;c|\btos\b/i.test(m[1] + " " + m[2].replace(/<[^>]+>/g, "")))?.[1];
  const termsUrl = s.terms ?? (termsHref ? new URL(termsHref, page.url).href : null);
  if (termsUrl && /^https?:/.test(termsUrl)) {
    out.termsUrl = termsUrl;
    const trb = await robotsFor(termsUrl);
    const tu = new URL(termsUrl);
    if (!trb.robots || isAllowed(trb.robots, AGENT_TOKEN, tu.pathname + tu.search).allowed) {
      const t = await get(termsUrl);
      out.termsStatus = t.status;
      if (t.ok) out.termsClauses = termsClauses(t.body);
    }
  }
  return { ...out, result: out.challenge ? "bot challenge" : "ok" };
}

const queue = sources.filter((s) => (!only.length || only.includes(s.id)) && bucket(siteOf(s.url)) === shard - 1);
const results = {};
let done = 0;
async function worker() {
  while (queue.length) {
    const s = queue.shift();
    let r;
    try { r = await check(s); } catch (e) { r = { id: s.id, checkedAt: new Date().toISOString(), url: s.url, result: `error: ${e.message}` }; }
    results[s.id] = r;
    done++;
    const ld = Object.keys(r.jsonLd ?? {}).join(",");
    console.log([String(done).padStart(3), s.id.padEnd(24), (r.result ?? "").padEnd(24), `robots=${r.robots}`, r.robotsAllows === false ? `RULE ${r.robotsRule}` : "", r.ldEvents ? `LD-EVENTS=${r.ldEvents}` : "", ld ? `ld=${ld.slice(0, 60)}` : "", r.feeds?.length ? `feeds=${r.feeds.length}` : "", r.ics ? "ics" : "", r.nextData ? "next" : "", `text=${r.visibleText ?? "-"}`, r.termsClauses?.length ? "TERMS-CLAUSE" : ""].filter(Boolean).join(" | "));
  }
}
await Promise.all(Array.from({ length: 16 }, worker));
await mkdir(partsDir, { recursive: true });
await writeFile(new URL(`part-${shard}-of-${shards}-${process.pid}.json`, partsDir), JSON.stringify(results, null, 1));
console.log(`part ${shard}/${shards}: saved ${Object.keys(results).length} checks (run --merge to combine)`);
