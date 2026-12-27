// Dated fests and contest finals at Mumbai colleges live in the IIT IIM lists, and they belong in Campus and Radar too.
// They are worked out each time the list opens, so nothing is stored twice.
import type { Contest, Crowd, Event, Feed, Fest, Part } from "./types.ts"; import type { College } from "./choices.ts"; import { AHEAD, dayKey, daysTo, f, noon } from "./time.ts"; import COLLEGES from "../../data/hand/colleges.json" with { type: "json" };
export const MUMBAI = new Map((COLLEGES as College[]).map((c) => [c.id, c]));
/** The page that explains a plan in full. A fest or a contest already has one of its own. */
export const pageOf = (e: Pick<Event, "id" | "href">) => e.href ?? `/event/${e.id}`;
const none: Part = { value: null, because: "" }, SMALL = new Set(["the", "and", "fest", "festival", "summit", "annual", "college", "techfest"]);
const words = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim(), mainWord = (s: string) => words(s).split(" ").find((w) => w.length > 3 && !SMALL.has(w)) ?? words(s);
const said = (s?: string) => (s && !/^not (stated|announced|open)/i.test(s) ? s : "");
/** A price only when the pass text starts with one. */
const passPrice = (s: string) => { const m = s.match(/^₹\s?([\d,]+)(?:\s*(?:to|–|-)\s*₹?\s?([\d,]+))?/), n = (x?: string) => (x ? Number(x.replace(/,/g, "")) : null); return m ? { min: n(m[1]), max: n(m[2]), note: s } : /^free\b(?! for\b)/i.test(s) ? { min: 0, note: s } : { min: null }; };
const crowdOf = (x: Fest, c: { id: string; name: string }): Crowd => ({
  organiser: ["iitb", "iimm"].includes(c.id) ? { value: 0.95, because: `run by ${c.name}` } : said(x.last) ? { value: 0.8, because: "a fest that also ran last year" } : none,
  curation: /college id|student id/i.test(x.idn) ? { value: 0.85, because: "college ID is checked" } : none, venue: none, meet: { value: 0.75, because: "a campus full of students" },
});
export function festEvent(x: Fest, c: Pick<College, "id" | "name" | "area" | "site" | "at">): Event {
  return { id: `fest-${x.id}`, href: `/fest/${x.id}`, title: words(x.name).includes(words(c.name)) ? x.name : `${x.name}, ${c.name}`, line: said(x.big) || `${x.kind.replace(/ (fest|festival)$/i, "")} fest. The line-up isn't out yet`, section: "campus", tags: ["campus", "fest"], start: `${x.start}T00:00:00+05:30`, end: `${x.end ?? x.start}T23:59:00+05:30`, timeUnknown: true, venue: c.name, area: c.area, at: c.at ?? null, price: passPrice(x.pass), age: { min: null, text: null }, outsiders: x.outsiders ?? null, action: { label: x.action ?? "Open the fest page", url: x.url ?? c.site }, organiser: { name: c.name, url: c.site }, sources: x.sources, dateStatus: x.status, status: "on", ...(x.changes?.length ? { changes: x.changes } : {}), confidence: 0.9, crowd: crowdOf(x, c), inst: c.id, firstSeen: x.lastChecked, lastChecked: x.lastChecked };
}
const REAL = /campus|on-?site|offline|in person|iit bombay|iim mumbai|powai|mumbai/i;
function finalEvent(x: Contest, c: College): Event {
  return { id: `final-${x.id}`, href: `/contest/${x.id}`, title: `${x.name}, final`, line: "The last round, for teams that get through. Enter the contest first", section: "campus", tags: ["campus", "contest"], start: x.final.start!.length > 10 ? x.final.start! : `${x.final.start}T00:00:00+05:30`, timeUnknown: x.final.start!.length <= 10, venue: c.name, area: c.area, at: c.at ?? null, price: { min: null, note: x.cost }, age: { min: null, text: null }, action: { label: "See how to enter", url: x.url }, regClose: x.regClose, organiser: { name: x.fest ?? c.name }, sources: x.sources, dateStatus: "Confirmed", status: "on", confidence: 0.9, crowd: { organiser: { value: 0.95, because: `run by ${c.name}` }, curation: { value: 0.9, because: "only teams that qualify get in" }, venue: none, meet: { value: 0.8, because: "made for teams" } }, inst: c.id, firstSeen: x.firstSeen, lastChecked: x.lastChecked };
}
/** Dated fests at any Mumbai college, and contest finals held on a Mumbai campus. Anything already in the list is left out. */
export function onCampus(feed: Pick<Feed, "events" | "contests" | "fests">): Event[] {
  const near = (e: Event, a: string, b: string) => daysTo(e.start, noon(b)) <= 1 && daysTo(e.end ?? e.start, noon(a)) >= -1, out: Event[] = [];
  for (const x of feed.fests) { const c = MUMBAI.get(x.inst); if (!c || !x.start || x.status === "Expected") continue; const w = mainWord(x.name); if (!feed.events.some((e) => near(e, x.start!, x.end ?? x.start!) && words(e.title).includes(w) && (e.inst === c.id || new RegExp(c.match, "i").test(`${e.title} ${e.venue} ${e.organiser.name}`)))) out.push(festEvent(x, c)); }
  for (const x of feed.contests) { const c = MUMBAI.get(x.inst); if (!c || x.eligible === "no" || !x.final?.start || !x.final.exact || !REAL.test(x.rounds?.at(-1)?.where ?? "")) continue; if (!feed.events.some((e) => e.sources.some((s) => s.url === x.url))) out.push(finalEvent(x, c)); }
  return out;
}
/** Fests everyone waits for, with no dates yet: "Expected around August, date not announced". */
/** Only the next four months or so. */
export const inReach = (x: Pick<Fest, "start">, t: Date) => !x.start || daysTo(noon(x.start), t) <= AHEAD;
export const later = (fests: Fest[], t: Date) => fests.filter((x) => inReach(x, t) && MUMBAI.has(x.inst) && x.status === "Expected" && x.start && x.start >= dayKey(t)).sort((a, b) => a.start!.localeCompare(b.start!));
/** "22 to 24 January", or "Around early February" while the date is only a guess. The year shows when it isn't the coming one. */
export function festWhen(x: Pick<Fest, "start" | "end" | "when" | "status">, t: Date) {
  if (x.status === "Expected" || !x.start) return x.when.replace(/^Expected /, "Around "); const a = `${x.start}T12:00:00+05:30`, b = x.end && x.end !== x.start ? `${x.end}T12:00:00+05:30` : null, far = +new Date(a) - +t > 330 * 864e5 || +new Date(b ?? a) < +t - 60 * 864e5 ? ` ${f.year(a)}` : "";
  return !b ? `${/^From /.test(x.when) ? "From " : ""}${f.day(a)} ${f.month(a)}${far}` : f.month(a) === f.month(b) ? `${f.day(a)} to ${f.day(b)} ${f.month(a)}${far}` : `${f.day(a)} ${f.month(a)} to ${f.day(b)} ${f.month(b)}${far}`;
}
/** Where a guess comes from, said plainly. */
export const guessFrom = (x: Pick<Fest, "id" | "sources">) => (x.id.startsWith("u-") ? "Its contests end around then, but its page doesn't give the fest's own days" : x.sources.some((s) => s.kind === "official" && !/last time/.test(s.name)) ? "The official pages don't settle the dates yet" : "The dates are an estimate from last year");
export const around = (x: Pick<Fest, "start" | "when">) => `Expected around ${/ to | or /.test(x.when) ? x.when.replace(/^Expected /, "") : f.month(x.start!)}, date not announced`;
