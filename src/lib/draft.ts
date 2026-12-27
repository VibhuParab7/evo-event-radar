// An event you add yourself: what the form holds, what it must have, and how it becomes an event like any other.
import type { Event, Point, SectionId } from "./types.ts"; import { addDays, dayKey, daysTo, f, noon } from "./time.ts";
export type Draft = { title: string; day: string; until: string; from: string; to: string; venue: string; area: string; price: string; age: string; section: SectionId; url: string; by: string; line: string };
export const BLANK: Draft = { title: "", day: "", until: "", from: "", to: "", venue: "", area: "", price: "", age: "", section: "wild", url: "", by: "", line: "" };
export const ROUGH = "The map pin shows the area, not the exact spot.";
const num = (n: number | null | undefined) => (n == null ? "" : String(n)), known = (s?: string | null) => (s && !/^not stated$|shown after you register/i.test(s) ? s : "");

export function draftOf(e: Event): Draft {
  const a = dayKey(e.start), b = e.end ? dayKey(e.end) : a, t = (s: string) => s.slice(11, 16), from = e.timeUnknown ? "" : t(e.start), to = e.end && t(e.end) !== "23:59" ? t(e.end) : "", night = b === addDays(a, 1) && !!to && !!from && to < from;
  return { title: e.title, day: a, until: b !== a && !night ? b : "", from, to, venue: known(e.venue), area: e.area ?? "", price: num(e.price.min), age: num(e.age.min), section: e.section === "iit-iim" ? "campus" : e.section, url: e.action.url, by: known(e.organiser.name), line: e.line };
}
export type Wrong = Partial<Record<keyof Draft, string>>;
/** What stops it from going up, in words that say how to fix it. */
export function check(d: Draft, t: Date): Wrong {
  const w: Wrong = {}, digits = (s: string) => s.replace(/[₹,\s]|\/-$|^rs\.?/gi, ""); if (d.title.trim().length < 3) w.title = "Give it a name.";
  if (!/^\d{4}-\d\d-\d\d$/.test(d.day)) w.day = "Pick the day."; else if (daysTo(noon(d.until > d.day ? d.until : d.day), t) < 0) w.day = "That day has passed."; else if (daysTo(noon(d.day), t) > 550) w.day = "That's more than a year and a half away. Check the year.";
  if (d.until && d.until < d.day) w.until = "The last day can't be before the first."; if (d.price.trim() && !/^\d{1,6}$/.test(digits(d.price))) w.price = "Write just the number, like 499. Use 0 for free."; if (d.age.trim() && !/^\d{1,2}\+?$/.test(d.age.trim())) w.age = "Write just the number, like 18.";
  if (d.url.trim() && !/^(?:https?:\/\/)?[\w-]+(?:\.[\w-]+)+(?:[/?#]\S*)?$/i.test(d.url.trim())) w.url = "That doesn't look like a link."; return w;
}
const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40).replace(/-$/, "");
/** `base` is what EVO read from the page. It keeps its line-up, rules and poster. Your corrections win over it. */
export function toEvent(d: Draft, base: Event | null, at: { at: Point | null; exact: boolean } | null, t: Date, id?: string, pic?: string): Event {
  const was = base ? draftOf(base) : null, digits = d.price.replace(/\D/g, ""), min = d.price.trim() ? Number(digits) : null, age = d.age.trim() ? Number(d.age.replace(/\D/g, "")) : null, url = d.url.trim() ? (/^https?:/i.test(d.url.trim()) ? d.url.trim() : `https://${d.url.trim()}`) : "", start = `${d.day}T${d.from || "00:00"}:00+05:30`;
  const last = d.until && d.until > d.day ? d.until : d.to && d.from && d.to <= d.from ? addDays(d.day, 1) : d.day, end = d.to ? `${last}T${d.to}:00+05:30` : d.until && d.until > d.day ? `${last}T23:59:00+05:30` : null, moved = !was || was.venue !== d.venue.trim() || was.area !== d.area, now = t.toISOString(), site = url ? new URL(url).hostname.replace(/^www\./, "") : "", flags = (base?.flags ?? []).filter((x) => !(moved && x === ROUGH));
  if (moved && at?.at && !at.exact) flags.push(ROUGH);
  return {
    ...(base ?? { tags: [], sources: [], firstSeen: now, confidence: 1, status: "on" as const, dateStatus: "Reported" as const }), id: id ?? base?.id ?? `mine-${slug(d.title)}-${d.day.slice(5).replace("-", "")}-${(+t).toString(36).slice(-4)}`, title: d.title.trim(), line: d.line.trim() || base?.line || (d.venue.trim() ? `At ${d.venue.trim()}` : "Added by you"), section: d.section,
    start, end, timeUnknown: d.from ? undefined : true, venue: d.venue.trim() || (d.area ? d.area : "Not stated"), address: moved ? undefined : base?.address, area: d.area || undefined, at: moved ? at?.at ?? null : base?.at ?? null,
    price: was && was.price === d.price ? base!.price : { min, max: min }, age: was && was.age === d.age ? base!.age : { min: age, text: age == null ? null : `${age}+, as you wrote it` }, action: { label: !url ? "" : base && was!.url === d.url ? base.action.label : min === 0 ? "Register free" : "Open the page", url },
    organiser: was && was.by === d.by ? base!.organiser : { name: d.by.trim() || "Not stated" }, sources: base?.sources.length && was!.url === d.url ? base.sources : [{ name: site || "Typed in by you", url, kind: "listing", checked: now }], flags: flags.length ? flags : undefined, poster: pic ? { url: pic, credit: "you", page: url } : base?.poster ?? null, lastChecked: now,
  };
}
const words = (s: string) => new Set(s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9 ]+/g, " ").split(" ").filter((w) => w.length > 2 && !/^(the|and|with|for|mumbai|live|20\d\d)$/.test(w)));
/** The same event may already be on the wall under a slightly different name. */
export function twin(d: Pick<Draft, "title" | "day">, list: Event[], not?: string): Event | null {
  const a = words(d.title); if (!a.size || !d.day) return null; let top: { e: Event; s: number } | null = null; for (const e of list) { if (e.id === not || dayKey(e.start) !== d.day) continue; const b = words(e.title), both = [...a].filter((w) => b.has(w)).length, s = both / Math.min(a.size, b.size || 1); if (both && s >= .6 && (a.size + b.size < 5 ? s === 1 : both > 1) && (!top || s > top.s)) top = { e, s }; } return top?.e ?? null;
}

// ---- Correcting a plan that EVO read wrongly
/** What the site said when you corrected it, so EVO can tell when the site changes again. */
export type Was = { start: string; at: string }; export type Fixed = Event & { was?: Was };
export const wasOf = (e: Event, t: Date): Was => ({ start: e.start, at: t.toISOString() });
/** Your version wins. A cancellation still comes through, and so does a new date on the site. */
export function corrected(scan: Event, y: Fixed): Event {
  if (!y.was) return scan; const moved = scan.start !== y.was.start && scan.start !== y.start ? [`After you corrected this, the site changed to ${f.date(scan.start)}${scan.timeUnknown ? "" : `, ${f.time(scan.start)}`}.`] : [], flags = [...(scan.flags ?? []).filter((x) => x !== ROUGH), ...(y.flags?.includes(ROUGH) ? [ROUGH] : []), ...moved];
  return { ...scan, title: y.title, line: y.line, section: y.section, start: y.start, end: y.end, timeUnknown: y.timeUnknown, venue: y.venue, address: y.address, area: y.area, at: y.at, price: y.price, age: y.age, organiser: y.organiser, action: y.action, flags: flags.length ? flags : undefined };
}
type Rec<T> = { id: string; data: T };
/** The list with your corrections in it. Lists, alerts and reminders all go through this. */
export function withFixes(events: Event[], added: Rec<Fixed>[]): Event[] { const m = new Map(added.filter((r) => r.data.was).map((r) => [r.id, r.data])); return m.size ? events.map((e) => (m.has(e.id) ? corrected(e, m.get(e.id)!) : e)) : events; }
export function fixPlans<T extends { event: Event }>(plans: Rec<T>[], added: Rec<Fixed>[]): Rec<T>[] { return plans.map((p) => ({ ...p, data: { ...p.data, event: withFixes([p.data.event], added)[0] } })); }
