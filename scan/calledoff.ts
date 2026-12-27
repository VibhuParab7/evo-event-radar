// A show can be called off in the papers days before a listing site takes it down.
// So every scan looks up the well-known acts on the list in Bing's public news feed, a few at a time.
import type { Event } from "../src/lib/types.ts"; import { daysTo, f } from "../src/lib/time.ts"; import { major, STARS } from "./keep.ts"; import type { Memory } from "./net.ts"; import { OTHER_CITY } from "./places.ts"; import { news, type Hit } from "./search.ts";
export type Off = { word: "Called off" | "Postponed"; at: string; papers: { name: string; url: string }[] };
const PLAIN = /^(?:the|an?|of|and|with|new|years?|eve|open|mic|live|comedy|comedians?|nights?|days?|shows?|stand|up|stand-?up|solo|jazz|music|musical|mumbai|bombay|navi|festival|fest|carnival|concert|party|best|big|grand|great|weekend|sunday|saturday|friday|sunset|sunrise|candlelight|tribute|karaoke|sufi|bollywood|ghazals?|theatre|play|hindi|marathi|gujarati|english|punjabi|city|world|summit|marathon|run|walk|book|art|gallery|food|wine|coffee|christmas|santa)$/i;
/** Someone else singing their songs. */
const TRIBUTE = /\b(?:tribute|candlelight|songs of|music of|best of|hits of|celebrating|legend of|legacy of)\b/i;
/** "Kunal Kamra: Standing Up" is Kunal Kamra's, and "Martin Garrix India Tour 2027" is Martin Garrix's. One plain word is an act only on a tour or at a festival. */
export function actOf(title: string): string | null {
  if (TRIBUTE.test(title)) return null;
  const star = title.match(STARS)?.[0]; if (star) return star.toLowerCase();
  const head = title.split(/\s*[|:–(,]\s*|\s+-\s+|\s+(?:ft|feat|x|at|by|with)\b\.?/i)[0].replace(/\b(?:(?:world|asia|india|arena|farewell|reunion|live)\s+)*(?:tours?|in concert|live in|live|in mumbai|mumbai|india|20\d\d)\b.*$/i, "").trim(), w = head.split(/\s+/);
  return w.length <= 4 && w.every((x) => /^[A-Z][\w'’.-]+$/.test(x) && !PLAIN.test(x)) && (w.length > 1 || (w[0].length > 4 && /\b(?:tour|in concert|festival|fest|arena|india)\b/i.test(title))) ? head.toLowerCase() : null;
}
const SHOW = "(?:shows?|concerts?|gigs?|tours?|performances?|festival|comedy specials?)", GONE = "(?:cancel(?:s|led|ling|lation)?|calls? off|called off|scraps|scrapped|axed)", LATER = "(?:postpone[sd]?|reschedule[sd]?|deferred)", near = (w: string) => new RegExp(`\\b${w}\\b[^.;?]{0,60}\\b${SHOW}\\b|\\b${SHOW}\\b[^.;?]{0,45}\\b${w}\\b`, "i"), isGone = near(GONE), isLater = near(LATER);
/** Two different papers must say it in the headline, about this act and about Mumbai. One paper, a rumour or a court case isn't enough. */
export function calledOff(act: string, hits: Hit[], now: Date): Off | null {
  const said = hits.filter((h) => { const t = h.title, age = h.at ? daysTo(now, new Date(h.at)) : 999; return age >= 0 && age <= 60 && t.toLowerCase().includes(act) && (isGone.test(t) || isLater.test(t)) && /\bmumbai\b|maharashtra/i.test(`${t} ${h.text}`) && !(OTHER_CITY.test(t) && !/mumbai/i.test(t)) && !/\b(?:rumou?rs?|den(?:y|ies|ied)|fact.?check|fake|not (?:been )?(?:cancel|called|postpone))/i.test(t); });
  const papers = [...new Map(said.map((h) => [(h.by ?? new URL(h.url).hostname).replace(/ on MSN$/i, ""), h])).entries()]; if (papers.length < 2) return null;
  return { word: said.filter((h) => isGone.test(h.title)).length * 2 >= said.length ? "Called off" : "Postponed", at: new Date(Math.min(...said.map((h) => +new Date(h.at!)))).toISOString(), papers: papers.slice(0, 3).map(([name, h]) => ({ name, url: h.url })) };
}
/** A second-hand listing gives way to the papers. A seller still selling tickets doesn't, but the page warns you before you pay. */
export function mark(e: Event, off: Off, now: Date) {
  if (daysTo(e.start, new Date(off.at)) < 0 || daysTo(e.start, new Date(off.at)) > 75) return false; const [a, b] = off.papers, who = `${a.name} and ${b.name} reported it on ${f.day(off.at)} ${f.month(off.at)}`;
  for (const p of [a, b]) if (!e.sources.some((s) => s.url === p.url)) e.sources.push({ name: p.name, url: p.url, kind: "listing", checked: now.toISOString() });
  if (e.sources.slice(0, -2).every((s) => s.kind === "listing")) { e.status = off.word === "Postponed" ? "postponed" : "cancelled"; e.changes = [...(e.changes ?? []), { at: now.toISOString(), what: `${off.word}. ${who}.` }]; }
  else e.flags = [...new Set([...(e.flags ?? []), `The papers say this was ${off.word.toLowerCase()}. ${who}. Ask the seller before you pay.`])];
  return true;
}
/** Known acts that only a guide lists come first, because nobody has checked those. Then whoever has waited longest. Each act is looked up at most every second day, and the looking stops when its time is up. */
export async function lookUp(events: Event[], mem: Pick<Memory, "kept">, now: Date, o: { ms?: number; ask?: (q: string) => Promise<Hit[]> } = {}): Promise<{ asked: number; off: string[] }> {
  const ask = o.ask ?? news, till = Date.now() + (o.ms ?? 45_000), acts = new Map<string, Event[]>(), off: string[] = []; let asked = 0;
  for (const e of events) { const known = STARS.test(e.title); if (e.status === "cancelled" || !(known || (/^(?:culture|after-dark)$/.test(e.section) && (major(e) || (e.price.min ?? 0) >= 1500)))) continue; const a = actOf(e.title); if (a) acts.set(a, [...(acts.get(a) ?? []), e]); }
  const rank = ([act, list]: [string, Event[]]) => (list.some((e) => e.sources.every((s) => s.kind === "listing")) ? 0 : 2) + (STARS.test(act) ? 0 : 1), last = ([act]: [string, Event[]]) => { const at = mem.kept[`off:${act}`]?.at; return at ? +new Date(at) : 0; };
  for (const [act, list] of [...acts].sort((a, b) => rank(a) - rank(b) || last(a) - last(b) || a[1][0].start.localeCompare(b[1][0].start))) {
    const k = mem.kept[`off:${act}`]; let v = (k?.v ?? null) as Off | null;
    if ((!k || +now - +new Date(k.at) > 40 * 36e5) && Date.now() < till) { const hits = await ask(`"${act}" Mumbai show cancelled`).catch(() => null); if (hits) { asked++; v = calledOff(act, hits, now); mem.kept[`off:${act}`] = { hash: "", v, at: now.toISOString() }; } }
    if (v && list.filter((e) => mark(e, v, now)).length) off.push(act);
  }
  return { asked, off };
}
