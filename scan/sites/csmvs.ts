// The CSMVS museum prints its month as a poster: big numbers for the days, with a small block of text for each event. The same month comes in Marathi, Hindi and
// English, so EVO reads the English pages. A number can stand above, beside or below its block, but always in the same column.
import type { Event } from "../../src/lib/types.ts"; import { daysTo, noon } from "../../src/lib/time.ts"; import type { Site } from "../site.ts"; import { build } from "../build.ts"; import { clock, toIso } from "../dates.ts"; import { get } from "../net.ts"; import { type Box, pdfBoxes } from "../pdf.ts"; import { anchors, clean } from "../text.ts";
const PAGE = "https://www.csmvs.in/events.html", MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"], pad = (n: number) => String(n).padStart(2, "0");
const FACT = /^(?:venue|time|open to|register|limited seats|age group|entry ticket|refreshments)\b/i;
export function museum(pages: Box[][], url: string, now: Date): Event[] {
  const out: Event[] = [];
  for (const page of pages) {
    const head = page.map((b) => b.s.match(new RegExp(`^(${MONTHS.join("|")})\\s+(20\\d\\d)$`, "i"))).find(Boolean); if (!head) continue;
    const ym = `${head[2]}-${pad(MONTHS.indexOf(head[1].toLowerCase()) + 1)}`, days = page.filter((b) => b.h > 60 && /^\d{1,2}(?:\s*(?:&|,|-|–|to|and)\s*\d{1,2})*$/.test(b.s)), small = page.filter((b) => b.h < 30).sort((a, b) => a.y - b.y), size = Math.max(0, ...small.filter((b) => FACT.test(b.s)).map((b) => b.h)); if (!size || !days.length) continue;
    // A name is set a little larger than the facts under it, and may run over two lines.
    const names = small.filter((b) => b.h > size + .3), starts = names.filter((n) => !names.some((m) => m !== n && Math.abs(m.x - n.x) < 12 && n.y - m.y > 0 && n.y - m.y < n.h * 2));
    for (const n of starts) {
      const next = Math.min(Infinity, ...starts.filter((m) => m !== n && Math.abs(m.x - n.x) < 40 && m.y > n.y).map((m) => m.y)), mine = small.filter((b) => b.y >= n.y && b.y < next && b.x >= n.x - 14 && b.x < n.x + 60), own = names.filter((m) => mine.includes(m)), rest = mine.filter((b) => !own.includes(b));
      const right = Math.max(...mine.map((b) => b.x + b.w)), bottom = Math.max(...mine.map((b) => b.y)), gap = (d: Box) => Math.max(0, d.y - d.h - bottom, n.y - d.y), day = days.filter((d) => d.x < right && d.x + d.w > n.x - 10).sort((a, b) => gap(a) - gap(b))[0]; if (!day) continue;
      const title = clean(own.map((b) => b.s).join(" ")), nums = [...day.s.matchAll(/\d{1,2}/g)].map((m) => Number(m[0])).filter((d) => d > 0 && d < 32), facts = rest.filter((b) => b.h > size - .5).map((b) => b.s), about = clean(rest.filter((b) => b.h <= size - .5).map((b) => b.s).join(" ").replace(/(\w)- (?=[a-z])/g, "$1-")), i = facts.findIndex((l) => /^venue/i.test(l)); if (!title || !nums.length) continue;
      const hall = i < 0 ? "" : clean([facts[i], facts[i + 1] && !FACT.test(facts[i + 1]) && /,$/.test(facts[i]) ? facts[i + 1] : ""].join(" ").replace(/^venue\s*:?\s*/i, "").replace(/[’]/g, "'")).replace(/,?\s*CSMVS\s*$/i, ""), said = facts.filter((l) => /\d\s*[ap]m\b/i.test(l) && !/refreshment/i.test(l)).join("\n"), times = clock(said), who = facts.slice(0, i < 0 ? facts.findIndex((l) => FACT.test(l)) : i).filter((l, n, all) => !FACT.test(l) && !(n && /^workshop$/i.test(l) && /workshop/i.test(all[n - 1])));
      const know = facts.filter((l) => /^(?:open to|limited|age group|entry ticket|register|refreshments)/i.test(l)).concat(/marathi|hindi/i.test(said) ? said.split("\n").map((l) => l.replace(/^time\s*:\s*/i, "")) : []), long = nums.length > 1 && /\bfest(?:ival)?\b|\bfair\b|\bweek\b|\b(?:two|three|four|\d)[- ]day\b/i.test(`${title} ${facts.join(" ")} ${about}`), range = /-|–|\bto\b/.test(day.s), each = long || range ? [nums[0]] : nums, ends = /\bto\b|-|–/.test(said) ? times[1]?.t : undefined;
      for (const d of each) {
        const key = `${ym}-${pad(d)}`, last = long || range ? `${ym}-${pad(nums.at(-1)!)}` : key; if (daysTo(noon(last), now) < 0) continue;
        const e = build({ title, start: toIso(key, times[0]?.t), end: last !== key ? toIso(last, ends ?? "23:59") : ends ? toIso(key, ends) : null, timeUnknown: !times[0], url, source: { name: "CSMVS museum", kind: "official" }, venue: hall && !/csmvs/i.test(hall) ? `${hall}, CSMVS` : "CSMVS", address: "Kala Ghoda, Fort, Mumbai", at: [18.9269, 72.8327], lines: [...who, about].filter(Boolean), text: [...who, about, ...facts].filter(Boolean).join("\n"), line: who.length ? clean(who.reduce((a, l) => (!a ? l : /^(?:with|by|in|followed|moderated)\b/i.test(l) ? `${a} ${l[0].toLowerCase()}${l.slice(1)}` : `${a}, ${l}`), "")).replace(/&/g, "and").slice(0, 110) : undefined, organiser: { name: "CSMVS museum", url: "https://www.csmvs.in/" }, price: { min: null, note: "The calendar gives no price. A note on it says the museum's entry fee applies" }, ageText: facts.find((l) => /^age group/i.test(l)) ?? "", know, action: "Open the calendar", hint: "culture", confidence: .93, bothDays: last !== key }, now);
        if (e) { e.section = "culture"; if (/\b(?:where|in which|for|help|let) (?:young )?(?:children|kids)\b/i.test(about) && !e.tags.includes("family")) e.tags.push("family"); if (hall && !e.venue.includes(hall)) ((e.details ??= {}).know ??= []).unshift(`It's in the ${hall}`); out.push(e); }
      }
    }
  }
  return out;
}
export const csmvs: Site = { id: "csmvs", async read({ now, log }) {
  const p = await get(PAGE); if (!p.ok) return { events: [], blocked: p.why ?? `answered ${p.status}` };
  const files = [...new Set(anchors(p.body, p.url).map((a) => a.url).filter((u) => /calend[ea]r.*\.pdf$/i.test(u)))].slice(0, 3), events: Event[] = []; let why: string | undefined;
  for (const u of files) { const f = await get(u); if (!f.ok || !f.file) { why = f.why ?? `the calendar answered ${f.status}`; continue; } try { events.push(...museum(await pdfBoxes(f.file), u, now)); } catch (x) { log(`csmvs: ${(x as Error).message}`); } }
  return { events, note: files.length ? `${events.length} dates left in the museum's calendar` : "no calendar on the page", blocked: events.length ? undefined : why };
} };
