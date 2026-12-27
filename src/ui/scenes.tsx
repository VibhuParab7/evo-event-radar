"use client";
// The top of each world. One scene per section, made from that section's own objects.
import { type CSSProperties, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import type { Event, SectionId } from "../lib/types.ts"; import { daysTo, f } from "../lib/time.ts"; import { far, NEAR_COLLEGE, price } from "../lib/rules.ts";
import { Art, drawing, Icon } from "./art.tsx"; import { back, calm } from "./router.tsx"; import { now, useMe } from "./store.ts"; import { css, ph, midWhen, plural, whenOf } from "./bits.tsx"; import { runners, trails } from "./motion.ts"; import { NEON } from "./card.tsx";

export type Pic = { list: Event[]; next?: Event; name: string; t: Date };
const Back = () => <button className="back" onClick={() => back("/worlds")}><Icon k="back" />Worlds</button>;
const wide = () => typeof matchMedia !== "undefined" && matchMedia("(min-width:900px)").matches;
const count = (l: Event[], t: Date, d: number) => l.filter((e) => daysTo(e.start, t) <= d).length;
function Canvas({ draw }: { draw: (c: HTMLCanvasElement, calm: boolean, big: boolean) => () => void }) { const r = useRef<HTMLCanvasElement>(null); useEffect(() => (r.current ? draw(r.current, calm(), wide()) : undefined), [draw]); return <canvas ref={r} aria-hidden="true" />; }
const Scene = ({ id, children, style }: { id: string; children: ReactNode; style?: CSSProperties }) => <header className={`scene sc-${id}`} style={style}>{children}</header>;

/** Sunrise over Marine Drive, printed in two inks. */
const Run = ({ name }: Pic) => <Scene id="run"><i className="disc" /><i className="ht" style={css({ "--ph": ph("marine3") })} /><h1>{name}</h1><Canvas draw={runners} /><Back /></Scene>;
/** A highway sign in head lights, with the Sea Link behind it. */
const Ride = ({ name, list, t }: Pic) => <Scene id="ride"><i className="ht" style={css({ "--ph": ph("sealinknight") })} /><Canvas draw={trails as never} /><div className="gantry"><div className="sign"><h1>{name}<svg viewBox="0 0 40 44" aria-hidden="true"><path d="M20 3 36 21H26v20H14V21H4z" fill="#fff" /></svg></h1><dl>{([["Tonight", count(list, t, 0)], ["This week", count(list, t, 6)], ["Later", list.length - count(list, t, 6)]] as const).map(([k, n]) => <div key={k}><dt>{k}</dt><dd>{n}</dd></div>)}</dl></div></div><Back /></Scene>;
/** A zine cover made with scissors, a photocopier and a fisheye lens. */
const Skate = ({ name }: Pic) => <Scene id="skate"><i className="fish" /><h1 aria-label={name}>{name.split(" ").map((w, k) => <span key={k} className="w" aria-hidden="true">{[...w].map((c, i) => <i key={i} className={`l${(i * 3 + k * 2) % 7}`}>{c}</i>)}</span>)}</h1><span className="stk a"><Art k="board" /></span><span className="stk b"><Art k="spray" /></span><i className="gripe" /><i className="staple s1" /><i className="staple s2" /><Back /></Scene>;
/** A court from above, and a tin scoreboard with this week's numbers. */
const Play = ({ name, list, t }: Pic) => { const me = useMe(), near = list.filter((e) => (far(e, me).college ?? 99) <= NEAR_COLLEGE).length, S = ({ k, n }: { k: string; n: number }) => <div><span>{[...String(n).padStart(2, "0")].map((c, i) => <b key={i} style={css({ "--d": `${i * 0.12}s` })}>{c}</b>)}</span>{k}</div>; return <Scene id="play"><div className="court"><i className="net" /><i className="ball" /></div><h1>{name}</h1><div className="score-tin"><S k="This week" n={count(list, t, 6)} /><S k="All dates" n={list.length} /><S k="Near Powai" n={near} /></div><Back /></Scene>; };
/** A fest pass on a lanyard, in front of the campus of the card you're reading. */
const Campus = ({ name, list, next, t }: Pic) => <Scene id="campus"><div className="pass"><i className="strap" /><h1>{name}</h1><p>{plural(list.length, "open plan")}, {count(list, t, 6)} of them this week</p>{next ? <p className="nx">Next gate: <b>{next.title}</b>, {midWhen(next, t)}</p> : null}<i className="holo" /></div><Back /></Scene>;
/** Fly posters on a black wall. The lettering flickers slowly, never faster than twice a second. */
const Dark = ({ name, list, t }: Pic) => { const [a, b] = name.split(" "), K = ["mic", "deck", "guitar", "disco", "midnight", "tabla"]; return <Scene id="after-dark"><div className="fly" aria-hidden="true">{K.map((k, i) => <i key={k} style={css({ "--c": NEON[i % NEON.length], "--r": `${(i % 2 ? 1 : -1) * (1.5 + i * 0.4)}deg` })}><Art k={k} w={3.4} /></i>)}</div><h1 aria-label={name}><span aria-hidden="true" data-t={a}>{a}</span><span aria-hidden="true" data-t={b}>{b}</span></h1><p className="band19"><b>Tonight {count(list, t, 0)}</b><span>This week {count(list, t, 6)}</span><span>Age rule on every card</span></p><Back /></Scene>; };
/** A drawing board: outlined letters with their measurements, and the week coming off a dot-matrix printer. */
function Build({ name, list }: Pic) {
  const [n, set] = useState(0), l = useMemo(() => list.slice(0, 4).map((e) => `${f.day(e.start).padStart(2, " ")} ${f.mon(e.start)}  ${e.timeUnknown ? "no time yet" : f.time(e.start)}  ${e.title.slice(0, 34)}`), [list]), len = l.join("\n").length; useEffect(() => { if (calm()) { set(9999); return; } let k = 0; const i = setInterval(() => { k += 3; set(k); if (k > len) clearInterval(i); }, 45); return () => clearInterval(i); }, [len]);
  return <Scene id="build"><svg className="plan" viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g fill="none" stroke="#fff" strokeWidth="1.500"><path d="M22 40v150M16 40h12M16 190h12M40 214h318M40 208v12M358 208v12" /><circle cx="318" cy="62" r="46" strokeDasharray="5 5" /><path d="M318 4v116M260 62h116M285 29l66 66" /></g></svg><h1>{name}</h1><div className="dots" role="group" aria-label="Next in this section">{l.join("\n").slice(0, n).split("\n").map((x, i) => <span key={i}>{x}</span>)}</div><i className="tractor" /><Back /></Scene>;
}
/** A hand-painted cinema hoarding with its row of bulbs. */
const Culture = ({ name, next, t }: Pic) => <Scene id="culture"><i className="rays" /><i className="ht" style={css({ "--ph": ph("regal") })} /><h1 data-t={name}>{name}</h1>{next ? <div className="showing"><b>Now showing</b><span>{next.title}</span><small>{whenOf(next, t)}, {next.venue}</small></div> : null}<i className="bulbs" /><Back /></Scene>;
/** A survey map, with the next treks along one red trail. */
const Outdoors = ({ name, list, t }: Pic) => <Scene id="outdoors"><h1>{name}</h1><div className="trk"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path className="trail" vectorEffect="non-scaling-stroke" d="M-4 100C4 96 6 84 12 78s18 2 24-6 0-10 8-14 16 4 24-6 0-16 10-20 14-8 26-34" /></svg><ul className="posts">{list.filter((e) => +new Date(e.start) > +t).slice(0, 3).map((e, i) => <li key={e.id} className={`m${i}`}><b>{f.day(e.start)} {f.mon(e.start)}</b><span>{e.title}</span></li>)}</ul></div><Back /></Scene>;
/** Holographic foil. Every card below it has to be scratched. */
const Wild = ({ name, next }: Pic) => <Scene id="wild"><i className="foil" /><h1 data-t={name}>{name}</h1><p>Scratch a card to see what's under it.</p><span className="burst"><Art k={next ? drawing(next) : "hat"} w={4} /></span><Back /></Scene>;

export const SCENES: Record<Exclude<SectionId, "iit-iim">, (p: Pic) => ReactNode> = { run: Run, ride: Ride, skate: Skate, play: Play, campus: Campus, "after-dark": Dark, build: Build, culture: Culture, outdoors: Outdoors, wild: Wild };
void price;
