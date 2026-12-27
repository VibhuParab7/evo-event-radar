"use client";
// One contest, printed as a question paper and answered in ballpoint. The ten questions are always in this order.
import { type ReactNode, useEffect } from "react";
import type { Contest } from "../../lib/types.ts"; import { closes, deadline, f } from "../../lib/time.ts"; import { ageOn } from "../../lib/rules.ts";
import { daysLeft, examClash, hostName, isOpen, teamText } from "../../lib/contests.ts"; import { Icon } from "../art.tsx";
import { A, Out, useRoute } from "../router.tsx"; import { now, type Pipe, useMe, useOne, useStore } from "../store.ts";
import { Blank, Btn, Count, Fit, Head, inst, NetNote, Paper, photoOf, Say, today } from "../bits.tsx"; import { Credits, Draw, Interest, Print } from "./iit.tsx"; import { copy } from "./event.tsx";

const Tick = () => <svg className="tickmark" viewBox="0 0 44 40" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" aria-hidden="true"><path d="M4 22c5 3 8 8 10 13C20 20 29 9 41 3" /></svg>;
const Steps = ({ of }: { of: string[] }) => <ol className="steps">{of.map((x) => <li key={x}>{x}</li>)}</ol>;
export function ContestPage() {
  const { a: id } = useRoute(), feed = useStore((s) => s.feed), c = feed?.contests.find((x) => x.id === id), kept = useOne<Pipe>("pipe", id); useEffect(() => { if (c) document.title = `${c.name}, EVO`; }, [c]); if (!feed) return <Blank n={2} tall />;
  if (!c) return <><Head back="/iit" label="IIT IIM" /><Say id="nocontest" title="This paper is gone" text={kept ? `${kept.name} isn't listed any more. Your notes are still in My pipeline.` : "Registration has closed, or the page was taken down."}><Btn href={kept ? "/iit/pipeline" : "/iit"}>{kept ? "Open My pipeline" : "See open contests"}</Btn></Say></>;
  return <Full c={c} />;
}
function Full({ c }: { c: Contest }) {
  const t = now(), dl = deadline(c.regClose), open = isOpen(c, t), kept = useOne<Pipe>("pipe", c.id), me = useMe(), hit = examClash(c, me), site = /devfolio/.test(c.url) ? "Devfolio" : /unstop/.test(c.url) ? "Unstop" : /luma|lu\.ma/.test(c.url) ? "Luma" : new URL(c.url).hostname.replace(/^www\./, ""), src = c.sources[0];
  const q = `Hello! I'm a ${ageOn(me.born, today())}-year-old undergraduate in the BS programme at ${me.college.name}. I'd like to enter ${c.name}. Am I eligible, and can my teammates be from other colleges? Thank you.`;
  const A10: [string, ReactNode][] = [
    ["Can I enter?", <><p className="pen">{!open ? <b>Not any more. Registration closed on {dl.date}.</b> : c.eligible === "yes" ? <><Tick /><b>Yes, you can enter.</b></> : <><b>Check first.</b> {c.ruleNote}</>}</p><p className="quoted">{c.rule}</p>{open && c.eligible === "check" ? <><p className="pen">{q}</p><div className="ways"><button onClick={() => void copy(q, "Question copied. Paste it to the organiser")}>Copy this question</button>{c.contact ? /@/.test(c.contact) && !/\s/.test(c.contact.trim()) ? <a href={`mailto:${c.contact}?subject=${encodeURIComponent(`Eligibility for ${c.name}`)}`}>Email {c.contact}</a> : <span className="contact">{c.contact}</span> : <Out href={c.url}>Ask on the contest page</Out>}</div></> : c.ruleNote ? <p className="guess">{c.ruleNote}</p> : null}<p className="guess">Shown because it matches {c.matches.join(", ")}.</p></>],
    ["When is the deadline?", <><p className="pen"><b>{dl.long}{c.regDay ? "" : `, ${dl.time}`}.</b>{c.regDay ? " The page gives no time, so don't leave it for the evening." : ""} {open && daysLeft(c, t) < 2 ? `${closes(c.regClose, t)}.` : ""}</p>{open ? <Count to={c.regClose} /> : <p className="flag">Registration has closed.</p>}<table className="tblx"><tbody><tr><th>Register by</th><td>{dl.date}{c.regDay ? ", time not stated" : `, ${dl.time}`}</td></tr><tr><th>Submit by</th><td>{c.submit?.text ?? "Not stated"}</td></tr><tr><th>Final</th><td>{c.final.text}</td></tr></tbody></table>{(c.flags ?? []).map((x) => <p key={x} className="flag">{x}</p>)}{hit.length ? <p className="flag">The final falls during {hit.join(" and ")}, from your Settings.</p> : null}</>],
    ["Where do I register?", <><Out className="btn full huge" href={c.url}><Icon k="ticket" />{open ? "Open the registration page" : "Open the contest page"}</Out><p className="guess">{open ? `This goes straight to the contest on ${site}.` : "Registration has closed. If you already entered, the page shows what comes next."}</p></>],
    ["What is the team size?", <><p className="pen"><b>{c.team.max === 1 ? "Just you" : c.team.min === c.team.max ? `${c.team.max} people` : `${c.team.min} to ${c.team.max} people`}.</b> {c.team.max === 1 ? "" : c.team.solo ? "You can go solo." : "You can't go solo."}</p>{c.team.max > 1 ? <p>Teammates from other colleges: {c.team.cross}</p> : null}{c.team.note ? <p className="quoted">{c.team.note}</p> : null}</>],
    ["What do I build or submit?", <p className="pen">{c.build}</p>],
    ["How do I take part?", <Steps of={c.steps} />],
    ["Online or on campus?", <><Draw c={c} />{c.rounds.length ? <table className="tblx rounds"><tbody>{c.rounds.map((r, k) => <tr key={k}><th>{r.name}</th><td><b>{r.where}</b>, {r.when}<br />{r.what}</td></tr>)}</tbody></table> : <p>The page doesn't list the rounds yet.</p>}</>],
    ["What does it cost and what can I win?", <><p className="pen">Entry: <b>{c.cost}</b></p><p>Prizes: {c.prize}</p>{c.extras ? <p>Also: {c.extras}</p> : null}</>],
    ["How hard is it?", <><p className="pen"><b>{c.hard.hours}</b> of preparation</p><p>{c.hard.skills}</p><p className="guess">This is EVO's estimate, not from the organiser.</p></>],
    ["How do I start?", <><Steps of={c.plan} /><h3>Ideas to start from</h3><ul className="starters pen">{c.ideas.map((x) => <li key={x}>{x}</li>)}</ul><p className="flag">Rule on AI: {c.ai} The plan and the ideas are only help. The entry has to be your own work.</p></>],
  ];
  return <div className="cpage"><Print k={photoOf(c.inst) ?? "iitb"} /><Head back="/iit" label="IIT IIM" /><NetNote what="This is the saved copy. Check the last day to register on the official page." />
    <Paper id={c.id} as="article" className="qp" tilt={0}><header><b>{hostName(c, inst)}</b><Fit as="h1" min={30}>{c.name}</Fit><p>{/[.!?…]$/.test(c.line) ? c.line : `${c.line}.`} {c.fest ? `Part of ${c.fest}. ` : ""}{c.kind}. {teamText(c)}.</p><div className="ways">{open || kept ? <Interest c={c} line={false} /> : null}<Out className="btn hollow" href={c.url}>{open ? "Register" : "Open"} on {site}</Out></div></header><div className="qs">{A10.map(([h, body], k) => <section key={h} className="q"><span className="n">{k + 1}</span><div><h2>{h}</h2>{body}</div></section>)}</div><footer><p>Read from <Out href={src.url}>{src.name}</Out> on {f.date(c.lastChecked)}. {c.auto ? "EVO filled this in with fixed rules, so check the page before you register." : "The rules and the prizes were written up from the page one by one."}</p></footer></Paper>
    <Credits of={[photoOf(c.inst)]} /></div>;
}
void A;
