// Reads one thing you hand to EVO yourself: a link, a message or caption, or the words found in a screenshot.
// It uses the same readers as the nightly scan and never guesses. What it can't find stays empty, for you to fill in.
import type { Event, SectionId } from "../src/lib/types.ts"; import { addDays, dayKey } from "../src/lib/time.ts"; import { cards, data, EVENT_WORD, EVENTY, type Card } from "./auto.ts"; import { build, tidyTitle } from "./build.ts"; import { clock, findDates, pickDate, toIso } from "./dates.ts"; import { alike } from "./merge.ts"; import type { Page } from "./net.ts";
import { areaOf, venueOf } from "./places.ts"; import { titleOf } from "./post.ts"; import { readAge, readPrice } from "./read.ts"; import { sort } from "./sort.ts"; import { clean, isEvent, ld, lines, meta, next, textLines } from "./text.ts";
import { readDistrict } from "./sites/district.ts"; import { fromLuma } from "./sites/luma.ts"; import { fromCard, sources, type Src } from "./sites/auto.ts"; import { readPage } from "./sites/pages.ts";

export type Given = { event?: Event; title?: string; day?: string; until?: string; from?: string; to?: string; venue?: string; area?: string; price?: number | null; age?: number | null; section?: SectionId; url?: string; by?: string; note?: string };
export type Read = { given: Given[]; why?: string };
type Open = (url: string) => Promise<Page>;

/** Sites that only show posts to people who are signed in. EVO keeps the link and asks for the caption or a screenshot instead. */
const CLOSED: [RegExp, string][] = [[/(?:^|\.)instagram\.com$/i, "Instagram"], [/(?:^|\.)threads\.(?:net|com)$/i, "Threads"], [/(?:^|\.)(?:facebook\.com|fb\.(?:me|watch))$/i, "Facebook"], [/(?:^|\.)(?:x|twitter)\.com$|^t\.co$/i, "X"], [/(?:^|\.)linkedin\.com$|^lnkd\.in$/i, "LinkedIn"], [/(?:^|\.)reddit\.com$/i, "Reddit"], [/(?:^|\.)whatsapp\.com$/i, "WhatsApp"]];
const EXTRA = /^(?:utm_\w+|fbclid|gclid|igsh|igshid|si|ref|ref_src|mc_[ce]id|_ga)$/i;
/** The first web address in a message, without the tracking tail. */
export function linkIn(text: string): string | null {
  const m = text.match(/https?:\/\/[^\s<>"'“”]+/i)?.[0] ?? text.match(/\b(?:www\.|(?=[\w-]+\.(?:com|in|org|io|app|co|community|events?)\/))[\w.-]+\.[a-z]{2,}\/?[^\s<>"'“”]*/i)?.[0]; if (!m) return null;
  try { const u = new URL((/^https?:/i.test(m) ? m : `https://${m}`).replace(/[).,;:!?\]]+$/, "")); for (const k of [...u.searchParams.keys()]) if (EXTRA.test(k)) u.searchParams.delete(k); u.hash = ""; return u.href; } catch { return null; }
}
/** "Open mic at The Habitat on 3rd Jan, 8:30 pm" is called "Open mic at The Habitat". */
export function bareTitle(t: string, now: Date) {
  const d = findDates(t, now)[0]; let s = t; if (d) s = d.at > 7 ? t.slice(0, d.at) : t.replace(/^.{0,40}?(?:\d{4}|jan\w*|feb\w*|mar\w*|apr\w*|may|june?|july?|aug\w*|sep\w*|oct\w*|nov\w*|dec\w*|day)\b[\s,:|–—-]*/i, "");
  s = s.replace(/[\s,:|(–—-]*\b(?:on|from|this|next|coming|at|every|date|when|timings?)?\s*$/i, "").replace(/\s+\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm)\b.*$/i, "").replace(/[\s,:|(–—-]+$/, ""); return s.trim().length > 4 ? s.trim() : t;
}
/** In a message "Tickets 299" is a price too. You check it before it is saved. */
const money = (t: string) => { const p = readPrice(t); if (p.min != null) return p; const n = Number(t.match(/\b(?:tickets?|entry|entries|fees?|price|cost|cover|pass(?:es)?|charges?)\b\s*(?:is|are|at|for|just|only|from|starts?(?: at| from)?|:|-|–)*\s*(\d{2,5})(?!\s*(?:am|pm|people|pax|st|nd|rd|th|\+|km|k|years?|yrs?|[:.]\d)\b|\d|\+)/i)?.[1]); return n >= 20 ? { min: n, max: n } : p; };
const HELLO = /^(?:hey|hi+|hello|yo|dear|good (?:morning|afternoon|evening))\b[^.!?\n]{0,22}[.!?,\n]\s*/i;
const closed = (u: string) => CLOSED.find(([re]) => re.test(new URL(u).hostname))?.[1];
const bare = (u: string) => new URL(u).hostname.replace(/^(?:www|m)\./, "");
const siteOf = (u: string): Src => { const h = bare(u), k = sources.find((s) => bare(s.url) === h); return { id: k?.id ?? h, name: k?.name ?? h, url: u, sections: k?.sections ?? [], kind: k?.kind ?? "listing", area: "mumbai", access: "open", terms: "" }; };

/** The first real sentence, for the line under the name. Posters often have none. */
const sentence = (t: string, title: string) => { const L = t.split("\n").map((l) => l.replace(/^(?:## |- )/, "").trim()), names = new Set(L.filter((l) => /^[a-z0-9._]{4,30}$/.test(l))); for (const l of L) { const s = l.replace(/^([a-z0-9._]{4,30})\s+(?=[A-Z])/, (m, n: string) => (names.has(n) ? "" : m)).split(/(?<=[.!?])\s/)[0]; if (s.split(" ").length > 6 && s.length > 34 && s.length < 170 && /[a-z]{3}/.test(s) && !findDates(s).length && !clock(s).length && !/\b(?:register|book|dm|link in bio|follow|call|whatsapp)\b/i.test(s) && !s.toLowerCase().startsWith(title.toLowerCase().slice(0, 24))) return s; } return ""; };
const kind = (s: SectionId, late: boolean, t: string): SectionId => (s === "culture" && late && /\b(?:line ?-?up|dj|onwards|cover|21\s*\+|techno|house|club|lounge)\b/i.test(t) ? "after-dark" : s);
/** Messages often come as one long line. Each sentence gets its own line, so a name, a place and a price don't run together. */
const apart = (t: string) => t.replace(/(?<!\b(?:st|dr|mr|mrs|ms|rs|no|vs|ft|feat|sr|jr|approx|[ap]\.?m))([^\s.!?]{2,}[.!?])[ \t]+(?=[A-Z0-9₹"“])/gi, "$1\n");
/** Takes the day and the time off the end of a place, and the time off its front. */
function onlyPlace(s: string, now: Date) {
  let r = s.replace(/^[^a-z]*\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm|hrs)\b[^a-z]*(?:onwards\b)?[\s,@|–—-]*/i, "").replace(/^\s*(?:at|@)\s+/i, ""); for (const at of [findDates(r, now)[0]?.at, clock(r)[0]?.at]) if (at != null && at > 3 && at < r.length) r = r.slice(0, at);
  return clean(r.replace(/^(?:## |- )/, "").replace(/[\s,|(–—-]*\b(?:on|from|this|next|every|starting|at|and|with)?\s*[\s,.;:|(–—-]*$/i, "")).slice(0, 80);
}
function placeIn(text: string, T: string, now: Date) {
  const known = (l: string) => !!(venueOf(l) || areaOf(l)), said = text.match(/📍\s*([^\n]{3,90})/u)?.[1] ?? T.match(/(?:^|\n)\s*(?:## |- )?(?:venue|location|where|place|address|meeting point|reporting point)\s*[:\-–]\s*([^\n]{3,90})/i)?.[1], at = [...T.matchAll(/(?:\bat|@)\s+((?=[A-Z])[^\n.!?|]{3,70})/g)].map((m) => m[1]), line = T.split("\n").find((l) => l.length < 90 && known(l) && !findDates(l, now).length);
  return onlyPlace(said ?? at.find(known) ?? line ?? at[0] ?? "", now);
}
/** Words with no page behind them. A date that doesn't match its weekday is left out, with a note to check it. */
export function readText(text: string, now: Date, o: { url?: string; big?: string } = {}): Given | null {
  const T = apart(textLines(text.replace(/(^|[\s(])([*_~])(?=\S)([^\n]*?\S)\2(?=$|[\s).,!?:])/gm, "$1$3").replace(/[*~]+(?=\s|$)/gm, "")).join("\n").replace(HELLO, "")), today = dayKey(now), d0 = pickDate(T, now, now), d = d0 && !d0.mismatch && d0.start >= today ? d0 : null, odd = d0?.mismatch ? "The weekday and the date in it don't match, so check the day." : d0 && d0.start < today ? "The date in it has passed." : undefined, url = o.url;
  const spot = placeIn(text, T, now), where = venueOf(spot) ?? venueOf(T), area = where?.area ?? areaOf(spot) ?? areaOf(T), price = money(T), age = readAge(T), net = url ? closed(url) : undefined; if ([EVENT_WORD.test(T), !!d0, !!area, price.min != null].filter(Boolean).length < (url ? 1 : 2)) return null;
  const big = clean(o.big ?? ""), full = tidyTitle(bareTitle((big.length > 3 && /[a-z]{3}/i.test(big) ? big : "") || titleOf(T), now)).replace(/[.,;:]+$/, ""), bits = full.split(/,\s+/), title = bits.length > 1 && bits[0].length > 7 && areaOf(bits.at(-1)!) ? bits.slice(0, -1).join(", ") : full, told = sentence(T, title);
  const t = d?.time ?? clock(T)[0]?.t, till = d?.endTime ?? clock(T.match(/\b\d{1,2}(?:[:.]\d{2})?\s*(?:[ap]\.?m\.?)?\s*(?:-|–|—|to|till|until|upto)\s*(\d{1,2}(?:[:.]\d{2})?\s*(?:[ap]\.?m\b|midnight|noon))/i)?.[1] ?? "")[0]?.t, to = t && till && till !== t ? till : undefined, venue = where?.name ?? spot, section = kind(sort(title, T).section, (t ?? "") >= "21:00", T);
  const g: Given = { title: title || undefined, day: d?.start, until: d?.end && d.end !== d.start ? d.end : undefined, from: t, to, venue: venue || undefined, area, price: price.min, age: age.min, section, url, note: odd }; if (!title || !d) return g;
  const last = d.end && d.end !== d.start ? d.end : to && to <= t! ? addDays(d.start, 1) : d.start, e = build({ title, start: toIso(d.start, t), end: to ? toIso(last, to) : last !== d.start ? toIso(last, "23:59") : null, timeUnknown: !t, url: url ?? "", source: { name: net ?? (url ? bare(url) : "Added by you"), kind: "listing" }, venue, lines: textLines(T), text: T, line: told || (venue ? `At ${venue}` : "Added by you"), hint: section, price, confidence: 1, dateStatus: "Reported" }, now);
  if (e) g.event = { ...e, section, action: { ...e.action, label: url ? (net ? "Open the post" : e.action.label) : "" }, posts: url && net === "Instagram" && /\/(?:p|reels?|tv)\//.test(url) ? [{ url, kind: /reel/.test(url) ? "reel" : "post", by: "The post you shared" }] : undefined }; return g;
}

const REFUSED = (why = "", site: string) => /says no|bans automated/.test(why) ? `${site} asks programs not to read its pages, so EVO didn't.` : /blocks automated|answered (?:401|403|406|429|451)/.test(why) ? `${site} refused to open for a program.` : /answered (?:404|410)/.test(why) ? "That page isn't there any more." : /Private/.test(why) ? "That address isn't a public website." : /too large/.test(why) ? "That page is too big to read." : `${site} didn't answer.`;
const ASK = "Paste the text of the event here instead, or add a screenshot.";

/** One link. A page about one event gives one, a page that lists several gives them all to pick from. */
export async function readLink(url: string, now: Date, open: Open, draw?: Open): Promise<Read> {
  const site = closed(url), name = siteOf(url).name; if (/(?:^|\.)bookmyshow\.com$/i.test(new URL(url).hostname)) return { given: [], why: `BookMyShow refuses to open for programs. ${ASK}` }; if (site) return { given: [], why: `${site} shows posts only to people who are signed in, so EVO can't open this one. Paste its caption here along with the link, or add a screenshot.` };
  const yt = /(?:^|\.)(?:youtube\.com|youtu\.be)$/i.test(new URL(url).hostname), tg = url.match(/\/\/t\.me\/(?:s\/)?([\w]{4,})\/(\d+)/i);
  if (yt) { const p = await open(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`); let t = ""; try { const j = JSON.parse(p.body) as { title?: string; author_name?: string }; t = `${j.title ?? ""}\n${j.author_name ?? ""}`; } catch { /* no answer */ } const g = t ? readText(t, now, { url }) : null; return g ? { given: [g] } : { given: [], why: `EVO can only see a video's title, and it couldn't read this one. ${ASK}` }; }
  let p = await open(tg ? `https://t.me/s/${tg[1]}/${tg[2]}` : url); if (!p.ok) return { given: [], why: `${REFUSED(p.why, name)} ${/says no|bans automated|401|403|406|429|451|blocks/.test(p.why ?? "") ? ASK : "Check the link, or paste the text of the event instead."}` };
  if (tg) { const at = p.body.indexOf(`data-post="${tg[1]}/${tg[2]}"`), g = at < 0 ? null : readText(lines(`<body>${p.body.slice(at, at + 9000).replace(/^[^>]*>/, "").split('data-post="')[0]}</body>`).join("\n"), now, { url }); return g ? { given: [g] } : { given: [], why: `EVO couldn't find that post. ${ASK}` }; }
  let r = readBody(p, url, now); if (!r.given.some((g) => g.event) && draw) { const q = await draw(url).catch(() => null); if (q?.ok) { const again = readBody((p = q), url, now); if (again.given.some((g) => g.event) || !r.given.length) r = again; } }
  return r.given.length ? r : { given: [], why: `EVO opened the page but found no event with a date on it. ${ASK}` };
}
/** Everything one page says about events, from its data first and its words second. */
export function readBody(p: Page, url: string, now: Date): Read {
  const h = bare(url), s = siteOf(url), wrap = (e: Event | null): Read | null => (e ? { given: [{ event: e }] } : null);
  if (/(?:^|\.)district\.in$/.test(h)) { const r = wrap(readDistrict(p.body, url, now)); if (r) return r; }
  if (/^(?:luma\.com|lu\.ma)$/.test(h)) { const d = next(p.body)?.initialData?.data; if (d?.event) { const e = fromLuma(d, url.split("/").pop()!, now); return wrap(e) ?? { given: [], why: "That event is online, or it's over." }; } }
  const known = ld(p.body).filter(isEvent), found = new Map<string, Card>(); for (const c of [...data(p.body, p.url, now), ...cards(p.body, p.url, now)]) { const k = c.title.toLowerCase().slice(0, 40); if (!found.has(k) && ![...found.values()].some((x) => alike(x.title, c.title) > .8)) found.set(k, c); }
  const one = readPage(p.body, url, { id: s.id, name: s.name, kind: "listing", lists: [], link: /./ }, now), path = new URL(url).pathname, single = known.length === 1 || found.size < 3 || EVENTY.test(`${path}x`);
  if (single && one && path !== "/") return { given: [{ event: one }] };
  if (found.size > 1) { const l = [...found.values()].map((c) => fromCard(c, s, now)).filter((e): e is Event => !!e && dayKey(e.end ?? e.start) >= dayKey(now)).sort((a, b) => a.start.localeCompare(b.start)).slice(0, 24); if (l.length > 1) return { given: l.map((event) => ({ event })) }; if (l.length) return wrap(l[0])!; }
  if (one) return { given: [{ event: one, note: path === "/" ? "This is the front page of the site, so check the name and the day." : undefined }] };
  const m = meta(p.body), L = lines(p.body).slice(0, 160), g = readText([m.title, ...L].filter(Boolean).join("\n"), now, { url, big: String(m.title ?? "").split(/\s[|–—]\s/)[0] }); return { given: g && (g.day || g.title) ? [g] : [] };
}
