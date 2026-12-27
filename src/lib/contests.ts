// How the contests in IIT IIM are ordered. No crowd score here: only eligibility, fit, deadline and what you can win.
import type { Contest, Institute, Me } from "./types.ts"; import { daysTo, deadline } from "./time.ts"; import { busyOn } from "./rules.ts";

/** The biggest prize the page names, in rupees. */
export const prizeOf = (c: Pick<Contest, "prize">) => Math.max(0, ...[...c.prize.matchAll(/(?:₹|rs\.?|inr)\s?([\d,.]+)\s?(lakhs?|lacs?|l\b|crores?|cr\b|k\b)?/gi)].map((m) => { const n = Number(m[1].replace(/,/g, "")), u = (m[2] ?? "").toLowerCase(); return !Number.isFinite(n) ? 0 : n * (/^c/.test(u) ? 1e7 : /^l/.test(u) ? 1e5 : u === "k" ? 1e3 : 1); }));
export const isOpen = (c: Pick<Contest, "regClose">, t = new Date()) => +new Date(c.regClose) > +t;
export const daysLeft = (c: Pick<Contest, "regClose">, t = new Date()) => daysTo(deadline(c.regClose).shown, t);
export type Why = { points: number; because: string };
export function rank(c: Contest, t = new Date()): number {
  const n = daysLeft(c, t), prize = prizeOf(c), offer = /\b(ppi|pre-placement|internship|interview|incubat|grant|funding|mentor)/i.test(`${c.prize} ${c.extras}`);
  const time = n < 1 ? 4 : n <= 3 ? 14 : n <= 14 ? 20 : n <= 30 ? 12 : 7, money = prize > 0 ? Math.min(16, Math.max(0, (Math.log10(prize) - 3) * 5.5)) : 0;
  return (c.eligible === "yes" ? 30 : 12) + Math.min(20, c.matches.filter((m) => m !== "storytelling").length * 6 + (c.matches.includes("storytelling") ? 2 : 0)) + time + money + (offer ? 6 : 0) + (c.team.solo ? 4 : 0) + (c.auto ? 0 : 5) - (c.flags?.length ? 3 : 0);
}
export const order = (list: Contest[], inst: Record<string, Institute>, t = new Date()) => [...list].sort((a, b) => (inst[a.inst]?.tier ?? 3) - (inst[b.inst]?.tier ?? 3) || rank(b, t) - rank(a, t));

export type Sieve = { sure?: boolean; solo?: boolean; week?: boolean; about?: string };
export const ABOUT: [string, RegExp][] = [["Data and AI", /data|\bai\b|statistic|probab|python|machine|analytic/i], ["Coding", /coding|hackathon|dsa|algorithm|building apps|developer|software/i], ["Markets", /trad|stock|financ|market(?!ing)|quant/i], ["Startups", /startup|pitch|founder|entrepreneur/i], ["Cases and strategy", /case|strategy|product|consult|marketing/i], ["Quizzes", /quiz|trivia/i]];
export const matching = (list: Contest[], p: Sieve, t = new Date()) => { const re = ABOUT.find(([k]) => k === p.about)?.[1]; return list.filter((c) => (!p.sure || c.eligible === "yes") && (!p.solo || c.team.solo) && (!p.week || daysLeft(c, t) <= 7) && (!re || re.test(`${c.kind} ${c.name} ${c.matches.filter((m) => m !== "storytelling").join(" ")}`))); };
/** Who runs it. Smaller colleges near you share one entry in the list, so their own name travels with the contest. */
export const hostName = (c: Pick<Contest, "inst" | "by">, inst: Record<string, Institute>) => c.by ?? inst[c.inst]?.name ?? "";
export const teamText = (c: Contest) => (c.team.max === 1 ? "Solo" : c.team.solo ? `Solo or up to ${c.team.max}` : c.team.min === c.team.max ? `Team of ${c.team.max}` : `Team of ${c.team.min} to ${c.team.max}`);
/** Your exams or classes that fall on the final. */
export const examClash = (c: Contest, me: Me) => { const d = c.final.start?.slice(0, 10); return d ? busyOn(d, d, me).map((b) => b.what) : []; };
/** The moments EVO reminds you about a contest you marked Interested. */
export const REMIND = [{ key: "7d", ms: 7 * 864e5, text: "7 days" }, { key: "2d", ms: 2 * 864e5, text: "2 days" }, { key: "6h", ms: 6 * 36e5, text: "6 hours" }] as const;
export const dueReminder = (regClose: string, sent: string[], t = new Date()) => { const left = +new Date(regClose) - +t; if (left <= 0) return null; const due = REMIND.filter((r) => left <= r.ms); return due.length && !sent.includes(due.at(-1)!.key) ? due.at(-1)! : null; };
