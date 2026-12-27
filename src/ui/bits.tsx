"use client";
// The paper parts every screen is made of: torn edges, pins, tape, stamps, the calendar pad and the small ballpoint notes.
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import type { Event, Institute } from "../lib/types.ts";
import { type Entry, entry, far, isLong, isSpread, kmText, price, score, type Score } from "../lib/rules.ts";
import { dayKey, daysSpan, daysTo, dayName, f, MARATHI_DAY, noon, sun, until } from "../lib/time.ts";
import { DRAWN, PHOTOS } from "../lib/photos.ts"; import { MUMBAI } from "../lib/campus.ts"; import INST from "../../data/hand/institutes.json" with { type: "json" }; import HOSTS from "../../data/hand/hosts.json" with { type: "json" };
import { Icon } from "./art.tsx"; import { A, back, calm } from "./router.tsx"; import { now, refresh, useMe, useStore } from "./store.ts"; import { alsoOn } from "../lib/series.ts";

/** Every IIT and IIM, then the Mumbai colleges. */
export const inst: Record<string, Institute> = { ...(HOSTS as unknown as Record<string, Institute>), ...Object.fromEntries([...MUMBAI].map(([k, c]) => [k, { name: c.name, city: "Mumbai", tier: 3, at: c.at ?? [19.076, 72.8777] } as Institute])), ...(INST as unknown as Record<string, Institute>) };
export const national = (k: string) => k in INST;
export const seeded = (s: string) => { let h = 1779033703; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 3432918353), h = (h << 13) | (h >>> 19); return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; };
/** A torn edge as a clip-path. `sides` says which edges are torn: t, r, b, l. Sizes are in pixels, so tall sheets don't tear more than short ones. */
export const torn = (id: string, sides = "tb", px = 5) => { const r = seeded(id), p: string[] = [], n = 15, e = (s: string) => (sides.includes(s) ? (r() * px).toFixed(1) : "0"), at = (i: number) => `${((i / n) * 100).toFixed(2)}%`; for (let i = 0; i <= n; i++) p.push(`${at(i)} ${e("t")}px`); for (let i = 1; i < n; i++) p.push(`calc(100% - ${e("r")}px) ${at(i)}`); for (let i = n; i >= 0; i--) p.push(`${at(i)} calc(100% - ${e("b")}px)`); for (let i = n - 1; i > 0; i--) p.push(`${e("l")}px ${at(i)}`); return `polygon(${p.join(",")})`; };
export const tilt = (id: string, k = 1.6) => `${((seeded(id + "t")() - 0.5) * k).toFixed(2)}deg`;
export const css = (o: Record<string, string | number | undefined>) => o as CSSProperties;

// Two spot inks and one dark ink per campus, like a cheap two-colour print.
const INK: Record<string, [string, string, string]> = { iitb: ["#ffd94a", "#ff8f5a", "#1b2a7a"], iitm: ["#ffb23e", "#ff5f7e", "#2b1a66"], iitkgp: ["#a8ecff", "#ffe066", "#0b3b6e"], iitr: ["#ffe88a", "#a7e8b4", "#0d4a3a"], iitk: ["#ffd0e0", "#ffd84a", "#6b1238"], iitg: ["#9fe8c4", "#ffe88a", "#0c4a52"], iitbhu: ["#ffd84a", "#ff9a4a", "#7a1420"], iitd: ["#bfe1f2", "#ffd0a0", "#1c2f80"], iith: ["#ffc08a", "#ffe27a", "#5a1d4a"], iitj: ["#ffd98a", "#ff9e5e", "#6a2a12"], iima: ["#ffc64a", "#ff7a4a", "#6d1420"], iimb: ["#cdebc1", "#ffe88a", "#173f2a"], iimk: ["#a8f0c0", "#ffd24a", "#0c4a3a"], iiml: ["#ffd9b0", "#ffe88a", "#5a1a3a"], iimr: ["#9fdcff", "#ffd06a", "#1a2c78"], iimranchi: ["#bfe1f2", "#ffe066", "#123a6a"], iimc: ["#ffb0a0", "#ffe27a", "#5a1530"], iimi: ["#ffcf8a", "#ff9fb0", "#4a1a5a"], iimmumbai: ["#a8f0dc", "#ffd76a", "#0b3f4e"], iitrpr: ["#bfe8f2", "#ffe27a", "#143a5e"], iitbbs: ["#c6efc0", "#ffc2d0", "#0e4632"], iitism: ["#ffd28a", "#ff9f86", "#5c1a1f"], iittp: ["#ffd7a0", "#ff9468", "#5a1f2c"], iitgoa: ["#d4f0a0", "#ffd24a", "#1e4a24"], iimt: ["#ffe27a", "#8fe0c8", "#123f52"], iimu: ["#cfe4f7", "#ffd0a0", "#283074"], iimg: ["#bff0dc", "#ffdf88", "#0f4450"] };
const MORE: [string, string, string][] = [["#ffe27a", "#8fe0c8", "#123f52"], ["#ffc4d8", "#ffe27a", "#5a1a4a"], ["#bfe1f2", "#ffb98a", "#1c2f70"], ["#d8ef9a", "#ffd24a", "#234a1a"], ["#ffcf8a", "#a8dcff", "#3a2170"], ["#a7e8b4", "#ffd0a0", "#0e4632"]];
const LOOKS: Record<string, string> = { iimm: "iimmumbai", iitg2: "iitg", iitm2: "iitm" };
export const photoOf = (k: string) => (PHOTOS[LOOKS[k] ?? k] || DRAWN[k] ? LOOKS[k] ?? k : null);
export const ph = (k: string, size: "dots" | "big" = "dots") => `url(/photos/${k}-${size}.webp)`;
export const inks = (k: string) => { const p = photoOf(k), [a, b, c] = INK[p ?? k] ?? MORE[Math.floor(seeded(k)() * MORE.length)]; return css({ "--p1": a, "--p2": b, "--pi": c, "--ph": p ? ph(p) : "none", "--php": p ? ph(p, "big") : "none" }); };
/** Which campus print belongs to a Mumbai college event. */
export const campusOf = (e: Pick<Event, "inst" | "venue" | "title" | "organiser">) => { if (e.inst && photoOf(e.inst)) return e.inst; const t = `${e.venue} ${e.title} ${e.organiser.name}`; return ([[/xavier|malhar/i, "xaviers"], [/iit ?bombay|iitb\b|mood indigo|techfest/i, "iitb"], [/iim mumbai|nitie/i, "iimm"], [/nmims|narsee|mithibai|vaayu|kshitij/i, "nmims"], [/k\.?c\.? college/i, "kc"], [/h\.?r\.? college/i, "hr"], [/spjimr|bhavan/i, "spjimr"], [/whistling/i, "wwi"], [/d\.? ?y\.? ?patil/i, "dypatil"]] as [RegExp, string][]).find(([r]) => r.test(t))?.[1] ?? null; };

/** "A, B and C" */
/** Keeps "E-Summit" on one line. The invisible joiner stops a break at the hyphen. */
export const unbroken = (s: string) => s.replace(/\b(\p{L})-(?=\p{L})/gu, "$1\u2060-\u2060");
export const listed = (x: string[]) => (x.length < 2 ? x[0] ?? "" : `${x.slice(0, -1).join(", ")} and ${x.at(-1)}`);
// ---- Small shared pieces
export const Pin = ({ c = "" }: { c?: "b" | "y" | "" }) => <i className={`pin ${c}`} />; export const Tape = () => <i className="tapey" />;
export const Fix = ({ id }: { id: string }) => { const r = seeded(id + "f")(); return r > 0.6 ? <Tape /> : <Pin c={r > 0.4 ? "b" : r > 0.2 ? "y" : ""} />; };
export function Paper({ id, anchor, as: T = "div", className = "", cut = "tb", fix = "tape", tilt: k = 1, style, children, ...rest }: { id: string; anchor?: string; as?: "div" | "section" | "article"; className?: string; cut?: string; fix?: "tape" | "pin" | "none"; tilt?: number; style?: CSSProperties; children: ReactNode; [k: string]: unknown }) {
  return <T id={anchor} className={`paper ${className}`} style={{ ...css({ "--r": tilt(id, k) }), ...style }} {...rest}>{fix === "tape" ? <Tape /> : fix === "pin" ? <Pin /> : null}<div className="sheet" style={css({ "--cut": cut ? torn(id, cut) : "none" })}>{children}</div></T>;
}
export const Stamp = ({ en, big }: { en: { key: Entry["key"]; text: string }; big?: boolean }) => <span className={`stampy ${en.key} ${big ? "big" : ""}`}>{en.text}</span>;
export const Ring = ({ n }: { n: number | string }) => <span className="nring" role="img" aria-label={`Good crowd score ${n} out of 100`}><svg viewBox="0 0 50 44" aria-hidden="true"><path d="M27 4C12 2 3 10 4 22c1 13 11 19 23 18 13-1 21-9 20-20C46 9 36 3 22 5" /></svg>{n}</span>;
export function Mark({ s }: { s: Score }) { return s.total == null ? <p className="mark new">New, not enough info{s.why ? `. ${s.why}` : ""}</p> : <p className={`mark ${s.warning ? "warned" : ""}`}><Ring n={s.total} /><span>{s.why || "Decent on every count we can check"}</span></p>; }
/** "7:00 PM" never breaks before the PM. */
export const clockOf = (s: string | Date) => f.time(s).replace(" ", "\u00a0");
export const timeOf = (e: Pick<Event, "start" | "timeUnknown">) => (e.timeUnknown ? "Time not stated" : clockOf(e.start));
export { isLong, isSpread };
export const whenOf = (e: Event, t = now()) => { const n = daysTo(e.start, t), wide = isSpread(e); return n < 0 ? `On until ${f.date(e.end ?? e.start)}` : wide && n > 1 ? daysSpan(e.start, e.end!) : wide && e.timeUnknown ? `${dayName(e.start, t)} until ${f.date(e.end!)}` : `${dayName(e.start, t)}${e.timeUnknown ? "" : `, ${clockOf(e.start)}`}`; };
/** Only the day: "Saturday", "13 to 16 Jan", "On now". */
export const dayOf = (e: Event, t = now()) => (daysTo(e.start, t) < 0 ? "On now" : isSpread(e) && daysTo(e.start, t) > 1 ? daysSpan(e.start, e.end!) : dayName(e.start, t));
/** The same words for the middle of a sentence: "tomorrow, 7:00 AM". */
export const midWhen = (e: Event, t = now()) => whenOf(e, t).replace(/^(Tonight|Today|Tomorrow|On until)/, (x) => x.toLowerCase());
export function useFacts(e: Event) { const me = useMe(); return { en: entry(e, me.born), sc: score(e, me), d: far(e, me), cost: price(e), me }; }
/** A trek starts at a station, but the station isn't the trek. */
const MEET = /\b(?:ticket counter|railway station|stn|bus (?:stand|stop|depot))\b/i, meetAt = (v: string) => { const t = v.split(",")[0].replace(/\bstn\b/i, "station"); return `Meet at ${t[0].toUpperCase()}${t.slice(1)}`; };
/** Listings sometimes hide the place until you book. */
export const venueText = (e: Pick<Event, "venue" | "area"> & { section?: string }) => /^(?:outdoors|ride)$/.test(e.section ?? "") && MEET.test(e.venue) && !/\bkm from\b|pumping/i.test(e.venue) ? meetAt(e.venue) : (/^(?:not stated|venue to be|tba|to be announced)/i.test(e.venue) ? (e.area ? `${e.area}, exact place not stated` : "Place not stated yet") : e.venue);
/** The other days of the same plan, so it takes up one card and not six. */
export const Also = ({ e }: { e: Event }) => { const all = useStore((s) => s.feed)?.events, x = all ? alsoOn(e, all) : ""; return x ? <p className="at also">{x}</p> : null; };
export const Where = ({ e, home }: { e: Event; home?: boolean }) => { const { d } = useFacts(e), n = d.college == null ? "" : home || (d.home ?? 99) < 6.5 ? `${kmText(d.home)} from home` : `${kmText(d.college)} from college`; return <p className="at">{venueText(e)}{n ? <span className="far">, <span className="nb">{n}</span></span> : null}</p>; };
export const Btn = ({ href, line, full, children, ...r }: { href?: string; line?: boolean; full?: boolean; children: ReactNode; [k: string]: unknown }) => { const c = `btn ${line ? "hollow" : ""} ${full ? "full" : ""}`; return href ? <A href={href} className={c} {...r}>{children}</A> : <button className={c} {...r}>{children}</button>; };
/** One line under a heading when the list on screen is a saved one. */
export function NetNote({ what = "This is the list saved on this device." }: { what?: string }) { const net = useStore((s) => s.net); return net === "offline" ? <p className="flag netnote" role="status">You're offline. {what}</p> : net === "error" ? <p className="flag netnote" role="status">Couldn't check for anything newer, so this is the last good list. <button className="again" onClick={() => void refresh()}>Check again</button></p> : null; }
export const Head = ({ title, sub, back: b, label, children }: { title?: ReactNode; sub?: ReactNode; back?: string; label?: string; children?: ReactNode }) => <header className="head"><div className="top">{b ? <button className="back" onClick={() => back(b)}><Icon k="back" />{label ?? "Back"}</button> : <A className="brand" href="/" aria-label="EVO, home">EVO</A>}<span className="tools">{children}{b ? null : <A className="tool others" href="/more"><Icon k="more" />More</A>}</span></div>{title ? <h1 className="painted"><span>{title}</span>{sub ? <small>{sub}</small> : null}</h1> : null}</header>;
export const Say = ({ id, title, text, tone, stock = "", children }: { id: string; title: string; text: ReactNode; tone?: "buff" | "blue" | "pista"; stock?: string; children?: ReactNode }) => <Paper id={id} className={`state ${stock ? `s-${stock}` : ""}`} tilt={1.4} style={stock ? undefined : css({ "--c": tone ? `var(--${tone})` : "var(--bond)" })} role="status"><h2>{title}</h2><p>{text}</p>{children ? <div className="acts">{children}</div> : null}</Paper>;
export const Blank = ({ n = 3, tall, stock = "" }: { n?: number; tall?: boolean; stock?: string }) => <div className="papers" role="status" aria-label="Loading">{Array.from({ length: n }, (_, i) => <div key={i} className={`paper feeding ${stock ? `card s-${stock}` : ""}`} style={css({ "--d": `${i * 0.18}s` })}><div className={`sheet blank ${tall ? "tall" : ""}`}><i /><i /><i /></div></div>)}</div>;

// ---- The calendar pad. Tap or swipe up to tear off the day.
export function Cal({ day, onTear, small }: { day: string; onTear?: () => void; small?: boolean }) {
  const at = noon(day), s = sun(at), wd = f.weekday(at), [off, setOff] = useState<string | null>(null), was = useRef(day), y = useRef<number | null>(null);
  useEffect(() => { if (was.current !== day) { if (!calm() && was.current < day) setOff(was.current); was.current = day; const t = setTimeout(() => setOff(null), 800); return () => clearTimeout(t); } }, [day]);
  const leaf = (k: string) => { const a = noon(k), w = f.weekday(a), q = sun(a); return <><span className="d1">{f.month(a)}</span><b>{f.day(a)}</b><span className="d1">{w}</span><span className="d2" lang="mr">{MARATHI_DAY[w]}</span><span className="d3">Sunrise {f.time(q.rise)}<br />Sunset {f.time(q.set)}</span></>; };
  void s; return <div className={`cal ${small ? "small" : ""} ${wd === "Sunday" ? "sun" : ""}`}><i className="nail" /><i className="strip" /><i className="under" /><button className="leaf" onClick={onTear} aria-label={`${f.long(at)}. Tear off to see the next day.`} onTouchStart={(e) => { y.current = e.touches[0].clientY; }} onTouchEnd={(e) => { if (y.current != null && y.current - e.changedTouches[0].clientY > 34) onTear?.(); y.current = null; }}>{leaf(day)}</button>{off ? <span className={`leaf off ${f.weekday(noon(off)) === "Sunday" ? "red" : ""}`} aria-hidden="true">{leaf(off)}</span> : null}<i className="stack" /></div>;
}
/** Counts down by the second. */
export function useTick(ms = 1000) { const [t, set] = useState(() => now()); useEffect(() => { const i = setInterval(() => set(now()), ms); return () => clearInterval(i); }, [ms]); return t; }
export function Count({ to }: { to: string }) { const u = until(to, useTick()); return <div className="bigcd" role="timer" aria-label={`${u.d} days, ${u.h} hours and ${u.m} minutes left`}>{([["days", u.d], ["hours", u.h], ["mins", u.m], ["secs", u.s]] as const).map(([k, n]) => <span key={k}>{String(n).padStart(k === "days" ? 1 : 2, "0")}<small>{k}</small></span>)}</div>; }

// ---- A strip of paper that says what just happened
let say: (t: string) => void = () => {}; export const toast = (t: string) => say(t);
export function Toast() { const [t, set] = useState(""), [on, show] = useState(false), h = useRef(0); useEffect(() => { say = (x) => { set(x); show(true); clearTimeout(h.current); h.current = window.setTimeout(() => show(false), 2600); }; }, []); return <div id="toast" className={on ? "on" : ""} role="status">{t}</div>; }
export const plural = (n: number, one: string, many = one + "s") => `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;
export const today = () => dayKey(now());
/** Words shrink until the longest one fits on its line. */
export function Fit({ as: T = "h3", className, children, min = 26 }: { as?: "h1" | "h2" | "h3" | "p" | "span"; className?: string; children: string; min?: number }) {
  const r = useRef<HTMLElement>(null); useEffect(() => { const e = r.current; if (!e) return; const go = () => { e.style.fontSize = ""; let z = parseFloat(getComputedStyle(e).fontSize), n = 0; while (e.scrollWidth > e.clientWidth + 1 && z > min && n++ < 60) e.style.fontSize = `${(z -= Math.max(1, z * 0.04))}px`; }; go(); void document.fonts?.ready.then(go); const o = new ResizeObserver(go); if (e.parentElement) o.observe(e.parentElement); return () => o.disconnect(); }, [children, min]);
  const X = T as "h3"; return <X ref={r as never} className={className}>{children}</X>;
}
/** The left column on a wide screen. A short one stays at the top. A tall one scrolls until its last button shows, then stays. */
export function Pasted({ children }: { children: ReactNode }) { const r = useRef<HTMLDivElement>(null); useEffect(() => { const e = r.current; if (!e) return; const set = () => e.style.setProperty("--stick", `${Math.min(24, innerHeight - e.offsetHeight - 24)}px`); set(); const o = new ResizeObserver(set); o.observe(e); addEventListener("resize", set); return () => { o.disconnect(); removeEventListener("resize", set); }; }, []); return <div className="pastecol" ref={r}>{children}</div>; }
