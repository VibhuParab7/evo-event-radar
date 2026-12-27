// Colleges print their fest dates in a yearly calendar, often months before any poster. This reads those calendars, PDFs included.
// Some colleges upload a photo of the page. Those can't be read as text, so EVO notes when a new one appears; last read by eye on 25 December 2026.
import { readFileSync } from "node:fs"; import type { Look, Event, Point } from "../../src/lib/types.ts"; import type { College } from "../../src/lib/choices.ts"; import { dayKey } from "../../src/lib/time.ts";
import type { Site } from "../site.ts"; import { build } from "../build.ts"; import { findDates, toIso } from "../dates.ts"; import { get } from "../net.ts"; import { anchors, lines } from "../text.ts"; import { READER } from "../revisit.ts";
/** Pictures already read by eye, so they aren't asked about again. */
const READ = /nmcollege\.in\/images\/Academic%20calendar%202026-27|EVEN-Semester_24-12-2026_Scan|Even%20Sem%20-%202026-27|Calender-2026-27_UG_PG_PhD/i;
const BOOKS: [college: string, page: string, link: RegExp][] = [
  ["kc", "https://kccollege.edu.in/academic-calendar/", /academic.?calendar/i], ["xaviers", "https://xaviers.edu/", /academic.?calendar|college calendar/i], ["iimm", "https://iimmumbai.ac.in/ug-important-dates", /academic_calendar-20\d\d/i], ["jaihind", "https://www.jaihindcollege.com/academic-calendar/", /academic.?calendar/i], ["wilson", "https://wilsoncollege.edu/", /academic calendar/i],
  ["nm", "https://nmcollege.in/academic-calendar", /calend[ae]r/i], ["spit", "https://www.spit.ac.in/academic-calendar/", /academic.?calendar.*even/i], ["djsce", "https://www.djsce.ac.in/", /academic calendar - even/i], ["vjti", "https://vjti.ac.in/academic-calendar/", /academic.?calend[ae]r/i], ["hr", "https://www.hrcollege.edu/academic-calendars/", /academic.?calendar|calendar-/i],
];
const colleges = JSON.parse(readFileSync(new URL("../../data/hand/colleges.json", import.meta.url), "utf8")) as (College & { at?: Point })[];
const FEST = /\b(fest|festival|fiesta|fiestron|summit|conclave|hackathon|symposium|utsav|carnival|marathon|tedx\w*|mela|jan ?fest|blitzkrieg|malhar|umang|oculus|trinity|avartan)\b/i, NOT = /\b(ganapati|ganesh\w*|holi|diwali|christmas|holidays?|vacation|breaks?|exam\w*|re-?exam\w*|meeting|workshop for (?:staff|faculty)|convocation|orientation|\bfdp\b)\b/i;
const MONTH = /^(?:\|?\s*)(january|february|march|april|may|june|july|august|september|october|november|december)\s+(20\d\d)$/i;
const WORDS: [RegExp, string][] = [[/jan ?fest/i, "Indian classical music by the college's Indian Music Group. Its handbook calls it a two-day festival"], [/republic day/i, "A marathon listed for Republic Day"]];
/** One entry for each fest line: its own name, what it is, and its days. */
export function fromCalendar(rows: string[], now: Date) {
  const out: { name: string; what: string; start: string; end?: string }[] = [], today = dayKey(now);
  rows.forEach((raw, i) => {
    const row = raw.replace(/\b(\d{1,2})-(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*-(\d{2})\b/gi, "$1 $2 20$3"); if (MONTH.test(row) || !FEST.test(row) || NOT.test(row)) return;
    const d = findDates(row, now).find((x) => x.yearGiven); if (!d || (d.end ?? d.start) < today) return;
    // A long name often runs into the next row, which then has no date of its own.
    const next = rows[i + 1] ?? "", tail = next && !/\d/.test(next) && !next.includes("|") && next.length < 60 && !MONTH.test(next) && !FEST.test(next) && (/\b(of|and|&|the|for|by|-)$/i.test(row) || (next.split(/\s+/).length <= 3 && /^\d/.test(rows[i + 2] ?? "1"))) ? ` ${next}` : "";
    const cell = `${row}${tail}`.split("|").map((c) => c.trim()).filter((c) => FEST.test(c)).pop() ?? row, text = cell.replace(/^\(?\d{1,2}[.)]?\s+(?=[A-Z])/, "").replace(/\b\d{1,2}(?:st|nd|rd|th)?\s*(?:[–—-]|to|and|&)?\s*(?:\d{1,2}(?:st|nd|rd|th)?)?\s*(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\s+20\d\d\b/gi, "").replace(/\b(mon|tues|wednes|thurs|fri|satur|sun)day\b/gi, "").replace(/^[\s,:–—-]+|[\s,:–—-]+$/g, "");
    const [name, ...rest] = text.split(/\s*[–—-]\s+|\s+[–—-]\s*|\s*[:(]\s*/).filter(Boolean); if (!name || name.length < 3) return;
    const joined = name.length < 5 && rest[0] ? `${name} ${rest.shift()}` : name; out.push({ name: joined.replace(/\s*20\d\d(?:[–-]\d{2})?\s*$/, ""), what: rest.join(", ").replace(/\)$/, "").replace(/\s+/g, " ").trim(), start: d.start, end: d.end });
  });
  return out.filter((x, i, a) => a.findIndex((y) => y.name === x.name && y.start === x.start) === i);
}
export const calendars: Site = { id: "college-calendars", async read({ now, mem, log }) {
  const y = Number(dayKey(now).slice(0, 4)) - (Number(dayKey(now).slice(5, 7)) < 6 ? 1 : 0), year = new RegExp(`${y}\\s*[-–_ ]+\\s*(?:${y + 1}|${String(y + 1).slice(2)})\\b|\\b${String(y).slice(2)}\\s*[-–]\\s*${String(y + 1).slice(2)}\\b|calendar-${y}\\b`), events: Event[] = [], look: Look[] = [], notes: string[] = []; let opened = 0;
  await Promise.all(BOOKS.map(async ([id, page, link]) => {
    const c = colleges.find((x) => x.id === id); if (!c) return; const p = await get(page, { gap: 1200, ms: 40000 }); if (!p.ok) { notes.push(`${id} ${p.why}`); return; } opened++;
    const named = (u: string) => { try { return decodeURIComponent(u); } catch { return u; } }, shown = [...p.body.replace(/\\\//g, "/").matchAll(/https?:\/\/[^"'\s<>\\]+?\.pdf/gi)].map((m) => ({ url: m[0], text: "" })); // some pages show the PDF in a frame, with no link
    const files = [...new Map([...shown, ...anchors(p.body, p.url)].filter((a) => /\.pdf/i.test(a.url)).map((a) => ({ url: a.url, t: `${a.text} ${named(a.url)}` })).filter((a) => link.test(a.t) && year.test(a.t) && !/exam|holiday|diploma|odd|first|sem ii\b|_ii\b/i.test(a.t)).map((a) => [a.url, a])).values()].slice(0, 2);
    for (const f of files) {
      const q = await get(f.url, { gap: 1200, ms: 40000 }); if (!q.ok) { notes.push(`${id} ${q.why}`); continue; } const rows = lines(q.body);
      if (rows.length < 8) { if (READ.test(f.url)) continue; const k = `scanned:${f.url}`, since = (mem.kept[k]?.v as string | null) ?? now.toISOString(); mem.kept[k] = { hash: READER, v: since, at: now.toISOString() }; if (+now - +new Date(since) < 60 * 864e5) look.push({ title: `${c.name} put up a new calendar`, url: f.url, since }); continue; }
      for (const x of fromCalendar(rows, now)) { const e = build({ title: /republic day/i.test(x.name) ? `${c.name} Republic Day marathon` : `${x.name}, ${c.name}`, start: toIso(x.start), end: x.end ? toIso(x.end, "23:59") : null, timeUnknown: true, url: page, source: { name: `${c.name} calendar`, kind: "official" }, venue: c.name, address: c.area, at: c.at ?? null, line: WORDS.find(([re]) => re.test(x.name))?.[1] ?? (x.what.length > 8 ? x.what[0].toUpperCase() + x.what.slice(1) : "A fest in the college's own calendar"), text: `${x.name}. ${x.what}`, organiser: { name: c.name, url: c.site }, price: { min: null }, hint: /marathon/i.test(x.name) ? "run" : "campus", tags: ["campus"], inst: id, action: "Open the college page", confidence: .85, dateStatus: "Confirmed", know: ["The date is from the college's yearly calendar, which can change. Check closer to the day.", "The calendar doesn't say if students from other colleges can enter."] }, now); if (e) events.push(e); }
    }
  }));
  if (look.length) log(`New college calendars that are pictures: ${look.map((x) => x.url).join("; ")}`);
  return { events, look, note: `${opened} of ${BOOKS.length} calendars opened${notes.length ? `. ${notes.join("; ")}` : ""}`, blocked: opened ? undefined : notes[0] };
} };
