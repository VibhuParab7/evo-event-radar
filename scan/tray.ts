// Tidies what waits for your yes or no. A news headline isn't an event's name, and news about a plan you already have belongs on that plan.
import type { Event } from "../src/lib/types.ts"; import { dayKey } from "../src/lib/time.ts"; import { alike, equal, words } from "./merge.ts"; import { TRADE } from "./keep.ts"; import type { Seen } from "./social.ts";
const NEWSY = /\b(announce[sd]?|named|unveil\w*|reveal\w*|coming (?:back|to)|returns? (?:to|with)|set to|to (?:headline|perform|host|go live|be held)|go(?:es)? live|kicks? off|here'?s|what to know|how to|joins?|join us|inaugurat\w*|ambassador|registrations? (?:open|close)|tickets? (?:go|out|live|on sale)|line-?up|dates?)\b/i;
/** "Sunburn 2027 Is Coming Back To Mumbai!" is about Sunburn 2027. */
export function nameIn(text: string): string | null { const m = text.match(/(?:^|[\s"“(])((?:(?:[A-Z][\p{L}'’&]+|[A-Z]{2,}|of|the|and) ){1,6}20\d\d)\b/u); if (!m) return null; const n = m[1].replace(/^(?:(?:The|At|In|For|From|With|And|Of|Join|Mumbai'?s?|New|Your|This|Get|Ready) )+/i, "").trim(); return /^(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec|Edition|Season|Year)\b/i.test(n) || words(n.replace(/20\d\d/, "")).size < 1 ? null : n; }
const COMMON = /\b(?:new year|open mic|live in|in mumbai|mumbai live|music festival|half marathon|night with|day at)\b/g;
/** Two or more words of a plan's own name, side by side in the headline. */
export function about(e: Event, text: string) { const low = text.toLowerCase().replace(/[^\p{L}\d]+/gu, " "), w = e.title.toLowerCase().replace(/\b20\d\d\b/g, " ").replace(/[^\p{L}\d]+/gu, " ").replace(COMMON, " ").trim().split(/\s+/); for (let n = Math.min(4, w.length); n >= 2; n--) for (let i = 0; i + n <= w.length; i++) { const p = w.slice(i, i + n), s = p.join(" "); if (s.length > 9 && [...words(s)].some((x) => x.length > 4) && ` ${low} `.includes(` ${s} `)) return true; } return false; }
/** An article or a list of events, not one event: "India Concerts To Watch In 2027", "Is it time to…?", "Upcoming hackathons". */
export const LISTY = /^\s*(?:why|is|are|how|what|where|when|top|best|\d+ (?:best|things|places|events))\b|\?\s*$|\bto (?:watch|attend|visit|look forward to)\b|\bthings to do\b|\bopen now\b|\b(?:hackathons|concerts|events|fests|contests|competitions|internships|marathons|exhibitions|workshops)\b/i;
/** Bombay Beach is in California, and a trade fair's guide for its stall holders is no night out. */
const ELSEWHERE = /\b(?:california|texas|florida|new york|new jersey|london|dubai|singapore|paris|sydney|toronto|usa)\b/i, STALLS = /\bexhibitor|\bplasti\w*|\bpackag\w*|\btrade (?:fair|show)\b/i, FEEDY = /^.{2,50}? on (?:Instagram|Facebook|LinkedIn|X|Threads): ["“]?/;
const covers = (e: Event, day: string) => dayKey(e.start) <= day && day <= dayKey(e.end ?? e.start);
export function tray(review: Event[], events: Event[]): { review: Event[]; posts: Seen[] } {
  const out: Event[] = [], posts: Seen[] = [];
  for (const seen of review) {
    const r = FEEDY.test(seen.title) ? { ...seen, title: seen.title.replace(FEEDY, "").replace(/["”]?\s*$/, "") } : seen; if (LISTY.test(r.title) || ELSEWHERE.test(r.title) || STALLS.test(r.title) || (TRADE.test(r.title) && /\b(?:expo|exhibition|summit|conference|fair|india 20\d\d)\b/i.test(r.title)) || r.title.length < 5) continue;
    const text = `${r.title}\n${r.line}\n${r.details?.about ?? ""}`, day = dayKey(r.start), has = events.find((e) => covers(e, day) && about(e, text)); if (has) { const p: Seen = { url: r.sources[0].url, kind: "post", by: r.sources[0].name, says: r.title.slice(0, 180), title: r.title, section: has.section, eventId: has.id, at: r.firstSeen }; posts.push(p); const l = (has.posts ??= []); if (l.length < 5 && !l.some((x) => x.url === p.url)) l.push({ url: p.url, kind: p.kind, by: p.by, says: p.says }); continue; }
    if (events.some((e) => Math.abs(+new Date(e.start) - +new Date(r.start)) < 21 * 864e5 && equal(e.title, r.title) >= .75)) continue;
    const newsy = NEWSY.test(r.title) || r.title.split(/\s+/).length > 9, name = newsy ? nameIn(r.title) ?? nameIn(text) : null; if (newsy && !name) continue; const e = name && name !== r.title ? { ...r, title: name } : r;
    if (!out.some((x) => dayKey(x.start) === day && alike(x.title, e.title) > .6)) out.push(e);
  } return { review: out, posts };
}
