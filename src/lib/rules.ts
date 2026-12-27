// The rules that decide what you see: age, distance, price, filters, the crowd score and clashes.
import { COLLEGE, HOUSE } from "./who.ts"; import type { Crowd, Event, Fest, Me, Part, Point, SectionId } from "./types.ts";
import { dayKey, daysTo, f, hourOf } from "./time.ts";

export const SECTIONS: { id: SectionId; name: string; covers: string }[] = [
  { id: "run", name: "Run", covers: "Run clubs, races, trail runs" },
  { id: "ride", name: "Ride", covers: "Cycling, night rides, spin" },
  { id: "skate", name: "Skate and Street", covers: "Skating, parkour, graffiti, street dance" },
  { id: "play", name: "Play", covers: "Pickleball, padel, football, climbing, Hyrox" },
  { id: "iit-iim", name: "IIT IIM", covers: "Contests, fests and stays across India" },
  { id: "campus", name: "Campus", covers: "Fests and open events at Mumbai colleges" },
  { id: "after-dark", name: "After Dark", covers: "Gigs, DJ nights, coffee raves" },
  { id: "build", name: "Build", covers: "Founders, hackathons, AI, markets" },
  { id: "culture", name: "Culture", covers: "Comedy, theatre, art, film, food" },
  { id: "outdoors", name: "Outdoors", covers: "Treks, sailing, shore walks, camps" },
  { id: "wild", name: "Wild Cards", covers: "The new and the strange" },
];
export const sectionName = (id: SectionId) => SECTIONS.find((s) => s.id === id)!.name;

// ---- Age
export function ageOn(born: string, d: string | Date) {
  const [y, m, day] = dayKey(d).split("-").map(Number), [by, bm, bd] = born.split("-").map(Number);
  return y - by - (m < bm || (m === bm && day < bd) ? 1 : 0);
}
export type Entry = { key: "go" | "check" | "no"; text: "You can go" | "Check first" | "Not yet"; detail: string; age: number };
/** Open to one group only. EVO doesn't know if that is you, so it asks you to look. */
export const only = (e: { tags?: string[] }) => (e.tags?.includes("women-only") ? "The page says this one is for women only." : e.tags?.includes("invite-only") ? "This one is by invitation only, so ask the organisers for a place." : null);
export function entry(e: Pick<Event, "age" | "start"> & { tags?: string[] }, born: string): Entry {
  const age = ageOn(born, e.start), said = e.age.text ? ` The page says: "${e.age.text}"` : "";
  if (e.age.min == null) return { key: "check", text: "Check first", age, detail: e.age.text ? `You'll be ${age}.${said}. Ask what that means for you.` : `${only(e) ? `${only(e)} ` : ""}You'll be ${age}. The page doesn't state an age rule, so ask before you pay.` };
  if (age >= e.age.min && only(e)) return { key: "check", text: "Check first", age, detail: `${only(e)} You'll be ${age}.${said}.` };
  return age >= e.age.min ? { key: "go", text: "You can go", age, detail: `You'll be ${age}.${said}.` } : { key: "no", text: "Not yet", age, detail: `You'll be ${age}.${said}.` };
}
export const askText = (e: Event, born: string) =>
  `Hi! I'd like to come to ${e.title} on ${f.date(e.start)}. I'm ${ageOn(born, e.start)}. What is the minimum entry age, and which ID should I bring?`;

// ---- Distance, in a straight line
const rad = (x: number) => (x * Math.PI) / 180;
export function km(a?: Point | null, b?: Point | null) {
  if (!a || !b) return null;
  const h = Math.sin(rad(b[0] - a[0]) / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
export const kmText = (x: number | null) => (x == null ? "Not stated" : x < 1 ? "under 1\u00a0km" : `${x < 10 ? x.toFixed(1) : Math.round(x)}\u00a0km`);
export const far = (e: Pick<Event, "at">, me: Me) => ({ college: km(me.college.at, e.at), home: km(me.home.at, e.at) });
export const NEAR_COLLEGE = COLLEGE.km, NEAR_HOME = HOUSE.km;

// ---- Price. It is always shown and never changes the score.
const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const WOMAN = /\b(?:females?|ladies|lady|wom[ae]n|girls?)\b/i, MAN = /\b(?:males?|m[ae]n|gents?|gentlem[ae]n|boys?|guys?|stags?)\b/i, PAIR = /\bcouples?\b/i, GROUP = /\b(?:tables?|pax|group|family|cabana|lounge)\b/i;
/** Clubs often sell women a cheaper ticket. A card that shows only the lowest price would then be wrong for everyone else, so both are named. */
export function split(e: Pick<Event, "price">) {
  const t = (e.price.tiers ?? []).filter((x) => x.price && !GROUP.test(x.name) && x.note !== "Sold out"), low = (l: typeof t) => (l.length ? Math.min(...l.map((x) => x.price!)) : null);
  const women = low(t.filter((x) => WOMAN.test(x.name) && !PAIR.test(x.name) && !/\bmales?\b|\bmen\b/i.test(x.name))), men = low(t.filter((x) => MAN.test(x.name) && !WOMAN.test(x.name) && !PAIR.test(x.name))), pair = low(t.filter((x) => PAIR.test(x.name))), any = low(t.filter((x) => !WOMAN.test(x.name) && !MAN.test(x.name) && !PAIR.test(x.name)));
  const others = men ?? pair; return women != null && others != null && women < others && (any == null || any >= others) ? { women, men, pair } : null;
}
export function price(e: Pick<Event, "price">) {
  const { min, max, from } = e.price, s = split(e); if (s) return `${inr(s.women)} for women, ${s.men != null ? `${inr(s.men)} for men` : `${inr(s.pair!)} for a couple`}`;
  return min === 0 && !max ? "Free" : min == null ? "Price not stated" : max && max > min ? `${min === 0 ? "Free" : inr(min)} to ${inr(max)}` : from && min ? `From ${inr(min)}` : inr(min);
}
export const priceShort = (e: Pick<Event, "price">) => { const s = split(e); return s ? `${inr(s.women)}–${(s.men ?? s.pair)!.toLocaleString("en-IN")}` : plainShort(e); };
const plainShort = (e: Pick<Event, "price">) => (e.price.min == null ? "Not stated" : e.price.min === 0 ? (e.price.max ? "Free +" : "Free") : inr(e.price.min) + (e.price.from || (e.price.max && e.price.max > e.price.min) ? "+" : ""));

/** The same in two short lines, for the narrow corner of a card. */
export const priceLines = (e: Pick<Event, "price">) => { const s = split(e); return s ? [`${inr(s.women)} women`, s.men != null ? `${inr(s.men)} men` : `${inr(s.pair!)} couple`] : [price(e)]; };
/** Typed in by hand. A seller's "Hand-built pottery" also starts with "hand-", but its id ends with the day and a code. */
export const typedIn = (e: Pick<Event, "id">) => e.id.startsWith("hand-") && !/-\d{4}-[0-9a-f]{4}(?:-|$)/.test(e.id);

// ---- Live or over
export const endOf = (e: Pick<Event, "start" | "end" | "timeUnknown">) => (e.end ? new Date(e.end) : e.timeUnknown ? new Date(`${dayKey(e.start)}T23:59:00+05:30`) : new Date(+new Date(e.start) + 2.5 * 36e5));
export const isOver = (e: Pick<Event, "start" | "end" | "timeUnknown">, t = new Date()) => endOf(e) <= t;
/** Exhibitions and festivals that run for more than four days. */
export const isLong = (e: Pick<Event, "start" | "end">) => !!e.end && +new Date(e.end) - +new Date(e.start) > 4 * 864e5;
/** On for two to four days, like a fest. A trek that is back by the next evening, or a party that ends at 4 AM, is still one outing. */
export const isSpread = (e: Pick<Event, "start" | "end" | "timeUnknown" | "section">) => { if (!e.end || isLong(e)) return false; const n = daysTo(e.end, e.start), h = hourOf(e.end); return n > 2 || (n === 2 && h >= 8) || (n === 1 && (!!e.timeUnknown || (h >= 17 && !/^(?:outdoors|ride)$/.test(e.section)))); };
/** What is still ahead. A cancelled plan leaves every list, but stays in My plan with a red note if you saved it. */
export const live = (list: Event[], t = new Date()) => list.filter((e) => e.status !== "cancelled" && !isOver(e, t)).sort((a, b) => +new Date(a.start) - +new Date(b.start));
/** The day an event belongs to in the feed. One that started earlier and is still running belongs to today. */
export const feedDay = (e: Event, t = new Date()) => (dayKey(e.start) < dayKey(t) ? dayKey(t) : dayKey(e.start));

// ---- The good crowd score. Events and organisers only, never people.
export const WEIGHT = { organiser: 25, curation: 20, venue: 20, meet: 20, fit: 15 } as const;
const known = (p?: Part) => p?.value != null;
export function fit(e: Event, me: Me): Part {
  const d = far(e, me), h = hourOf(e.start), wd = new Date(`${dayKey(e.start)}T12:00:00Z`).getUTCDay(), weekend = wd === 0 || wd === 6 || (wd === 5 && h >= 17);
  const near = d.college == null ? 0.35 : d.college <= NEAR_COLLEGE ? 1 : (d.home ?? 99) <= NEAR_HOME ? 0.9 : d.college <= 12 ? 0.6 : 0.35;
  const mine = me.interests.some((i) => e.tags.some((t) => t.includes(i) || i.includes(t))) || e.section === "build" ? 1 : 0.5;
  const time = weekend || h >= 17 || h < 9 ? 1 : 0.4;
  const where = d.college != null && d.college <= NEAR_COLLEGE ? `${kmText(d.college)} from college` : d.home != null && d.home <= NEAR_HOME ? `${kmText(d.home)} from home` : "";
  return { value: near * 0.5 + mine * 0.25 + time * 0.25, because: where };
}
export type Score = { total: number | null; parts: { key: keyof typeof WEIGHT; name: string; got: number | null; of: number; because: string }[]; why: string; warning?: string };
export function score(e: Event, me: Me): Score {
  const seen: Crowd = e.crowd ?? { organiser: { value: null, because: "" }, curation: { value: null, because: "" }, venue: { value: null, because: "" }, meet: { value: null, because: "" } }, mine = fit(e, me), own = me.taste?.[e.organiser.name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()];
  // Your own rating of an organiser counts twice as much as what EVO can read about them.
  const c: Crowd = own ? { ...seen, organiser: { value: seen.organiser.value == null ? own.v : (seen.organiser.value + 2 * own.v) / 3, because: `you rated them ${own.stars} of 5` }, warning: seen.warning ?? (own.v < 0.3 ? "You didn't enjoy this organiser's last event" : undefined) } : seen;
  const names = { organiser: "Organiser's record", curation: "How guests are let in", venue: e.section === "campus" || e.section === "iit-iim" ? "College and fest" : "Venue and brand", meet: "Chance to meet people", fit: "Fit for you" };
  const raw = { ...c, fit: mine } as Record<keyof typeof WEIGHT, Part>;
  const parts = (Object.keys(WEIGHT) as (keyof typeof WEIGHT)[]).map((key) => ({ key, name: names[key], of: WEIGHT[key], got: raw[key]?.value == null ? null : Math.round(raw[key].value! * WEIGHT[key]), because: raw[key]?.because ?? "" }));
  const evidence = [c.organiser, c.curation, c.venue, c.meet].filter(known).length;
  const bits = [c.warning, ...[c.curation, c.meet, c.organiser, c.venue].filter((p) => known(p) && p.value! >= 0.6 && p.because).sort((a, b) => b.value! - a.value!).slice(0, 2).map((p) => p.because), mine.because].filter(Boolean) as string[];
  const why = bits.map((b, i) => (i ? b : b[0].toUpperCase() + b.slice(1))).join(", ");
  if (evidence < 3) return { total: null, parts, why, warning: c.warning };
  const total = (Object.keys(WEIGHT) as (keyof typeof WEIGHT)[]).reduce((s, k) => s + (raw[k]?.value ?? 0.5) * WEIGHT[k], 0) - (c.warning ? 20 : 0);
  return { total: Math.max(0, Math.min(100, Math.round(total))), parts, why, warning: c.warning };
}

// ---- Filters
export type Query = { area?: "college" | "home"; when?: "tonight" | "week" | "weekend"; price?: "free" | "under500"; section?: SectionId; go?: boolean; showNo?: boolean; text?: string };
export function apply(list: Event[], q: Query, me: Me, t = new Date()) {
  return list.filter((e) => {
    const en = entry(e, me.born).key;
    if (en === "no" && !q.showNo) return false;
    if (q.go && en !== "go") return false;
    if (q.section && e.section !== q.section && !(q.section === "campus" && e.tags.includes("campus")) && !e.tags.includes(q.section)) return false;
    const d = far(e, me);
    if (q.area === "college" && !(d.college != null && d.college <= NEAR_COLLEGE)) return false;
    if (q.area === "home" && !(d.home != null && d.home <= NEAR_HOME)) return false;
    if (q.price === "free" && e.price.min !== 0) return false;
    if (q.price === "under500" && !(e.price.min != null && e.price.min < 500)) return false;
    const n = Math.max(0, daysTo(e.start, t)), wd = new Date(noonUtc(feedDay(e, t))).getUTCDay();
    if (q.when === "tonight" && n > 0) return false;
    if (q.when === "week" && n > 6) return false;
    if (q.when === "weekend" && !(n <= 8 && (wd === 0 || wd === 6 || (wd === 5 && hourOf(e.start) >= 16)))) return false;
    return true;
  });
}
const noonUtc = (key: string) => `${key}T12:00:00Z`;

export const good = (e: Event) => e.status !== "cancelled" && e.status !== "sold-out" && e.status !== "postponed";
/** Best picks: high score first, nothing you can't enter, and no more than two from one section. */
export function best(list: Event[], me: Me, n = 5) {
  const ranked = list.filter((e) => good(e) && entry(e, me.born).key !== "no").map((e) => ({ e, s: score(e, me).total ?? 48, go: (entry(e, me.born).key === "go" ? 6 : 0) + ((far(e, me).college ?? 99) <= NEAR_COLLEGE ? 9 : (far(e, me).home ?? 99) <= NEAR_HOME ? 5 : 0) }))
    .sort((a, b) => b.s + b.go - (a.s + a.go) || +new Date(a.e.start) - +new Date(b.e.start));
  const out: Event[] = [], seen = new Map<string, number>();
  for (const { e } of ranked) { const k = seen.get(e.section) ?? 0; if (k >= 2) continue; seen.set(e.section, k + 1); out.push(e); if (out.length === n) break; }
  return out;
}
/** Sunday Drop: one fitness, one campus, one social, one wild and one in Powai, for the next seven days. */
export function sundayDrop(list: Event[], me: Me, t = new Date()) {
  const week = apply(list, { when: "week" }, me, t).filter(good), left = new Set(week), out: { slot: string; event: Event }[] = [];
  const slots: [string, (e: Event) => boolean][] = [
    ["Fitness", (e) => ["run", "ride", "play", "outdoors", "skate"].includes(e.section)], ["Campus", (e) => e.section === "campus" || e.section === "iit-iim" || e.tags.includes("campus")],
    ["Social", (e) => ["after-dark", "build", "culture"].includes(e.section) && !!e.solo], ["Wild", (e) => e.section === "wild" || e.tags.includes("wild")], [COLLEGE.area, (e) => (far(e, me).college ?? 99) <= NEAR_COLLEGE]];
  for (const [slot, ok] of slots) { const [pick] = best([...left].filter(ok), me, 1); if (pick) { left.delete(pick); out.push({ slot, event: pick }); } }
  return out;
}

// ---- Clashes
const span = (e: Event) => [+new Date(e.start), +endOf(e)] as const;
export const clash = (a: Event, b: Event) => { if (a.id === b.id) return false; const [s, x] = span(a), [t, y] = span(b); return s < y && t < x; };
export const daysOverlap = (a: { start: string | null; end: string | null }, b: { start: string | null; end: string | null }) => !!a.start && !!b.start && a.start <= (b.end ?? b.start) && b.start <= (a.end ?? a.start);
export const busyOn = (from: string, to: string, me: Me) => me.busy.filter((b) => b.from <= to && from <= b.to);
export const festClashes = (x: Fest, all: Fest[], me: Me) => [...all.filter((y) => y.id !== x.id && x.status !== "Expected" && y.status !== "Expected" && daysOverlap(x, y)).map((y) => y.name), ...(x.start ? busyOn(x.start, x.end ?? x.start, me).map((b) => b.what) : [])];
