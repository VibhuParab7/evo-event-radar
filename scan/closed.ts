// Sites whose own terms ask programs to stay away. EVO never opens them, even when another page links there or you paste their link.
// They are the rows in data/sources.json marked "search" with terms that start with "bans". Their events come through other sellers or a web search.
import SOURCES from "../data/sources.json" with { type: "json" };
const host = (u: string) => new URL(u).hostname.replace(/^www\./, ""), CLOSED = (SOURCES as { url: string; access: string; terms: string }[]).filter((s) => s.access === "search" && /^bans/.test(s.terms)).map((s) => host(s.url));
export const closed = (url: string) => { try { const h = host(url); return CLOSED.some((c) => h === c || h.endsWith(`.${c}`)); } catch { return false; } };
