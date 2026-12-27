// Reads pages once, politely, for research: node scripts/polite-get.mjs --out DIR url [url...]
// Checks robots.txt first. Different websites run side by side; the same website is one request at a time.
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseRobots, isAllowed } from "./lib-robots.mjs";
const args = process.argv.slice(2);
const out = args[args.indexOf("--out") + 1];
const urls = args.filter((a, i) => a !== "--out" && args[i - 1] !== "--out");
const TOKEN = "personal-event-reader";
const headers = { "user-agent": `Mozilla/5.0 (compatible; ${TOKEN}/0.1)`, accept: "*/*", "accept-language": "en-IN,en;q=0.8" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const get = async (u) => {
  try { const r = await fetch(u, { headers, redirect: "follow", signal: AbortSignal.timeout(20000) }); return { status: r.status, url: r.url, type: r.headers.get("content-type") ?? "", body: await r.text() }; }
  catch (e) { return { status: 0, url: u, type: "", body: "", error: String(e.cause?.code ?? e.name) }; }
};
export const toText = (h) => h.replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, " ").replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/section|\/a|\/td)[^>]*>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#x27;|&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
await mkdir(out, { recursive: true });
const byHost = Map.groupBy(urls, (u) => new URL(u).host);
await Promise.all([...byHost].map(async ([host, list]) => {
  const rb = await get(new URL("/robots.txt", list[0]).href);
  // No answer, or a server error, is not permission (RFC 9309). Leave that site alone and try another day.
  if (rb.status === 0 || rb.status >= 500) { for (const u of list) console.log(`SKIPPED    ${u}  (robots.txt unreachable: ${rb.error ?? rb.status})`); return; }
  const robots = rb.status === 200 && !/^\s*</.test(rb.body) ? parseRobots(rb.body) : { groups: [], sitemaps: [] };
  for (const u of list) {
    const p = new URL(u);
    const v = isAllowed(robots, TOKEN, p.pathname + p.search);
    if (!v.allowed) { console.log(`ROBOTS-NO  ${u}  (${v.rule})`); continue; }
    await sleep(1500);
    const r = await get(u);
    // A failed read must never look like an empty page, so nothing is saved.
    if (r.status !== 200 || !r.body) { console.log(`FAILED     ${u}  (${r.error ?? "HTTP " + r.status})`); continue; }
    const name = (p.host + p.pathname + p.search).replace(/[^a-z0-9]+/gi, "_").slice(0, 120);
    await writeFile(join(out, name + ".raw"), r.body);
    const text = /html/.test(r.type) ? toText(r.body) : r.body;
    await writeFile(join(out, name + ".txt"), text);
    console.log(`${r.status || r.error}  ${String(text.length).padStart(7)} chars  ${u}${r.url !== u ? "  -> " + r.url : ""}  [${name}.txt]`);
  }
}));
