// Dates and times, always in India time.
export const TZ = "Asia/Kolkata";
const DAY = 864e5;
const cache = new Map<string, Intl.DateTimeFormat>();
const part = (d: string | number | Date, o: Intl.DateTimeFormatOptions) => {
  const k = JSON.stringify(o); let f = cache.get(k); if (!f) cache.set(k, (f = new Intl.DateTimeFormat("en-IN", { timeZone: TZ, ...o })));
  return f.format(new Date(d));
};
const iso = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });

export type When = string | number | Date;
export const dayKey = (d: When) => iso.format(new Date(d));                       // 2026-12-23
export const noon = (key: string) => `${key}T12:00:00+05:30`;
export const addDays = (key: string, n: number) => dayKey(+new Date(noon(key)) + n * DAY);
export const daysTo = (d: When, from: When = new Date()) => Math.round((+new Date(noon(dayKey(d))) - +new Date(noon(dayKey(from)))) / DAY);
export const t24 = (d: When) => part(d, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
export const hourOf = (d: When) => Number(t24(d).slice(0, 2));

export const f = {
  time: (d: When) => part(d, { hour: "numeric", minute: "2-digit", hour12: true }).replace(/\s?([ap])\.?m\.?/i, (_, x: string) => ` ${x.toUpperCase()}M`),
  day: (d: When) => part(d, { day: "numeric" }), mon: (d: When) => part(d, { month: "short" }).slice(0, 3), month: (d: When) => part(d, { month: "long" }), year: (d: When) => part(d, { year: "numeric" }),
  wd: (d: When) => part(d, { weekday: "short" }), weekday: (d: When) => part(d, { weekday: "long" }),
  date: (d: When) => `${f.wd(d)} ${f.day(d)} ${f.mon(d)}`,
  long: (d: When) => `${f.weekday(d)}, ${f.day(d)} ${f.month(d)}`,
};
export const MARATHI_DAY: Record<string, string> = { Sunday: "रविवार", Monday: "सोमवार", Tuesday: "मंगळवार", Wednesday: "बुधवार", Thursday: "गुरुवार", Friday: "शुक्रवार", Saturday: "शनिवार" };

/** "13 to 16 Jan", "23 and 24 Jan", "30 Dec to 2 Jan". */
/** 11:59 PM usually means the page gave a day and no time, so EVO names only the day. */
export const dayOnly = (d: When) => f.time(d) === "11:59 PM";
export const daysSpan = (a: When, b: When) => `${f.day(a)}${f.mon(a) === f.mon(b) ? "" : ` ${f.mon(a)}`} ${daysTo(b, a) === 1 ? "and" : "to"} ${f.day(b)} ${f.mon(b)}`;
/** "Tonight", "Tomorrow", "Saturday" for the next six days, then "Sun 10 Jan". Dates most of a year away show the year. */
export function dayName(d: When, from: When = new Date()) {
  const n = daysTo(d, from);
  return n === 0 ? (hourOf(d) >= 17 ? "Tonight" : "Today") : n === 1 ? "Tomorrow" : n > 1 && n < 7 ? f.weekday(d) : n > 240 ? `${f.date(d)} ${f.year(d)}` : f.date(d);
}

/** A deadline of 00:00 means midnight at the end of the day before, so it is shown that way. */
export function deadline(d: When) {
  const at = new Date(d), mid = t24(at) === "00:00", shown = mid ? new Date(+at - 60000) : at;
  return { at, shown, date: f.date(shown), long: f.long(shown), day: f.day(shown), mon: f.mon(shown), time: mid ? "midnight" : t24(at) === "12:00" ? "12 noon" : f.time(at) };
}
export function until(d: When, from: When = new Date()) {
  let s = Math.max(0, Math.floor((+new Date(d) - +new Date(from)) / 1000)); const over = +new Date(d) <= +new Date(from);
  const days = Math.floor(s / 86400); s -= days * 86400; const h = Math.floor(s / 3600); s -= h * 3600; const m = Math.floor(s / 60);
  return { d: days, h, m, s: s - m * 60, over };
}
/** A last date is often only a day. It then lasts until that day is over, and EVO shows no time for it. */
export const dayEnd = (d: string) => (d.length === 10 ? `${d}T23:59:00+05:30` : d);
export function closes(d: When, from: When = new Date()) {
  if (+new Date(d) <= +new Date(from)) return "Closed";
  const n = daysTo(deadline(d).shown, from); return n <= 0 ? "Closes today" : n === 1 ? "Closes tomorrow" : `Closes in ${n} days`;
}

// Sunrise and sunset for Mumbai, worked out from the date. Good to about two minutes.
const rad = (x: number) => (x * Math.PI) / 180;
export function sun(d: When = new Date()) {
  const lat = 19.076, lng = 72.8777, J = Date.parse(dayKey(d) + "T00:00:00Z") / DAY + 2440587.5, n = Math.round(J - 2451545 + 0.0008), Js = n - lng / 360;
  const M = (357.5291 + 0.98560028 * Js) % 360, C = 1.9148 * Math.sin(rad(M)) + 0.02 * Math.sin(rad(2 * M)) + 0.0003 * Math.sin(rad(3 * M)), L = (M + C + 282.9372) % 360;
  const Jt = 2451545 + Js + 0.0053 * Math.sin(rad(M)) - 0.0069 * Math.sin(rad(2 * L)), dec = Math.asin(Math.sin(rad(L)) * Math.sin(rad(23.4397)));
  const H = (Math.acos((Math.sin(rad(-0.833)) - Math.sin(rad(lat)) * Math.sin(dec)) / (Math.cos(rad(lat)) * Math.cos(dec))) * 180) / Math.PI;
  const at = (j: number) => new Date((j - 2440587.5) * DAY); return { rise: at(Jt - H / 360), set: at(Jt + H / 360) };
}
export type DayPart = "dawn" | "noon" | "golden" | "night";
export function partOfDay(t: When = new Date()): DayPart {
  const { rise, set } = sun(t), min = (a: When, b: When) => (+new Date(a) - +new Date(b)) / 6e4;
  if (min(t, rise) >= -45 && min(t, rise) < 75) return "dawn";
  if (min(t, rise) >= 75 && min(t, set) < -100) return "noon";
  if (min(t, set) >= -100 && min(t, set) < 25) return "golden";
  return "night";
}
/** How far the whole app looks: about four months. Later things are still read every night, and show up when their time comes. */
export const AHEAD = 125;
