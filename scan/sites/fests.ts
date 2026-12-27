// Watches the official site of every IIT and IIM fest, and of the big Mumbai college fests.
// It only changes a date when the site itself shows this edition's dates. An estimate stays "Expected" until then.
import type { Fest } from "../../src/lib/types.ts"; import { dayKey, daysTo, f, noon } from "../../src/lib/time.ts"; import type { Site } from "../site.ts"; import { get } from "../net.ts"; import { render } from "../render.ts"; import { news } from "../search.ts"; import { takenOver } from "../../src/lib/unsafe.ts"; import { findDates, isDeadline } from "../dates.ts"; import { instagrams, lines } from "../text.ts"; import FESTS from "../../data/hand/fests.json" with { type: "json" }; import COLLEGE from "../../data/hand/college-fests.json" with { type: "json" }; import INSTITUTES from "../../data/hand/institutes.json" with { type: "json" }; import PLACES from "../../data/hand/colleges.json" with { type: "json" };
const INST = { ...Object.fromEntries(PLACES.map((c) => [c.id, c])), ...INSTITUTES } as unknown as Record<string, { name: string }>;
const JS = /shaastra|saarang|techfest|techkriti|cognizance|advitiya|nirvana|prometeo|ktj|esummit|becon|elannvision|unmaad|moodi/i;
export const span = (a: string, b?: string | null) => (b && b !== a ? `${f.day(noon(a))}${a.slice(0, 7) === b.slice(0, 7) ? "" : ` ${f.month(noon(a))}`} to ${f.day(noon(b))} ${f.month(noon(b))}` : `${f.day(noon(a))} ${f.month(noon(a))}`);
export function festDates(L: string[], name: string, near: string | null, now: Date) {
  const text = L.join("\n"), all = findDates(text, now).filter((d) => !d.relative && !d.mismatch && !isDeadline(text, d) && daysTo(noon(d.start), now) >= 0 && daysTo(noon(d.start), now) < 330); const word = name.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3)[0] ?? name.toLowerCase();
  // Without a year it could be last year's notice, so the year or a matching weekday has to be written close by.
  const sure = (d: (typeof all)[number]) => { if (d.yearGiven) return true; const y = Number(d.start.slice(0, 4)), near = text.slice(Math.max(0, d.at - 160), d.at + 120); return (!!d.weekday && !d.mismatch) || (new RegExp(`\\b(?:${y}|'${y % 100})\\b`).test(near) && !new RegExp(`${y - 2}\\s*[-–/]\\s*(?:20)?${(y - 1) % 100}\\b`).test(near)); };
  return all.filter(sure).map((d) => { const about = text.slice(Math.max(0, d.at - 160), d.at + 120).toLowerCase(), days = d.end ? daysTo(noon(d.end), noon(d.start)) + 1 : 1; return { d, pts: (d.end && days >= 2 && days <= 6 ? 4 : 0) + (about.includes(word) ? 2 : 0) + (d.yearGiven ? 1 : 0) + (near && Math.abs(daysTo(noon(d.start), noon(near))) <= 4 ? 2 : 0) + (d.at < 1500 ? 1 : 0) }; }).filter((x) => x.pts >= 6).sort((a, b) => b.pts - a.pts).map((x) => x.d).reduce<(typeof all)[number] | null>((best, d) => (!best ? d : d.yearGiven && d.end && d.start <= best.start && d.end >= (best.end ?? best.start) && !/stay|accommodat|check.?in|hostel|refund|early bird/i.test(text.slice(Math.max(0, d.at - 80), d.at + 80)) ? d : best), null); // the whole fest, not only its concert nights
}
/** shut: its own site refuses programs, so EVO links to it but never opens it. */
type Known = Fest & { also?: string[]; shut?: boolean };
/** A fest's own site is read from its front page. On an institute's site the exact page matters. */
const front = (u: string) => (/\.(?:ac|edu)\.in$/.test(new URL(u).hostname) ? u : new URL("/", u).href);
const places = (x: Known) => (x.shut ? [] : [...new Set([...(x.url && !/unstop\.com|instagram/.test(x.url) ? [front(x.url)] : []), ...(x.also ?? [])])]);
/** Own site, then the same page as a browser draws it, then any other address on file. Stops at the first page that shows this edition's dates. */
async function look(x: Known, now: Date) {
  const why: string[] = []; let page: { url: string; body: string } | null = null, lost: string | undefined;
  for (const u of places(x)) for (const how of JS.test(u) ? ["browser"] : ["page", "browser"]) {
    const p = how === "page" ? await get(u) : await render(u); if (!p.ok) { why.push(`${new URL(u).hostname}: ${p.why}`); if (/robots\.txt says no|answered 40[13]|blocks|ENOTFOUND|answered 404/.test(p.why ?? "")) break; continue; }
    const L = lines(p.body); if (takenOver(L.join("\n"), x.name)) { why.push(`${new URL(u).hostname}: belongs to someone else now`); if (x.url && u === front(x.url)) lost = u; break; } const d = festDates(L, x.name, x.start, now); page ??= { url: u, body: p.body }; if (d) return { page: { url: u, body: p.body }, d, why }; if (L.join("").length > 900) break;                 // a real page with no dates needs no second look
  }
  return { page, d: null, why, lost };
}
/** What the papers say, for fests whose own site is silent. This can only ever make a date "Reported". */
async function heard(x: Known, inst: string, now: Date) {
  const word = x.name.toLowerCase(), r = await news(`"${x.name}" ${inst} ${now.getMonth() > 6 ? now.getFullYear() + 1 : now.getFullYear()}`).catch(() => []);
  for (const h of r) { const t = `${h.title}. ${h.text}`; if (!t.toLowerCase().includes(word) || !t.toLowerCase().includes(inst.toLowerCase().replace(/^the /, ""))) continue; const d = findDates(t, h.at ? new Date(h.at) : now).find((q) => q.yearGiven && !q.mismatch && !isDeadline(t, q) && daysTo(noon(q.start), now) >= 0 && daysTo(noon(q.start), now) < 330 && (!x.start || Math.abs(daysTo(noon(q.start), noon(x.start))) <= 75)); if (d) return { d, url: h.url, by: h.by ?? new URL(h.url).hostname }; }
  return null;
}
export const fests: Site = { id: "fest-sites", async read({ now, log, kind }) {
  const out: Partial<Fest>[] = [], handles: { handle: string; from: string }[] = []; let ok = 0; const all = [...(FESTS as unknown as Known[]), ...(COLLEGE as unknown as Known[])].filter((x) => places(x).length || x.status === "Expected"), seen = new Set<string>();
  await Promise.all(all.map(async (x) => {
    const { page, d, why, lost } = await look(x, now);
    if (lost) { out.push({ id: x.id, url: undefined, lastChecked: now.toISOString(), changes: [{ at: now.toISOString(), what: "Its old website now belongs to someone else, so EVO stopped linking to it." }] }); log(`fest ${x.name}: ${why.join("; ")}. EVO stopped linking to it`); return; }
    if (page) { ok++; if (!seen.has(page.url)) { seen.add(page.url); if (!/\.ac\.in$/.test(new URL(page.url).hostname)) for (const h of instagrams(page.body).slice(0, 3)) handles.push({ handle: h, from: page.url }); } } else if (why.length) log(`fest ${x.name}: ${why.join("; ")}`);
    if (!d) { const turn = kind === "full" && x.status === "Expected" && (x.id.length + Number(dayKey(now).slice(-2))) % 3 === 0, said = turn ? await heard(x, INST[x.inst]?.name ?? "", now) : null;
      if (said) out.push({ id: x.id, start: said.d.start, end: said.d.end ?? null, when: span(said.d.start, said.d.end), status: "Reported", lastChecked: now.toISOString(), sources: [{ name: said.by, url: said.url, kind: "listing", checked: now.toISOString() }], changes: [{ at: now.toISOString(), what: `${said.by} says ${span(said.d.start, said.d.end)}. The fest itself hasn't confirmed it.` }] }); else if (page) out.push({ id: x.id, lastChecked: now.toISOString() }); return; }
    const start = d.start, end = d.end ?? null, moved = x.status !== "Expected" && x.start && (start !== x.start || (end && end !== x.end)); if (!d.yearGiven && moved) { out.push({ id: x.id, lastChecked: now.toISOString() }); return; }
    if (moved && Math.abs(daysTo(noon(start), noon(x.start!))) > 45) { log(`fest ${x.name}: ignored a far date ${start}`); return; }
    out.push({ id: x.id, start, end: end ?? x.end, when: span(start, end), status: "Confirmed", lastChecked: now.toISOString(), changes: moved ? [{ at: now.toISOString(), what: `The fest site now says ${span(start, end)}. It was ${x.when}.` }] : x.status !== "Confirmed" ? [{ at: now.toISOString(), what: `Dates confirmed on the fest site: ${span(start, end)}.` }] : undefined });
  }));
  return { events: [], fests: out, handles, note: `${ok} of ${all.filter((x) => places(x).length).length} fest sites answered` };
} };
/** Today's list. A fest's own site wins, then the days its organisers typed into Unstop, then what was known before. */
export function festsNow(base: Fest[], prev: Fest[], own: Partial<Fest>[], told: { fests?: Partial<Fest>[]; part?: boolean } | null, now: Date, talks: { fests?: Partial<Fest>[]; part?: boolean } | null = null): Fest[] {
  const was = new Map(prev.map((x) => [x.id, x])), mine = new Map(own.map((x) => [x.id!, x])), heard = new Map((told?.fests ?? []).map((x) => [x.id!, x])), over = (x: Pick<Fest, "start" | "end">) => !!(x.end ?? x.start) && (x.end ?? x.start!) < dayKey(now);
  const list = base.map((b) => {
    const o = was.get(b.id), cur = { ...b, ...(o && +new Date(o.lastChecked) > +new Date(b.lastChecked) ? { start: o.start, end: o.end, when: o.when, status: o.status, lastChecked: o.lastChecked, ...(o.status !== b.status || o.start !== b.start ? { sources: o.sources } : {}) } : {}) } as Fest, n = mine.get(b.id), u = heard.get(b.id), use = u && cur.status !== "Confirmed" && !n?.status ? u : undefined, same = use && cur.status === use.status && cur.start === use.start && cur.end === use.end;
    const changes = [...(o?.changes ?? b.changes ?? []), ...(n?.changes ?? []), ...(same ? [] : use?.changes ?? [])].filter((c, i, a) => a.findIndex((x) => x.what === c.what) === i); return { ...cur, ...n, ...use, ...(changes.length ? { changes } : { changes: undefined }) } as Fest;
  });
  // Unstop's own fests and TED's talks. A list read to the end replaces yesterday's.
  const lists = [["u-", told], ["t-", talks]] as const, extra = lists.flatMap(([p, t]) => (t?.fests ?? []).filter((x) => x.id!.startsWith(p)) as Fest[]), kept = lists.flatMap(([p, t]) => (!t || t.part ? prev.filter((x) => x.id.startsWith(p) && !(t?.fests ?? []).some((y) => y.id === x.id)) : []));
  return [...list, ...extra.map((x) => { const o = was.get(x.id); return !o || (o.start === x.start && o.end === x.end) ? { ...x, ...(o?.changes ? { changes: o.changes } : {}) } : { ...x, changes: [...(o.changes ?? []), { at: now.toISOString(), what: `The dates moved from ${o.when.replace(/^Around /, "around ")} to ${x.when.replace(/^Around /, "around ")}.` }] }; }), ...kept].filter((x) => !over(x) || list.includes(x));
}
export const thisYear = (d: string, now: Date) => d >= dayKey(now);
