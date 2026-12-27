// What the Control room shows, worked out from what each scan writes down. A number EVO doesn't have is never made up.
import type { ScanReport, SourceHealth } from "./types.ts"; import { addDays, dayKey, daysTo, f, hourOf } from "./time.ts";
export type State = "working" | "quiet" | "elsewhere" | "refused" | "broken" | "waiting";
export type Tried = { route: string; at: string; ok: boolean; found: number; why?: string };
export type Run = { at: string; end: string; kind: string; where: string; by?: "timer" | "hand"; sources: number; failed: string[]; events: number; added: number; changed: number };
export type Keys = { instagram?: boolean; gemini?: boolean; tavily?: boolean; youtube?: boolean; database?: boolean; site?: boolean; expires?: string };
export type Use = { github?: { month: string; used: number; limit: number }; database?: { mb: number; limit: number; at: string } };
export type Books = {
  last: ScanReport | null; health: Record<string, SourceHealth>; routes: Record<string, { name: string; url: string; state: Exclude<State, "waiting">; tried: Tried[]; via?: string[] }>;
  ai: { used: number; limit: number; provider: string; day: string; stopped?: string } | null; search: { used: number; limit: number; month: string; stopped?: string } | null; runs: Run[]; keys?: Keys | null; use?: Use | null;
};
export type Row = { id: string; name: string; url: string; state: State; found: number; last?: string; tried: Tried[]; via: string[] };

export const STATE: Record<State, { name: string; say: string }> = {
  refused: { name: "Say no", say: "These sites keep programs out, and EVO respects that. It looks for their plans on other sellers and by web search instead." },
  broken: { name: "No answer", say: "These didn't answer properly. EVO tries them again every night." },
  quiet: { name: "Nothing dated", say: "These opened fine, but EVO found nothing with a coming date on them. Once a week it goes back and tries every route again." },
  elsewhere: { name: "Found another way", say: "Their own page didn't help, so EVO got their plans from somewhere else." },
  waiting: { name: "Need a key", say: "These are built and ready. Each one starts on the first scan after you add its free key." },
  working: { name: "Working", say: "These gave EVO plans or contests on the last scan." },
};
export const STATES = ["refused", "broken", "quiet", "elsewhere", "waiting", "working"] as const;
export const ROUTE: Record<string, string> = { page: "Its own page", feed: "Its calendar or feed", browser: "The page in a real browser", sitemap: "Its site map", elsewhere: "Other sellers", search: "Web search" };
const NAMES: Record<string, string> = { hand: "Events typed in and checked by hand", monthly: "Claude's check on the 1st of each month", "unstop-fests": "College fests listed on Unstop", tedx: "TED's list of TEDx events", "iitb-lists": "IIT Bombay's AI and data talks, and its short courses", instagram: "Instagram accounts", youtube: "YouTube", telegram: "Telegram channels", "news-and-talk": "News, Bluesky and Mastodon", "fest-sites": "The fests' own sites", abroad: "Abroad: the page of every trip and programme", soon: "Contests opening soon: their own pages", learn: "Unstop: workshops on top campuses" };

/** What a site answered, in words anyone can follow. */
export function plain(t: Tried): string {
  const w = t.why ?? "", n = (x: number) => (x === 1 ? "1 plan" : `${x} plans`); if (t.found) return t.route === "elsewhere" ? `${n(t.found)} from here ${t.found === 1 ? "is" : "are"} on the wall through somebody else` : `${n(t.found)} found`; if (!w) return t.ok ? "Opened it. Nothing coming up." : "No answer";
  if (/because (?:it )?bans? (?:automat|scraping|bulk)/.test(w)) return "Not opened. Its rules don't allow programs."; if (/because refused|asks programs to stay out/.test(w)) return "Not opened. It turned EVO away when it was checked."; if (/because domain expired/.test(w)) return "Not opened. The address has expired and belongs to nobody."; if (/blocks automated|answered (?:401|403|406|429|451)/.test(w)) return "It turned EVO away."; if (/robots\.txt says/.test(w)) return "Its robots.txt file asks programs to stay out.";
  if (/robots\.txt didn't answer/.test(w)) return "Its robots.txt file didn't answer, so EVO stayed out."; if (/answered (\d+)/.test(w)) return `The site had a problem of its own (it answered ${w.match(/answered (\d+)/)![1]}).`; if (/ENOTFOUND|not found/i.test(w)) return "The address doesn't lead anywhere."; if (/time|too long|longer than/i.test(w)) return "It took too long to answer."; if (/ECONN|network|fetch failed|certificate|TLS|SSL/i.test(w)) return "The connection failed."; if (/waiting for your/i.test(w)) return `Not tried yet. It needs your ${w.match(/your ((?:free )?\w+ (?:key|token))/i)?.[1] ?? "key"}.`;
  if (/no dated events/.test(w)) return /browser/.test(w) ? "Drew the page. Nothing with a date on it." : "Read it. Nothing with a date on it."; if (/coming up in Mumbai/.test(w)) return "Read it. Nothing coming up in Mumbai."; return w.charAt(0).toUpperCase() + w.slice(1) + (/[.!?]$/.test(w) ? "" : ".");
}

/** One line for every place EVO reads. */
export function rows(b: Pick<Books, "health" | "routes">): Row[] {
  const out: Row[] = []; for (const [id, r] of Object.entries(b.routes)) { if (id.startsWith("_") || !r?.tried) continue; const h = b.health[id]; out.push({ id, name: r.name, url: r.url, state: r.state, found: r.state === "elsewhere" ? r.tried.find((t) => t.route === "elsewhere")?.found ?? 0 : Math.max(h?.found ?? 0, ...r.tried.filter((t) => t.route !== "elsewhere").map((t) => t.found), 0), last: h?.lastGood, tried: r.tried, via: r.via ?? [] }); }
  for (const h of Object.values(b.health)) { if (b.routes[h.id]) continue; const wait = /waiting for your/i.test(h.note ?? ""), t: Tried = { route: "page", at: h.lastGood ?? "", ok: h.ok, found: h.found, why: h.ok ? undefined : h.note }; out.push({ id: h.id, name: NAMES[h.id] ?? h.name, url: h.url, state: wait ? "waiting" : h.found ? "working" : h.ok ? "quiet" : /blocks|refus|answered (?:401|403|429)/.test(h.note ?? "") ? "refused" : "broken", found: h.found, last: h.lastGood, tried: [t], via: [] }); }
  return out.sort((x, y) => y.found - x.found || x.name.localeCompare(y.name));
}

// ---- The timer: every night at 2:40 AM, and a short look at 1:10 PM
export const TIMES = [{ h: 2, m: 40, kind: "full" }, { h: 13, m: 10, kind: "light" }] as const;
export function nextScan(t: Date): { at: Date; kind: "full" | "light" } { const all = [0, 1].flatMap((d) => TIMES.map((x) => ({ at: new Date(`${addDays(dayKey(t), d)}T${String(x.h).padStart(2, "0")}:${x.m}:00+05:30`), kind: x.kind }))); return all.filter((x) => +x.at > +t).sort((a, b) => +a.at - +b.at)[0]; }
/** "tonight" is still tonight at 1 AM. */
export function sayWhen(at: Date, t: Date) { const n = daysTo(at.toISOString(), t), time = f.time(at.toISOString()), h = hourOf(at); if (h < 5) return n === 0 || (n === 1 && hourOf(t) >= 5) ? `Tonight, ${time}` : `${f.weekday(at)} night, ${time}`; return `${n === 0 ? "Today" : n === 1 ? "Tomorrow" : f.weekday(at)}, ${time}`; }
/** A full scan of everything, not a trial of a few sites. */
export const whole = (r: Run) => r.kind === "full" && r.sources >= 60;
/** Late means a whole night was missed. GitHub's timer often starts an hour or so behind, which is fine. */
export function health(runs: Run[], t: Date) { const last = [...runs].reverse().find(whole), hours = last ? (+t - +new Date(last.end)) / 36e5 : null; return { last, hours, late: hours == null || hours > 27 }; }
/** The Mac and GitHub each keep a log of scans. One log, in order, with nothing twice. */
export const joinRuns = <T extends { at: string }>(...logs: T[][]): T[] => [...new Map(logs.flat().map((r) => [r.at, r])).values()].sort((a, b) => a.at.localeCompare(b.at)).slice(-120);
/** What to say while no full night has run by itself yet. */
export const alone = (runs: Run[]) => { const n = runs.filter((r) => r.by === "timer").length; return n ? `${n === 1 ? "One short scan has" : `${n} scans have`} run by ${n === 1 ? "itself" : "themselves"}. No full night yet.` : "Every scan so far was started by hand."; };
/** Nights in a row that the timer did a full scan by itself, in GitHub's cloud. Scans anyone started by hand don't count. */
export function nights(runs: Run[], t: Date) { const days = new Set(runs.filter((r) => whole(r) && r.by === "timer" && r.where === "GitHub").map((r) => dayKey(r.at))); let n = 0, d = dayKey(t); if (!days.has(d)) d = addDays(d, -1); while (days.has(d)) { n++; d = addDays(d, -1); } return n; }
export const took = (r: Pick<Run, "at" | "end">) => { const s = Math.max(0, Math.round((+new Date(r.end) - +new Date(r.at)) / 1000)); return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ""}`; };

// ---- Free limits. Each one stops by itself; nothing can turn into a bill.
export type Limit = { id: string; name: string; used: number | null; limit: number; unit: string; when: string; note?: string; level: "ok" | "near" | "out" };
const level = (used: number | null, limit: number, stopped?: string): Limit["level"] => (stopped || (used ?? 0) >= limit ? "out" : (used ?? 0) >= limit * 0.8 ? "near" : "ok");
export function limits(b: Pick<Books, "ai" | "search" | "use" | "keys">, watched: number, t: Date): Limit[] {
  const out: Limit[] = [], today = dayKey(t), month = today.slice(0, 7), k = b.keys ?? {}, add = (x: Omit<Limit, "level">, stopped?: string) => out.push({ ...x, level: level(x.used, x.limit, stopped) });
  const ai = b.ai, fresh = ai?.day === today || ai?.day === addDays(today, -1); add({ id: "ai", name: "AI reader", used: ai && ai.provider !== "none" ? (fresh ? ai.used : 0) : null, limit: ai && ai.provider !== "none" ? ai.limit : 60, unit: "requests", when: "a day", note: ai?.provider === "none" || !ai ? "Waits for your free Gemini key. Until then EVO reads with its own rules." : "EVO stops itself here, well below what the free plan allows." }, fresh ? ai?.stopped : undefined);
  add({ id: "search", name: "Web search", used: k.tavily || (b.search?.used ?? 0) > 0 ? (b.search?.month === month ? b.search.used : 0) : null, limit: b.search?.limit ?? 900, unit: "searches", when: "a month", note: k.tavily || (b.search?.used ?? 0) > 0 ? "The free plan gives 1,000. EVO stops at 900." : "Waits for your free Tavily key." });
  const g = b.use?.github; add({ id: "github", name: "GitHub minutes", used: g ? (g.month === month ? g.used : 0) : null, limit: g?.limit ?? 2000, unit: "minutes", when: "a month", note: g ? "When they run out GitHub pauses the scan. It can't bill you, because there is no card." : "EVO starts counting on the next night scan." });
  add({ id: "instagram", name: "Instagram", used: k.instagram ? watched : null, limit: 200, unit: "calls", when: "an hour", note: k.instagram ? "One call for each account it watches." : "Waits for your Instagram token." });
  const d = b.use?.database; add({ id: "database", name: "Database", used: d ? Math.round(d.mb) : null, limit: d?.limit ?? 500, unit: "MB", when: "in all", note: d ? undefined : "Starts when Supabase is connected." });
  return out;
}
/** Days left on the Instagram token, or null when there isn't one. It is worth a warning from 12 days out. */
export const tokenDays = (k: Keys | null | undefined, t: Date) => (k?.instagram && k.expires ? daysTo(k.expires, t) : null);
