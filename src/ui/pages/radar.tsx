"use client";
// Radar: everything near college on a printed road map, with an index that gives the square for each plan.
import { useEffect, useMemo, useRef, useState } from "react";
import type { Event } from "../../lib/types.ts"; import { apply, endOf, entry, far, feedDay, kmText, NEAR_HOME, NEAR_COLLEGE } from "../../lib/rules.ts"; import { addDays, dayKey, daysTo, f, noon } from "../../lib/time.ts";
import { Art, drawing } from "../art.tsx"; import { A, calm, go, useRoute } from "../router.tsx"; import { useLive, useMe } from "../store.ts"; import { Head, isLong, NetNote, Paper, plural, Say, Stamp, useTick, venueText } from "../bits.tsx"; import { type Around, PaperMap, rough } from "../map.tsx"; import { square } from "../mapstyle.ts"; import { pageOf } from "../../lib/campus.ts"; import { once } from "../../lib/series.ts";

/** The strip shows two weeks. Everything after that sits under one button. */
const STRIP = 14;
const MODES = [["college", "Near college"], ["home", "Near home"], ["all", "All Mumbai"]] as const, FIRST = 60;
const title = (k: string, t: Date) => { const n = daysTo(noon(k), t); return n <= 0 ? "Today" : n === 1 ? "Tomorrow" : f.weekday(noon(k)); };

/** What to call a place when the listing hides it. */
const spotName = (e: Event) => (/^not stated|shown|announced/i.test(e.venue) ? e.area ?? "Place not given yet" : e.venue);
function Line({ e, t, show }: { e: Event; t: Date; show: (e: Event) => void }) {
  const me = useMe(), sq = square(e.at), d = far(e, me), near = d.college != null && (d.home == null || d.college <= d.home), started = +new Date(e.start) <= +t, /** A run of many weeks is open on some days and at some hours, so it never says "On now". */ till = started && isLong(e), now = !till && !e.timeUnknown && started && +endOf(e) > +t;
  return <li className="ix">
    {sq ? <button className="sq" onClick={() => show(e)} aria-label={`Show ${e.title} on the map, square ${sq}`}>{sq}{rough(e) ? <small>area</small> : null}</button> : <span className="sq none">{e.at ? "Off the map" : "No pin"}</span>}
    <A className="it" href={pageOf(e)}><span className="tm">{till ? `Until ${f.day(e.end!)} ${f.mon(e.end!)}` : now ? "On now" : e.timeUnknown ? "Time not stated" : f.time(e.start)}</span><b>{e.title}</b><span className="pl">{venueText(e)}{d.college != null ? `, ${kmText(near ? d.college : d.home)} from ${near ? "college" : "home"}` : ""}</span></A>
    <Art k={drawing(e)} w={6} /><Stamp en={entry(e, me.born)} />
  </li>;
}

export function Radar() {
  const r = useRoute(), me = useMe(), t = useTick(6e4), live = useLive(t), top = useRef<HTMLDivElement>(null), force = r.q.get("state"), [big, setBig] = useState(false), [sel, setSel] = useState<string[]>([]), [more, setMore] = useState(false);
  const mode = (["home", "all"].includes(r.q.get("near") ?? "") ? r.q.get("near") : "college") as Around["mode"], day = r.q.get("day") ?? "", set = (k: string, v: string) => { const q = new URLSearchParams(location.search); if (v) q.set(k, v); else q.delete(k); setSel([]); setMore(false); go(`/radar${q.size ? `?${q}` : ""}`, { replace: true, keep: true }); };
  const around = useMemo<Around>(() => ({ mode, at: mode === "home" ? me.home.at : me.college.at, km: mode === "home" ? NEAR_HOME : NEAR_COLLEGE, home: me.home.at, college: me.college.at }), [mode, me.home.at.join(), me.college.at.join()]);
  const here = useMemo(() => (force === "empty" ? [] : apply(live, mode === "all" ? {} : { area: mode === "home" ? "home" : "college" }, me, t)), [live, mode, me, force, Math.floor(+t / 3e5)]);
  const days = useMemo(() => { const n = new Map<string, number>(); for (const e of here) if (!isLong(e)) n.set(feedDay(e, t), (n.get(feedDay(e, t)) ?? 0) + 1); return [...n]; }, [here, dayKey(t)]), edge = days.length > STRIP ? days[STRIP - 1][0] : null, list = useMemo(() => (day === "later" ? here.filter((e) => !edge || feedDay(e, t) > edge) : day ? here.filter((e) => feedDay(e, t) === day || (isLong(e) && dayKey(e.start) <= day && dayKey(e.end!) >= day)) : once(here)), [here, day, edge]);
  const picked = sel.length ? list.filter((e) => sel.includes(e.id)) : [], shown = picked.length ? picked : more ? list : list.slice(0, FIRST), groups = [...Map.groupBy(shown, (e) => feedDay(e, t))], chosen = useMemo(() => new Set(sel), [sel]), spots = new Set(picked.map(spotName)), spotRef = useRef<HTMLDivElement>(null), onNow = here.filter((e) => !e.timeUnknown && +new Date(e.start) <= +t && +endOf(e) > +t && !isLong(e)).length;
  useEffect(() => { if (sel.length && !big && innerWidth < 900) spotRef.current?.scrollIntoView({ block: "center", behavior: calm() ? "auto" : "smooth" }); }, [sel.join()]);
  const show = (e: Event) => { dispatchEvent(new CustomEvent("evo-show", { detail: e })); top.current?.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "start" }); };
  return <div className="radar">
    <Head title="Radar" sub={here.length ? `${plural(once(here).length, "plan")} ${mode === "all" ? "across the city" : mode === "home" ? `within ${NEAR_HOME} km of home` : `within ${NEAR_COLLEGE} km of college`}${onNow ? `, ${onNow} on right now` : ""}` : undefined} />
    <NetNote what="These are the plans saved on this device. Parts of the map you haven't opened before may be blank." /><div className="modes" role="group" aria-label="Which part of the city">{MODES.map(([k, n]) => <button key={k} aria-pressed={mode === k} onClick={() => set("near", k === "college" ? "" : k)}>{n}</button>)}</div>
    <div className="atlas">
      <div ref={top} className={`mapcol ${big ? "big" : ""}`}><div className="paper mapframe"><i className="tapey" /><i className="tapey two" /><PaperMap list={list} around={around} sel={chosen} onPick={(l) => setSel(l.map((e) => e.id))} big={big} t={t} /><p className="credit">Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors, drawn from <a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a> and © <a href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer">OpenMapTiles</a></p></div>{big && picked.length ? <div className="mapslip"><div className="row"><h2>{spots.size === 1 ? [...spots][0] : `${plural(picked.length, "plan")} around here`}</h2><button className="btn hollow" onClick={() => setSel([])}>Close</button></div><ul>{picked.map((e) => <Line key={e.id} e={e} t={t} show={show} />)}</ul></div> : null}<button className="btn mapbtn" onClick={() => setBig(!big)}>{big ? "Fold the map" : "Open the big map"}</button></div>
      <div className="index">
        <div className="daystrip" role="group" aria-label="Which day"><button aria-pressed={!day} onClick={() => set("day", "")}><b>All</b><span>{here.length}</span></button>{days.slice(0, STRIP).map(([k, n]) => <button key={k} aria-pressed={day === k} onClick={() => set("day", day === k ? "" : k)} aria-label={`${f.long(noon(k))}, ${plural(n, "plan")}`}><b>{f.day(noon(k))}</b><span>{dayKey(t) === k ? "Today" : addDays(dayKey(t), 1) === k ? "Tmrw" : f.wd(noon(k))}</span></button>)}{edge ? <button aria-pressed={day === "later"} onClick={() => set("day", day === "later" ? "" : "later")}><b>+{here.filter((e) => feedDay(e, t) > edge).length}</b><span>Later</span></button> : null}</div>
        {picked.length ? <div className="spot" ref={spotRef}><h2>{spots.size === 1 ? [...spots][0] : `${plural(picked.length, "plan")} around here`}</h2><button className="btn" onClick={() => setSel([])}>Show all {list.length}</button></div> : null}
        {!list.length ? <Say id="radar-empty" title="Nothing pinned here yet" text={mode === "all" ? "No plan matches that day. Pick another one." : day ? "No plan near here on that day. Try another day, or look at all of Mumbai." : "EVO found no dated plans this close. Look at all of Mumbai instead."} tone="blue"><button className="btn" onClick={() => { const q = new URLSearchParams(location.search); q.delete("day"); if (mode !== "all") q.set("near", "all"); go(`/radar?${q}`, { replace: true, keep: true }); }}>{mode === "all" ? "Show every day" : "Show all of Mumbai"}</button></Say>
          : <Paper id="radar-index" className="indexsheet" cut="" fix="none" tilt={0}>{groups.map(([k, l]) => <section key={k}><h3>{title(k, t)}, {f.day(noon(k))} {f.month(noon(k))}</h3><ul>{l.map((e) => <Line key={e.id} e={e} t={t} show={show} />)}</ul></section>)}</Paper>}
        {!picked.length && !more && list.length > FIRST ? <button className="btn paperbtn" onClick={() => setMore(true)}>Show {list.length - FIRST} more</button> : null}
        <p className="foot-note">Distances are in a straight line. A round flag marks an area, because the listing didn't give the exact spot.</p>
      </div>
    </div>
  </div>;
}
