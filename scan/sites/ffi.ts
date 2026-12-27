// Festivals From India, a guide to arts and culture festivals. Every festival has a page with its city and dates in a tidy form.
// Its site map was read once, slowly, on 26 December 2026. Each night EVO opens only the Mumbai festivals that are still held, and any page that is new.
// Many pages keep last year's dates, so an old edition is never shown as this year's.
import type { Event } from "../../src/lib/types.ts"; import { AHEAD, daysTo, noon } from "../../src/lib/time.ts"; import type { Site } from "../site.ts"; import { build } from "../build.ts"; import { get } from "../net.ts"; import { clean, cut, lines } from "../text.ts"; import { toIso } from "../dates.ts"; import KNOWN from "../../data/hand/festivals.json" with { type: "json" };
const BASE = "https://www.festivalsfromindia.com", MUMBAI = /\b(mumbai|bombay|thane|navi mumbai)\b/i;
export type Fair = { name: string; url: string; start: string; end: string | null; city: string; org?: string; orgUrl?: string; tickets?: string; about: string; off: boolean };
/** The page describes its festival in a block made for search engines. Nothing else on it is needed. */
export function festRow(html: string, url: string): Fair | null {
  for (const m of html.matchAll(/<script[^>]*>\s*(\{[\s\S]*?\})\s*<\/script>/g)) {
    if (!/"startDate"/.test(m[1])) continue; let j: Record<string, any>; try { j = JSON.parse(m[1]); } catch { continue; } if (!/Event|Festival/.test(String(j["@type"])) || !/^\d{4}-\d{2}-\d{2}/.test(j.startDate ?? "")) continue; const a = j.location?.address ?? {}, web = (u: unknown) => (typeof u === "string" && /^https?:\/\/(?!(?:www\.)?festivalsfromindia)/.test(u) ? u : undefined);
    return { name: clean(String(j.name ?? "")), url, start: j.startDate.slice(0, 10), end: j.endDate ? String(j.endDate).slice(0, 10) : null, city: clean(`${a.addressLocality ?? ""}`), org: clean(String(j.organizer?.name ?? "")) || undefined, orgUrl: web(j.organizer?.url), tickets: web(j.offers?.url), about: lines(`<body>${j.description ?? ""}</body>`).join("\n"), off: /Cancelled|Postponed/.test(String(j.eventStatus ?? "")) };
  }
  return null;
}
/** Only this city, only a coming edition, and only the next four months. A page that names several cities doesn't say which dates are Mumbai's. */
export const near = (x: Fair, now: Date) => MUMBAI.test(x.city) && !/,/.test(x.city) && !x.off && daysTo(noon(x.end ?? x.start), now) >= 0 && daysTo(noon(x.start), now) <= AHEAD;
const slugOf = (u: string) => decodeURIComponent(u.split("/festival-detail/")[1] ?? "").replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'");
/** Festivals held in the last year and a half come round every fourth night, the rest every fourth week, and new pages at once. */
export function due(all: string[], known: { live: string[]; old: string[]; away: string[] }, now: Date) {
  const day = Math.floor(+now / 864e5), seen = new Set([...known.live, ...known.old, ...known.away]); return { fresh: all.filter((s) => !seen.has(s)).slice(0, 25), again: [...known.live.filter((_, i) => i % 4 === day % 4), ...known.old.filter((_, i) => i % 28 === day % 28)].filter((s) => all.includes(s)) };
}
export const ffi: Site = { id: "festivals-from-india", async read({ now, log, until }) {
  const map = await get(`${BASE}/sitemap.xml`, { ms: 25000 }), all = map.ok ? [...map.body.matchAll(/<loc>([^<]*\/festival-detail\/[^<]+)<\/loc>/g)].map((m) => slugOf(m[1])) : []; if (!all.length) return { events: [], blocked: map.why ?? "its site map is empty" };
  const { fresh, again } = due([...new Set(all)], KNOWN, now), events: Event[] = [], city: string[] = []; let read = 0, why: string | undefined;
  for (const s of [...fresh, ...again]) {
    if (Date.now() > until) break; const url = `${BASE}/festival-detail/${encodeURIComponent(s).replace(/%2C/g, ",").replace(/%3A/g, ":").replace(/%21/g, "!").replace(/%27/g, "'")}`, p = await get(url, { ms: 30000, gap: 1500, enough: /"startDate"[\s\S]{0,4000}?<\/script>/ }); if (!p.ok) { why ??= p.why; continue; } read++; const x = festRow(p.body, url); if (!x) continue; if (fresh.includes(s) && MUMBAI.test(x.city)) city.push(x.name); if (!near(x, now)) continue;
    const e = build({ title: x.name, start: toIso(x.start), end: x.end ? toIso(x.end, "23:59") : null, timeUnknown: true, url, source: { name: "Festivals From India", kind: "listing" }, venue: "", address: "Mumbai", city: "Mumbai", text: x.about, line: cut(x.about.split("\n").find((l) => l.length > 40) ?? "", 150) || undefined, organiser: { name: x.org, url: x.orgUrl }, hint: "culture", confidence: .75, dateStatus: "Reported", bothDays: true, action: "See the festival page", details: { about: cut(x.about, 700), links: [...(x.tickets ? [{ label: "Tickets", url: x.tickets }] : []), ...(x.orgUrl ? [{ label: "The organiser's website", url: x.orgUrl }] : [])] } }, now); if (e) events.push(e);
  }
  if (city.length) log(`festivals-from-india: new Mumbai pages: ${city.join(", ")}`); return { events, part: true, note: `${read} of ${all.length} festival pages opened, ${events.length} coming up in Mumbai`, blocked: read ? undefined : why };
} };
