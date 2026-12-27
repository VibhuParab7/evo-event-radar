// Writes SOURCES.md from what the last scans really saw. Run it after a scan: node scripts/write-sources-md.mjs
import { readFileSync, writeFileSync } from "node:fs"; import { rows } from "../src/lib/control.ts"; import { f } from "../src/lib/time.ts"; import { GONE } from "../src/lib/unsafe.ts";
const read = (n, or) => { try { return JSON.parse(readFileSync(new URL(`../data/${n}`, import.meta.url), "utf8")); } catch { return or; } };
const sources = read("sources.json", []), health = read("health.json", {}), routes = read("routes.json", {}), last = read("last-scan.json", {}), live = new Map(rows({ health, routes }).map((r) => [r.id, r])), host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };
// The fests' own sites are opened by one reader, so each one's last visit is kept with the fest
const visit = new Map(); for (const x of read("feed.json", { fests: [] }).fests) for (const u of [x.url, ...(x.sources ?? []).map((s) => s.url)]) if (u && x.lastChecked) visit.set(host(u), x.lastChecked);
const SECTION = { run: "Run", ride: "Ride", skate: "Skate and Street", play: "Play", "iit-iim": "IIT IIM", campus: "Campus", "after-dark": "After Dark", build: "Build", culture: "Culture", outdoors: "Outdoors", wild: "Wild Cards" };
const ROUTE = { page: "Its own page", feed: "Its calendar or feed", browser: "A real browser", sitemap: "Its site map", elsewhere: "Other sellers", search: "Web search" };
const NO = { test: (t) => /\bbans?\b|\brefus|\bforbid|don't (?:allow|let)|says no/i.test(String(t ?? "").replace(/no ban found/gi, "")) }, known = new Set(sources.map((s) => s.id)), cell = (t) => String(t ?? "").replace(/\|/g, "/").replace(/\s+/g, " ").trim(), link = (s) => (s.url ? `[${cell(s.name)}](${s.url})` : cell(s.name)), day = (iso) => (iso ? f.date(iso) : "Not yet"), plural = (n, one) => `${n} ${one}${n === 1 ? "" : "s"}`;
const all = sources.map((s) => ({ ...s, live: live.get(s.id) })), typed = all.filter((s) => s.skip && !s.own && !NO.test(`${s.terms} ${s.note ?? ""}`)), no = all.filter((s) => !typed.includes(s) && ((s.skip && !s.own) || s.live?.state === "refused" || (!s.live?.found && s.live?.state !== "working" && (s.access === "search" || NO.test(s.terms))))), rest0 = all.filter((s) => !no.includes(s) && !typed.includes(s)), fest = rest0.filter((s) => !s.live && s.sections[0] === "iit-iim"), rest = rest0.filter((s) => !fest.includes(s));
const works = rest.filter((s) => s.live && ["working", "elsewhere"].includes(s.live.state)), quiet = rest.filter((s) => s.live?.state === "quiet"), dead = rest.filter((s) => !works.includes(s) && !quiet.includes(s)), extra = [...live.values()].filter((r) => !known.has(r.id));
const best = (s) => { const t = (s.live.tried ?? []).filter((x) => x.ok && x.found).sort((a, b) => b.found - a.found)[0]; return s.live.state === "elsewhere" ? `Other sellers${s.live.via?.length ? `: ${s.live.via.join(", ")}` : ""}` : ROUTE[t?.route] ?? ROUTE.page; };
let md = `# Sources

This page is written by \`node scripts/write-sources-md.mjs\` from what the last scan really saw, on ${f.date(last.endedAt)} at ${f.time(last.endedAt)}. To change a source, edit \`data/sources.json\`.

EVO knows **${sources.length} places** to look.

| Result | How many |
|---|---|
| Gave plans with dates | ${works.length} |
| IIT and IIM fests and programmes, opened every night | ${fest.length} |
| Opened fine, nothing dated right now | ${quiet.length} |
| Say no to programs, so EVO never pushes past | ${no.length} |
| Typed in by hand from their own page | ${typed.length} |
| Didn't answer | ${dead.length} |

Before a site is marked as failed, EVO tries at least three different ways in: its page, its calendar or feed, a real browser, its site map, other sellers, then web search. The Control room in the app shows every try.

- **Rules** is what the site's own terms say. "No ban found" means I read the terms and found no rule against programs. That isn't written permission, so EVO reads slowly and always links back.
- **Trust** decides the label on a plan. An official page or a seller can make a date Confirmed. A guide can only make it Reported.
`;
for (const [k, title] of Object.entries(SECTION)) {
  const list = works.filter((s) => s.sections[0] === k).sort((a, b) => b.live.found - a.live.found); if (!list.length) continue;
  md += `\n## ${title}\n\n| Source | Also feeds | How EVO reads it | Rules | Trust | Found last time | Last worked |\n|---|---|---|---|---|---|---|\n${list.map((s) => `| ${link(s)} | ${s.sections.slice(1).map((x) => SECTION[x]).join(", ") || "–"} | ${cell(best(s))} | ${cell(s.terms)} | ${cell(s.reliability)} | ${s.live.found} | ${day(s.live.last)} |`).join("\n")}\n`;
}
md += `\n## IIT and IIM fests and programmes\n\nOne reader opens all of these every night and compares the dates with the list in the app.\n\n| Site | Rules | Trust | Last opened |\n|---|---|---|---|\n${fest.map((s) => `| ${link(s)} | ${cell(s.terms)} | ${cell(s.reliability)} | ${day(visit.get(host(s.url)))} |`).join("\n")}\n`;
// Abroad has its own sources: the page of every trip, and the lists that new ones come from
const trips = read("hand/abroad.json", []), pages = new Set(trips.flatMap((t) => t.proof.map((p) => p.url))), hosts = new Map(); for (const u of pages) hosts.set(host(u), (hosts.get(host(u)) ?? 0) + 1); const far = read("hand/abroad-sources.json", []);
md += `\n## Abroad\n\nEvery trip and summer programme has its own official page. EVO opens **${pages.size} pages on ${hosts.size} websites** each night and checks that the words behind each date are still there. If a last date moves, the app says so.\n\nNew trips come from these lists. They go into "New finds" until someone has read the rules.\n\n| Source | Used for | Rules |\n|---|---|---|\n${far.filter((x) => x.ok).map((x) => `| [${cell(x.name)}](${x.url}) | ${cell(x.use)} | ${cell(x.terms)} |`).join("\n")}\n\nThese say no to programs or didn't answer, so EVO doesn't read them:\n\n${far.filter((x) => !x.ok).map((x) => `- [${cell(x.name)}](${x.url}): ${cell(x.terms)}`).join("\n")}\n\n<details><summary>The ${hosts.size} websites</summary>\n\n${[...hosts].sort((a, b) => a[0].localeCompare(b[0])).map(([h, n]) => `${h}${n > 1 ? ` (${n})` : ""}`).join(", ")}\n\n</details>\n`;
md += `\n## Social media and hand-checked lists\n\n| Source | State |\n|---|---|\n${extra.map((r) => `| ${link(r)} | ${r.state === "waiting" ? "Waits for your free key" : r.found ? `${r.found} found, last on ${day(r.last)}` : r.state === "quiet" ? "Works, nothing new" : cell(r.tried.at(-1)?.why ?? "No answer")} |`).join("\n")}\n
X, Facebook, LinkedIn, Reddit and Threads don't let programs read them. Their public posts can only come through web search, with a link to the post. WhatsApp groups, Discord and private accounts can't be read by anyone outside them, so share those into **Add an event**.
`;
md += `\n## They say no\n\nEVO doesn't look for a way around these. Many of their plans still arrive through other sellers, guides and web search.\n\n| Site | Why | Note |\n|---|---|---|\n${no.map((s) => `| ${link(s)} | ${cell(NO.test(s.terms) ? s.terms : s.live?.tried?.find((t) => !t.ok && t.route !== "search" && t.route !== "elsewhere")?.why ?? s.terms).replace(/^refused$/i, "refuses programs")} | ${cell(s.note) || "–"} |`).join("\n")}\n`;
if (typed.length) md += `\n## Typed in from their own page\n\n${typed.map((s) => `- ${link(s)}: ${cell(s.note)}`).join("\n")}\n`;
md += `\n## Opened fine, nothing dated right now\n\nOnce a week EVO goes back and tries every way in again.\n\n${quiet.map((s) => `- ${link(s)}, ${plural(s.live.tried.length, "way")} tried`).join("\n")}\n`;
if (dead.length) md += `\n## Didn't answer\n\n${dead.map((s) => `- ${link(s)}: ${cell(s.live?.tried?.at(-1)?.why ?? "not tried yet")}`).join("\n")}\n`;
md += `
## Unsafe addresses: do not open

These used to be fest sites. They have expired or been taken over, so EVO never opens them, and the app shows their name without a link.

| Address | Was | Now | In your spreadsheet? |
|---|---|---|---|
${GONE.map((g) => `| \`${g.host}\` | ${g.was} | ${g.now} | ${g.sheet} |`).join("\n")}

EVO checks for new ones every night. If a fest's site stops mentioning its campus, or starts talking about betting, EVO removes the link and tells you on the fest's page.

## Gone

- **Townscript** has shut down. **Insider** no longer loads, and its events moved to District.
- **Somewhr** now shows only a waiting list, so its events must come from Instagram or web search.
`;
writeFileSync(new URL("../SOURCES.md", import.meta.url), md); console.log(`${sources.length} places: ${works.length} working, ${quiet.length} nothing dated, ${no.length} say no, ${typed.length} typed in, ${dead.length} no answer`); if (dead.length) console.log("no answer:", dead.map((s) => s.id).join(" "));
