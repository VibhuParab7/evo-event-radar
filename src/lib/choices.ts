// What you changed by hand: which Instagram accounts and which colleges EVO follows. The scan reads this too, so it is checked strictly.
export type AccountPick = { state: "on" | "off" | "ask"; name?: string; section?: string };
export type OwnCollege = { id: string; name: string; site?: string };
export type Colleges = { off: string[]; more: OwnCollege[] };
export type Choices = { watch: Record<string, AccountPick>; colleges: Colleges };
export const NONE: Choices = { watch: {}, colleges: { off: [], more: [] } };
const obj = (x: unknown): Record<string, unknown> => (x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : {}), text = (x: unknown, n: number) => (typeof x === "string" ? x.replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n) : "");
/** A web address on the public internet, or nothing. */
export const webAddress = (x: string) => { const v = x.trim(); if (!v) return undefined; try { const u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`); return /^https?:$/.test(u.protocol) && /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(u.hostname) && !/^\d+(\.\d+){3}$/.test(u.hostname) && !/\.(local|internal|localhost|test|lan)$/i.test(u.hostname) && !u.username ? u.href : null; } catch { return null; } };
export const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
export function tidy(x: unknown): Choices {
  const o = obj(x), watch: Choices["watch"] = {}, c = obj(o.colleges); for (const [h, v] of Object.entries(obj(o.watch)).slice(0, 600)) { const a = obj(v); if (!/^[a-z0-9._]{1,30}$/i.test(h) || !["on", "off", "ask"].includes(a.state as string)) continue; const name = text(a.name, 80), section = typeof a.section === "string" && /^[a-z-]{2,16}$/.test(a.section) ? a.section : undefined; watch[h] = { state: a.state as AccountPick["state"], ...(name ? { name } : {}), ...(section ? { section } : {}) }; }
  const more = (Array.isArray(c.more) ? c.more : []).slice(0, 40).map((m) => { const r = obj(m), name = text(r.name, 80), site = webAddress(String(r.site ?? "")) || undefined; return { id: `own-${slug(name)}`, name, ...(site ? { site } : {}) }; }).filter((m) => m.name.length > 1 && m.id.length > 5);
  return { watch, colleges: { off: [...new Set((Array.isArray(c.off) ? c.off : []).filter((i): i is string => typeof i === "string" && /^[a-z0-9-]{1,48}$/.test(i)))].slice(0, 80), more: [...new Map(more.map((m) => [m.id, m])).values()] } };
}
/** Your yes, no and new accounts, laid over the list that comes with EVO. */
export function withPicks<T extends { handle: string; name: string; state: string; section?: string; how?: string }>(list: T[], picks: Choices["watch"]): T[] { const m = new Map(list.map((a) => [a.handle.toLowerCase(), a])); for (const [h, p] of Object.entries(picks)) { const old = m.get(h.toLowerCase()); m.set(h.toLowerCase(), { ...(old ?? { handle: h, name: p.name ?? h, how: "added by you" }), ...(old ? {} : { section: p.section }), state: p.state } as T); } return [...m.values()]; }
export type College = { id: string; name: string; area: string; site: string; match: string; sources: string[]; at?: [number, number] };
/** Is this plan from a college you switched off? */
export function fromOff(e: { title: string; venue: string; organiser: { name: string }; inst?: string }, off: string[], list: College[]) { if (!off.length) return false; const t = `${e.title} ${e.organiser.name} ${e.venue}`; return list.some((c) => off.includes(c.id) && (e.inst === c.id || new RegExp(c.match, "i").test(t))); }
