// Meetup: each group's own calendar feed, then the event page for its place. The search page is off limits in robots.txt.
import type { Site } from "../site.ts"; import { build } from "../build.ts"; import { get } from "../net.ts"; import { ics } from "../ics.ts"; import { isEvent, ld, textLines } from "../text.ts";
import type { SectionId } from "../../src/lib/types.ts";
export const GROUPS: { id: string; slug: string; name: string; hint: SectionId; instagram?: string }[] = [
  { id: "frc-meetup", slug: "founders-running-club-mumbai", name: "Founders Running Club", hint: "run", instagram: "foundersrc" },
  { id: "mumbai-weekend-events", slug: "mumbai-weekend-events", name: "Mumbai Weekend Events", hint: "outdoors" },
  { id: "rambler", slug: "rambler", name: "Rambler", hint: "outdoors" },
  { id: "bitshala", slug: "bitshala", name: "Bitshala", hint: "build" },
  { id: "mumbai-hikers", slug: "mumbai-hikers", name: "Mumbai Hikers", hint: "outdoors" },
  { id: "producttank", slug: "producttank-mumbai", name: "ProductTank Mumbai", hint: "build" },
  { id: "mumbai-business", slug: "mumbai-business-meetup-business-network", name: "Mumbai Business Meetup", hint: "build" },
  { id: "mumbai-genai", slug: "mumbai-ai-genai-llms-developer-group", name: "Mumbai AI and GenAI developers", hint: "build" },
  { id: "mumbai-python", slug: "mumbai-python-meetup", name: "Mumbai Python Meetup", hint: "build" },
  { id: "gittogether", slug: "gittogether-mumbai", name: "GitTogether Mumbai", hint: "build" },
  { id: "mumbai-startups", slug: "mumbai-high-tech-startups-meetup", name: "Mumbai High Tech Startups", hint: "build" },
  { id: "algo-quant", slug: "algo-and-quant-trading", name: "Algo and Quant Trading", hint: "build" },
  { id: "board-gamers", slug: "MumbaiBoardGamers", name: "Mumbai Board Gamers", hint: "play" },
  { id: "primewise", slug: "primewise-founders-club-mumbai", name: "Primewise Founders Club", hint: "build" },
  { id: "music-jammin", slug: "musicjamminmumbai", name: "Music Jammin Mumbai", hint: "culture" },
  { id: "afterthat", slug: "afterthatevents", name: "AfterThat Events", hint: "wild" },
  { id: "claude-code-mumbai", slug: "claude-code-community-meetup-mumbai", name: "Claude Code Community Mumbai", hint: "build" },
];
/** A voice channel or a video call isn't somewhere to go. "Join our Discord" at the end of a real meetup doesn't count. */
export const CALL = /\b(?:on|via|over) (?:\w+ ){0,3}(?:discord|zoom|google meet|teams|jitsi|telegram)\b|\b(?:location|where|venue)\W{0,8}(?:\w+ ){0,3}\W{0,3}(?:discord|zoom|google meet|online)\b|\bdiscord (?:lounge|voice|stage|server for)\b|\bonline (?:session|meetup|event|call)\b/i;
/** Some groups list every city they visit, and online calls beside the real meetups. */
export const elsewhere = (title: string) => /\(online\)|\bonline (?:meet|session|event|networking)/i.test(title) || (/\b(?:pune|kolkata|delhi|gurgaon|gurugram|noida|bengaluru|bangalore|hyderabad|chennai|ahmedabad|jaipur|goa|surat|indore|kochi|lucknow|chandigarh)\b/i.test(title) && !/\bmumbai\b/i.test(title));
export const meetup: Site[] = GROUPS.map((g) => ({ id: g.id, light: g.id === "frc-meetup", async read({ now }) {
  const p = await get(`https://www.meetup.com/${g.slug}/events/ical/`, { gap: 2500 }); if (!p.ok) return { events: [], blocked: p.why };
  const list = ics(p.body).filter((e) => +new Date(e.end ?? e.start) > +now && e.status !== "CANCELLED" && !elsewhere(e.title)).sort((a, b) => +new Date(a.start) - +new Date(b.start)), events = [];
  for (const [i, e] of list.slice(0, 8).entries()) {
    let more: Record<string, any> | undefined; if (e.url && i < 5) { const d = await get(e.url.replace(/\/?$/, "/"), { gap: 2500 }); more = ld(d.body).find(isEvent); }
    const loc = more?.location, geo = loc?.geo, online = /Online/i.test(String(more?.eventAttendanceMode ?? "")) || loc?.["@type"] === "VirtualLocation"; if (online || (!loc?.name && !e.location && CALL.test(e.description ?? ""))) continue;
    const fee = more?.offers?.price != null ? Number(more.offers.price) : null;
    const ev = build({ title: e.title.replace(/\s*::\s*Mumbai/i, "").replace(/\s*-\s*(?:Mumbai\s*-?\s*)?Offline\s*$/i, ""), start: e.start, end: e.end, url: e.url ?? `https://www.meetup.com/${g.slug}/`, source: { name: "Meetup", kind: "official" }, venue: loc?.name ?? e.location ?? "", know: loc?.name || e.location ? undefined : ["Meetup shows the exact place after you join."], address: typeof loc?.address === "string" ? loc.address : [loc?.address?.streetAddress, loc?.address?.addressLocality].filter(Boolean).join(", ") || e.location, at: geo?.latitude ? [Number(geo.latitude), Number(geo.longitude)] : e.geo ?? null,
      text: e.description, lines: textLines(e.description ?? ""), organiser: { name: g.name, url: `https://www.meetup.com/${g.slug}/`, instagram: g.instagram }, price: { min: fee ?? null }, hint: g.hint, action: "Join on Meetup", solo: true, poster: [more?.image].flat()[0] ?? null, confidence: .95 }, now);
    if (ev) events.push(ev);
  }
  return { events, whole: true };
} }));
