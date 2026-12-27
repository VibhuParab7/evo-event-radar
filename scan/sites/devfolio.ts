// Devfolio's open hackathons. Kept only when they're in Mumbai, or run by an IIT or IIM. Participant lists are never read.
import type { Contest, Event } from "../../src/lib/types.ts"; import type { Site } from "../site.ts"; import { build } from "../build.ts"; import { get, json } from "../net.ts"; import { next } from "../text.ts"; import { instOf } from "./unstop.ts";
type J = Record<string, any>;
export const devfolio: Site = { id: "devfolio", async read({ now }) {
  const p = await get("https://devfolio.co/hackathons"), d = next(p.body) as J | null, data = d?.dehydratedState?.queries?.[0]?.state?.data ?? {}, rows = [...(data.open_hackathons ?? []), ...(data.upcoming_hackathons ?? []), ...(data.featured_hackathons ?? [])] as J[]; if (!p.ok || !d) return { events: [], blocked: p.why ?? "page layout changed" };
  const events: Event[] = [], contests: Contest[] = [], seen = new Set<string>();
  for (const h of rows) { if (seen.has(h.uuid) || !h.starts_at || +new Date(h.ends_at ?? h.starts_at) < +now) continue; seen.add(h.uuid); const where = `${h.location ?? ""} ${h.city ?? ""} ${h.name}`; if (h.is_online || !(/mumbai|thane|navi mumbai/i.test(where) || instOf(where) === "iitb")) continue;
    const e = build({ title: h.name, start: h.starts_at, end: h.ends_at, url: `https://${h.slug}.devfolio.co/`, source: { name: "Devfolio", kind: "official" }, venue: h.location ?? "Mumbai", text: h.tagline ?? h.desc ?? "", organiser: { name: h.hosted_by ?? h.name }, price: { min: 0 }, hint: "build", poster: h.cover_img ?? null, action: "Apply on Devfolio", solo: true, confidence: .92 }, now); if (e) events.push(e); }
  return { events, contests, note: `${rows.length} hackathons` };
} };
void json;
