// District by Zomato. Its AI guide asks that links always go to the District page, so every event does exactly that.
// Read slowly: list pages first, then only event pages that are new, near, or due for a recheck.
import type { Event } from "../../src/lib/types.ts"; import { noon } from "../../src/lib/time.ts"; import type { Site } from "../site.ts"; import type { Memory } from "../net.ts"; import { build } from "../build.ts"; import { get } from "../net.ts"; import { anchors, clean, isEvent, ld, lines } from "../text.ts"; import { AREAS, OTHER_CITY } from "../places.ts"; import { before, keep, known, split, unread } from "../revisit.ts";
type J = Record<string, any>;
const BASE = "https://www.district.in/events/", MAPS = "https://cdn.district.in/sitemap/", CATS = ["nightlife", "social-mixers", "music", "performances", "fitness-events", "fests-fairs", "sports", "art-exhibitions", "screenings", "food-drinks", "comedy", "workshops"];
const MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const dateIn = (u: string) => { const m = u.match(/-(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)(\d{1,2})-(20\d{2})-/); return m ? new Date(`${m[3]}-${String(MON.indexOf(m[1]) + 1).padStart(2, "0")}-${m[2].padStart(2, "0")}T23:59:00+05:30`) : null; };
const MUMBAI = new RegExp(`\\b(mumbai|bombay|${Object.keys(AREAS).filter((a) => !["Fort", "Khar", "Sion", "Karjat", "Lonavala", "Alibaug"].includes(a)).map((a) => a.toLowerCase().replace(/ /g, "-")).join("|")})\\b`);

export function readDistrict(html: string, url: string, now: Date, name = "District") {
  const all = ld(html), e = all.find(isEvent); if (!e) return null; const faq = all.find((x) => x["@type"] === "FAQPage"), L = lines(html), text = L.join("\n");
  const i = L.findIndex((l) => /^(## )?About$/i.test(l)), j = L.findIndex((l, n) => n > i && /^(## )?(Terms (and|&) Conditions|Organi[sz]ed by|Our Products)/i.test(l)), body = L.slice(i + 1, j > i ? j : i + 90).filter((l) => !/^(View more|Read more|Gallery|Facilities at the event)/i.test(l));
  const k = L.findIndex((l) => /Things to know/i.test(l)), know = k < 0 ? [] : L.slice(k, k + 9).map((l) => l.replace(/^(## |- )?(Things to know)?\s*/i, "")).filter((l) => l.length > 5 && l.length < 140 && !/view more|organi[sz]ed|terms and|\d+%\s*liked|^[\d,]+\s*events?$|hosting$/i.test(l));
  const stop = know.findIndex((l) => /^(more|about|gallery|venue)$/i.test(l)); if (stop >= 0) know.length = stop;
  const o = L.findIndex((l) => /^(## )?Organi[sz]ed by/i.test(l)), who = o < 0 ? "" : L[o].replace(/^(## )?Organi[sz]ed by\s*/i, "") || L[o + 1] || "", near = o < 0 ? "" : L.slice(o, o + 9).join(" ");
  const loc = e.location ?? {}, offers = ((e.offers?.offers ?? []) as J[]).map((x) => ({ name: clean(String(x.name ?? "Ticket")), price: Number(x.price), note: /SoldOut/i.test(x.availability ?? "") ? "Sold out" : undefined })).filter((x) => Number.isFinite(x.price)), geo = loc.geo;
  const age = know.find((l) => /entry (?:is )?(?:allowed|open|permitted)/i.test(l)) ?? "", years = near.match(/([\d.]+)\s*(years?|months?)\s*hosting/i), qa = ((faq?.mainEntity ?? []) as J[]).map((q) => ({ q: clean(String(q.name)), a: clean(String(q.acceptedAnswer?.text ?? "")) })).filter((q) => q.a && !/total duration|how long/i.test(q.q));
  const sold = offers.length > 0 && offers.every((x) => x.note === "Sold out"), org = who && !/^\d|liked|^[\d,]+\s*events?$/i.test(who) ? who : String(e.organizer?.name ?? "");
  // The page's bottom bar says "Cancelled" where the ticket button was, while its hidden data still says "scheduled".
  const bar = L.find((l) => /^(?:(?:this )?event (?:is |has been )?)?(?:cancell?ed|postponed|rescheduled|sold ?out)$/i.test(l)) ?? "", facts = know.filter((l) => l !== who && l !== org);
  return build({ title: String(e.name), start: e.startDate, end: e.endDate, url, source: { name, kind: "seller" }, venue: String(loc.name ?? "").split("|")[0], address: [loc.name, typeof loc.address === "string" ? loc.address : loc.address?.streetAddress].filter(Boolean).join(", "), city: typeof loc.address === "string" ? undefined : loc.address?.addressLocality, at: geo?.latitude ? [Number(geo.latitude), Number(geo.longitude)] : null,
    lines: body.length ? body : [String(e.description ?? "")], text: body.join("\n") || String(e.description ?? ""), organiser: { name: org }, poster: [e.image].flat()[0], ageText: age, know: facts, faqs: qa,
    price: { min: e.offers?.lowPrice != null ? Number(e.offers.lowPrice) : offers.length ? Math.min(...offers.map((x) => x.price)) : null, max: e.offers?.highPrice != null ? Number(e.offers.highPrice) : null, tiers: offers.length ? offers.slice(0, 12) : undefined },
    track: o < 0 ? undefined : { liked: Number(near.match(/(\d+)%\s*liked/)?.[1]) || undefined, events: Number(near.match(/([\d,]+)\s*events?/)?.[1]?.replace(/,/g, "")) || undefined, years: years ? Number(years[1]) / (/month/i.test(years[2]) ? 12 : 1) : undefined },
    status: /Cancell?ed/i.test(`${e.eventStatus ?? ""} ${bar}`) ? "cancelled" : /Postponed|Rescheduled/i.test(`${e.eventStatus ?? ""} ${bar}`) ? "changed" : sold || /sold/i.test(bar) || /\bsold out\b/i.test(text.slice(-1500)) ? "sold-out" : undefined, confidence: .95 }, now);
}

/** A page's address keeps the date of its first show. For a show that comes back, the guide's day, or the one read last time, is the real one. */
export const whenOf = (url: string, weight: number, mem: Memory, now: Date): Date | null => { const d = dateIn(url), on = (mem.kept["leads:district:on"]?.v as Record<string, string> | undefined)?.[url], last = (mem.kept[`page:${url}`]?.v as Event | null | undefined)?.start; if (on) return new Date(noon(on)); if (d && +d > +now - 864e5) return d; return last && +new Date(last) > +now ? new Date(last) : weight >= 1.5 ? null : d; };
export const district: Site = { id: "district", light: true, async read({ now, mem, kind, log, env }) {
  // It hands over what it has before the scan's own time limit, so a slow night never loses everything.
  const stop = Date.now() + (env.CI ? 10 : kind === "light" ? 1.8 : 4.3) * 6e4; const urls = new Map<string, number>(), cats = kind === "light" ? CATS.slice(0, 3) : CATS; let blocked: string | undefined;
  for (const c of cats) for (const city of kind === "light" ? ["mumbai"] : ["mumbai", "navi-mumbai"]) {
    const p = await get(`${BASE}${c}-in-${city}-book-tickets`, { gap: 1800 }); if (!p.ok) { blocked = p.why; continue; }
    const found = [...ld(p.body).filter(isEvent).map((e) => String(e.url ?? "")), ...anchors(p.body, p.url).map((a) => a.url)].filter((u) => /\/events\/[a-z0-9-]+-buy-tickets$/.test(u)); for (const u of found) urls.set(u, 2);
  }
  let listed = 0; if (kind === "full") {
    for (const p of ["upcoming-events-in-mumbai", "events-this-weekend-in-mumbai", "upcoming-events-in-navi-mumbai", "upcoming-events-in-thane"]) { const r = await get(BASE + p, { gap: 1100 }); if (r.ok) for (const u of [...ld(r.body).filter(isEvent).map((e) => String(e.url ?? "")), ...anchors(r.body, r.url).map((a) => a.url)]) if (/\/events\/[a-z0-9-]+-buy-tickets$/.test(u)) urls.set(u, 2); }
    // The full list of event pages. Its address has moved before, so it is looked up in the index each time.
    const index = await get(`${MAPS}sitemap-events.xml`, { ms: 40000 }), map = index.body.match(/<loc>([^<]*event-detail[^<]*)<\/loc>/)?.[1] ?? `${MAPS}event-detail-pages.xml`, s = await get(map, { ms: 40000 });
    for (const m of s.body.matchAll(/<loc>([^<]+-buy-tickets)<\/loc>/g)) { const u = m[1], d = dateIn(u), t = u.replace(/-/g, " "), here = MUMBAI.test(u), next = new RegExp(`\\b(?:${now.getFullYear() + 1}|${now.getFullYear()} ${String(now.getFullYear() + 1).slice(2)})\\b`).test(t); listed++; if (OTHER_CITY.test(t) || (d ? d <= now || !here : !(here && !/\b20(?:1\d|2[0-5])\b/.test(t)) && !next)) continue; urls.set(u, Math.max(urls.get(u) ?? 0, here ? 1 : .5)); }
  }
  for (const u of (mem.kept["leads:district"]?.v as string[] | undefined) ?? []) if (!urls.has(u)) urls.set(u, 1.5);
  if (kind === "full") for (const t of known(mem, "District", urls, now)) urls.set(t.url, .5);
  const { due, kept } = split([...urls].map(([url, weight]) => ({ url, weight, date: whenOf(url, weight, mem, now) })), mem, now, kind === "light" ? 14 : 175), events = [...kept];
  let read = 0; for (const [i, { url }] of due.entries()) { if (Date.now() > stop) { events.push(...unread(mem, due.slice(i))); break; } read++; const p = await get(url, { gap: 1100 }); if (!p.ok) { if (/block|403|429/.test(p.why ?? "")) { blocked = p.why; events.push(...unread(mem, due.slice(i))); break; } const old = before(mem, url, p); if (old) events.push(old); continue; } const e = readDistrict(p.body, url, now); keep(mem, url, e, now); if (e) events.push(e); }
  log(`district: ${urls.size} links, read ${read} of ${due.length}`); return { events, note: `${urls.size} links, ${read} pages read${kind === "full" && !listed ? ". Its site map gave nothing, so check whether it moved" : ""}`, blocked: events.length ? undefined : blocked, part: kind === "light" || !!blocked || read < due.length };
} };
