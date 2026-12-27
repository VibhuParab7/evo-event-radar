"use client";
// One event as the piece of paper it would leave on a Mumbai wall. The rows are always in the same place; only the stock changes.
import { memo } from "react";
import type { Event, SectionId } from "../lib/types.ts";
import { price, priceShort, sectionName } from "../lib/rules.ts"; import { distances } from "../lib/more.ts"; import { f } from "../lib/time.ts";
import { Art, drawing, Icon } from "./art.tsx"; import { A } from "./router.tsx"; import { one, type Plan, put, useOne } from "./store.ts";
import { pageOf } from "../lib/campus.ts"; import { Also, campusOf, css, dayOf, Fit, Fix, inks, isLong, isSpread, Mark, ph, photoOf, seeded, Stamp, timeOf, toast, torn, tilt, useFacts, venueText, whenOf, Where } from "./bits.tsx";

export async function keep(e: Event, on: boolean) { const p = one<Plan>("plan", e.id); if (!on) { await put("plan", e.id, null); toast("Removed from your plan"); return; } await put<Plan>("plan", e.id, { status: p?.status ?? "saved", event: e, at: new Date().toISOString() }); toast("Saved. You can open it with no signal"); }
export function Save({ e, icon }: { e: Event; icon?: boolean }) { const p = useOne<Plan>("plan", e.id), on = !!p; return <button className={`btn hollow save ${on ? "on" : ""}`} aria-pressed={on} onClick={() => void keep(e, !on)}>{icon ? <Icon k={on ? "saved" : "save"} /> : null}{p?.status === "registered" ? "Registered" : on ? "Saved" : "Save"}</button>; }
export const NEON = ["#ff3ea5", "#ff8b22", "#2cf5b0", "#27d3ff", "#f7f13c", "#ff5a4a"];
export const vars = (e: Event) => { const r = seeded(e.id + "v")(); return css({ "--neon": NEON[Math.floor(r * NEON.length)], "--band": ["#1c3fb5", "#0f7a4a", "#d8203a", "#7a1fb0", "#c21a6b", "#0a6f96"][Math.floor(r * 6)], "--hue": Math.round(r * 360) }); };
const NOW: Record<Event["status"], string> = { on: "", changed: "Changed", cancelled: "Cancelled", "sold-out": "Sold out", postponed: "Postponed" };
export const News = ({ e }: { e: Event }) => (e.status === "on" ? null : <span className={`news ${e.status}`}>{NOW[e.status]}{e.status === "changed" && e.changes?.length ? `: ${e.changes.at(-1)!.what}` : ""}</span>);

/** `by` says what the reader already knows: under a day heading the card shows the time, elsewhere the date as well. */
export const Card = memo(function Card({ e, by = "day", quiet }: { e: Event; by?: "day" | "date"; quiet?: boolean }) {
  const { en, sc } = useFacts(e), long = isLong(e), when = long || (by === "day" && e.timeUnknown && isSpread(e)) ? `Until ${f.date(e.end!)}` : by === "day" ? timeOf(e) : whenOf(e), camp = e.section === "campus" || e.section === "iit-iim" ? campusOf(e) : null, k = photoOf(camp ?? ""), s: SectionId = e.section === "iit-iim" ? "campus" : e.section;
  const cut = ["culture", "play", "run", "campus"].includes(s) ? "" : s === "skate" ? "" : "tb";
  return (
    <article className={`paper card s-${s} ${e.title.length > 34 ? "wordy" : ""}`} data-kind={drawing(e)} data-camp={camp ?? undefined} style={{ ...css({ "--r": tilt(e.id, 1.3) }), ...vars(e), ...(camp ? inks(camp) : {}) }}>
      {s === "run" ? <><i className="eye a" /><i className="eye c" /><Safety c="a" /><Safety c="c" /></> : s === "campus" ? <i className="strap" /> : <Fix id={e.id} />}
      <div className="sheet" style={css({ "--cut": cut ? torn(e.id, cut) : "none" })}>
        {s === "run" ? <h3 className="band">{e.title}</h3> : null}
        <div className="row"><span className="when">{when}</span><span className="cost" title={price(e)}>{priceShort(e)}</span></div>
        {s === "campus" && k ? <span className="strip-pic"><i className="ht" style={css({ "--ph": ph(k) })} /></span> : null}
        {s === "run" ? <p className="no" aria-hidden="true">{by === "date" || long ? <>{f.day(e.start)}<span> {f.mon(e.start)}</span></> : distances(e)[0] ? <>{distances(e)[0]}<span>K</span></> : null}<Art k={drawing(e)} /></p>
          : <div className="title">{s === "skate" ? <h3 className="name ransom" aria-label={e.title}>{e.title.split(" ").map((w, i) => <span key={i} aria-hidden="true">{w}</span>)}</h3> : <h3 className="name">{e.title}</h3>}<Art k={drawing(e)} /></div>}
        <p className="line">{e.line}</p>
        <Where e={e} /><Also e={e} />
        <p className="foot"><Stamp en={en} />{e.solo ? <span className="solo">easy to go alone</span> : null}<News e={e} /></p>
        {quiet ? null : <Mark s={sc} />}
        <div className="acts"><A className="btn" href={pageOf(e)} aria-label={`Full details of ${e.title}`}>Full details</A><Save e={e} /></div>
      </div>
    </article>
  );
});
const Safety = ({ c }: { c: string }) => <svg className={`safety ${c}`} viewBox="0 0 88 32" fill="none" stroke="#8d979a" strokeWidth="4.500" strokeLinecap="round" aria-hidden="true"><path d="M14 22a7 7 0 1 1 0-12l58-4M14 22l56 1" /><rect x="68" y="3" width="17" height="24" rx="7" fill="#b9c2c5" /></svg>;

/** "Kala Ghoda Arts Festival at Rampart Row" is a name and a place. */
export const halves = (t: string) => { const m = t.match(/^(.{6,}?)(?::\s+|\s+(?=(?:ft\.?|feat\.?|with|at|by|in)\s))(.+)$/i); return m ? [m[1], m[2]] : [t, ""]; };
export const size = (t: string) => { const w = Math.max(...t.split(" ").map((x) => x.length)), n = t.length; return n <= 11 ? "l1" : n <= 19 && w <= 10 ? "l2" : n <= 32 ? "l3" : "l4"; };
/** The big poster at the top of Home. */
export function Lead({ e }: { e: Event }) {
  const { en, sc, d } = useFacts(e), [a, b] = halves(e.title), camp = campusOf(e), k = camp ? photoOf(camp) : null, s = e.section === "iit-iim" ? "campus" : e.section; void d;
  return (
    <article className={`paper lead s-${s} ${size(a)}`} style={{ ...css({ "--r": tilt(e.id, 1) }), ...vars(e), ...(camp ? inks(camp) : {}) }}><i className="pin b" />
      <div className="sheet" style={css({ "--cut": torn(e.id, "tblr", 5) })}>
        <div className="row"><span className="when">{whenOf(e)}</span><span className="cost">{priceShort(e)}</span></div>
        <Fit as="h2" className="big">{a}</Fit>{b ? <p className="sub">{b}</p> : null}
        <div className="pic">{k ? <i className="ht" style={css({ "--ph": ph(k, "big") })} /> : <Art k={drawing(e)} w={4} />}</div>
        <p className="line">{e.line}</p><Where e={e} /><Also e={e} />
        <p className="foot"><Stamp en={en} />{e.solo ? <span className="solo">easy to go alone</span> : null}<News e={e} /></p><Mark s={sc} />
        <div className="acts"><A className="btn" href={pageOf(e)} aria-label={`Full details of ${e.title}`}>Full details</A><Save e={e} /></div>
      </div>
    </article>
  );
}
/** The two small slips beside or under the poster. */
export function Slip({ e, slot }: { e: Event; slot?: string }) {
  const { en } = useFacts(e), s = e.section === "iit-iim" ? "campus" : e.section;
  return <article className={`paper slip s-${s}`} style={{ ...css({ "--r": tilt(e.id, 2.4) }), ...vars(e) }}><i className="tapey" /><div className="sheet" style={css({ "--cut": torn(e.id, "tb") })}>{slot ? <p className="slot">{slot}</p> : null}<div className="row"><span className="when">{dayOf(e)}</span><Art k={drawing(e)} w={6} /></div><h3 className="name">{e.title}</h3><p className="at">{[isLong(e) ? `Until ${f.date(e.end!)}` : timeOf(e), priceShort(e) === "Not stated" ? "price not stated" : priceShort(e)].join(", ")}</p><p className="at far">{e.area ?? venueText(e)}</p><p className="line">{e.line}</p><div className="foot"><Stamp en={en} /></div><div className="acts"><A className="btn" href={pageOf(e)} aria-label={`Full details of ${e.title}`}>Full details</A></div></div></article>;
}
/** One line in a list: what, when, where. */
export const Row = ({ e, note }: { e: Event; note?: string }) => <A className="r" href={pageOf(e)}><span className="dt">{f.day(e.start)}<span>{f.mon(e.start)}</span></span><span><span className="nm">{e.title}</span><span className="by">{[e.timeUnknown ? "" : f.time(e.start), venueText(e), price(e)].filter(Boolean).join(", ")}</span>{note ? <span className="solo">{note}</span> : null}</span><Icon k="back" /></A>;
export const secName = (e: Event) => sectionName(e.section);
