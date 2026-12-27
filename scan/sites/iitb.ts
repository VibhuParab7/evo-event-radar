// Two lists of IIT Bombay's own that its main events page leaves out: the talks at its data science centre, and the year's calendar of short courses.
// The course pages themselves ask programs to stay out, so EVO reads only the calendar and links to them.
import type { Event, Learn } from "../../src/lib/types.ts"; import { AHEAD, dayKey, daysSpan, daysTo, f, noon } from "../../src/lib/time.ts"; import type { Site } from "../site.ts"; import * as cheerio from "cheerio"; import { build } from "../build.ts"; import { get } from "../net.ts"; import { render } from "../render.ts"; import { clean, cut, lines } from "../text.ts"; import { subjectOf } from "./learn.ts";
const MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], pad = (n: number | string) => String(n).padStart(2, "0"), IITB: [number, number] = [19.1334, 72.9133];
export const TALKS = ["https://www.minds.iitb.ac.in/events/current", "https://www.minds.iitb.ac.in/seminars/current"], COURSES = (y: number) => `https://www.cep.iitb.ac.in/calendar/${y}.cgi`;
export type Talk = { day: string; name: string; who: string; place: string; time: string | null; url: string };

/** Each talk is a big day, a month and a year on lines of their own, then the name, the speaker, the room and the hour. */
export function talksOf(html: string, base: string): Talk[] {
  const L = lines(html).map((l) => l.replace(/^(?:## |- )+/, "").trim()).filter(Boolean), at = L.flatMap((l, i) => { const m = L[i + 1]?.match(/^([A-Za-z]{3,9})\.?(?:\s+(20\d\d))?$/), y = m?.[2] ?? L[i + 2]?.match(/^20\d\d$/)?.[0], n = m ? MON.indexOf(m[1].slice(0, 3).toLowerCase()) : -1; return /^\d{1,2}$/.test(l) && n >= 0 && y ? [{ i, from: i + (m![2] ? 2 : 3), day: `${y}-${pad(n + 1)}-${pad(l)}` }] : []; });
  const $ = cheerio.load(html), links = $("a[href]").toArray().map((a) => ({ t: clean($(a).text()), u: $(a).attr("href")! })).filter((x) => x.t.length > 12);
  return at.flatMap((a, k) => {
    const row = L.slice(a.from, Math.min(at[k + 1]?.i ?? a.from + 6, a.from + 6)); if (!row[0] || /^to$/i.test(row[0])) return [];                                    // "05 Sep to 24 Oct" is a series, not one talk
    const time = row.map((l) => l.match(/^(\d{1,2})[:.](\d\d)\s*([ap])\.?m\b/i)).find(Boolean), place = row.slice(1).find((l) => /\b(room|class ?room|hall|auditorium|building|floor|cr ?\d|lecture theatre|seminar)\b/i.test(l)) ?? "", who = row.slice(1).find((l) => l !== place && !/^\d{1,2}[:.]\d\d/.test(l) && !/^(?:read more|register|abstract)\b/i.test(l)) ?? "", u = links.find((x) => x.t.slice(0, 40) === row[0].slice(0, 40))?.u;
    return [{ day: a.day, name: row[0], who, place, time: time ? `${pad((Number(time[1]) % 12) + (/p/i.test(time[3]) ? 12 : 0))}:${time[2]}` : null, url: u ? new URL(u, base).href : base }];
  });
}
/** 'IITB-MUFG AI Innovation Space Seminar # 4 on "Climate Investing"' is a talk called Climate Investing. The series goes in the line below it. */
export function toTalk(t: Talk, now: Date): Event | null { const e = talk(t, now), room = clean(t.place); if (!e) return null; delete e.details?.quote; return room && room.length < 70 ? { ...e, venue: `${room}, IIT Bombay` } : e; }
function talk(t: Talk, now: Date): Event | null {
  const quoted = t.name.match(/["“]([^"”]{8,})["”]/)?.[1], title = quoted ?? t.name, series = quoted ? clean(t.name.split(/\s+on\s+["“]/)[0]).replace(/#\s+/, "#") : "", who = clean(t.who.replace(/\s*\|\s*/g, ", "));
  return build({ title, start: `${t.day}T${t.time ?? "00:00"}:00+05:30`, timeUnknown: !t.time, url: t.url, source: { name: "IIT Bombay's data science centre", kind: "official" }, venue: `${t.place ? `${clean(t.place)}, ` : ""}IIT Bombay`, address: "Powai, Mumbai", at: IITB, city: "Mumbai", text: `${series}\n${who}`, line: who ? cut(`A talk by ${who}`, 110) : "A talk at IIT Bombay's data science centre", organiser: { name: "C-MInDS, IIT Bombay", url: "https://www.minds.iitb.ac.in/" }, price: { min: null }, hint: "campus", action: "Open the official page", confidence: .9, details: { about: `${series ? `Part of the ${series.replace(/\s*#\s*\d+$/, "")} series at` : "A talk at"} IIT Bombay's Centre for Machine Intelligence and Data Science.`, know: ["The page doesn't say if visitors may walk in. Write to the centre first, and carry your college ID for the gate"] } } as Parameters<typeof build>[0], now);
}

/** "AGENTIC AI FOR INNOVATION AND BUSINESS" is printed in capitals. Short names such as AI stay as they are. */
const SMALL = /^(?:and|or|of|for|in|on|the|to|a|an|with|by|from)$/i, CAPS = /^(?:AI|ML|IOT|VLSI|SOCS?|RISC-V|ERP|HR|UI|UX|GIS|BIM|SLAM|R|NLP|LLMS?|3D|MLOPS)$/i, KEEP: Record<string, string> = { iot: "IoT", socs: "SoCs", soc: "SoC", mlops: "MLOps", llms: "LLMs" };
export const nameOf = (s: string) => clean(s.replace(/\uFFFD/g, "'").replace(/\s+,/g, ",")).split(" ").map((w, i) => { const core = w.replace(/[^\w-]/g, ""); if (CAPS.test(core)) return w.replace(core, KEEP[core.toLowerCase()] ?? core.toUpperCase()); if (i && SMALL.test(core)) return w.toLowerCase(); return w.toLowerCase().replace(/[a-z]/, (c) => c.toUpperCase()).replace(/-([a-z])/g, (_, c) => `-${c.toUpperCase()}`); }).join(" ");
export type Course = { start: string; days: number; name: string; prof: string; dept: string; url: string };
/** Only the open programmes. Courses held inside a company or for people already on a diploma aren't for visitors, and a cancelled one is gone. */
export function coursesOf(html: string): Course[] {
  const $ = cheerio.load(html), out: Course[] = []; let open = false;
  for (const tr of $("tr").toArray()) {
    const c = $(tr).find("td,th").toArray().map((x) => clean($(x).text())); if (c.length < 3) { const h = c.join(" "); if (/programmes?\b/i.test(h)) open = /^open/i.test(h); else if (/^[A-Z][a-z]+ 20\d\d$/.test(h.trim())) open = false; continue; }
    const d = c[0].match(/^(\d{1,2})-(\d{1,2})-(20\d\d)/), n = c[1]?.match(/^(\d+)\s*(day|week|month)/i); if (!open || !d || !n || /cancel|postpon/i.test(c[0])) continue;
    out.push({ start: `${d[3]}-${pad(d[2])}-${pad(d[1])}`, days: Number(n[1]) * (/^d/i.test(n[2]) ? 1 : /^w/i.test(n[2]) ? 7 : 30), name: nameOf(c[2]), prof: clean((c[3] ?? "").replace(/^Prof\.?\s*/i, "")), dept: c[4] ?? "", url: $(tr).find('a[href*="courseDetails"]').attr("href") ?? "" });
  } return out;
}
const DESIGN = /\bproduct design\b|\bprototyp/i, WORK = /\b(entrepreneurs?|corporates?|professionals?|managers?)\b/i, NOT_YOU = /\b(executive|leadership|leaders|faculty|cmos|officers?|chief|2nd orbit)\b/i;
/** Courses of two weeks or less in your subjects. The calendar gives no fee and no rule on who may join, and the card says so. */
export function toCourse(c: Course, now: Date): Learn | null {
  const from = `${c.start}T09:00:00+05:30`, whole = subjectOf(c.name), sub = (whole && subjectOf(c.name.replace(/\s+for\s+.*$/i, ""))) ?? whole ?? (DESIGN.test(c.name) ? { name: "Entrepreneurship in digital technologies", sem: 7 } : null); if (!sub || !c.url || c.days > 14 || NOT_YOU.test(c.name) || +new Date(from) < +now || daysTo(from, now) > AHEAD) return null;
  const last = new Date(+new Date(noon(c.start)) + (c.days - 1) * 864e5), url = new URL(c.url, "https://portal.iitb.ac.in/").href;
  return { id: `cep-${new URL(url).searchParams.get("c_id") ?? c.start}`, name: c.name, inst: "iitb", when: `${c.days > 1 ? daysSpan(noon(c.start), last) : f.date(noon(c.start))}, IIT Bombay`, status: "Confirmed", fit: "check", fitNote: `It fits ${sub.name}, a Semester ${sub.sem} subject in your degree. ${WORK.test(c.name) ? "Its name says it's for founders and people at work, so ask first if a student may join." : "The calendar doesn't say who can join, so ask first."}`, deadline: `Not stated. It starts on ${f.date(noon(c.start))}`, closes: from, cost: "Not in the calendar. See the course page", gives: `${c.days} day${c.days > 1 ? "s" : ""} with ${c.prof ? `Prof. ${c.prof.replace(/([a-z])\.([A-Z])/g, "$1. $2")}` : "an IIT Bombay professor"}${c.dept && c.dept !== "Other" ? `, ${c.dept.replace(/\s*\(DSSE\)$/, "")}` : ""}`, need: "Not stated", url, action: "Open the course page", sources: [{ name: "IIT Bombay's course calendar", url: COURSES(Number(c.start.slice(0, 4))), kind: "official", checked: now.toISOString() }] };
}
export const iitb: Site = { id: "iitb-lists", async read({ now }) {
  const events = new Map<string, Event>(), learn = new Map<string, Learn>(); let read = 0, why: string | undefined; const years = [...new Set([now, new Date(+now + AHEAD * 864e5)].map((d) => Number(dayKey(d).slice(0, 4))))];
  /** These two pages are empty until a browser draws them. */ for (const u of TALKS) { const p = await render(u, { settle: 6000 }); if (!p.ok) { why ??= p.why; continue; } read++; for (const t of talksOf(p.body, u)) { if (t.day < dayKey(now) || daysTo(`${t.day}T12:00:00+05:30`, now) > AHEAD) continue; const e = toTalk(t, now); if (e) events.set(`${t.day} ${e.title}`, e); } }
  let calendar = false; for (const y of years) { const p = await get(COURSES(y), { gap: 1200, ms: 25000 }); if (!p.ok) { why ??= p.why; continue; } read++; calendar = true; for (const c of coursesOf(p.body)) { const x = toCourse(c, now); if (x) learn.set(x.id, x); } }
  return { events: [...events.values()], ...(calendar ? { learn: [...learn.values()] } : {}), note: `${events.size} talks and ${learn.size} short courses`, blocked: read ? undefined : why };
} };
