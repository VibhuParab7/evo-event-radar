// Prints schema.org events found in pages: node scripts/ld-events.mjs url [url...]
// robots.txt is checked first; different sites run side by side, the same site one page at a time.
import { parseRobots, isAllowed } from "./lib-robots.mjs";
const TOKEN = "personal-event-reader";
const headers = { "user-agent": `Mozilla/5.0 (compatible; ${TOKEN}/0.1)`, "accept-language": "en-IN,en;q=0.8" };
const get = async (u) => { try { const r = await fetch(u, { headers, signal: AbortSignal.timeout(15000) }); return { status: r.status, body: await r.text() }; } catch (e) { return { status: 0, body: "", error: e.cause?.code ?? e.name }; } };
const ist = (d) => { if (!d) return "?"; if (/^\d{4}-\d\d-\d\d$/.test(d)) return d; const x = new Date(d); return isNaN(x) ? d : x.toLocaleString("en-GB", { timeZone: "Asia/Kolkata", weekday: "short", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }); };
const out = await Promise.all([...Map.groupBy(process.argv.slice(2), (u) => new URL(u).host)].map(async ([host, list]) => {
  const lines = [];
  const rb = await get(`https://${host}/robots.txt`);
  const robots = rb.status === 200 && !/^\s*</.test(rb.body) ? parseRobots(rb.body) : { groups: [] };
  for (const u of list) {
    const p = new URL(u);
    if (!isAllowed(robots, TOKEN, p.pathname + p.search).allowed) { lines.push(`ROBOTS-NO ${u}`); continue; }
    await new Promise((r) => setTimeout(r, 1000));
    const r = await get(u);
    const ev = [];
    for (const m of r.body.matchAll(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) { try { const w = (n) => { if (Array.isArray(n)) return n.forEach(w); if (n && typeof n === "object") { if ([n["@type"]].flat().some((t) => /Event$/.test(t ?? ""))) ev.push(n); Object.values(n).forEach(w); } }; w(JSON.parse(m[1])); } catch {} }
    const seen = new Set();
    lines.push(`## ${u} (${r.status || r.error}) events=${ev.length}`);
    for (const e of ev) {
      const k = e.name + e.startDate; if (seen.has(k)) continue; seen.add(k);
      const loc = [e.location].flat()[0] ?? {}; const a = loc.address; const of = [e.offers].flat()[0] ?? {};
      lines.push(`- ${ist(e.startDate)} | ${e.name} | ${loc.name ?? ""}, ${typeof a === "string" ? a : [a?.streetAddress, a?.addressLocality].filter(Boolean).join(", ")} | ₹${of.price ?? of.lowPrice ?? "?"} ${of.priceCurrency ?? ""} | ${e.organizer?.name ?? [e.organizer].flat()[0]?.name ?? ""} | ${e.url ?? ""}${/Cancel|Postpon/.test(e.eventStatus ?? "") ? " | " + e.eventStatus : ""}`.slice(0, 330));
    }
  }
  return lines.join("\n");
}));
console.log(out.join("\n"));
