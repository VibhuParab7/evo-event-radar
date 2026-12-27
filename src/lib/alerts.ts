// Which messages EVO should send right now. The same rules run on the server and, on your Mac, inside the open page.
// At most two surprise alerts a day, nothing in your quiet hours. Reminders you asked for don't count towards the two.
import type { Contest, Event, Feed, Fest, Me, Status, Trip } from "./types.ts"; import { dueReminder, prizeOf, REMIND } from "./contests.ts"; import { entry, far, good, NEAR_COLLEGE, score, sundayDrop } from "./rules.ts"; import { addDays, dayEnd, dayKey, dayOnly, deadline, dayName, f, hourOf, noon } from "./time.ts"; import { pageOf } from "./campus.ts"; import { PIPE, pipePage } from "./abroad.ts";
export type Kind = "due" | "drop" | "fresh" | "opens" | "saved" | "friend" | "token" | "late";
export type Alert = { id: string; kind: Kind; title: string; body: string; url: string };
export type Prefs = { since?: string; due: boolean; drop: boolean; fresh: boolean; saved: boolean; friend: boolean };
export const PREFS: Prefs = { due: true, drop: true, fresh: true, saved: true, friend: true };
/** The part of a trip abroad that a reminder needs. */
export type Far = Pick<Trip, "id" | "name" | "city" | "closes" | "closesDay" | "changes" | "priority" | "state" | "can">;
export type Input = {
  feed: Pick<Feed, "events" | "contests" | "fests"> & { abroad?: { trips: Far[] } }; me: Me; prefs: Prefs; sent: { id: string; at: string; kind: string }[];
  plans: { id: string; data: { status: Status; event: Event; at: string } }[]; pipes: { id: string; data: { stage: string; name: string; regClose: string; at?: string } }[]; people: { id: string; data: { name: string; next?: string; nextNote?: string; done?: boolean } }[];
  token?: number | null; lastScan?: string | null;
};
const SURPRISE = ["fresh", "opens", "saved"], WAIT = new Set(["Interested", "Team forming"]), DROP_AT = 10;
export const isQuiet = (me: Me, t: Date) => { const h = hourOf(t), { from, to } = me.quiet; return from === to ? false : from < to ? h >= from && h < to : h >= from || h < to; };
/** In the last hour before quiet time EVO looks ahead to the morning, so a 2 AM reminder arrives at 10 PM and not too late. */
const horizon = (me: Me, t: Date) => { const { from, to } = me.quiet, soon = new Date(+t + 36e5); return from !== to && !isQuiet(me, t) && isQuiet(me, soon) ? new Date(+soon + (((to - from + 24) % 24) || 24) * 36e5) : t; };
const left = (to: string, t: Date) => { const h = Math.max(0, (+new Date(to) - +t) / 36e5); return h < 1 ? "Less than an hour" : h < 24 ? `${Math.floor(h)} ${Math.floor(h) === 1 ? "hour" : "hours"}` : `${Math.round(h / 24)} ${Math.round(h / 24) === 1 ? "day" : "days"}`; };
const cut = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, n - 1).replace(/\s+\S*$/, "")}…`);
const hash = (s: string) => { let h = 5381; for (const c of s) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };

type Closing = { key: string; name: string; at: string; url: string; /** what ends, when it isn't registration */ what?: string; /** the page gives a day but no time */ day?: boolean };
const tripsOf = (feed: Input["feed"]) => new Map((feed.abroad?.trips ?? []).map((t) => [PIPE + t.id, t]));
/** Everything with a closing time you said you want: contests and trips abroad you marked Interested, and saved plans whose registration closes. */
export function closings(x: Pick<Input, "feed" | "pipes" | "plans">): Closing[] {
  const live = new Map(x.feed.contests.map((c) => [c.id, c])), ev = new Map(x.feed.events.map((e) => [e.id, e])), far = tripsOf(x.feed);
  return [...x.pipes.filter((p) => WAIT.has(p.data.stage)).flatMap((p): Closing[] => { const trip = far.get(p.id), at = trip ? trip.closes : live.get(p.id)?.regClose ?? p.data.regClose; return at ? [{ key: p.id, name: p.data.name, at, url: pipePage(p.id), ...(p.id.startsWith(PIPE) ? { what: "Applications close", day: !!trip?.closesDay } : live.get(p.id)?.regDay ? { day: true } : {}) }] : []; }), ...x.plans.filter((p) => p.data.status === "saved").map((p) => ({ p, e: ev.get(p.id) ?? p.data.event })).filter(({ e }) => !!e.regClose && good(e)).map(({ p, e }) => ({ key: p.id, name: e.title, at: e.regClose!, url: pageOf(e), ...(dayOnly(e.regClose!) ? { day: true } : {}) })), ...x.plans.filter((p) => p.data.status === "saved").flatMap((p) => { const f2 = x.feed.fests.find((y) => `fest-${y.id}` === p.id); return (f2?.by ?? []).map((b, i) => ({ key: `${p.id}-by${i}-${b.at.slice(0, 10)}`, name: f2!.name, at: dayEnd(b.at), url: `/fest/${f2!.id}`, what: b.what, day: b.at.length === 10 })); })];
}
/** A fest or a big race whose official dates or registration have just come out. */
function opened(x: Input, since: number): { score: number; a: Alert }[] {
  const recent = (iso?: string) => !!iso && +new Date(iso) > since, out: { score: number; a: Alert }[] = [];
  for (const f2 of x.feed.fests as Fest[]) { const c = (f2.changes ?? []).filter((c) => recent(c.at) && /confirm|open|regist/i.test(c.what)).at(-1); if (c && f2.status === "Confirmed") out.push({ score: 80, a: { id: `opens-${f2.id}-${hash(c.what)}`, kind: "opens", title: f2.name, body: cut(c.what, 140), url: `/fest/${f2.id}` } }); }
  for (const c of x.feed.contests as Contest[]) if (recent(c.firstSeen) && ["iitb", "iimm"].includes(c.inst) && c.matches.length > 0 && c.eligible !== "no" && +new Date(c.regClose) > since) out.push({ score: 70 + Math.min(15, prizeOf(c) / 20000), a: { id: `opens-${c.id}`, kind: "opens", title: `Registration is open: ${cut(c.name, 50)}`, body: `${c.fest ? `${c.fest}. ` : ""}Closes ${deadline(c.regClose).date}${c.regDay ? "" : `, ${deadline(c.regClose).time}`}.`, url: `/contest/${c.id}` } });
  for (const y of x.feed.abroad?.trips ?? []) { const c = (y.changes ?? []).filter((c) => recent(c.at) && /last date to apply|open/i.test(c.what)).at(-1); if (c && y.priority === 1 && y.can === "yes" && y.closes && +new Date(y.closes) > since) out.push({ score: 78, a: { id: `opens-${PIPE}${y.id}-${hash(c.what)}`, kind: "opens", title: `Applications are open: ${cut(y.name, 50)}`, body: `${y.city}. Apply by ${deadline(y.closes).date}.`, url: `/trip/${y.id}` } }); }
  return out;
}

/** What to send at this moment. Call it as often as you like; anything in `sent` never goes twice. */
export function alerts(x: Input, t: Date): Alert[] {
  if (isQuiet(x.me, t)) return []; const sent = new Set(x.sent.map((s) => s.id)), today = dayKey(t), out: Alert[] = [], add = (a: Alert) => { if (!sent.has(a.id)) out.push(a); }, ahead = horizon(x.me, t), h = hourOf(t);
  if (x.prefs.due) for (const c of closings(x)) { if (+new Date(c.at) <= +t) continue; const done = REMIND.filter((r) => sent.has(`due-${c.key}-${r.key}`)).map((r) => r.key as string), r = dueReminder(c.at, done, +new Date(c.at) > +ahead ? ahead : new Date(+new Date(c.at) - 6e4)); if (!r) continue; const d = deadline(c.at); add({ id: `due-${c.key}-${r.key}`, kind: "due", title: `${left(c.at, t)} left: ${cut(c.name, 60)}`, body: `${c.what ?? "Registration closes"} ${dayName(d.shown, t).replace(/^(Today|Tonight|Tomorrow)/, (w) => w.toLowerCase())}${c.day ? "" : `, ${d.time}`}.`, url: c.url }); }
  if (x.prefs.friend && h >= DROP_AT) for (const p of x.people) if (p.data.next && !p.data.done && p.data.next <= today && p.data.next >= addDays(today, -2)) add({ id: `friend-${p.id}-${p.data.next}`, kind: "friend", title: `Follow up with ${p.data.name}`, body: p.data.nextNote || "You asked EVO to remind you.", url: "/circle" });
  if (x.prefs.drop && f.weekday(t) === "Sunday" && h >= DROP_AT && h < 21) { const five = sundayDrop(x.feed.events, x.me, t); if (five.length >= 3) add({ id: `drop-${today}`, kind: "drop", title: "Sunday Drop", body: cut(five.map((p) => `${p.slot}: ${cut(p.event.title, 34)}`).join(". "), 178), url: "/?drop=1" }); }
  if (x.token != null && x.token <= 7) { const step = x.token <= 0 ? 0 : x.token <= 1 ? 1 : x.token <= 3 ? 3 : 7; add({ id: `token-${dayKey(new Date(+t + x.token * 864e5)).slice(0, 7)}-${step}`, kind: "token", title: x.token <= 0 ? "Your Instagram token has expired" : `Your Instagram token runs out in ${x.token} ${x.token === 1 ? "day" : "days"}`, body: "Open Terminal on your Mac, type npm run setup, and choose Instagram.", url: "/control" }); }
  if (x.lastScan && +t - +new Date(x.lastScan) > 34 * 36e5 && h >= 9) add({ id: `late-${today}`, kind: "late", title: "Last night's scan didn't run", body: "Your list may be a day old. The Control room says more.", url: "/control" });

  // Surprises: two a day at most, the most useful first.
  const room = 2 - x.sent.filter((s) => SURPRISE.includes(s.kind) && dayKey(s.at) === today).length; if (room <= 0) return out; const since = Math.max(+t - 36 * 36e5, x.prefs.since ? +new Date(x.prefs.since) : 0), ideas: { score: number; a: Alert }[] = [];
  if (x.prefs.saved) { const ev = new Map(x.feed.events.map((e) => [e.id, e])); for (const p of x.plans) { if (p.data.status === "attended") continue; const e = ev.get(p.id) ?? p.data.event; if (+new Date(e.start) < +t - 6 * 36e5) continue; const c = (e.changes ?? []).filter((c) => +new Date(c.at) > Math.max(since, +new Date(p.data.at))).at(-1); if (c) ideas.push({ score: /cancel|sold out|postponed/i.test(c.what) ? 200 : 150, a: { id: `saved-${p.id}-${hash(c.what)}`, kind: "saved", title: cut(e.title, 60), body: cut(c.what, 150), url: pageOf(e) } }); }
    const far = tripsOf(x.feed); for (const p of x.pipes) { const y = p.data.stage === "Done" ? undefined : far.get(p.id), c = (y?.changes ?? []).filter((c) => +new Date(c.at) > Math.max(since, p.data.at ? +new Date(p.data.at) : 0)).at(-1); if (y && c) ideas.push({ score: 180, a: { id: `saved-${p.id}-${hash(c.what)}`, kind: "saved", title: cut(y.name, 60), body: cut(c.what, 150), url: pipePage(p.id) } }); } }
  if (x.prefs.fresh) { ideas.push(...opened(x, since)); for (const e of x.feed.events) { if (+new Date(e.firstSeen) <= since || +new Date(e.start) <= +t || !good(e) || (far(e, x.me).college ?? 99) > NEAR_COLLEGE || entry(e, x.me.born).key === "no") continue; const s = score(e, x.me); if ((s.total ?? 0) < 75 || s.warning) continue; ideas.push({ score: s.total!, a: { id: `fresh-${e.id}`, kind: "fresh", title: `New in Powai: ${cut(e.title, 46)}`, body: `${dayName(e.start, t)}${e.timeUnknown ? "" : `, ${f.time(e.start)}`}, ${cut(e.venue, 40)}. ${s.why}.`, url: `/event/${e.id}` } }); } }
  for (const i of ideas.sort((a, b) => b.score - a.score).filter((i) => !sent.has(i.a.id)).slice(0, room)) out.push(i.a); return out;
}

/** The next few reminders that are already certain, for Settings. */
export function coming(x: Pick<Input, "feed" | "pipes" | "plans" | "people" | "prefs">, t: Date): { at: Date; what: string; url: string }[] {
  const out: { at: Date; what: string; url: string }[] = []; if (x.prefs.due) for (const c of closings(x)) for (const r of REMIND) { const at = new Date(+new Date(c.at) - r.ms); if (+at > +t) out.push({ at, what: `${r.text} left: ${c.name}${c.what ? `. ${c.what}` : ""}`, url: c.url }); }
  if (x.prefs.friend) for (const p of x.people) if (p.data.next && !p.data.done && p.data.next >= dayKey(t)) { const at = new Date(+new Date(noon(p.data.next)) - (12 - DROP_AT) * 36e5); if (+at > +t) out.push({ at, what: `Follow up with ${p.data.name}`, url: "/circle" }); }
  if (x.prefs.drop) for (let i = 0; i < 8; i++) { const d = addDays(dayKey(t), i), at = new Date(`${d}T${DROP_AT}:00:00+05:30`); if (f.weekday(at) === "Sunday" && +at > +t) { out.push({ at, what: "Sunday Drop, your five picks for the week", url: "/" }); break; } }
  return out.sort((a, b) => +a.at - +b.at);
}
