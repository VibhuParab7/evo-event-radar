// Striders runs some of the region's biggest races itself. A browser draws its list, one card per race, and each race has its own page with the fees.
import type { Event, Tier } from "../../src/lib/types.ts"; import { AHEAD, dayKey, daysTo, noon } from "../../src/lib/time.ts"; import type { Site } from "../site.ts"; import { build } from "../build.ts"; import { clock, findDates, toIso } from "../dates.ts"; import { render } from "../render.ts"; import { cheerio, clean, lines } from "../text.ts";
const HOME = "https://stridersevents.in/";
export type Card = { name: string; kind: string; day: string; place: string; town: string; report?: string; price: number | null; closed: boolean; url: string };
/** Its own page is the name without spaces: "Tata Ultra Marathon 2027" is at info?TataUltraMarathon2027= */
export const pageOf = (name: string) => `${HOME}events/info?${name.replace(/\s+/g, "")}=`;
const NEARBY = /\b(?:mumbai|thane|raigad|palghar|navi mumbai|panvel|kharghar|lonavala|khandala|karjat|matheran|alibaug)\b/i;
export function cards(html: string, now: Date): Card[] {
  const $ = cheerio.load(html), out: Card[] = [];
  for (const c of $(".pro-content").toArray()) {
    const t = $(c), heads = t.find("h3.title"), name = clean(heads.eq(0).attr("title") ?? ""), year = name.match(/\b20\d\d\b/)?.[0], said = clean(t.find(".date-sec").text()), day = findDates(year ? `${said} ${year}` : said, now)[0]?.start; if (!name || !day) continue;
    const facts = t.find(".price-info").toArray().map((x) => clean($(x).text())), at = facts.find((x) => /\d:\d\d\s*[ap]m/i.test(x));
    out.push({ name, kind: clean(heads.eq(0).find("span").first().text()), day, place: clean(heads.eq(1).attr("title") ?? ""), town: facts.find((x) => x !== at) ?? "", report: at && clock(at)[0]?.t, price: Number(clean(t.find(".amt-txt").text()).replace(/[^\d]/g, "")) || null, closed: /event is closed/i.test(t.text()), url: pageOf(name) });
  } return out;
}
const DIST = (s: string) => clean(s.replace(/^21(?:\.\d+)?\s*(?:k\w*)?\s*\(Half Marathon\)/i, "Half marathon, 21.1 km").replace(/^42(?:\.\d+)?\s*(?:k\w*)?\s*\((?:Full )?Marathon\)/i, "Marathon, 42.2 km").replace(/^(\d+) ?K\b/i, "$1 km").replace(/\(Non-? ?Timed\)/i, "(not timed)"));
/** Each distance, its fee today, and whether it still takes entries. */
export function fees(L: string[]): { name: string; price: number | null; usual?: number; open: boolean }[] {
  const from = L.findIndex((l) => /^#* ?select category/i.test(l)), out: { name: string; price: number | null; usual?: number; open: boolean }[] = []; if (from < 0) return out;
  for (let i = from + 1; i < L.length && !/^(?:#+ |registration fees structure)/i.test(L[i]); i++) { const m = [...L[i].matchAll(/₹\s?([\d,]+)/g)].map((x) => Number(x[1].replace(/,/g, ""))); if (!m.length || i === from + 1) continue; const next = L.slice(i + 1, i + 4).find((l) => /^\+ ?add$|closed|sold out/i.test(l)) ?? ""; out.push({ name: DIST(L[i - 1]), price: m.at(-1)!, usual: m.length > 1 && m[0] > m.at(-1)! ? m[0] : undefined, open: !/closed|sold out/i.test(next) }); }
  return out;
}
export function toRace(c: Card, html: string | null, now: Date): Event | null {
  const L = html ? lines(html) : [], f = fees(L), open = f.filter((x) => x.open), about = L.slice(L.findIndex((l) => /event description/i.test(l)) + 1).find((l) => l.length > 60 && !/^[-#₹]/.test(l)) ?? "", shut = c.closed || (f.length > 0 && !open.length), use = open.length ? open : f, tiers: Tier[] = use.map((x) => ({ name: x.name, price: x.price, note: x.usual ? `offer price, usually ₹${x.usual.toLocaleString("en-IN")}` : undefined })), cost = use.map((x) => x.price).filter((p): p is number => p != null);
  const ride = /cycl/i.test(`${c.kind} ${c.name}`), list = f.map((x) => x.name.replace(/ \(not timed\)/, "")), line = shut ? "Registration has closed for every distance" : list.length ? `${list.slice(0, 3).join("; ")}` : undefined;
  return build({ title: c.name, start: toIso(c.day, c.report), timeUnknown: !c.report, url: c.url, source: { name: "Striders", kind: "official" }, venue: c.place, address: [c.place, c.town].filter(Boolean).join(", "), text: about, line, organiser: { name: "Striders", url: HOME }, price: cost.length ? { min: Math.min(...cost), max: Math.max(...cost), tiers } : { min: c.price, from: true }, hint: ride ? "ride" : "run", action: shut ? "See the race page" : "Register", confidence: .95, dateStatus: "Confirmed", solo: true, outsiders: "Open to everyone who registers", status: shut ? "sold-out" : undefined, flags: shut ? ["The organiser says registration has closed for every distance."] : undefined,
    know: [...(c.report ? [`${c.report.replace(/^0/, "")} is the reporting time. Each distance starts a little later`] : []), ...(cost.length && /including \d+% gst/i.test(L.join(" ")) ? ["Prices include GST"] : [])] } as Parameters<typeof build>[0], now);
}
export const striders: Site = { id: "striders", async read({ now }) {
  const p = await render(HOME, { settle: 3000 }); if (!p.ok) return { events: [], blocked: p.why }; const all = cards(p.body, now), list = all.filter((c) => !(c.closed && c.day < dayKey(now)) && c.day >= dayKey(now) && daysTo(noon(c.day), now) <= AHEAD && NEARBY.test(`${c.place} ${c.town} ${c.name}`)), events: Event[] = [];
  for (const c of list.slice(0, 8)) { const q = await render(c.url, { settle: 3500 }), body = q.ok && lines(q.body).some((l) => l.includes(c.name)) ? q.body : null, e = toRace(c, body, now); if (e) { if (!body) { e.action.url = HOME; e.sources[0].url = HOME; } events.push(e); } }
  return { events, note: `${all.length} races on its page, ${events.length} ahead near Mumbai` };
} };
