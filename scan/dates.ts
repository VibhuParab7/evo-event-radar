// Finds dates and times in ordinary writing: "24th & 25th Dec", "Sat, Jan 3 at 5:30 AM", "this Sunday", "24/01/2027".
// "This Sunday" is counted from the day the post was published, never from today.
import { addDays, dayKey, daysTo, noon } from "../src/lib/time.ts";

const MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const M = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?";
const D = "(\\d{1,2})(?:\\s?(?:st|nd|rd|th))?";
const Y = "(?:,?\\s*(?:'|’)?(20\\d{2}|(?:2\\d|3[0-5])(?![\\d:.]|\\s*(?:am|pm|st|nd|rd|th|hrs|km|k\\b|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec))))?";
const WD = "(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:s|nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?)";
const NTH = "\\d{1,2}(?:\\s?(?:st|nd|rd|th))?";
const TO = "\\s*(?:(?:-|–|—|to|till|until)\\s*(?:(?:sun|mon|tue|wed|thu|fri|sat)[a-z]{0,6},?\\s+)?|(?:&|and)\\s*(?:(?:sun|mon|tue|wed|thu|fri|sat)[a-z]{0,6},?\\s+)?|,\\s*)";

export type Found = {
  start: string; end?: string; at: number; text: string;
  yearGiven: boolean; time?: string; endTime?: string;
  weekday?: string; mismatch?: boolean; relative?: boolean; usual?: boolean;
};

const month = (s: string) => MON.indexOf(s.slice(0, 3).toLowerCase()) + 1;
const pad = (n: number) => String(n).padStart(2, "0");
const real = (y: number, m: number, d: number) => { const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCMonth() === m - 1 && t.getUTCDate() === d; };
const weekdayOf = (key: string) => new Date(`${key}T12:00:00Z`).getUTCDay();

/** No year on the poster: take the first such date from two days before it was published, and prefer the year whose weekday fits. */
function yearFor(m: number, d: number, ref: string, wd?: number, text = "") {
  const y0 = Number(ref.slice(0, 4)), later = `${y0 + 2}-${pad(m)}-${pad(d)}`; if (wd != null && text.includes(String(y0 + 2)) && real(y0 + 2, m, d) && weekdayOf(later) === wd && weekdayOf(`${y0 + 1}-${pad(m)}-${pad(d)}`) !== wd) return y0 + 2;   // "Expo 2028, Tue 1 Feb"
  const can = [y0, y0 + 1].filter((y) => real(y, m, d) && daysTo(noon(`${y}-${pad(m)}-${pad(d)}`), noon(ref)) >= -2);
  if (!can.length) return y0 + 1;
  return (wd != null && can.find((y) => weekdayOf(`${y}-${pad(m)}-${pad(d)}`) === wd)) || can[0];
}
const fullYear = (s?: string) => (s ? (s.length === 2 ? 2000 + Number(s) : Number(s)) : undefined);

const CLOCK = /(\d{1,2})(?:\s*[:.]\s*(\d{2}))?\s*(a\.?m\.?|p\.?m\.?|noon|midnight|hrs?\b)|\b([01]?\d|2[0-3]):([0-5]\d)\b/gi;
export function clock(text: string) {
  const out: { t: string; at: number; end: number }[] = [];
  for (const m of text.matchAll(CLOCK)) {
    let h = Number(m[1] ?? m[4]); const min = Number(m[2] ?? m[5] ?? 0), k = (m[3] ?? "").toLowerCase().replace(/\./g, "");
    if (k === "pm" && h < 12) h += 12; if (k === "am" && h === 12) h = 0; if (k === "midnight") h = 0; if (k === "noon") h = 12;
    if (/^hr/.test(k)) { if (m[2] == null) continue; }                    // "48 hrs" is a length, "18.30 hrs" is a time
    if (h > 23 || min > 59) continue;
    out.push({ t: `${pad(h)}:${pad(min)}`, at: m.index!, end: m.index! + m[0].length });
  }
  // "6 to 9 PM" and "5:30 - 9 AM": the first number borrows the second one's AM or PM
  for (const m of text.matchAll(/\b(\d{1,2})(?:[:.](\d{2}))?\s*(?:-|–|—|to)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?m\.?|p\.?m\.?)/gi)) {
    const pm = /^p/i.test(m[5]), b = (Number(m[3]) % 12) + (pm ? 12 : 0); let a = (Number(m[1]) % 12) + (pm ? 12 : 0); if (a > b) a -= 12;
    if (a < 0 || a > 23 || Number(m[1]) > 12) continue;
    if (!out.some((o) => Math.abs(o.at - m.index!) < 2)) out.push({ t: `${pad(a)}:${m[2] ?? "00"}`, at: m.index!, end: m.index! + m[1].length });
  }
  return out.sort((a, b) => a.at - b.at);
}

export function findDates(text: string, published: string | Date = new Date()): Found[] {
  const ref = dayKey(published), s = text.replace(/\u00a0/g, " ").replace(/\b(?:ages?|aged|grades?|class(?:es)?|std\.?)\s*:?\s*\d{1,2}\s*(?:-|–|—|to)\s*\d{1,2}\b(?!\s*(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec))/gi, (m) => " ".repeat(m.length)).replace(/\b(\d{1,2})[-/. ](jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)([a-z]*)[-/. ](20\d{2})\b/gi, "$1 $2$3 $4"), found: Found[] = [], used: [number, number][] = [];
  const free = (a: number, b: number) => !used.some(([x, y]) => a < y && x < b);
  const add = (at: number, len: number, a: [number | undefined, number, number], b: [number | undefined, number, number] | null, given: boolean) => {
    if (!free(at, at + len)) return;
    const before = s.slice(Math.max(0, at - 14), at).match(new RegExp(`${WD}[\\s,.|·•–-]*$`, "i"))?.[1] ?? s.slice(at + len, at + len + 13).match(new RegExp(`^[\\s,.(|·•–-]*${WD}\\b`, "i"))?.[1];
    const wd = before ? DAYS.indexOf(before.slice(0, 3).toLowerCase()) : undefined;
    const y = a[0] ?? b?.[0] ?? yearFor(a[1], a[2], ref, wd, s);
    if (y < 2020 || y > 2035 || !real(y, a[1], a[2])) return;
    const start = `${y}-${pad(a[1])}-${pad(a[2])}`; let end: string | undefined;
    if (b) { let y2 = b[0] ?? y; if (b[1] < a[1] && y2 === y) y2 += 1; if (real(y2, b[1], b[2])) end = `${y2}-${pad(b[1])}-${pad(b[2])}`; if (end && end < start) end = undefined; }
    used.push([at, at + len]);
    found.push({ start, end: end === start ? undefined : end, at, text: s.slice(at, at + len).trim(), yearGiven: given, weekday: before, mismatch: wd != null && weekdayOf(start) !== wd ? true : undefined });
  };
  const each = (re: string, fn: (m: RegExpExecArray) => void) => { for (const m of s.matchAll(new RegExp(re, "gi"))) fn(m as RegExpExecArray); };

  each(`\\b(20\\d{2})-(\\d{2})-(\\d{2})`, (m) => add(m.index, m[0].length, [Number(m[1]), Number(m[2]), Number(m[3])], null, true));
  each(`\\b(\\d{1,2})[/.-](\\d{1,2})[/.-](20\\d{2}|\\d{2})\\b`, (m) => Number(m[2]) <= 12 && add(m.index, m[0].length, [fullYear(m[3]), Number(m[2]), Number(m[1])], null, true));
  // "26 Dec, 1 Jan, 2 Jan" is a list of days, not one long event. "31 Dec and 1 Jan" are next to each other, so they make one.
  const range = (t: string) => /[-–—]|\b(?:to|till|until)\b/i.test(t), next = (m1: number, d1: number, m2: number, d2: number) => Date.UTC(m2 < m1 ? 2028 : 2027, m2 - 1, d2) - Date.UTC(2027, m1 - 1, d1) === 864e5;
  each(`\\b${D}\\s+(?:of\\s+)?${M}${Y}${TO}${D}\\s+(?:of\\s+)?${M}${Y}`, (m) => (range(m[0]) || next(month(m[2]), Number(m[1]), month(m[5]), Number(m[4]))) && add(m.index, m[0].length, [fullYear(m[3]), month(m[2]), Number(m[1])], [fullYear(m[6]), month(m[5]), Number(m[4])], !!(m[3] || m[6])));
  each(`\\b${M}\\s+${D}${Y}${TO}${M}\\s+${D}${Y}`, (m) => (range(m[0]) || next(month(m[1]), Number(m[2]), month(m[4]), Number(m[5]))) && add(m.index, m[0].length, [fullYear(m[3]), month(m[1]), Number(m[2])], [fullYear(m[6]), month(m[4]), Number(m[5])], !!(m[3] || m[6])));
  // "11th – 13th, 18th – 20th & 23rd – 27th December": three stretches, not one long one. The last day decides the year for all of them.
  each(`\\b(?:${NTH}\\s*[-–—]\\s*${NTH}\\s*(?:,|\\||&|\\+|and\\b)\\s*)+${NTH}\\s*[-–—]\\s*${NTH}\\s+(?:of\\s+)?${M}${Y}`, (m) => {
    const parts = [...m[0].matchAll(new RegExp(`(${NTH})\\s*[-–—]\\s*(${NTH})`, "gi"))].map((x) => ({ a: parseInt(x[1]), b: parseInt(x[2]), at: x.index, n: x[0].length })), mo = month(m[1]), y = fullYear(m[2]) ?? yearFor(mo, parts.at(-1)!.b, ref, undefined, s);
    if (parts.every((x, i) => x.b >= x.a && (!i || x.a > parts[i - 1].b))) for (const x of parts) add(m.index + x.at, x.n, [y, mo, x.a], [y, mo, x.b], !!m[2]);
  });
  each(`\\b${D}(?:${TO}${NTH}){0,6}?${TO}${D}\\s+(?:of\\s+)?${M}${Y}`, (m) => {
    const nums = [...m[0].slice(0, m[0].lastIndexOf(m[3])).matchAll(/(\d{1,2})(?:\s?(?:st|nd|rd|th))?/gi)].map((x) => ({ d: Number(x[1]), at: x.index, n: x[0].length })); if (range(m[0]) || nums.every((x, i) => !i || x.d === nums[i - 1].d + 1)) return void add(m.index, m[0].length, [fullYear(m[4]), month(m[3]), Number(m[1])], [fullYear(m[4]), month(m[3]), Number(m[2])], !!m[4]);   // "13th,14th,15th,16th Jan 2027"
    for (const x of nums) add(m.index + x.at, x.n, [fullYear(m[4]), month(m[3]), x.d], null, !!m[4]);                       // "7, 14 and 21 Jan": three evenings
  });
  each(`\\b${M}\\s+${D}(?:${TO}${NTH}(?!\\d|\\s*(?:am|pm|:))){0,6}?${TO}${D}(?!\\d|\\s*(?:am|pm|:))(?!${TO}${NTH}(?!\\d|\\s*(?:am|pm|:)))${Y}`, (m) => add(m.index, m[0].length, [fullYear(m[4]), month(m[1]), Number(m[2])], [fullYear(m[4]), month(m[1]), Number(m[3])], !!m[4]));
  each(`\\b${D}\\s*(?:of\\s+)?${M}${Y}(?![a-z])`, (m) => add(m.index, m[0].length, [fullYear(m[3]), month(m[2]), Number(m[1])], null, !!m[3]));
  each(`\\b${M}\\s+${D}(?!\\d|\\s*(?:am|pm|:\\d))${Y}`, (m) => add(m.index, m[0].length, [fullYear(m[3]), month(m[1]), Number(m[2])], null, !!m[3]));

  const rel = (m: RegExpExecArray, key: string, usual = false) => { if (!free(m.index, m.index + m[0].length)) return; used.push([m.index, m.index + m[0].length]); found.push({ start: key, at: m.index, text: m[0], yearGiven: true, relative: true, usual: usual || undefined }); };
  const nextDay = (wd: number, min = 0) => { let n = (wd - weekdayOf(ref) + 7) % 7; while (n < min) n += 7; return addDays(ref, n); };
  each(`\\b(?:every|each|all)\\s+${WD}s?\\b`, (m) => rel(m, nextDay(DAYS.indexOf(m[1].slice(0, 3).toLowerCase())), true));
  each(`\\b(sundays|mondays|tuesdays|wednesdays|thursdays|fridays|saturdays)\\b`, (m) => rel(m, nextDay(DAYS.indexOf(m[1].slice(0, 3).toLowerCase())), true));
  each(`\\bnext\\s+${WD}\\b`, (m) => { const wd = DAYS.indexOf(m[1].slice(0, 3).toLowerCase()), n = (wd - weekdayOf(ref) + 7) % 7 || 7; rel(m, addDays(ref, n < 7 && wd > weekdayOf(ref) && weekdayOf(ref) !== 0 ? n + 7 : n)); });
  each(`\\b(?:this|coming|this coming)\\s+${WD}\\b`, (m) => rel(m, nextDay(DAYS.indexOf(m[1].slice(0, 3).toLowerCase()))));
  each(`\\b(today|tonight|tomorrow|day after tomorrow)\\b`, (m) => rel(m, addDays(ref, { today: 0, tonight: 0, tomorrow: 1, "day after tomorrow": 2 }[m[1].toLowerCase()]!)));
  each(`\\bthis\\s+weekend\\b`, (m) => rel(m, weekdayOf(ref) === 0 ? ref : nextDay(6)));

  // The nearest clock time after each date, but before the next date
  found.sort((a, b) => a.at - b.at); const times = clock(s);
  found.forEach((x, i) => {
    const stop = Math.min(found[i + 1]?.at ?? Infinity, x.at + x.text.length + 90), after = times.filter((t) => t.at >= x.at + x.text.length - 1 && t.at < stop);
    const pick = after[0] ?? times.filter((t) => t.end <= x.at && x.at - t.end < 34 && !found.some((o) => o !== x && o.at < x.at && o.at > t.at)).at(-1);
    if (!pick) return; x.time = pick.t; const next = after[1];
    if (next && /^\s*(?:-|–|—|to|till|until|onwards?)?\s*$/i.test(s.slice(pick.end, next.at).replace(/\b(am|pm)\b/gi, "")) && next.at - pick.end < 12) x.endTime = next.t;
  });
  // "Fri, 08/01/2027 - 17:15 to Fri, 08/01/2027 - 19:00" is one evening, and with a later second date it's one longer event.
  found.forEach((x, i) => { const n = found[i + 1]; if (!n || x.end || x.relative || n.relative || !x.time || !n.time || n.start < x.start || (n.start === x.start && n.time <= x.time) || daysTo(noon(n.start), noon(x.start)) > 12) return; if (!new RegExp(`^(?:to|till|until|-|–|—)[\\s,.]*(?:${WD})?[\\s,.]*$`, "i").test(s.slice(x.at + x.text.length, n.at).replace(/\b\d{1,2}(?:[:.]\d{2})?\s*(?:[ap]\.?m\.?)?(?![\d/])/gi, "").replace(/^[\s,.|@–—-]+/, ""))) return; x.endTime = n.time; if (n.start !== x.start) x.end = n.start; });
  // "January 8 & January 15, 2027, 8 PM": the year and the time at the end belong to every day in the list.
  for (let i = found.length - 2; i >= 0; i--) {
    const x = found[i], n = found[i + 1]; if (x.relative || n.relative || !!x.end !== !!n.end || !/^[ \t,&/|]*(?:and)?[ \t,&]*(?:(?:sun|mon|tue|wed|thu|fri|sat)[a-z]{0,6}[ \t,]*)?$/i.test(s.slice(x.at + x.text.length, n.at))) continue;
    if (!x.time && n.time) { x.time = n.time; x.endTime = n.endTime; } if (!x.yearGiven && n.yearGiven) { x.start = `${Number(n.start.slice(0, 4)) - (x.start.slice(5) > n.start.slice(5) ? 1 : 0)}${x.start.slice(4)}`; x.yearGiven = true; }
  }
  return found;
}

export const toIso = (key: string, time?: string) => `${key}T${time ?? "00:00"}:00+05:30`;

/** Dates that belong to something else: "registration closes 31 Dec", "early bird till 2 Jan", "sale starts 14 Dec". */
const OTHER = /\b(clos(?:e|es|ing)|deadline|last (?:date|day)|register (?:by|before)|registrations? (?:till|until|open|start|end)\w*|early ?bird|till|until|before|pre-?sale|sale (?:starts|opens|live)|general sale|offer (?:ends|valid)|valid (?:till|until)|published|posted|updated|copyright|©|since|launched)\b[^.\n]{0,26}$/i;
const LASTDAY = /\b(?:last|final|closing|due) (?:date|day)\b[^.\n]{0,60}$/i;
export const isDeadline = (text: string, x: Found) => OTHER.test(text.slice(Math.max(0, x.at - 46), x.at)) || LASTDAY.test(text.slice(Math.max(0, x.at - 84), x.at));
/** "IRISD'26 on 7th March", read in December 2026, was last March. A name that only carries an older year gives no date to a day without one. */
export function lastYears(name: string, d: Found) { if (d.yearGiven) return false; const y = Number(d.start.slice(0, 4)), said = [...name.matchAll(/(?:\b20|['’])(\d\d)(?!\d)/g)].map((m) => 2000 + Number(m[1])).filter((v) => v > 2009 && v < 2040); return said.length > 0 && Math.max(...said) < y; }
/** A page nobody has touched for years: its newest copyright year is old and it never mentions this year or the next. A "30 January" on it was some other January. */
export function stale(text: string, now: string | Date = new Date()) { const y = Number(dayKey(now).slice(0, 4)); if (new RegExp(`\\b(?:${y}|${y + 1})\\b`).test(text)) return false; const c = [...text.matchAll(/(?:©|\(c\)|copyright)[^\n]{0,40}?\b(20\d\d)(?:\s*[-–]\s*(20\d\d))?/gi)].map((m) => Number(m[2] ?? m[1])); return c.length > 0 && Math.max(...c) <= y - 2; }
export function closing(text: string, published?: string | Date): string | null {
  for (const m of text.matchAll(/\b(?:registrations?|entries|bookings?|sales?|applications?|tickets?)\s+(?:will\s+)?(?:be\s+)?(?:clos(?:e|es|ing)|ends?|till|until|open (?:till|until))\b[^\n]{0,46}|\b(?:last date|deadline|register by|apply by|rsvp by)\b[^\n]{0,46}/gi)) { const d = findDates(m[0], published).find((x) => !x.usual); if (d) return `${d.start}T${d.time ?? "23:59"}:00+05:30`; }
  return null;
}

/** The best date for an event: ahead of today, with a stated year or a matching weekday first. */
export function pickDate(text: string, published?: string | Date, today: string | Date = new Date()): Found | null {
  const list = findDates(text, published ?? today).filter((x) => !x.usual && !isDeadline(text, x) && daysTo(noon(x.end ?? x.start), today) >= 0);
  return list.sort((a, b) => rank(b) - rank(a) || a.at - b.at)[0] ?? null;
}
const rank = (x: Found) => (x.time ? 2 : 0) + (x.yearGiven ? 1 : 0) + (x.weekday && !x.mismatch ? 1 : 0) - (x.mismatch ? 3 : 0);

/** The page says the event moved. Returns the new date only when it's written after words such as "rescheduled to". */
export function movedTo(text: string, published?: string | Date): Found | null {
  for (const m of text.matchAll(/\b(?:rescheduled|postponed|moved|shifted|new date|preponed|now (?:happening|on))\b[^.!?\n]{0,80}/gi)) {
    const after = Math.max(0, m[0].search(/\bto\b|:|\bis\b|\bon\b/i)), x = findDates(m[0], published).filter((d) => d.at >= after).at(-1);
    if (x) return x;
  }
  return null;
}
