// A small calendar (ICS) reader: folded lines, escaped text, time zones and Meetup's fields.
export type Ics = { uid?: string; title: string; start: string; end?: string; url?: string; location?: string; description?: string; status?: string; geo?: [number, number]; allDay?: boolean };
const un = (s: string) => s.replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1");
const when = (v: string, p: string) => { const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/); if (!m) return ""; const d = `${m[1]}-${m[2]}-${m[3]}`; return !m[4] ? `${d}T00:00:00+05:30` : `${d}T${m[4]}:${m[5]}:00${m[7] ? "Z" : /TZID=(?!Asia\/(?:Kolkata|Calcutta))/.test(p) ? "Z" : "+05:30"}`; };
export function ics(text: string): Ics[] {
  const out: Ics[] = []; let e: Partial<Ics> | null = null;
  for (const l of text.replace(/\r?\n[ \t]/g, "").split(/\r?\n/)) {
    if (l === "BEGIN:VEVENT") { e = {}; continue; } if (l === "END:VEVENT") { if (e?.title && e.start) out.push(e as Ics); e = null; continue; } if (!e) continue;
    const i = l.indexOf(":"), head = l.slice(0, i), v = l.slice(i + 1), k = head.split(";")[0].toUpperCase();
    if (k === "SUMMARY") e.title = un(v); else if (k === "DTSTART") { e.start = when(v, head); e.allDay = v.length === 8; } else if (k === "DTEND") e.end = when(v, head); else if (k === "URL") e.url = v; else if (k === "LOCATION") e.location = un(v); else if (k === "DESCRIPTION") e.description = un(v); else if (k === "STATUS") e.status = v; else if (k === "UID") e.uid = v; else if (k === "GEO") { const [a, b] = v.split(";").map(Number); if (a && b) e.geo = [a, b]; }
  }
  return out;
}
