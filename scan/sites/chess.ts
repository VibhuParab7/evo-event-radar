// Chess tournaments you can enter on your own, from CircleChess, which lists every rated and open event in the state with its hall and rounds.
import type { Event } from "../../src/lib/types.ts"; import { AHEAD, dayKey, daysTo } from "../../src/lib/time.ts"; import type { Site } from "../site.ts"; import * as cheerio from "cheerio"; import { build } from "../build.ts"; import { get } from "../net.ts"; import { clean, lines } from "../text.ts";
const LIST = "https://circlechess.com/events/tournaments/Maharashtra", MON = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
/** "23 Jan 2027" and "23 January 2027". */
const iso = (s: string) => { const m = s.match(/(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3})[a-z]*\.?\s+(20\d\d)/), n = m ? MON.indexOf(m[2].toLowerCase()) : -1; return m && n >= 0 ? `${m[3]}-${String(n + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}` : null; };
export type Row = { name: string; city: string; day: string; url: string };
const HERE = /\/(?:Mumbai|Navi-Mumbai|Thane|Kalyan|Dombivli|Vasai|Virar|Palghar|Mira-Road|Bhayandar|Panvel)\//i;
/** Age groups, school meets and women-only draws aren't yours to enter. "Open" beside them means anyone can. */
const NOT_YOU = /\bage[- ]?(?:category|group|wise)\b|\bU-?\s?\d{1,2}\b|\bunder[- ]?\d{1,2}\b|\bWOMEN\b|\bgirls\b|\binter-?school\b|\bschool championship\b|\bjunior\b|\bjr\b/i;
export function rowsOf(html: string): Row[] {
  const $ = cheerio.load(html), out = new Map<string, Row>();
  for (const a of $('a[href*="/events/tournaments/"]').toArray()) {
    const u = new URL($(a).attr("href")!, LIST).href; if (!HERE.test(u)) continue; const name = clean($(a).text()), box = clean($(a).closest("li,tr").text()), day = iso(box.slice(name.length)) ?? iso(box); if (!name || !day || out.has(u)) continue;
    out.set(u, { name, city: clean(u.match(/Maharashtra\/([^/]+)\//)?.[1].replace(/-/g, " ") ?? ""), day, url: u });
  } return [...out.values()];
}
/** The list puts "OPEN Rapid" and "B-1700 Classical" in front of the organiser's own name. */
export const tidy = (s: string) => { const t = clean(s.replace(/^(?:(?:OPEN|B-\d{3,4}|U-\d+|WOMEN)\s+)?(?:(?:Blitz\s*&\s*Rapid|Rapid|Blitz|Classical)\s+)?/i, "").replace(/^(.{3,40}?)\s+presents?\s*[-–:]\s*(.+)$/i, "$2 ($1)").replace(/\s+For More Details.*$/i, "")); return /chess/i.test(t) ? t : `${t}: chess`; };
export function toEvent(r: Row, html: string, now: Date): Event | null {
  const L = lines(html), about = L.find((l) => /over-the-board|chess tournament in/i.test(l) && l.length > 80) ?? "", after = (label: RegExp) => { const i = L.findIndex((l) => label.test(l)); return i < 0 ? "" : clean(L[i].replace(label, "")) || clean(L[i + 1] ?? ""); };
  const hall = after(/^Venue:\s*/i), rating = after(/^Rating Category:\s*/i), gender = after(/^Gender Category:\s*/i), said = after(/^Tournament Type:\s*/i).replace(/\s*&\s*/g, " and ").toLowerCase(), kind = /^(?:rapid|blitz|classical)/.test(said) ? said : "", rounds = about.match(/over (\d+) rounds?/i)?.[1], clock = about.match(/with an? (\d+)m\+(\d+)s/i), below = rating.match(/(?:B|below|U)-?\s?(\d{3,4})/i)?.[1], span = about.match(/from (\d{1,2} \w+ 20\d\d) to (\d{1,2} \w+ 20\d\d)/i), end = span ? iso(span[2]) : null, day = (span && iso(span[1])) || iso(about.match(/\bon (\d{1,2} \w+ 20\d\d)/i)?.[1] ?? "") || r.day;
  if (/women|girls/i.test(gender) || !hall) return null; const fide = /\brated over-the-board\b/i.test(about) || /\bFIDE\b/i.test(r.name);
  return build({ title: tidy(r.name), start: `${day}T00:00:00+05:30`, end: end && end !== day ? `${end}T23:59:00+05:30` : null, timeUnknown: true, url: r.url, source: { name: "CircleChess", kind: "listing" }, venue: hall, address: `${hall}, ${r.city}`, city: "Mumbai", text: about, line: `${kind ? `A ${kind}` : "A"} chess tournament${rounds ? `, ${rounds} rounds` : ""}${clock ? `, ${clock[1]} minutes each and ${clock[2]} seconds a move` : ""}`, organiser: { name: "Not stated" }, price: { min: null }, hint: "play", action: "See the entry form", confidence: .8, outsiders: below ? `For players rated below ${below}. Ask if an unrated player may enter` : "Open to everyone, rated or not",
    details: { about: `An over-the-board tournament you enter alone. ${fide ? "Its games count for an official FIDE rating." : ""}`.trim(), bring: ["A photo ID"], know: ["The entry fee, the prizes and the reporting time are in the brochure on the page", ...(fide ? ["Rated events usually ask for a player registration with the chess federation. Check that before you pay"] : [])] } } as Parameters<typeof build>[0], now);
}
export const chess: Site = { id: "circlechess", async read({ now }) {
  const p = await get(LIST, { gap: 1200, ms: 25000 }); if (!p.ok) return { events: [], blocked: p.why }; const all = rowsOf(p.body), rows = all.filter((r) => r.day >= dayKey(now) && daysTo(`${r.day}T12:00:00+05:30`, now) <= AHEAD && !(NOT_YOU.test(r.name) && !/^OPEN\b/.test(r.name)) && !/\b(?:age[- ]?category|under[- ]?\d+)\b/i.test(r.name)), events: Event[] = [];
  for (const r of rows.slice(0, 25)) { const q = await get(r.url, { gap: 1200, ms: 25000 }); if (!q.ok) continue; const e = toEvent(r, q.body, now); if (e) { e.section = "play"; events.push(e); } }
  return { events, note: `${all.length} around Mumbai, ${events.length} you can enter` };
} };
