// The small part of the list that alerts need. It keeps the 15-minute check light, so it stays far inside the free limits.
import { BLANK } from "./who.ts"; import type { Contest, Event, Feed, Fest } from "./types.ts"; import { far, NEAR_COLLEGE } from "./rules.ts"; import type { Me } from "./types.ts"; import type { Input } from "./alerts.ts";

export function bell(feed: Feed, now: Date): Input["feed"] {
  const recent = (iso?: string) => !!iso && +now - +new Date(iso) < 3 * 864e5, slim = ({ details: _d, poster: _p, ...e }: Event) => ({ ...e, sources: e.sources.slice(0, 1) }) as Event;
  return {
    events: feed.events.filter((e) => e.regClose || e.changes?.some((c) => recent(c.at)) || (recent(e.firstSeen) && (far(e, BLANK).college ?? 99) <= NEAR_COLLEGE)).map(slim),
    contests: feed.contests.map((c) => ({ id: c.id, name: c.name, inst: c.inst, fest: c.fest, regClose: c.regClose, matches: c.matches, eligible: c.eligible, prize: c.prize, firstSeen: c.firstSeen }) as Contest),
    fests: feed.fests.map((f) => ({ id: f.id, name: f.name, inst: f.inst, status: f.status, changes: f.changes }) as Fest),
    ...(feed.abroad ? { abroad: { trips: feed.abroad.trips.map((x) => ({ id: x.id, name: x.name, city: x.city, closes: x.closes, closesDay: x.closesDay, priority: x.priority, state: x.state, can: x.can, changes: x.changes?.filter((c) => recent(c.at)) })) } } : {}),
  };
}
