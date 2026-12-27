// Prints the robots.txt rules that apply to EVO's reader, for several sites at once.
import { parseRobots, isAllowed } from "./lib-robots.mjs";
const TOKEN = "personal-event-reader";
const rows = await Promise.all(process.argv.slice(2).map(async (arg) => {
  const [host, ...paths] = arg.split(",");
  try {
    const r = await fetch(`https://${host}/robots.txt`, { headers: { "user-agent": `Mozilla/5.0 (compatible; ${TOKEN}/0.1)` }, signal: AbortSignal.timeout(15000) });
    const t = await r.text();
    if (!r.ok || /^\s*</.test(t)) return `=== ${host}: HTTP ${r.status}${/^\s*</.test(t) ? " (html, no robots file)" : ""}`;
    const rb = parseRobots(t);
    const g = rb.groups.filter((x) => x.agents.includes("*")).flatMap((x) => x.rules).map((x) => `${x.allow ? "+" : "-"}${x.path}`);
    const named = rb.groups.flatMap((x) => x.agents).filter((a) => a !== "*").slice(0, 14).join(",");
    return `=== ${host}\n rules: ${g.slice(0, 40).join("  ") || "(none)"}\n named bots: ${named || "-"}\n sitemaps: ${rb.sitemaps.slice(0, 4).join(" ") || "-"}${paths.map((p) => `\n ${p} -> ${JSON.stringify(isAllowed(rb, TOKEN, p))}`).join("")}`;
  } catch (e) { return `=== ${host}: ${e.cause?.code ?? e.name}`; }
}));
console.log(rows.join("\n"));
