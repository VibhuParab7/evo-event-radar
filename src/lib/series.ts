// A walk or a camp that runs on many days is one plan with many dates, not many plans.
import type { Event } from "./types.ts"; import { isLong } from "./rules.ts"; import { dayKey, f } from "./time.ts";
/** The same name in the same neighbourhood. Years don't count, so "Midnight Cycling" and "Midnight Cycling 2027" are one. */
export const seriesKey = (e: Event) => `${e.title.toLowerCase().replace(/['’]/g, "").replace(/\b20\d\d\b/g, " ").replace(/[^\p{L}\d]+/gu, " ").trim()}|${(e.area ?? e.venue).toLowerCase().slice(0, 16)}`;
/** Keeps the first date of each series. The list must already be in the order you want. */
export function once(list: Event[]): Event[] { const seen = new Set<string>(); return list.filter((e) => { if (isLong(e)) return true; const k = seriesKey(e); if (seen.has(k)) return false; seen.add(k); return true; }); }
const cache = new WeakMap<Event[], Map<string, Event[]>>();
/** Every date of the same plan, soonest first, this one included. */
export function dates(e: Event, all: Event[]): Event[] {
  let m = cache.get(all); if (!m) { m = Map.groupBy(all.filter((x) => !isLong(x)), seriesKey); for (const l of m.values()) l.sort((a, b) => +new Date(a.start) - +new Date(b.start)); cache.set(all, m); }
  return m.get(seriesKey(e)) ?? [e];
}
/** "Also on 27 and 28 December", or how many more when there are many. Only days after this one. */
export function alsoOn(e: Event, all: Event[]): string {
  const days = [...new Set(dates(e, all).map((x) => dayKey(x.start)).filter((d) => d > dayKey(e.start)))]; if (!days.length) return ""; if (days.length > 4) return `Also on ${days.length} more dates`;
  const by = [...Map.groupBy(days, (d) => d.slice(0, 7)).values()].map((l) => ({ n: l.map((d) => String(Number(d.slice(8)))), m: f.month(`${l[0]}T12:00:00+05:30`) }));
  if (by.length === 1) { const { n, m } = by[0]; return `Also on ${n.length > 1 ? `${n.slice(0, -1).join(", ")} and ${n.at(-1)}` : n[0]} ${m}`; }
  const bits = by.map(({ n, m }) => `${n.length > 1 ? `${n.slice(0, -1).join(", ")} and ${n.at(-1)}` : n[0]} ${m}`); return `Also on ${bits.slice(0, -1).join(", ")} and ${bits.at(-1)}`;
}
