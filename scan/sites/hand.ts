// The hand-checked list: big events and clubs that no feed carries. Each one is checked again at its own page every night.
// If the page stops showing the date, the event is kept but marked, so you're told to check before you go.
import type { Event } from "../../src/lib/types.ts"; import { f } from "../../src/lib/time.ts"; import type { Site } from "../site.ts"; import { get } from "../net.ts"; import { findDates, movedTo } from "../dates.ts"; import { instagrams, lines } from "../text.ts"; import { statusOf } from "../read.ts"; import { plainUrl } from "../merge.ts"; import { crowd } from "../build.ts"; import EVENTS from "../../data/hand/events.json" with { type: "json" };
type Hand = Event & { hand?: { score?: number; why?: string; bring?: string; note?: string; /** its source pages are about this one plan, so nothing else read from them is shown. A list names more pages of the same plan. */ covers?: boolean | string[] } };
export const covered = () => new Set((EVENTS as unknown as Hand[]).filter((e) => e.hand?.covers).flatMap((e) => [...e.sources.map((s) => s.url), ...(Array.isArray(e.hand!.covers) ? e.hand!.covers : [])].map(plainUrl)));
export const hand: Site = { id: "hand", light: true, async read({ now, log }) {
  const events: Event[] = [], handles: { handle: string; from: string }[] = [];
  await Promise.all((EVENTS as unknown as Hand[]).filter((e) => +new Date(e.end ?? e.start) > +now - 36e5).map(async (src) => {
    const { hand: h, ...e } = structuredClone(src), url = e.sources[0].url; e.details = { ...e.details, bring: h?.bring ? [h.bring] : e.details?.bring, know: h?.note ? [h.note, ...(e.details?.know ?? [])] : e.details?.know };
    /** Typed plans are weighed by the same rules as all the others. */ e.crowd ??= crowd({ title: e.title, start: e.start, url, source: e.sources[0] } as Parameters<typeof crowd>[0], { title: e.title, text: [e.line, e.details?.about, ...(e.details?.know ?? [])].join("\n"), venue: e.venue, organiser: e.organiser.name, section: e.section, price: e.price.min, solo: !!e.solo });
    const p = await get(url); if (p.ok) { const L = lines(p.body), text = L.join("\n"), day = e.start.slice(0, 10), seen = findDates(text, now); if (e.sources[0].kind !== "listing") for (const x of instagrams(p.body).slice(0, 2)) handles.push({ handle: x, from: url });
      if (seen.some((d) => d.start === day || (d.end && d.start <= day && d.end >= day))) { e.sources[0].checked = now.toISOString(); e.lastChecked = now.toISOString(); const s = statusOf(text.slice(0, 2500)); if (s === "cancelled" || s === "postponed") { e.status = s; log(`hand ${e.id}: ${s}`); } }
      else { const m = movedTo(text, now); if (m && m.start !== day) { e.changes = [{ at: now.toISOString(), what: `The page now says ${f.date(m.start + "T12:00:00+05:30")}. It was ${f.date(e.start)}.` }]; e.start = `${m.start}${e.start.slice(10)}`; e.status = "changed"; } else if (L.length > 25) { e.sources[0].checked = now.toISOString(); e.flags = [...(e.flags ?? []), `Its page didn't show this date when EVO last looked. Check before you go.`]; } }
    }
    events.push(e);
  }));
  return { events, handles };
} };
