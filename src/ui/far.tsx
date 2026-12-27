"use client";
// Trips abroad, worked out for you: what each would cost, whether there is time for the visa, and what comes first.
import { useMemo } from "react"; import type { Trip } from "../lib/types.ts"; import { canApply, cost, givenText, group, left, PIPE, PURSE, type Purse, rankTrip, visaTime } from "../lib/abroad.ts"; import { closes, dayKey, deadline } from "../lib/time.ts";
import { A } from "./router.tsx"; import { type Pipe, useAll, useMe, useStore } from "./store.ts"; import { useTick } from "./bits.tsx";

/** Everything the screens need, worked out once for the list on hand. */
export function useAbroad() {
  const a = useStore((s) => s.feed)?.abroad, has = useStore((s) => !!s.feed), me = useMe(), t = useTick(6e4), slot = Math.floor(+t / 6e5);
  return useMemo(() => {
    if (!a) return { a: null, has, me, t }; const purse: Purse = { ...PURSE, ...me.purse }, costs = new Map(a.trips.map((x) => [x.id, cost(x, a, purse)])), of = (x: Trip) => costs.get(x.id)!, times = new Map(a.trips.map((x) => [x.id, visaTime(x, a, t)])), time = (x: Trip) => times.get(x.id)!, best = (l: Trip[]) => { const v = new Map(l.map((x) => [x.id, rankTrip(x, of(x), me, t, time(x).key, purse)])); return [...l].sort((x, y) => v.get(y.id)! - v.get(x.id)!); }, can = a.trips.filter((x) => canApply(x, me.born).key !== "no"), at = (g: string) => best(can.filter((x) => group(x, t) === g));
    return { a, has, me, t, purse, costs, of, time, open: at("open"), soon: at("soon"), watch: at("watch"), shut: at("shut").filter((x) => !x.start || x.start > dayKey(t)), no: a.trips.filter((x) => canApply(x, me.born).key === "no" && group(x, t)), bar: a.later.filter((x) => x.bar), later: a.later.filter((x) => !x.bar) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a, has, me, slot]);
}

/** Free trips abroad that close within a week, unless you already have them in hand. */
export function FarSoon() {
  const s = useAbroad(), pipes = useAll<Pipe>("pipe"); if (!s.a) return null; const mine = new Set(pipes.map((p) => p.id)), l = s.open!.filter((x) => x.closes && left(x, s.t) <= 7 && x.priority === 1 && x.applyFee.amount === 0 && s.time!(x).key !== "late" && canApply(x, s.me.born).key === "go" && !mine.has(PIPE + x.id)).sort((a, b) => a.closes!.localeCompare(b.closes!)).slice(0, 2);
  return l.length ? <section className="paper airslip" aria-label="Trips abroad closing this week"><div className="sheet"><h2>Closing this week, abroad</h2>{l.map((x) => { const d = deadline(x.closes!); return <A key={x.id} href={`/trip/${x.id}`}><span className="dt">{d.day}<small>{d.mon}</small></span><span><b>{x.name}</b><span>{closes(x.closes!, s.t)}. {x.city}, {x.country}. {givenText(x)}</span></span></A>; })}<A className="aslink" href="/abroad">All trips abroad</A></div></section> : null;
}
