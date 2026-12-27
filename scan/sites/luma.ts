// Luma: the Mumbai page and its public calendar feed, then each event's own page for the full story.
// Guest lists on Luma name private people. They are never read into EVO.
import type { Site } from "../site.ts"; import { build, ONLY_ONLINE } from "../build.ts"; import { get } from "../net.ts"; import { next } from "../text.ts"; import { ics } from "../ics.ts";
type J = Record<string, any>;
/** Luma stores descriptions as a tree of paragraphs. */
export function mirror(n: J | null | undefined, out: string[] = []): string[] {
  if (!n) return out; const words = (x: J): string => (x.text ?? "") + (x.content ?? []).map(words).join("");
  if (n.type === "heading") out.push(`## ${words(n)}`); else if (n.type === "paragraph") out.push(...words(n).split("\n")); else if (n.type === "list_item") out.push(`- ${words(n)}`); else for (const c of n.content ?? []) mirror(c, out);
  return out.map((s) => s.trim()).filter(Boolean);
}
const ig = (h?: string | null) => h?.replace(/^@|https?:\/\/(www\.)?instagram\.com\/|\/$/g, "").toLowerCase() || undefined;
/** One Luma event from its own page. Online calls and past events give nothing. */
export function fromLuma(d: J, slug: string, now: Date) {
  const e = d.event, g = e.geo_address_info ?? {}, t = d.ticket_info ?? {}, hosts = (d.hosts ?? []) as J[], cal = d.calendar ?? {}; if ((e.location_type && e.location_type !== "offline") || ONLY_ONLINE.test(`${g.description ?? ""} ${e.location_description ?? ""}`)) return null; /** Some hosts pick Mumbai as the place and then say, in the note beside it, that it is only online. */ if (!e.start_at || +new Date(e.end_at ?? e.start_at) < +now) return null;
  const named = cal.name && !/^personal$/i.test(cal.name) ? cal.name : null, tiers = ((d.ticket_types ?? []) as J[]).filter((x) => !x.is_hidden).map((x) => ({ name: x.name ?? "Ticket", price: x.type === "free" ? 0 : x.cents != null && String(x.currency).toLowerCase() === "inr" ? x.cents / 100 : null }));
  const cost = t.is_free ? 0 : t.price?.cents != null && String(t.price.currency).toLowerCase() === "inr" ? t.price.cents / 100 : tiers.find((x) => x.price != null)?.price ?? null;
  const ev = build({ title: e.name, start: e.start_at, end: e.end_at, url: `https://luma.com/${e.url ?? slug}`, source: { name: "Luma", kind: "official" }, venue: g.address ?? g.short_address ?? (e.geo_address_visibility === "guests-only" || t.require_approval ? "Address shown after you register" : g.city_state ?? "Address shown after you register"), address: g.full_address ?? g.short_address ?? undefined, at: e.coordinate ? [e.coordinate.latitude, e.coordinate.longitude] : null,
    lines: mirror(d.description_mirror), text: mirror(d.description_mirror).join("\n"), organiser: { name: named ?? hosts[0]?.name, url: cal.website ?? (cal.slug ? `https://luma.com/${cal.slug}` : undefined), instagram: ig(cal.instagram_handle ?? hosts.find((h) => named && h.name === named)?.instagram_handle) }, poster: e.cover_url, approval: !!t.require_approval, spotsLeft: t.spots_remaining, going: d.guest_count,
    price: { min: cost, max: t.max_price?.cents ? t.max_price.cents / 100 : null, tiers: tiers.length > 1 ? tiers : undefined, note: t.require_approval ? "The host approves each request" : undefined }, people: hosts.slice(0, 6).filter((h) => h.name && h.bio_short).map((h) => ({ name: h.name, role: h.bio_short.slice(0, 90) })), action: t.require_approval ? "Request a spot" : cost === 0 ? "Register free" : "Get tickets", status: t.is_sold_out || d.sold_out ? "sold-out" : undefined, hint: "build", confidence: .95 }, now);
  if (ev && d.guest_count > 5) ev.details = { ...ev.details, know: [`${d.guest_count} people have signed up`, ...(t.spots_remaining ? [`${t.spots_remaining} spots left when last checked`] : []), ...(ev.details?.know ?? [])] }; return ev;
}
export const luma: Site = { id: "luma", light: true, async read({ now, mem, log }) {
  const pages = await Promise.all([get("https://luma.com/mumbai"), get("https://api.lu.ma/ics/get?entity=discover&id=discplace-Q5hkYsjZs1ZDJcU")]), links = new Map<string, string>();
  for (const e of (next(pages[0].body)?.initialData?.data?.events ?? []) as J[]) if (e.event?.url) links.set(e.event.url, e.event.start_at);
  for (const e of ics(pages[1].body)) { const m = `${e.url ?? ""} ${e.description ?? ""} ${e.location ?? ""}`.match(/https?:\/\/(?:luma\.com|lu\.ma)\/([A-Za-z0-9._-]+)/); if (m) links.set(m[1], e.start); }
  for (const u of ["leads:luma:feed", "leads:luma", "leads:luma:techsnap"].flatMap((k) => (mem.kept[k]?.v as string[] | undefined) ?? [])) { const s = u.split("/").pop() ?? ""; if (/^[A-Za-z0-9._-]{4,}$/.test(s) && !links.has(s)) links.set(s, ""); }
  for (const extra of ["1vkdubgc", "eotlat6r"]) if (!links.has(extra)) links.set(extra, "");
  const events = [];
  for (const [slug, at] of [...links].slice(0, 85)) {
    if (at && +new Date(at) < +now - 864e5) continue;
    const p = await get(`https://luma.com/${slug}`, { gap: 1500 }), d = next(p.body)?.initialData?.data as J | undefined; if (!p.ok || !d?.event) { log(`luma ${slug}: ${p.why ?? "no event data"}`); continue; }
    const ev = fromLuma(d, slug, now); if (ev) events.push(ev);
  }
  return { events, note: `${links.size} links` };
} };
