// Abroad: what a trip would cost from Mumbai, whether you can apply, and what comes first. Every sum can be taken apart line by line.
import type { Abroad, Contest, Country, Money, Paid, Trip } from "./types.ts"; import { addDays, AHEAD, dayKey, daysTo, deadline, f, noon } from "./time.ts"; import { ageOn } from "./rules.ts"; import COURSE from "../../data/hand/course.json" with { type: "json" };

/** The most you want to spend, all in. Both can be changed in Settings. */
export type Purse = { visit: number; /** what you'd like to pay for a summer programme; "summer" is the most */ summerFine?: number; summer: number; breakFrom?: string; breakTo?: string };
export const PURSE: Purse = { visit: 50_000, summerFine: 100_000, summer: 150_000 };
/** Abroad counts from the last day to apply, because the trip itself comes months later. Five months at the very most. */
export { AHEAD }; const MOST = 150;

/** The day shown as the last one. Midnight belongs to the day before. */
export const asDay = (x: Pick<Trip, "closes">) => (x.closes ? dayKey(deadline(x.closes).shown) : "");
// ---- What it costs
export type Line = { key: "fee" | "flights" | "visa" | "stay" | "food" | "local" | "cover"; name: string; /** rupees out of your pocket. Null means nobody knows yet */ pay: number | null; they: Paid; how: string; /** a figure from the page or an official list, not EVO's estimate */ real: boolean };
export type Cost = { lines: Line[]; /** out of your pocket, before any pay they give you */ total: number | null; /** what is left for you after that pay */ net: number | null; /** the page doesn't say whether they help with the stay or the flights, so the sum may be lower */ less: boolean; /** what the sum leaves out, because nobody says how much it is */ plus: string[]; days: number; nights: number; stipend: number | null; /** what you'd need in hand before you leave, when their money comes later */ first: number | null; band: "paid" | "in" | "near" | "over" | "unknown" };
/** They give the fare back after the trip, so you'd have to buy the ticket yourself first. */
export const paysBack = (x: Trip) => ["yes", "part"].includes(x.covers.flights) && /\bre-?imburs|(?<!not |not be |non-?)\brefund(?!able)|\b(?:paid|pay|pays|get it|money) back\b|\bpaid (?:out )?(?:later|after|on arrival)|\bafter (?:the|your) (?:event|trip|conference|programme|participation|hackathon)/i.test(`${x.covers.text} ${x.money?.flights?.text ?? ""}`);
const NAMES: Record<Line["key"], string> = { fee: "Programme fee", flights: "Flights", visa: "Visa", stay: "Stay", food: "Food", local: "Buses and trains", cover: "Travel insurance" };
export const rupees = (m: Money | null | undefined, inr: Record<string, number>) => (!m || m.amount == null ? null : m.amount === 0 ? 0 : m.currency === "INR" || !m.currency ? m.amount : inr[m.currency] ? m.amount * inr[m.currency] : null);
/** How long you'd be there. Without dates: four days for a visit, three weeks for a summer programme. */
export function lengthOf(x: Pick<Trip, "start" | "end" | "type" | "when">) {
  if (x.start) return { days: Math.max(1, daysTo(noon(x.end ?? x.start), new Date(noon(x.start))) + 1), sure: !!x.end };
  const m = x.when.match(/(\d{1,2})(?:\s*(?:to|-|–)\s*(\d{1,2}))?[\s-]*(week|month|day)s?\b/i), n = m ? Number(m[2] ?? m[1]) * (/^w/i.test(m[3]) ? 7 : /^m/i.test(m[3]) ? 30 : 1) : 0; return { days: n || (x.type === "visit" ? 4 : 21), sure: false };
}
const times = (per: Money["per"], days: number) => (per === "night" || per === "day" ? days : per === "week" ? days / 7 : per === "month" ? days / 30 : 1);
/** The short word beside each line of the bill. */
/** "a day, three budget meals" is how a price list says it. Beside a number of days, the "a day" goes. */
const bare = (s?: string) => (s ?? "price not known").replace(/^a day, /, ""), span = (n: number) => (n === 1 ? "1 day" : `${n} days`);
export const payer = (l: Line) => (l.they === "yes" || (l.they === "part" && l.pay === 0) ? "They pay" : l.pay === 0 ? "Free" : l.pay == null ? "Not stated" : inRupees(l.pay));
export function cost(x: Trip, a: Pick<Abroad, "countries" | "rates">, purse: Purse = PURSE): Cost {
  const c = a.countries.find((k) => k.country === x.country), inr = a.rates.inr, { days } = lengthOf(x), nights = days, lines: Line[] = [], of = (m?: Money | null, n = 1) => { const r = rupees(m, inr); return r == null ? null : r * n; };
  const add = (key: Line["key"], they: Paid, pay: number | null, how: string, real = false) => lines.push({ key, name: NAMES[key], they, pay: they === "yes" ? 0 : pay == null ? null : real ? Math.round(pay) : Math.round(pay / 100) * 100, how, real });
  add("fee", "no", of(x.fee), x.fee.text || (x.fee.amount === 0 ? "Free to take part" : "Not stated"), true);
  const grant = of(x.money?.flights), fly = c?.flight.usual ?? null, air = x.covers.flights;
  add("flights", air, fly == null ? null : air === "part" && grant != null ? Math.max(0, fly - grant) : fly, air === "yes" ? "They book it or pay you back" : air === "part" ? x.money?.flights?.text || "They pay back a part, but the page doesn't say how much. The full fare is counted" : `${c ? c.flight.text : "Return, economy"}${air === "unknown" ? ". The page doesn't say who pays" : ""}`);
  if (x.visa) add("visa", x.covers.visa, of(x.visa.fee), x.visa.name, true);
  else if (!c) add("visa", x.covers.visa, null, "Not known"); else if (c.visa.need === "free") add("visa", "no", 0, "No visa needed for a short visit", true); else { const v = of(c.visa.fee); add("visa", x.covers.visa, v == null ? null : v + (of(c.visa.service) ?? 0), c.visa.name, true); }
  const own = x.money?.stay, bed = x.covers.stay; add("stay", bed, own?.amount != null ? of(own, times(own.per, nights)) : of(c?.night, nights), bed === "yes" ? own?.text || "They give you a place to stay" : own?.amount != null ? own.text : `${nights === 1 ? "1 night" : `${nights} nights`}, ${bare(c?.night.text)}${bed === "unknown" ? ". The page doesn't say who pays" : bed === "part" ? ". They help with some of it" : ""}`, own?.amount != null);
  const eat = x.money?.food, meal = x.covers.food, half = meal === "part" && eat?.amount == null; add("food", meal, eat?.amount != null ? of(eat, times(eat.per, days)) : of(c?.food, half ? days / 2 : days), meal === "yes" ? "Meals are given" : eat?.amount != null ? eat.text : `${span(days)}, ${bare(c?.food.text)}${half ? ". Some meals are given, so half is counted" : ""}`, eat?.amount != null);
  add("local", "no", of(c?.local, days), c ? `${span(days)}, ${bare(c.local.text)} each day` : "Not known"); add("cover", "no", 900 + Math.max(0, days - 7) * 45, "Most visas ask for it");
  const k = (n: number) => Math.round(n / 1000) * 1000, pays = (key: Line["key"]) => lines.find((l) => l.key === key)?.pay ?? 0, total = fly == null && air !== "yes" ? null : k(lines.reduce((n, l) => n + (l.pay ?? 0), 0)), limit = x.type === "visit" ? purse.visit : purse.summer, pay = x.money?.stipend, stipend = of(pay, times(pay?.per, days)), net = total == null ? null : Math.max(0, total - k(stipend ?? 0));
  const early = fly != null && (stipend || paysBack(x)) ? k(pays("fee") + (air === "yes" && !paysBack(x) ? 0 : fly) + pays("visa") + pays("cover")) : null;
  return { lines, total, net, less: bed === "unknown" || air === "unknown" || (air === "part" && grant == null), plus: [...(x.fee.amount == null ? ["a fee they haven't named"] : []), ...(x.covers.visa !== "yes" && lines.some((l) => l.key === "visa" && l.pay == null) ? ["the visa fee"] : [])], days, nights, stipend: stipend ? k(stipend) : null, first: early && net != null && early > net + 4000 ? early : null, band: net == null ? "unknown" : net <= 15_000 ? "paid" : net <= limit ? "in" : net <= limit * 1.4 ? "near" : "over" };
}
/** "₹58,000" */
export const inRupees = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
/** What the card says about money: "If chosen, about ₹58,000". */
export const costText = (c: Cost) => (c.net == null ? "Trip cost not known yet" : c.net === 0 ? (c.stipend ? "If chosen, it pays for itself" : "If chosen, nothing to pay") : `If chosen, about ${inRupees(c.net)}${c.stipend ? " after their pay" : ""}${c.plus.length ? `, plus ${c.plus.join(" and ")}` : c.less && !c.stipend ? " or less" : ""}`);
export const bandText = (c: Cost, x: Trip, purse: Purse = PURSE) => { const l = inRupees(x.type === "visit" ? purse.visit : purse.summer), fine = x.type === "summer" && purse.summerFine && purse.summerFine < purse.summer ? purse.summerFine : 0; return c.band === "paid" ? "They pay for almost everything" : c.band === "in" ? (fine && c.net! > fine ? `Under your ${l} limit` : `Inside your ${fine ? inRupees(fine) : l}`) : c.band === "near" ? `A little above your ${l}` : c.band === "over" ? `Well above your ${l}` : "Not enough is known to add it up"; };
/** What they pay for, in a few words. */
export const givenText = (x: Trip) => { const l = ([["flights", "flights"], ["stay", "stay"], ["food", "food"]] as const), yes = l.filter(([k]) => x.covers[k] === "yes").map(([, n]) => n), part = l.filter(([k]) => x.covers[k] === "part").map(([, n]) => n), list = (a: string[]) => (a.length < 2 ? a[0] ?? "" : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`); return yes.length ? `They pay for ${list(yes)}${part.length ? `, and part of the ${list(part)}` : ""}.` : part.length ? `They pay part of the ${list(part)}.` : ""; };

// ---- Whether you can apply
export type Say = { key: "go" | "check" | "no"; text: string };
export function canApply(x: Trip, born: string): Say {
  const on = x.start ?? x.closes?.slice(0, 10) ?? dayKey(new Date()), age = ageOn(born, on); if ((x.ages?.min && age < x.ages.min) || (x.ages?.max && age > x.ages.max)) return { key: "no", text: x.ages.min && age < x.ages.min ? `${x.ages.min}+ only` : `Up to ${x.ages!.max} only` };
  return x.can === "yes" ? { key: "go", text: "You can apply" } : x.can === "check" ? { key: "check", text: "Check first" } : { key: "no", text: "Not for you yet" };
}
export const isOpenTrip = (x: Pick<Trip, "closes" | "state" | "start">, t = new Date()) => (x.closes ? +new Date(x.closes) > +t : x.state === "open" && (!x.start || +new Date(noon(x.start)) > +t));
/** Open now, opening soon, only expected, or shut until next year. What closes more than four months from now waits its turn. */
export function group(x: Trip, t = new Date()): "open" | "soon" | "watch" | "shut" | null {
  const far = addDays(dayKey(t), AHEAD), today = dayKey(t); if ((x.closes && +new Date(x.closes) <= +t) || x.state === "closed") return "shut"; if (x.start && x.start < today) return null; if (x.closes && x.closes.slice(0, 10) > addDays(today, MOST)) return null;
  if (x.opens && x.opens > today) return x.opens <= far ? "soon" : null; if (x.closes) return x.status === "Expected" && x.state !== "open" ? "watch" : x.closes.slice(0, 10) <= far ? "open" : x.state === "open" ? "open" : null;
  return x.state === "open" ? "open" : "watch";
}
// ---- Is there time for the visa?
export type Time = { key: "none" | "ok" | "tight" | "early" | "late"; /** ask for the visa by this day at the latest */ by?: string; text: string };
/** The few words on a card. */
export const visaWord = (v?: Time) => (v?.key === "late" ? "The visa may not come in time" : v?.key === "early" ? "Ask for the visa before they answer" : "");
const long = (k: string) => `${f.day(noon(k))} ${f.month(noon(k))}`, months = (n: number) => (n >= 60 ? `about ${Math.round(n / 15) / 2} months`.replace(".5 months", "½ months") : n >= 21 ? `about ${Math.round(n / 7)} weeks` : `about ${n} days`);
/** Compares the day you'd hear back with the usual wait in Mumbai. */
export function visaTime(x: Trip, a: Pick<Abroad, "countries">, t = new Date()): Time {
  const v = a.countries.find((c) => c.country === x.country)?.visa; if (!v) return { key: "none", text: "" }; if (!x.visa && (v.need === "free" || v.need === "register")) return { key: "ok", text: v.need === "free" ? "No visa needed for a short visit." : "Only a free online registration is needed." };
  // A research stay or a course needs papers from the host, so its visa can't be asked for before they choose you. A visitor visa can.
  const host = x.type === "summer" || !!x.visa, days = host ? v.studyDays ?? v.days : v.days, wait = months(days); if (!x.start) return { key: "none", text: `The visa usually takes ${wait} from Mumbai.` };
  const today = dayKey(t), by = addDays(x.start, -days - 3), told = x.answerBy ?? (x.closes ? addDays(asDay(x), 21) : today), room = daysTo(noon(by), new Date(noon(told < today ? today : told)));
  if (room >= 10) return { key: "ok", by, text: `The visa usually takes ${wait}. Ask for it by ${long(by)}.` }; if (room >= (host ? -60 : -10)) return { key: "tight", by, text: `Tight. The visa usually takes ${wait}, so ask for it the day you're chosen${host ? ", and ask them to send the visa papers fast" : ""}.` };
  return !host && by >= today ? { key: "early", by, text: `Don't wait for their answer. The visa takes ${wait} from Mumbai, so you'd have to ask for it by ${long(by)}, before you know. You pay that fee even if you aren't chosen.` } : { key: "late", by, text: `The visa may not come in time. It takes ${wait} from Mumbai, and you'd hear back too late for that, unless you already hold one.` };
}
const KIND: Record<string, string> = { hackathon: "Hackathon", contest: "Contest", case: "Case contest", trading: "Trading", startup: "Startup contest", conference: "Conference", forum: "Student forum", research: "Research internship", "summer-school": "Summer school", camp: "Camp", insight: "Company programme" };
export const kindOf = (x: Pick<Trip, "kind">) => KIND[x.kind] ?? "Event";
export const teamOf = (x: Pick<Trip, "team">) => (x.team.max === 1 ? "On your own" : x.team.solo ? `Alone, or up to ${x.team.max} people` : x.team.min === x.team.max ? `Team of ${x.team.max}` : `Team of ${x.team.min} to ${x.team.max}`);

// ---- Your course, from data/hand/course.json
export const SEMESTER = new Map((COURSE as { sem: number; name: string }[]).map((c) => [c.name, c.sem]));
/** Which semester you're in: classes began in September 2026, two a year. */
export const semesterNow = (t = new Date()) => { const k = dayKey(t), y = Number(k.slice(0, 4)) - 2026, m = Number(k.slice(5, 7)); return Math.max(1, Math.min(8, y * 2 + (m >= 8 ? 1 : m >= 2 ? 0 : -1))); };
export const matchText = (x: Pick<Trip, "match">, t = new Date()) => { const now = Math.max(1, semesterNow(t)), have = x.match.filter((m) => (SEMESTER.get(m) ?? 9) <= now), next = x.match.filter((m) => (SEMESTER.get(m) ?? 9) > now).sort((a, b) => (SEMESTER.get(a) ?? 9) - (SEMESTER.get(b) ?? 9)); return { have, next }; };

// ---- What comes first
export const left = (x: Pick<Trip, "closes">, t = new Date()) => (x.closes ? daysTo(deadline(x.closes).shown, t) : 99);
export function rankTrip(x: Trip, c: Cost, me: { born: string }, t = new Date(), time: Time["key"] = "ok", purse?: Purse) {
  const n = left(x, t), en = canApply(x, me.born).key; return [0, 40, 24, 8][x.priority] + (en === "go" ? 18 : en === "check" ? 7 : -80) + { paid: 24, in: 18, near: 7, over: -4, unknown: 3 }[c.band] + (n <= 2 ? 6 : n <= 14 ? 14 : n <= 45 ? 11 : 6) + (x.team.solo ? 5 : 0) + (x.status === "Confirmed" ? 5 : 0) + Math.min(8, x.match.length * 2) - (x.applyFee.amount ? 20 : 0) - (x.flags?.length ? 4 : 0) - { none: 0, ok: 0, tight: 6, early: 12, late: 46 }[time] + (x.type !== "summer" || !purse ? 0 : (c.band === "in" && c.net! <= (purse.summerFine ?? 0) ? 5 : 0) - outside(x, purse));
}
/** A programme that runs past your break by a few days can still work. One that sits outside it can't. */
const outside = (x: Pick<Trip, "start" | "end">, p: Purse) => { const n = daysOut(x, p), all = x.start ? Math.round((Date.parse(x.end ?? x.start) - Date.parse(x.start)) / 864e5) + 1 : 1; return !n ? 0 : n >= all * .6 ? 30 : n <= 8 ? 5 : n <= 21 ? 11 : 18; };
export type Sift = { sure?: boolean; solo?: boolean; cheap?: boolean; paid?: boolean; month?: boolean; fits?: boolean; where?: string; about?: string };
export const FIELDS: [string, RegExp][] = [["Trading and finance", /trad|financ|market micro|portfolio|econometric|quant\b/i], ["Data and AI", /data|\bai\b|statistic|learning|python|probab|intelligen/i], ["Startups", /startup|entrepreneur|venture|pitch/i], ["Hackathons", /hackathon/i], ["Research", /research|conference|paper|abstract/i], ["Business", /business|case|strategy|marketing|operations|supply/i]];
export const sift = (l: Trip[], s: Sift, costs: Map<string, Cost>, me: { born: string }, t = new Date(), purse?: Purse) => { const re = FIELDS.find(([k]) => k === s.about)?.[1]; return l.filter((x) => (!s.sure || canApply(x, me.born).key === "go") && (!s.solo || x.team.solo) && (!s.cheap || ["paid", "in"].includes(costs.get(x.id)!.band)) && (!s.paid || costs.get(x.id)!.band === "paid") && (!s.month || left(x, t) <= 30) && (!s.fits || !purse || (!!x.start && !daysOut(x, purse))) && (!s.where || x.region === s.where) && (!re || re.test(`${kindOf(x)} ${x.name} ${x.line} ${x.match.join(" ")}`))); };
/** Your summer break or your exams against the programme's dates. */
export function daysOut(x: Pick<Trip, "start" | "end">, p: Purse) { if (!x.start || !p.breakFrom || !p.breakTo) return 0; const D = 864e5, a = Date.parse(x.start), b = Date.parse(x.end ?? x.start), n = (ms: number) => Math.max(0, Math.round(ms / D)); return n(Math.min(Date.parse(p.breakFrom), b + D) - a) + n(b - Math.max(Date.parse(p.breakTo), a - D)); }
/** "It ends 6 days after your summer break." Nothing when it fits. */
export function breakText(x: Pick<Trip, "start" | "end">, p: Purse) { const n = daysOut(x, p); if (!n) return ""; const all = Math.round((Date.parse(x.end ?? x.start!) - Date.parse(x.start!)) / 864e5) + 1, d = (k: number) => (k === 1 ? "1 day" : `${k} days`), early = x.start! < p.breakFrom!, late = (x.end ?? x.start!) > p.breakTo!; return n >= all ? "All of it is outside your summer break." : early && late ? `It begins before your summer break and ends after it, ${d(n)} in all.` : early ? `It begins ${d(n)} before your summer break.` : `It ends ${d(n)} after your summer break.`; }

// ---- In your pipeline, the diary and the reminders a trip stands beside the contests
export const PIPE = "trip-"; export const pipePage = (id: string) => (id.startsWith(PIPE) ? `/trip/${id.slice(PIPE.length)}` : `/contest/${id}`);
export const asContests = (a?: Abroad): (Pick<Contest, "id" | "name" | "submit" | "final"> & { regClose: string | null; day?: boolean; end: string | null })[] => (a?.trips ?? []).map((x) => ({ id: PIPE + x.id, name: x.name, regClose: x.closes, day: x.closesDay, submit: null, end: x.end, final: { text: `${x.when}, ${x.city}`, start: x.start ? `${x.start}T09:00:00+05:30` : undefined, exact: !!x.start } }));
