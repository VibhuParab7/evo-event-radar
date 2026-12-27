// Contests that take students like you but aren't open yet, or give no last date. Their pages are looked at every night, and a change is pointed out.
import type { Soon } from "../../src/lib/types.ts"; import type { Site } from "../site.ts"; import { get, md5 } from "../net.ts"; import { lines } from "../text.ts"; import { contests } from "./monthly.ts"; import LIST from "../../data/hand/soon.json" with { type: "json" };
/** The part of a page that matters: anything about dates, rounds and signing up. Counters that change by themselves are left out. */
export const gist = (body: string) => { const l = lines(body).filter((x) => x.length < 260 && /\b(regist\w*|appl(?:y|ications?)|open(?:s|ed)?|deadline|last date|round|20\d\d|clos(?:es|ed|ing))\b/i.test(x) && !/\b(\d+ (?:days?|hours?|mins?|minutes|views|registered|participants)|©|copyright|cookie)/i.test(x)); return l.length ? md5([...new Set(l.map((x) => x.replace(/\s+/g, " ").toLowerCase()))].sort().join("\n")) : ""; };
export const soon: Site = { id: "soon", async read({ now }) {
  const out: Soon[] = []; let read = 0, why: string | undefined;
  for (const x of [...LIST as Soon[], ...contests(now)]) { if (x.look === false) { out.push(x); continue; } const p = await get(x.url, { ms: 20000 }), mark = p.ok ? gist(p.body) : ""; if (p.ok) read++; else why ??= p.why; out.push({ ...x, mark: mark || undefined, seen: p.ok ? now.toISOString() : undefined }); }
  return { events: [], soon: out, note: `${read} of ${out.filter((x) => x.look !== false).length} pages read`, blocked: read ? undefined : why };
} };
/** A page that reads differently from last night is worth a look for two weeks. */
export const withChange = (now: Soon[], was: Soon[] | undefined, t: Date): Soon[] => now.map((x) => { const o = was?.find((y) => y.id === x.id), moved = !!o?.mark && !!x.mark && o.mark !== x.mark; return { ...x, mark: x.mark ?? o?.mark, seen: x.seen ?? o?.seen, changed: moved ? t.toISOString() : o?.changed && +t - +new Date(o.changed) < 14 * 864e5 ? o.changed : undefined }; });
