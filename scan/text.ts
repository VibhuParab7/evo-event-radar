// Turns a web page into clean lines and structured data.
import * as cheerio from "cheerio";

const EMOJI = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}\u{20E3}\u{2022}\u{25AA}-\u{25FE}\u{2600}-\u{27BF}]/gu;
/** Fancy "bold" letters used in captions become normal ones, and emoji go. */
export const clean = (s: string) => s.normalize("NFKC").replace(EMOJI, " ").replace(/[\u200b-\u200f\u2028\u2029\ufeff]/g, "").replace(/\u00a0/g, " ").replace(/[ \t]+/g, " ").replace(/ ([,.!?;:])/g, "$1").trim();
export const cut = (s: string, n: number) => { const t = s.trim(); if (t.length <= n) return t; const c = t.slice(0, n), i = Math.max(c.lastIndexOf(". "), c.lastIndexOf("! "), c.lastIndexOf("? ")); if (i > n * 0.5) return c.slice(0, i + 1); const k = c.lastIndexOf(", "); return c.slice(0, k > n * 0.6 ? k : c.lastIndexOf(" ")).replace(/[,;:\s–-]+$/, "") + "…"; };

/** Two boxes side by side, "Date" and "15, 16, 17 Jan", have no space between them in the code. Without one the 15 is lost. */
const apart = (a: string, b: string) => (/[a-z]$/i.test(a) && /^\d/.test(b)) || (/\d$/.test(a) && /^[a-z]/i.test(b) && !/^(?:st|nd|rd|th|k|am|pm|km)\b/i.test(b)) || (/\d\s?[ap]m$/i.test(a) && /^[a-z\d]/i.test(b));
export function lines(html: string): string[] {
  const $ = cheerio.load(html); $("script,style,noscript,svg,iframe,template,select").remove();
  $("br").replaceWith("\n"); $("span,b,strong,em,i,a,small,label,time,u,font").each((_, e) => { const t = $(e).text(), n = e.nextSibling, p = e.previousSibling; if (!t) return; if (n && apart(t, $(n).text())) $(e).after(" "); if (p?.type === "text" && apart($(p).text(), t)) $(e).before(" "); });
  $("p,div,li,h1,h2,h3,h4,h5,h6,tr,section,article,header,footer,td,th,dt,dd,button,figcaption").each((_, e) => { $(e).prepend("\n").append("\n"); });
  $("h1,h2,h3,h4,h5,h6").each((_, e) => { const t = $(e).text().trim(); if (t && t.length < 90) $(e).text(`\n## ${t}\n`); });
  $("li").each((_, e) => { $(e).prepend("\n- "); });
  return $("body").text().replace(/\n-\s*\n\s*(?=[^\s#])/g, "\n- ").split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter((l) => l && l !== "-" && l !== "##");
}
/** For plain text and markdown from calendars, APIs and captions. */
export const textLines = (s: string) => s.replace(/\\n/g, "\n").replace(/\\([,;*_#|[\]()!.-])/g, "$1").replace(/\*\*(.{2,70}?)\*\*[ \t]*(?=\n|$)/g, "\n## $1\n").replace(/[*_]{2,}/g, "").replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, "$1").split(/\n+/).map((l) => l.trim()).filter(Boolean);

type Json = Record<string, any>;
export function ld(html: string): Json[] {
  const $ = cheerio.load(html), out: Json[] = [];
  const walk = (x: unknown) => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === "object") { const o = x as Json; if (o["@type"]) out.push(isEvent(o) ? bareDay(o) : o); for (const k of ["@graph", "itemListElement", "item", "subEvent"]) if (o[k]) walk(o[k]); } };
  $('script[type="application/ld+json"]').each((_, e) => { try { walk(JSON.parse($(e).text().replace(/[\u0000-\u001f]+/g, " "))); } catch {} });
  return out;
}
/** Many sites write "no time given" as midnight in London, which would show as 5:30 AM here. Those become plain dates. */
export const bareDay = (o: Json): Json => { for (const k of ["startDate", "endDate"]) if (typeof o[k] === "string" && /T(?:00:00(?::00(?:\.0+)?)?|23:59(?::\d\d(?:\.\d+)?)?)(?:Z|\+00:?00)$/.test(o[k])) o[k] = o[k].slice(0, 10); return o; };
export const isEvent = (o: Json) => [o["@type"]].flat().some((t: string) => /Event$|^Festival$|^Hackathon$/.test(t));
export function next(html: string): Json | null { const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/); if (!m) return null; try { return JSON.parse(m[1]).props?.pageProps ?? null; } catch { return null; } }
export function meta(html: string) {
  const $ = cheerio.load(html), g = (n: string) => $(`meta[property="${n}"],meta[name="${n}"]`).attr("content")?.trim();
  return { title: clean(g("og:title") ?? $("title").text()), /** what the browser tab says, and the page's one main heading */ tab: clean($("title").first().text()), h1: $("h1").map((_, e) => clean($(e).text())).get().find((t) => t.length > 3 && !/^(?:log ?in|sign ?(?:in|up)|menu|search|subscribe|welcome|newsletter|cart|filters?)\b/i.test(t)) ?? "", text: g("og:description") ?? g("description") ?? "", image: g("og:image") ?? null, published: g("article:published_time") ?? null };
}
/** Links to an organiser's own Instagram. This is how handles are proved: the organiser's site points to them. */
export function instagrams(html: string) {
  const out = new Set<string>();
  for (const m of html.matchAll(/instagram\.com\/([A-Za-z0-9_.]{2,30})(?=[/"'?\\\s<])/g)) { const h = m[1].toLowerCase().replace(/\.$/, ""); if (!/^(p|reel|reels|tv|explore|accounts|stories|about|legal|developer|sharer|share|web|static|direct|oauth|instagram|embed\.js|rsrc\.php|__?)$/.test(h)) out.add(h); }
  return [...out];
}
/** The words inside a link, with a space between each piece so "Dec 23" and "#BelowTheHill" don't run together. */
const words = (n: any): string => (n.type === "text" ? n.data : n.type === "tag" && !/^(script|style|svg|noscript)$/.test(n.name) ? (n.children ?? []).map(words).join(" ") : "");
export const anchors = (html: string, base: string) => { const $ = cheerio.load(html); return $("a[href]").toArray().map((a) => { try { return { url: new URL($(a).attr("href")!, base).href.split("#")[0], text: clean(words(a).replace(/\s+/g, " ")).slice(0, 260) }; } catch { return null; } }).filter((x): x is { url: string; text: string } => !!x && /^https?:/.test(x.url)); };
export { cheerio };
/** Makes a name safe inside a search pattern. "SOCIAL (Powai, Khar)" once broke a whole source. */
export const exact = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
