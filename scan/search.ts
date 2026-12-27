// Web search, for places EVO may not open itself. Two services, both free and without a card:
// Tavily (your key, 1,000 searches a month) and Bing's public news feed (no key, news only).
import { existsSync, readFileSync, writeFileSync } from "node:fs"; import { get, json } from "./net.ts"; import { cheerio, clean } from "./text.ts";
export type Hit = { title: string; url: string; text: string; at?: string; by?: string };
type Use = { month: string; used: number; limit: number; stopped?: string };
const FILE = new URL("../data/search-use.json", import.meta.url), month = (d = new Date()) => d.toISOString().slice(0, 7);
export class Search {
  key?: string; use: Use; tonight = 0; perNight: number; fetcher: typeof fetch;
  constructor(env: Record<string, string | undefined>, fetcher: typeof fetch = fetch, file: URL = FILE) {
    this.key = env.TAVILY_API_KEY; this.fetcher = fetcher; this.perNight = Number(env.SEARCH_PER_NIGHT || 28); const old: Use | null = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
    this.use = old?.month === month() ? { ...old, limit: 900, stopped: undefined } : { month: month(), used: 0, limit: 900 };
  }
  get ready() { return !!this.key && !this.use.stopped && this.use.used < this.use.limit && this.tonight < this.perNight; }
  note() { return !this.key ? "Web search is waiting for your free Tavily key" : this.use.stopped ? `Web search stopped for tonight (${this.use.stopped})` : `${this.use.used} of ${this.use.limit} free searches used this month`; }
  save(file: URL = FILE) { writeFileSync(file, JSON.stringify(this.use, null, 1) + "\n"); }
  /** Basic searches cost one free credit. Anything that isn't a plain answer stops the searching, so it can never run on. */
  async find(query: string, o: { domains?: string[]; days?: number; max?: number } = {}): Promise<Hit[]> {
    if (!this.ready) return []; this.use.used++; this.tonight++;
    try {
      const r = await this.fetcher("https://api.tavily.com/search", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${this.key}` }, signal: AbortSignal.timeout(25000), body: JSON.stringify({ query, search_depth: "basic", max_results: o.max ?? 10, include_domains: o.domains, ...(o.days ? { time_range: o.days <= 1 ? "day" : o.days <= 7 ? "week" : o.days <= 31 ? "month" : "year" } : {}) }) });
      if ([401, 402, 403, 429, 432, 433].includes(r.status)) { this.use.stopped = r.status === 401 ? "the key was refused" : `the service answered ${r.status}`; return []; } if (!r.ok) return [];
      const j = await r.json() as { results?: { title: string; url: string; content: string; published_date?: string }[] }; return (j.results ?? []).filter((x) => /^https?:/.test(x.url)).map((x) => ({ title: clean(x.title ?? ""), url: x.url, text: clean(x.content ?? ""), at: x.published_date }));
    } catch { return []; }
  }
}
/** Bing's news feed is meant for personal feed readers. Links are unwrapped to the newspaper's own page. */
export async function news(query: string): Promise<Hit[]> {
  const p = await get(`https://www.bing.com/news/search?q=${encodeURIComponent(query)}&format=rss&setmkt=en-IN`, { gap: 2500 }); if (!p.ok || !/<rss/i.test(p.body.slice(0, 300))) return [];
  const $ = cheerio.load(p.body, { xmlMode: true }); return $("item").toArray().map((i) => { const link = $(i).find("link").text(); let url = link; try { url = new URL(link).searchParams.get("url") ?? link; } catch {} return { title: clean($(i).find("title").text()), url, text: clean($(i).find("description").text()), at: $(i).find("pubDate").text(), by: $(i).find("News\\:Source,Source").first().text() }; }).filter((h) => /^https?:/.test(h.url));
}
/** Bluesky and Mastodon let anyone search public posts. */
export async function openPosts(words: string[]): Promise<Hit[]> {
  const out: Hit[] = []; for (const w of words) { const p = await get(`https://api.bsky.app/xrpc/app.bsky.feed.searchPosts?q=${encodeURIComponent(w)}&limit=25&sort=latest`, { api: true, gap: 1200 }); for (const x of json<any>(p)?.posts ?? []) out.push({ title: "", text: clean(x.record?.text ?? ""), url: `https://bsky.app/profile/${x.author.handle}/post/${String(x.uri).split("/").pop()}`, at: x.record?.createdAt, by: x.author.displayName || x.author.handle }); }
  for (const tag of ["mumbaievents", "mumbai"]) { const p = await get(`https://mastodon.social/api/v1/timelines/tag/${tag}?limit=30`, { api: true, gap: 1200 }); for (const x of json<any[]>(p) ?? []) out.push({ title: "", text: clean(cheerio.load(x.content ?? "").text()), url: x.url, at: x.created_at, by: x.account?.display_name || x.account?.acct }); }
  return out;
}
