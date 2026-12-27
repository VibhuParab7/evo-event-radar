// Decides which event pages to read tonight. Close events are checked every time, far ones every few days.
// Anything not read tonight keeps what was found last time, with its own "last checked" date.
import type { Event } from "../src/lib/types.ts"; import type { Memory } from "./net.ts"; import { endOf, typedIn } from "../src/lib/rules.ts";
/** Raise this when the readers get better, so every page is read again once. The old version stays until then. */
export const READER = "30";
export type Todo = { url: string; date?: Date | null; weight?: number; card?: string; /** a dated card: it is read before links that may only be menus */ sure?: boolean };
export function split(all: Todo[], mem: Memory, now: Date, max: number) {
  const rows = all.map((t) => { const kept = mem.kept[`page:${t.url}`] as { v: Event | null; at: string; hash?: string } | undefined, date = t.date ?? (kept?.v?.start ? new Date(kept.v.start) : null), days = date ? (+date - +now) / 864e5 : 8, age = kept && kept.hash === READER ? (+now - +new Date(kept.at)) / 36e5 : Infinity; return { ...t, days, age, kept }; }).filter((x) => x.days > -1.2 && x.days < 370);
  const due = rows.filter((x) => x.age > (x.kept && !x.kept.v ? 90 : x.days < 3 ? 5 : x.days < 10 ? 20 : 66)).sort((a, b) => Number(!!b.sure) - Number(!!a.sure) || a.days - b.days || (b.weight ?? 0) - (a.weight ?? 0)).slice(0, max), now2 = new Set(due.map((x) => x.url));
  return { due, kept: rows.filter((x) => !now2.has(x.url) && x.kept?.v).map((x) => x.kept!.v!) };
}
/** Plans a site showed before that today's list leaves out. The plan's own page is asked again, because a list can be short, shuffled or half loaded. */
export const known = (mem: Memory, name: string, have: { has: (url: string) => boolean }, now: Date): Todo[] => Object.entries(mem.kept).flatMap(([k, r]) => { const v = (r as { v?: Event | null } | undefined)?.v, url = k.slice(5); return k.startsWith("page:") && v?.start && v.sources?.[0]?.name === name && !have.has(url) && endOf(v) > now ? [{ url, date: new Date(v.start), weight: .5 }] : []; });
/** Pages this scan had no time left for. Each keeps what it said last time, so a slow night never loses a plan. */
export const unread = (mem: Memory, rows: { url: string }[]) => rows.map((x) => before(mem, x.url, { status: 0 })).filter((e) => !!e);
/** What a page said last time, for when it can't be opened tonight. A page that's gone for good gives nothing. */
export const before = (mem: Memory, url: string, p: { status: number }) => (p.status === 404 || p.status === 410 ? null : ((mem.kept[`page:${url}`]?.v ?? null) as Event | null));
/** The page was read again by today's rules after `since`, and there was no event on it. */
export const emptied = (mem: Memory) => (url: string, since: string) => { const k = mem.kept[`page:${url}`] as { v: Event | null; at: string; hash?: string } | undefined; return !!k && !k.v && k.hash === READER && k.at > since; };
export const keep = (mem: Memory, url: string, v: Event | null, now: Date) => { mem.kept[`page:${url}`] = { hash: READER, v, at: now.toISOString() }; };
/** The last list may have been made on the other computer, which had read pages this one hasn't. What it knew goes into this one's memory, so no plan is lost because a different machine looks next. */
export function handOver(mem: Memory, list: Event[], sameReader: boolean) {
  const n = new Map<string, number>(), luma = new Set<string>(); for (const e of list) for (const [i, s] of e.sources.entries()) { if (!i) n.set(s.url, (n.get(s.url) ?? 0) + 1); if (/^https:\/\/(?:luma\.com|lu\.ma)\//.test(s.url)) luma.add(s.url); }
  for (const e of list) { const u = e.sources[0]?.url; if (!u || n.get(u) !== 1 || typedIn(e)) continue; const k = mem.kept[`page:${u}`]; if (k && +new Date(k.at) >= +new Date(e.lastChecked) - 6e4) continue; mem.kept[`page:${u}`] = { hash: sameReader ? READER : "handed over", v: e, at: e.lastChecked }; }
  mem.kept["leads:luma:feed"] = { hash: "", v: [...luma], at: new Date().toISOString() };
}
