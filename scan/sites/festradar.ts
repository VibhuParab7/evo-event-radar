// FestRadar is a volunteer list of fests and big events with a public data file (robots.txt allows it). It's second-hand, so its dates are never more than "Reported".
import type { Event } from "../../src/lib/types.ts"; import { dayKey } from "../../src/lib/time.ts"; import type { Site } from "../site.ts"; import { build } from "../build.ts"; import { toIso } from "../dates.ts"; import { get } from "../net.ts";
type Row = { title?: string; org?: string; category?: string; tags?: string[]; city?: string; venue?: string; lat?: number; lng?: number; start?: string; end?: string; confirmed?: boolean; about?: string; website?: string; source?: string; entry?: string };
const web = (u?: string) => (u && /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(u) ? u : null), day = (d?: string) => (/^20\d\d-\d\d-\d\d$/.test(d ?? "") ? d! : null);
export function fromRadar(rows: Row[], now: Date): Event[] {
  const today = dayKey(now), out: Event[] = [];
  for (const r of rows) {
    const start = day(r.start), end = day(r.end) ?? start; if (!r.title || !start || !end || end < today || r.confirmed !== true || !/mumbai|thane/i.test(r.city ?? "")) continue; const url = web(r.website) ?? web(r.source); if (!url) continue;
    const e = build({ title: r.title.replace(/\s+20\d\d$/, ""), start: toIso(start), end: end > start ? toIso(end, "23:59") : null, timeUnknown: true, url: "https://festradar-india.github.io/", source: { name: "FestRadar", kind: "listing" }, venue: (r.venue ?? "").replace(/\s*\((?:venue|route)[^)]*\)/i, ""), at: r.lat && r.lng && !/official site/i.test(r.venue ?? "") ? [r.lat, r.lng] : null, text: `${r.about ?? ""} ${(r.tags ?? []).join(", ")}`, organiser: { name: r.org }, price: r.entry === "free" ? { min: 0 } : { min: null }, action: "Open the event's page", dateStatus: "Reported", confidence: 0.7 }, now);
    if (e) out.push({ ...e, action: { ...e.action, url }, sources: [...e.sources, ...(web(r.source) && r.source !== url ? [{ name: new URL(r.source!).hostname.replace(/^www\./, ""), url: r.source!, kind: "listing" as const, checked: now.toISOString() }] : [])] });
  }
  return out;
}
export const festradar: Site = { id: "festradar", async read({ now }) { const p = await get("https://festradar-india.github.io/data/events.json"); if (!p.ok) return { events: [], blocked: p.why }; let rows: Row[] = []; try { const d = JSON.parse(p.body); rows = Array.isArray(d.events) ? d.events : []; } catch { return { events: [], blocked: "the data file couldn't be read" }; } return { events: fromRadar(rows, now), note: `${rows.length} events across India` }; } };
