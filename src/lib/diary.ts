// My plan as a diary: what is on each day, what closes soon, and what gets in the way of what. Also stamps and streaks.
import type { Contest, Event, Fest, Me, Status } from "./types.ts"; import { isOpen } from "./contests.ts"; import { best, clash, endOf, isOver, km, kmText } from "./rules.ts"; import { addDays, dayEnd, dayKey, dayOnly, daysTo, f, noon } from "./time.ts"; import { pageOf } from "./campus.ts"; import { PIPE, pipePage } from "./abroad.ts";

export type Kept = { id: string; status: Status; event: Event }; export type Piped = { id: string; stage: string; name: string; regClose: string };
/** A contest, or a trip abroad standing beside the contests. */
export type Doing = Pick<Contest, "id" | "name" | "submit" | "final"> & { /** the last date as it stands today */ regClose?: string | null; day?: boolean; regDay?: boolean; /** the last day, for something longer than one */ end?: string | null };
export type Slot = { key: string; day: string; at: number; kind: "event" | "final" | "busy"; id: string; title: string; text?: string; event?: Event; status?: Status; warn: string[] };
export type Due = { key: string; at: string; title: string; href: string; what: string; /** the page gives a day but no time */ day?: boolean };
const long = (e: Event) => +endOf(e) - +new Date(e.start) > 4 * 864e5, days2 = (e: Event) => dayKey(e.start) !== dayKey(endOf(e)) && +endOf(e) - +new Date(e.start) > 10 * 36e5, mins = (n: number) => (n < 60 ? `${Math.max(0, Math.round(n))} minutes` : `${Math.floor(n / 60)} h${Math.round(n % 60) ? ` ${Math.round(n % 60)} min` : ""}`);

/** Everything in your own plan that makes this one hard to attend. */
export function warnings(e: Event, others: Event[], me: Me): string[] {
  const out: string[] = []; if (long(e)) return out;
  for (const o of others) {
    if (o.id === e.id || long(o)) continue; const same = dayKey(o.start) === dayKey(e.start);
    if (e.timeUnknown || o.timeUnknown) { if (same) out.push(`Same day as ${o.title}, and ${o.timeUnknown ? "that one" : "this one"} has no time yet.`); continue; }
    if (clash(e, o)) { out.push((days2(e) || days2(o)) && ![e.section, o.section].includes("outdoors") ? `On the same days as ${o.title}.` : `Clashes with ${o.title}, ${f.time(o.start)} to ${o.end ? "" : "about "}${f.time(endOf(o))}.`); continue; }
    const gap = (+new Date(e.start) - +endOf(o)) / 6e4, d = km(o.at, e.at); if (gap >= 0 && d != null && d > 1.5 && gap < d * 3 + 15) out.push(`Only ${mins(gap)} after ${o.title} ends${o.end ? "" : ", by EVO's guess"}, and it's ${kmText(d)} away.`);
  }
  const from = dayKey(e.start), to = dayKey(e.end ?? e.start); for (const b of me.busy) if (b.from <= to && from <= b.to) out.push(`Falls in your ${b.what.toLowerCase()}.`);
  return out;
}
export function diary(plans: Kept[], pipes: Piped[], contests: Doing[], me: Me, t = new Date(), fests: Pick<Fest, "id" | "by">[] = []) {
  const now = dayKey(t), ahead = plans.filter((p) => p.status !== "attended" && !isOver(p.event, t)), list = ahead.map((p) => p.event), slots: Slot[] = [], due: Due[] = [];
  for (const p of ahead) { const e = p.event; slots.push({ key: p.id, day: dayKey(e.start) < now ? now : dayKey(e.start), at: +new Date(e.start), kind: "event", id: p.id, title: e.title, event: e, status: p.status, warn: warnings(e, list, me) }); if (p.status === "saved" && e.regClose && +new Date(e.regClose) > +t) due.push({ key: `e${p.id}`, at: e.regClose, title: e.title, href: pageOf(e), what: "Registration closes" , day: dayOnly(e.regClose) });
    if (p.status === "saved") for (const b of fests.find((x) => `fest-${x.id}` === p.id)?.by ?? []) if (+new Date(dayEnd(b.at)) > +t) due.push({ key: `b${p.id}${b.at}${b.what.length}`, at: dayEnd(b.at), title: e.title, href: pageOf(e), what: b.what, day: b.at.length === 10 }); }
  for (const p of pipes) {
    if (p.stage === "Done") continue; const c = contests.find((x) => x.id === p.id), trip = p.id.startsWith(PIPE), day = c?.final.start?.slice(0, 10), last = c?.end ?? day ?? "", closes = c && c.regClose !== undefined ? c.regClose : p.regClose, open = p.stage === "Interested" || p.stage === "Team forming";
    if (open && closes && isOpen({ regClose: closes }, t)) due.push({ key: `c${p.id}`, at: closes, title: p.name, href: pipePage(p.id), what: trip ? "Applications close" : "Registration closes", day: c?.day ?? c?.regDay }); if (c?.submit?.at && +new Date(c.submit.at) > +t && c.submit.at !== closes && ["Interested", "Team forming", "Registered"].includes(p.stage)) due.push({ key: `s${p.id}`, at: c.submit.at, title: p.name, href: `/contest/${p.id}`, what: "Send your entry" });
    if (c && day && last >= now) slots.push({ key: `f${p.id}`, day: day < now ? now : day, at: +new Date(c.final.start!), kind: "final", id: p.id, title: c.name, text: trip && p.stage !== "Final" ? `${c.final.text}, if they choose you` : c.final.text, warn: list.filter((e) => !long(e) && dayKey(e.start) <= last && dayKey(e.end ?? e.start) >= day).map((e) => `${last > day ? "On the same days" : "Same day"} as ${e.title}.`) });
  }
  for (const [i, b] of me.busy.entries()) if (b.to >= now) slots.push({ key: `b${i}`, day: b.from < now ? now : b.from, at: +new Date(`${b.from < now ? now : b.from}T00:00:00+05:30`), kind: "busy", id: String(i), title: b.what, text: b.to === b.from ? undefined : `until ${f.date(noon(b.to))}`, warn: [] });
  slots.sort((a, b) => a.day.localeCompare(b.day) || (a.kind === "busy" ? -1 : 0) - (b.kind === "busy" ? -1 : 0) || a.at - b.at);
  return { days: [...Map.groupBy(slots, (s) => s.day)], due: due.sort((a, b) => a.at.localeCompare(b.at)), asked: plans.filter((p) => p.status !== "attended" && isOver(p.event, t) && daysTo(endOf(p.event), t) >= -21).sort((a, b) => +new Date(b.event.start) - +new Date(a.event.start)), ahead: ahead.length, clashes: pairs(slots) };
}
/** The next Saturday and Sunday with nothing on them, and the best thing EVO knows for each. */
export function freeDays(taken: string[], list: Event[], me: Me, t = new Date()) {
  const now = dayKey(t), out: { day: string; event: Event }[] = [], had = new Set<string>();
  for (let i = 0; i < 9 && out.length < 2; i++) { const d = addDays(now, i), wd = new Date(`${d}T12:00:00Z`).getUTCDay(); if ((wd !== 0 && wd !== 6) || taken.includes(d) || me.busy.some((b) => b.from <= d && d <= b.to)) continue; const [e] = best(list.filter((x) => dayKey(x.start) === d && +new Date(x.start) > +t && !had.has(x.title)), me, 1); if (e) { out.push({ day: d, event: e }); had.add(e.title); } }
  return out;
}
/** How many weeks in a row, Monday to Sunday, you went to something. This week counts once you've been out. */
export function streak(days: string[], t = new Date()) { const wk = (k: string) => Math.floor((Date.parse(`${k}T00:00:00Z`) / 864e5 + 3) / 7), had = new Set(days.map(wk)); let w = wk(dayKey(t)), n = 0; if (!had.has(w)) w--; while (had.has(w)) { n++; w--; } return n; }

/** Your own ratings, by organiser. They count more than anything EVO can read online. */
export type Taste = Record<string, { v: number; stars: number; n: number }>;
/** Two plans that get in each other's way are one thing to sort out, not two. */
const pairs = (l: Slot[]) => new Set(l.flatMap((s) => s.warn.filter((w) => /^(Clashes|Only|Falls)/.test(w)).map((w) => { const o = l.find((x) => x.id !== s.id && w.includes(x.title)); return [s.title, o?.title ?? w].sort().join("|"); }))).size;
export const orgKey = (n: string) => n.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
export function tasteOf(ratings: { crowd: number; vibe: number; again: boolean; organiser: string }[]): Taste {
  const by = Map.groupBy(ratings.filter((r) => r.organiser && !/^not stated$/i.test(r.organiser)), (r) => orgKey(r.organiser)), out: Taste = {};
  for (const [k, l] of by) { const s = l.reduce((x, r) => x + (r.crowd + r.vibe) / 2 - (r.again ? 0 : 0.5), 0) / l.length; out[k] = { v: Math.max(0, Math.min(1, (s - 1) / 4)), stars: Math.round((l.reduce((x, r) => x + (r.crowd + r.vibe) / 2, 0) / l.length) * 2) / 2, n: l.length }; }
  return out;
}
