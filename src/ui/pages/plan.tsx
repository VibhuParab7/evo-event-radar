"use client";
// My plan is a ruled notebook with ticket stubs pasted on their days. Stamps is the album you fill by going.
import { useEffect, useMemo, useRef, useState } from "react";
import type { Event, SectionId } from "../../lib/types.ts"; import { kmText, priceShort, SECTIONS, sectionName } from "../../lib/rules.ts"; import { asContests, PIPE, pipePage } from "../../lib/abroad.ts"; import { closes, dayKey, daysTo, deadline, f, noon, until } from "../../lib/time.ts"; import { type Due, diary, freeDays, type Slot, streak } from "../../lib/diary.ts"; import { pageOf } from "../../lib/campus.ts";
import { Art, drawing, Icon } from "../art.tsx"; import { A, useRoute } from "../router.tsx"; import { CLOUD, now, type Pipe, type Plan, put, type Rating, type Ticket, useAll, useLive, useMe, useOne, useStore } from "../store.ts";
import { Btn, css, Head, isLong, isSpread, Paper, plural, Say, seeded, Stamp, tilt, toast, torn, useFacts, useTick, venueText } from "../bits.tsx"; import { News, vars } from "../card.tsx"; import { Rate } from "./event.tsx";

const label = (day: string, t: Date) => { const n = daysTo(noon(day), t); return n === 0 ? "Today" : n === 1 ? "Tomorrow" : f.weekday(noon(day)); };
/** Pictures are made smaller so many tickets fit; a QR code stays sharp. */
async function shrink(file: File): Promise<string> { const b = await createImageBitmap(file), k = Math.min(1, 1500 / Math.max(b.width, b.height)), c = document.createElement("canvas"); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); const x = c.getContext("2d")!; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", 0.86); }

function TicketBox({ e, close }: { e: Event; close: () => void }) {
  const tk = useOne<Ticket>("ticket", e.id), box = useRef<HTMLDialogElement>(null), [code, set] = useState(tk?.code ?? ""), [busy, wait] = useState(false), h = useRef(0), shown = tk?.pages ?? (tk?.file ? [tk.file] : []);
  useEffect(() => { const d = box.current; if (d && !d.open) d.showModal(); }, []);
  const add = async (x?: File) => { if (!x) return; const doc = x.type === "application/pdf" || /\.pdf$/i.test(x.name); if (x.size > 25e6) { toast("That file is over 25 MB. A screenshot of the ticket works too"); return; } wait(true); try { const l = doc ? await (await import("../pdf.ts")).pages(x) : [await shrink(x)]; if (!l.length) throw new Error("empty"); await put<Ticket>("ticket", e.id, { code: tk?.code, pages: l, name: x.name, at: new Date().toISOString() }); toast("Ticket saved"); } catch { toast("That file couldn't be opened. Try a screenshot instead"); } wait(false); };
  const type = (v: string) => { set(v); clearTimeout(h.current); h.current = window.setTimeout(() => void put<Ticket>("ticket", e.id, { ...tk, code: v, at: new Date().toISOString() }), 500); };
  return <dialog ref={box} className="tk" onClose={close} aria-label={`Ticket for ${e.title}`}><div className="tk-in">
    <header><div><h2>{e.title}</h2><p>{f.date(e.start)}{isSpread(e) ? ` to ${f.date(e.end!)}` : ""}{e.timeUnknown ? "" : `, ${f.time(e.start)}`}. {venueText(e)}</p></div><button className="btn hollow" onClick={() => box.current?.close()}>Close</button></header>
    {shown.length ? shown.map((p, i) => <img key={i} src={p} alt={`Your ticket for ${e.title}${shown.length > 1 ? `, page ${i + 1} of ${shown.length}` : ""}`} />) : <p className="none">Add a screenshot or the PDF of your ticket. {CLOUD ? "It is kept in your private database, so it opens on your phone and your Mac, even with no signal." : "It stays in this browser, and opens at the gate even with no signal."}</p>}
    <label className="field"><span>Booking code or a note</span><input value={code} onChange={(x) => type(x.target.value)} autoComplete="off" /></label>
    <div className="acts"><label className="btn">{busy ? "Saving" : shown.length ? "Change the ticket" : "Add a picture or PDF"}<input type="file" accept="image/*,application/pdf" className="sr" onChange={(x) => void add(x.target.files?.[0])} /></label>{shown.length ? <button className="btn hollow" onClick={() => void put("ticket", e.id, null).then(() => { set(""); toast("Ticket removed"); })}>Remove it</button> : null}</div>
  </div></dialog>;
}
function Stub({ s }: { s: Slot }) {
  const e = s.event!, { d } = useFacts(e), tk = useOne<Ticket>("ticket", e.id), [open, set] = useState(false), done = s.status === "registered", sec = e.section === "iit-iim" ? "campus" : e.section;
  const mark = () => void put<Plan>("plan", e.id, { status: done ? "saved" : "registered", event: e, at: new Date().toISOString() }).then(() => toast(done ? "Back to thinking about it" : "Marked as registered"));
  return <div className={`paper stub s-${sec}`} style={{ ...css({ "--r": tilt(e.id, 1.6) }), ...vars(e) }}><i className="tapey" /><div className="sheet">
    <A className="in" href={pageOf(e)}><Art k={drawing(e)} w={6} /><span><span className="tm">{isLong(e) ? `Until ${f.date(e.end!)}` : e.timeUnknown ? "Time not stated" : f.time(e.start)}</span><b>{e.title}</b><span className="pl">{venueText(e)}{d.college != null ? `, ${kmText(d.college)} from college` : ""}</span></span></A>
    {e.status !== "on" ? <p className="nw"><News e={e} /></p> : null}
    <div className="tabs"><button aria-pressed={done} onClick={mark}>{done ? <><Icon k="ok" />Registered</> : "Mark registered"}</button><button onClick={() => set(true)}>{tk?.file || tk?.code ? "Show ticket" : "Add ticket"}</button><button aria-label={`Remove ${e.title} from your plan`} onClick={() => void put("plan", e.id, null).then(() => toast("Removed from your plan"))}>Remove</button></div>
  </div>{open ? <TicketBox e={e} close={() => set(false)} /> : null}</div>;
}
const Red = ({ of }: { of: string[] }) => <>{of.map((w) => <p key={w} className="redpen">{w}</p>)}</>;
const Closing = ({ d, t }: { d: Due; t: Date }) => { const x = deadline(d.at), u = until(d.at, t), hot = u.d < 2; return <li className={hot ? "hot" : ""}><A href={d.href}><span className="dt">{x.day}<small>{x.mon}</small></span><span><b>{d.title}</b><span>{d.what}{d.day ? "" : x.time === "midnight" ? " at midnight" : ` at ${x.time}`}. {hot ? `${u.d * 24 + u.h} hours left` : closes(d.at, t).replace("Closes in", "In")}</span></span></A></li>; };

export function PlanPage() {
  const t = useTick(3e4), r = useRoute(), me = useMe(), live = useLive(t), feed = useStore((s) => s.feed), plans = useAll<Plan>("plan"), pipes = useAll<Pipe>("pipe"), net = useStore((s) => s.net), sync = useStore((s) => s.sync), empty = r.q.get("state") === "empty", tick = Math.floor(+t / 6e4);
  const kept = useMemo(() => (empty ? [] : plans.map((p) => ({ id: p.id, status: p.data.status, event: p.data.event }))), [plans, empty]), piped = useMemo(() => (empty ? [] : pipes.map((p) => ({ id: p.id, stage: p.data.stage, name: p.data.name, regClose: p.data.regClose }))), [pipes, empty]);
  const D = useMemo(() => diary(kept, piped, [...(feed?.contests ?? []), ...asContests(feed?.abroad)], me, t, feed?.fests), [kept, piped, feed, me, tick]), free = useMemo(() => (kept.length ? freeDays(D.days.map(([k]) => k), live, me, t) : []), [D, live, me, tick]), went = kept.filter((p) => p.status === "attended").length, stamp = <A className="tool" href="/stamps"><Icon k="stamps" />Stamps{went ? ` ${went}` : ""}</A>;
  let month = "";
  return <div className="plan">
    <Head title="My plan" sub={D.ahead ? `${plural(D.ahead, "plan")} ahead${D.clashes ? `, ${plural(D.clashes, "clash", "clashes")} to sort out` : ", nothing in the way"}` : undefined}>{stamp}</Head>
    {net === "offline" ? <p className="flag">You're offline. Everything here is saved on this device.</p> : null}{sync === "waiting" ? <p className="flag">Your last change is saved here. It will be copied to your other device when there is signal.</p> : null}
    {D.asked.slice(0, 2).map((p) => <div className="went" key={p.id}><Rate e={p.event} /><button className="btn hollow" onClick={() => void put("plan", p.id, null).then(() => toast("Removed. No stamp this time"))}>I didn't go</button></div>)}
    {!D.days.length && !D.due.length ? <Say id="plan-empty" title="Nothing pasted in yet" text="Tap Save on any event and its stub is pasted here, on its day. EVO then warns you about clashes, and keeps your ticket for when there is no signal." tone="blue"><Btn href="/">See what's on</Btn><Btn href="/radar" line>Look near college</Btn></Say> :
      <div className="book">
        <section className="ruled" aria-label="Your days"><i className="coil" />
          {D.days.length ? D.days.map(([day, l]) => { const m = `${f.month(noon(day))} ${f.year(noon(day))}`, head = m !== month; month = m; return <div key={day}>{head ? <h2 className="mon">{m}</h2> : null}<div className="dy"><h3><b>{f.day(noon(day))}</b>{f.wd(noon(day))}</h3><div className="on">{daysTo(noon(day), t) < 7 ? <p className="lab">{label(day, t)}</p> : null}{l.map((s) => s.kind === "event" ? <div key={s.key}><Stub s={s} /><Red of={s.warn} /></div> : s.kind === "final" ? <div key={s.key} className="ink"><A href={pipePage(s.id)}>{s.title}{s.id.startsWith(PIPE) ? "" : ", the final"}</A><span>{s.text}</span><Red of={s.warn} /></div> : <p key={s.key} className="ink">{s.title}{s.text ? `, ${s.text}` : ""}</p>)}</div></div></div>; }) : <p className="ink pad">No dates saved yet.</p>}
        </section>
        <section className="ruled two" aria-label="Deadlines and free days"><i className="coil" /><div className="stay">
          <h2 className="mon">Closing soon</h2>{D.due.length ? <ul className="due">{D.due.map((d) => <Closing key={d.key} d={d} t={t} />)}</ul> : <p className="ink pad">Nothing you saved is about to close. Contests and trips you mark as interested show up here.</p>}
          {free.length ? <><h2 className="mon">Free days</h2><div className="free">{free.map((x) => <Free key={x.day} day={x.day} e={x.event} t={t} />)}</div></> : null}
        </div></section>
      </div>}
  </div>;
}
const Free = ({ day, e, t }: { day: string; e: Event; t: Date }) => { const { en } = useFacts(e); return <div className="ink"><p>{label(day, t)} is empty. EVO's pick:</p><A href={pageOf(e)} className="pickline"><Art k={drawing(e)} w={6} /><span><b>{e.title}</b><span>{e.timeUnknown ? "Time not stated" : f.time(e.start)}, {venueText(e)}. {priceShort(e) === "Not stated" ? "Price not stated" : priceShort(e)}</span></span></A><Stamp en={en} /></div>; };

// ---- The stamp album
type Got = { id: string; title: string; section: SectionId | "abroad"; at: string; href: string; kind: string; stars?: number };
const Postmark = ({ at, id }: { at: string; id: string }) => <svg className="post" viewBox="0 0 120 70" style={css({ rotate: `${((seeded(id + "p")() - 0.5) * 30).toFixed(1)}deg` })} aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="2"><circle cx="35" cy="35" r="31" /><circle cx="35" cy="35" r="21" /><path d="M66 20q9-6 18 0t18 0 18 0M67 30q9-6 18 0t18 0 18 0M67 40q9-6 18 0t18 0 18 0M66 50q9-6 18 0t18 0 18 0" /></g><text x="35" y="34" textAnchor="middle">{f.day(at)} {f.mon(at)}</text><text x="35" y="45" textAnchor="middle">{f.year(at)}</text></svg>;
export function Stamps() {
  const plans = useAll<Plan>("plan"), pipes = useAll<Pipe>("pipe"), rate = useAll<Rating>("rating"), t = useTick(6e4), r = useRoute(), none = r.q.get("state") === "empty";
  const got = useMemo<Got[]>(() => (none ? [] : [...plans.filter((p) => p.data.status === "attended").map((p) => { const e = p.data.event, k = rate.find((x) => x.id === p.id)?.data; return { id: p.id, title: e.title, section: e.section, at: e.start, href: `/event/${p.id}`, kind: drawing(e), stars: k ? (k.crowd + k.vibe) / 2 : undefined }; }), ...pipes.filter((p) => p.data.stage === "Done").map((p) => (p.id.startsWith(PIPE) ? { id: p.id, title: p.data.name, section: "abroad" as const, at: p.data.at, href: "/abroad/mine", kind: "plane" } : { id: p.id, title: p.data.name, section: "iit-iim" as const, at: p.data.at, href: "/iit/pipeline", kind: "cupwin" }))].sort((a, b) => +new Date(b.at) - +new Date(a.at))), [plans, pipes, rate, none]), weeks = streak(got.map((g) => dayKey(g.at)), t), have = new Set<string>(got.map((g) => g.section)), nameOf = (id: Got["section"]) => (id === "abroad" ? "Abroad" : sectionName(id)), left = SECTIONS.filter((s) => !have.has(s.id));
  return <div className="stamps"><Head back="/plan" label="My plan" title="Stamps" sub={got.length ? `${plural(got.length, "stamp")} from ${plural(have.size, "section")}${weeks > 1 ? `, ${weeks} weeks in a row` : ""}` : "One for every event you go to"} />
    <div className="album">
      {got.length ? <div className="page">{got.map((g) => <A key={g.id} href={g.href} className={`pst p-${g.section}`} style={css({ "--r": tilt(g.id, 5) })} aria-label={`${g.title}, ${nameOf(g.section)}, ${f.date(g.at)}`}><span className="perf"><b>{nameOf(g.section)}</b><Art k={g.kind} w={4} /><span className="t">{g.title}</span></span><Postmark at={g.at} id={g.id} /></A>)}</div> : <p className="first">Go to something, then tap I went on its page. The first stamp goes here.</p>}
      {left.length ? <><h2>{got.length ? "Still empty" : "Eleven to collect"}</h2><div className="page">{left.map((s) => <A key={s.id} href={s.id === "iit-iim" ? "/iit" : `/world/${s.id}`} className="gap"><b>{s.name}</b><span>{s.covers}</span></A>)}</div></> : <h2>All eleven sections. That's the full set.</h2>}
    </div>
  </div>;
}
void Paper; void torn;
