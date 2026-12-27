// Reads pages that only appear after JavaScript runs: node scripts/render-get.mjs --out DIR url [url...]
// Same manners as polite-get: robots.txt first, one request at a time per website, honest reader name.
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseRobots, isAllowed } from "./lib-robots.mjs";
import { openChrome } from "./lib-chrome.mjs";
const args = process.argv.slice(2);
const out = args[args.indexOf("--out") + 1];
const urls = args.filter((a, i) => a !== "--out" && args[i - 1] !== "--out");
const TOKEN = "personal-event-reader";
const userAgent = `Mozilla/5.0 (compatible; ${TOKEN}/0.1)`;
await mkdir(out, { recursive: true });
const chrome = await openChrome({ userAgent });
await Promise.all([...Map.groupBy(urls, (u) => new URL(u).host)].map(async ([, list]) => {
  let robots = { groups: [], sitemaps: [] };
  try {
    const r = await fetch(new URL("/robots.txt", list[0]), { headers: { "user-agent": userAgent }, signal: AbortSignal.timeout(12000) });
    if (r.status >= 500) throw new Error("HTTP " + r.status);
    const t = await r.text();
    if (r.ok && !/^\s*</.test(t)) robots = parseRobots(t);
  } catch (e) { for (const u of list) console.log(`SKIPPED    ${u}  (robots.txt unreachable: ${e.cause?.code ?? e.message})`); return; }
  for (const u of list) {
    const p = new URL(u);
    const v = isAllowed(robots, TOKEN, p.pathname + p.search);
    if (!v.allowed) { console.log(`ROBOTS-NO  ${u}  (${v.rule})`); continue; }
    const page = await chrome.newPage({ width: 1280, height: 1600 });
    try {
      await page.goto(u, { wait: 2500, timeout: 12000 });
      const r = await page.run(`({ url: location.href, title: document.title, text: document.body.innerText, html: document.documentElement.outerHTML, links: [...document.querySelectorAll("a[href]")].map(a => a.href + "  |  " + a.innerText.trim().replace(/\\s+/g, " ").slice(0, 80)) })`);
      const name = (p.host + p.pathname + p.search).replace(/[^a-z0-9]+/gi, "_").slice(0, 120);
      await writeFile(join(out, name + ".txt"), r.text);
      await writeFile(join(out, name + ".html"), r.html);
      await writeFile(join(out, name + ".links"), [...new Set(r.links)].join("\n"));
      console.log(`ok ${String(r.text.length).padStart(7)} chars  ${u}${r.url !== u ? "  -> " + r.url : ""}  "${r.title.slice(0, 60)}"`);
    } catch (e) { console.log(`FAILED     ${u}  (${e.message})`); }
    await page.close();
    await new Promise((r) => setTimeout(r, 1500));
  }
}));
await chrome.close();
