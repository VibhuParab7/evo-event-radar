// Small robots.txt reader following RFC 9309: most specific user-agent group wins,
// then the longest matching rule wins, and Allow beats Disallow on a tie.
export function parseRobots(text) {
  const groups = [];
  let current = null;
  let lastWasAgent = false;
  const sitemaps = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    if (!line) continue;
    const i = line.indexOf(":");
    if (i < 0) continue;
    const key = line.slice(0, i).trim().toLowerCase();
    const value = line.slice(i + 1).trim();
    if (key === "user-agent") {
      if (!lastWasAgent) {
        current = { agents: [], rules: [], delay: null };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    if (key === "sitemap") {
      sitemaps.push(value);
      continue;
    }
    lastWasAgent = false;
    if (!current) continue;
    if (key === "allow" || key === "disallow") current.rules.push({ allow: key === "allow", path: value });
    if (key === "crawl-delay") current.delay = Number(value) || null;
  }
  return { groups, sitemaps };
}

function ruleToRegex(path) {
  const anchored = path.endsWith("$");
  const body = (anchored ? path.slice(0, -1) : path)
    .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\*/g, ".*");
  return new RegExp("^" + body + (anchored ? "$" : ""));
}

export function isAllowed(robots, agentToken, path) {
  const token = agentToken.toLowerCase();
  const matching = robots.groups.filter((g) => g.agents.some((a) => a !== "*" && token.includes(a)));
  const groups = matching.length ? matching : robots.groups.filter((g) => g.agents.includes("*"));
  let best = null;
  for (const g of groups) {
    for (const r of g.rules) {
      if (r.path === "") continue;
      if (!ruleToRegex(r.path).test(path)) continue;
      const len = r.path.length;
      if (!best || len > best.len || (len === best.len && r.allow)) best = { len, allow: r.allow, rule: r };
    }
  }
  const delay = groups.map((g) => g.delay).filter(Boolean)[0] ?? null;
  return { allowed: best ? best.allow : true, rule: best ? `${best.rule.allow ? "Allow" : "Disallow"}: ${best.rule.path}` : null, delay };
}
