import type { Given } from "../../../../scan/one.ts"; import { Ai } from "../../../../scan/ai.ts"; import { clock, toIso } from "../../../../scan/dates.ts"; import { get, useGuard } from "../../../../scan/net.ts"; import { linkIn, readLink, readText } from "../../../../scan/one.ts"; import { sharpen } from "../../../../scan/pins.ts"; import { AREAS, areaOf, venueOf } from "../../../../scan/places.ts"; import { render } from "../../../../scan/render.ts";
import BOOK from "../../../../data/venues.json" with { type: "json" }; import type { Event } from "../../../lib/types.ts"; import { owner } from "../../../server/owner.ts"; import { publicUrl } from "../../../server/safe.ts";
export const dynamic = "force-dynamic"; export const maxDuration = 60;
useGuard(publicUrl);
const say = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
type Ask = { text?: string; big?: string; ai?: boolean; image?: { type: string; base64: string }; place?: { venue: string; area?: string } };

/** Fills in an event from a link, a message, or the words in a screenshot. Only you can use it. Nothing you paste is stored here. */
export async function POST(r: Request) {
  if (!(await owner(r)) || !r.headers.get("content-type")?.includes("json")) return say({ error: "not here" }, 404);
  const q = (await r.json().catch(() => null)) as Ask | null, now = new Date(); if (!q || typeof q !== "object") return say({ error: "bad request" }, 400);
  if (q.place) { const v = String(q.place.venue ?? "").slice(0, 120), a = q.place.area && AREAS[q.place.area] ? q.place.area : areaOf(v), known = venueOf(v), e = { venue: v, area: a, at: null } as unknown as Event; if (known) return say({ at: known.at, area: known.area, exact: true }); sharpen([e], BOOK as never); return say({ at: e.at ?? (a ? AREAS[a] : null), area: a, exact: !!e.at }); }
  const text = String(q.text ?? "").slice(0, 12000), url = linkIn(text), rest = text.replace(/https?:\/\/\S+/gi, " ").trim(), ai = new Ai(process.env), out = (given: Given[], why?: string, via = "text") => say({ given: given.map((g) => { if (g.event) sharpen([g.event], BOOK as never); return g; }), why, via, ai: ai.ready });
  if (q.ai && ai.ready && (q.image || rest)) { const a = (await ai.read([{ id: "1", text: rest || "(only a poster)", published: now.toISOString(), image: q.image && /^image\/(?:png|jpeg|webp)$/.test(q.image.type) && q.image.base64.length < 3e6 ? q.image : undefined }]))?.["1"]; try { ai.save(); } catch { /* read-only online */ }
    if (a?.title || a?.date) { const g = readText([a.title, a.date && /^\d{4}-\d\d-\d\d$/.test(a.date) ? toIso(a.date).slice(0, 10) : "", a.time, a.venue ? `Venue: ${a.venue}` : "", a.price != null ? `₹${a.price}` : "", a.age, rest].filter(Boolean).join("\n"), now, { url: url ?? undefined, big: a.title ?? "" }); if (g) return out([{ ...g, from: a.time && clock(a.time)[0] ? clock(a.time)[0].t : g.from, note: "The free AI read this. Check the day and the time." }]); }
    return out([], "The free AI couldn't read it either. Type it in below."); }
  if (url) {
    const said = rest.length > 40 ? readText(rest, now, { url }) : null, page = await readLink(url, now, (u) => get(u, { ms: 15000, gap: 600 }), process.env.VERCEL ? undefined : async (u) => ((await publicUrl(u)) ? render(u, { settle: 4000, ms: 12000 }) : { ok: false, status: 0, url: u, body: "", type: "", why: "Private" }));
    if (page.given.some((g) => g.event)) return out(page.given, undefined, "page"); if (said) return out([said]); return out(page.given, page.why, "page");
  }
  const g = text.trim() ? readText(text, now, { big: q.big?.slice(0, 160) }) : null; return g ? out([g]) : out([], "EVO couldn't find an event in that. It looks for a name, a day and a place.");
}
