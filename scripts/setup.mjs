// One-time setup, run in your own Terminal window with: npm run setup
// It opens each page, says what to click, and tests each key. Keys go straight into .env.local on this Mac.
// It never prints a key, and you can press Enter to skip any step or run it again later.
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url)), FILE = process.env.EVO_ENV_FILE ?? ROOT + ".env.local", BIN = ROOT + ".tools/node_modules/.bin/";
const G = "https://graph.facebook.com/v27.0", bold = (s) => `\x1b[1m${s}\x1b[0m`, green = (s) => `\x1b[32m${s}\x1b[0m`, red = (s) => `\x1b[31m${s}\x1b[0m`;
export const TEMPLATE = `# EVO's keys. This file stays on this Mac and is never uploaded.
# The easy way to fill it: open Terminal, then run   cd ~/Desktop/EVO && npm run setup
# Or paste a key straight after its = sign and save. Leave a line empty to skip it.

# The email address you will sign in to EVO with
OWNER_EMAIL=

# Google AI Studio key, from a project with no billing. Reads posters.
GEMINI_API_KEY=

# YouTube Data API key. Finds organisers' videos and Shorts.
YOUTUBE_API_KEY=

# Tavily key. Raises the nightly web search limit.
TAVILY_API_KEY=

# Meta app and Instagram token. Reads the public posts of the organisers on your watchlist.
META_APP_ID=
META_APP_SECRET=
INSTAGRAM_TOKEN=
INSTAGRAM_TOKEN_EXPIRES=
INSTAGRAM_USER_ID=

# May EVO use a weekly check by Claude Code in the cloud? yes or no
WEEKLY_CLOUD_CHECK=

# EVO fills these in by itself after you sign in to Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_KEY=
SUPABASE_SECRET_KEY=
SUPABASE_PROJECT=
SUPABASE_DB_PASSWORD=

# EVO fills this in by itself after you sign in to Vercel
SITE_URL=

# EVO makes these by itself, for reminders on your phone
NEXT_PUBLIC_PUSH_KEY=
PUSH_PRIVATE_KEY=
SCAN_SECRET=
`;
const text = () => (existsSync(FILE) ? readFileSync(FILE, "utf8") : TEMPLATE);
export const value = (k) => text().match(new RegExp(`^${k}=(.*)$`, "m"))?.[1].trim() ?? "";
export function put(k, v) { let t = text(); const line = `${k}=${String(v).trim()}`; t = new RegExp(`^${k}=.*$`, "m").test(t) ? t.replace(new RegExp(`^${k}=.*$`, "m"), () => line) : t.trimEnd() + "\n" + line + "\n"; writeFileSync(FILE, t); chmodSync(FILE, 0o600); }

const say = (s = "") => process.stdout.write(s + "\n");
const ask = (q) => new Promise((done) => { const r = createInterface({ input: process.stdin, output: process.stdout }); r.question(q, (a) => { r.close(); done(a.trim()); }); });
// Shows only how many characters arrived, never the key itself
function secret(q) {
  if (!process.stdin.isTTY) return ask(q);
  return new Promise((done) => {
    process.stdout.write(q); let v = ""; const i = process.stdin; i.setRawMode(true); i.resume(); i.setEncoding("utf8");
    const end = (x) => { i.setRawMode(false); i.pause(); i.removeListener("data", on); process.stdout.write(x ? `(${x.length} characters, hidden)\n` : "(skipped)\n"); done(x); };
    const on = (chunk) => { for (const c of chunk.replace(/\x1b\[20[01]~/g, "")) { if (c === "\u0003") { process.stdout.write("\nStopped. Run npm run setup to carry on.\n"); process.exit(1); } if (c === "\r" || c === "\n") return end(v.trim()); if (c === "\u007f") v = v.slice(0, -1); else if (c >= " ") v += c; } };
    i.on("data", on);
  });
}
const open = (u) => { if (!process.env.EVO_NO_OPEN) spawnSync("open", [u]); say(`  Opened ${u}`); };
const quiet = (bin, args) => spawnSync(BIN + bin, args, { encoding: "utf8", timeout: 60000, stdio: ["ignore", "pipe", "pipe"] }).status === 0;
const api = async (url, o = {}) => { try { const r = await fetch(url, { ...o, signal: AbortSignal.timeout(20000) }); return { ok: r.ok, status: r.status, body: await r.json().catch(() => ({})) }; } catch { return { ok: false, status: 0, body: {} }; } };
const why = (r) => (r.status === 0 ? "No answer. Is the internet on?" : r.body?.error?.message ?? r.body?.detail?.error ?? `The service answered ${r.status}.`);

// ---- Tests. Each says only whether it works.
export const test = {
  supabase: async () => quiet("supabase", ["orgs", "list"]),
  vercel: async () => quiet("vercel", ["whoami"]),
  gemini: async (k) => { const r = await api("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1", { headers: { "x-goog-api-key": k } }); return r.ok || why(r); },
  youtube: async (k) => { const r = await api("https://www.googleapis.com/youtube/v3/i18nRegions?part=id", { headers: { "x-goog-api-key": k } }); return r.ok || why(r); },
  tavily: async (k) => { const r = await api("https://api.tavily.com/usage", { headers: { authorization: `Bearer ${k}` } }); return r.ok || why(r); },
};
// Swaps the one-hour token for a 60-day one, finds your account number, and reads one public account to prove it works
export async function instagram(id, key, short) {
  const swap = await api(`${G}/oauth/access_token`, { method: "POST", body: new URLSearchParams({ grant_type: "fb_exchange_token", client_id: id, client_secret: key, fb_exchange_token: short }) }); if (!swap.body.access_token) return why(swap);
  const token = swap.body.access_token, head = { headers: { authorization: `Bearer ${token}` } }, ends = new Date(Date.now() + (swap.body.expires_in ?? 5184000) * 1000).toISOString();
  const pages = await api(`${G}/me/accounts?fields=name,instagram_business_account`, head), me = pages.body.data?.find((p) => p.instagram_business_account)?.instagram_business_account.id;
  if (!me) return pages.ok ? "The token works, but no Facebook Page with a linked Instagram account came back. Link them, then make the token again and tick both the Page and the Instagram account." : why(pages);
  const look = await api(`${G}/${me}?fields=business_discovery.username(instagram){media_count}`, head); if (!look.ok) return why(look);
  put("META_APP_ID", id); put("META_APP_SECRET", key); put("INSTAGRAM_TOKEN", token); put("INSTAGRAM_TOKEN_EXPIRES", ends); put("INSTAGRAM_USER_ID", me); return true;
}

async function keyStep(name, env, url, steps, check) {
  if (!again && value(env) && (await check(value(env))) === true) return say(green("  Already working.")), true;
  for (const s of steps) say("  " + s); await ask("  Press Enter to open the page, or type s to skip: ").then((a) => { if (a.toLowerCase() === "s") throw "skip"; }); open(url);
  for (;;) { const k = await secret(`  Paste the ${name} key here and press Enter: `); if (!k) return false; const r = await check(k); if (r === true) { put(env, k); say(green("  It works.")); return true; } say(red(`  That didn't work. ${r}`)); say("  Try again, or press Enter to skip."); }
}
async function login(bin, args, check) {
  if (await check()) return say(green("  Already signed in.")), true; if ((await ask("  Press Enter to start, or type s to skip: ")).toLowerCase() === "s") throw "skip";
  spawnSync(BIN + bin, args, { stdio: "inherit" }); const ok = await check(); say(ok ? green("  Signed in.") : red("  Not signed in yet. You can run npm run setup again.")); return ok;
}

const STEPS = [
  ["Supabase, for your private login, database and reminders", async () => { say("  A browser page opens. Sign in with GitHub, or make a free account, then allow access."); say("  If it asks for a plan, choose Free. If it asks for a card, stop and skip this step."); return login("supabase", ["login"], test.supabase); }],
  ["Vercel, to put EVO on your iPhone", async () => { say("  A browser page opens. Continue with GitHub, choose the free Hobby plan, then allow access."); return login("vercel", ["login"], test.vercel); }],
  ["Instagram, for organisers' posts and reels", async () => {
    // Renewing: the account, the Page and the app already exist, so only a new token is needed
    let id = value("META_APP_ID"), key = value("META_APP_SECRET"); const renew = again && id && key;
    if (!again && value("INSTAGRAM_TOKEN") && value("INSTAGRAM_USER_ID")) { const r = await api(`${G}/${value("INSTAGRAM_USER_ID")}?fields=id`, { headers: { authorization: `Bearer ${value("INSTAGRAM_TOKEN")}` } }); if (r.ok) return say(green("  Already working.")), true; }
    if (!renew) {
    say(bold("  Part 1 of 3: join Instagram and a Facebook Page, on your phone"));
    for (const l of ["1. Open Instagram and switch to your separate EVO account, not your personal one.", "2. Settings, Account type and tools, Switch to professional account, Creator. A personal account can't be joined to a Page.", "3. Go to that account's profile, tap Edit profile, then Page (under Public business information).", "4. Tap Connect an existing Page and pick yours, or Create a new Facebook Page. Log in to Facebook when it asks.", "5. Open Edit profile again. Page should now show the Page's name. That means it worked."]) say(`  ${l}`);
    const joined = (await ask("  Type y if it shows the Page's name, n if it failed, or s to skip Instagram for now: ")).toLowerCase(); if (joined === "s") throw "skip";
    if (joined === "n") { say(bold("  The other way round, on this Mac")); open("https://www.facebook.com/pages/?category=your_pages"); for (const l of ["1. Log in with the Facebook account that made the Page, open the Page, and click Switch. This is the step most people miss.", "2. Now click your picture at the top right, then Settings and privacy, then Settings.", "3. In the left menu open Linked accounts, find Instagram, click View, then Connect account.", "4. Log in with the separate EVO account, not your personal one, and allow it.", "If it says the account or the Page is already connected, disconnect the old one in that same place first."]) say(`  ${l}`); if ((await ask("  Press Enter when Linked accounts shows your Instagram name, or type s to skip: ")).toLowerCase() === "s") throw "skip"; }
    say(bold("  Part 2 of 3: your own Meta app, on this Mac")); open("https://developers.facebook.com/apps/");
    for (const l of ["1. Log in with the same Facebook account. Register as a developer if it asks.", "2. Click Create App and name it anything.", '3. For the use case choose "Manage messaging and content on Instagram". You can connect a business later.', '4. On the app\'s Dashboard click "Customize the Manage messaging and content on Instagram use case".', '5. In the left menu choose "API setup with Facebook Login", then click "Add all required permissions".', "6. In the same place open Permissions and features, and add instagram_manage_insights.", "7. Open App settings, then Basic. Your App ID and App secret are there."]) say(`  ${l}`);
    id = await ask("  Paste the App ID, or press Enter to stop here: "); if (!id) return false; key = await secret("  Paste the App secret (it stays hidden): "); if (!key) return false;
    }
    say(bold(renew ? "  A new access token" : "  Part 3 of 3: the access token")); open("https://developers.facebook.com/tools/explorer/");
    for (const l of ["1. At the top right, under Meta App, pick your app.", "2. Under Permissions add these five: instagram_basic, instagram_manage_insights, pages_show_list, pages_read_engagement, business_management.", "3. Click Generate Access Token. When it asks, tick your Page and your Instagram account, then allow.", "4. Copy the long token from the box at the top."]) say(`  ${l}`);
    for (;;) { const t = await secret("  Paste the token: "); if (!t) return false; const r = await instagram(id, key, t); if (r === true) { say(green("  It works. The token lasts 60 days, and EVO warns you before it ends.")); return true; } say(red(`  That didn't work. ${r}`)); say("  Try a new token, or press Enter to skip."); }
  }],
  ["Google AI Studio, for reading posters", () => keyStep("Google AI", "GEMINI_API_KEY", "https://aistudio.google.com/apikey", ["Sign in, accept the terms if you agree, then click Create API key.", "The project must have no billing. If its row shows a paid plan, use another project.", "Only public event text and posters are sent. Google's free tier may let its staff read them."], test.gemini)],
  ["YouTube, for organisers' videos and Shorts", () => keyStep("YouTube", "YOUTUBE_API_KEY", "https://console.cloud.google.com/apis/library/youtube.googleapis.com", ["Pick or make a project with no billing, then click Enable.", "Then open Credentials, click Create credentials, choose API key, and copy it."], test.youtube)],
  ["Tavily, for the nightly web search of public posts", () => keyStep("Tavily", "TAVILY_API_KEY", "https://app.tavily.com", ["Make a free account. The key is on the first page. No card is needed."], test.tavily)],
  ["Three quick questions", async () => {
    if (!value("OWNER_EMAIL")) { const e = await ask("  Which email will you sign in to EVO with? "); if (/^\S+@\S+\.\S+$/.test(e)) put("OWNER_EMAIL", e); }
    const y = await ask("  Which year of college are you in: 1, 2, 3 or 4? "); if (/^[1-4]$/.test(y)) { mkdirSync(ROOT + "data/private", { recursive: true }); const f = ROOT + "data/private/me.json", old = existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : {}; writeFileSync(f, JSON.stringify({ ...old, year: ["First year", "Second year", "Third year", "Fourth year"][y - 1] }, null, 1) + "\n"); chmodSync(f, 0o600); }
    const w = await ask("  May EVO use a weekly check by Claude Code in the cloud? It uses your Claude plan's limits, with no extra bill. yes or no: "); if (/^(y|yes|n|no)$/i.test(w)) put("WEEKLY_CLOUD_CHECK", /^y/i.test(w) ? "yes" : "no"); return true;
  }],
];

/** "npm run setup instagram" does just that step, even when the key still works. That is how a token is renewed. */
export const pick = (word = "") => { const w = word.toLowerCase().trim(); return w ? STEPS.filter(([n]) => n.toLowerCase().split(/[ ,]/)[0].startsWith(w) || (w === "questions" && /questions/.test(n))) : STEPS; };
let again = false;
async function main(word) {
  if (!existsSync(FILE)) { writeFileSync(FILE, TEMPLATE); chmodSync(FILE, 0o600); }
  say(bold("\nEVO setup")); say("Do as many steps as you like. Everything here is free. If a page asks for a payment card, skip that step.\n"); const out = [], list = pick(word); again = list.length < STEPS.length;
  if (!list.length) return say(`There is no step called "${word}". Type one of these after npm run setup: ${STEPS.map(([n]) => n.split(/[ ,]/)[0].toLowerCase().replace("three", "questions")).join(", ")}\n`);
  for (const [i, [name, run]] of list.entries()) { say(bold(list.length > 1 ? `Step ${i + 1} of ${list.length}: ${name}` : name)); let ok = false; try { ok = await run(); } catch (e) { if (e !== "skip") throw e; say("  Skipped."); } out.push([name, ok]); say(); }
  say(bold("Finished")); for (const [n, ok] of out) say(`  ${ok ? green("Works  ") : "Skipped"}  ${n}`); if (value("OWNER_EMAIL") && (await test.supabase()) && (await test.vercel())) { const c = await import("./connect.mjs"); await c.main(); } else say("\nTo put EVO on your iPhone, do the Supabase and Vercel steps and give your email, then run npm run setup again.\n");
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { if (process.argv[2] === "file") { if (!existsSync(FILE)) { writeFileSync(FILE, TEMPLATE); chmodSync(FILE, 0o600); } say("Made .env.local with empty lines"); } else { try { await main(process.argv[2]); } catch (e) { say(red(`\n${e.message}\n`)); process.exitCode = 1; } process.exit(process.exitCode ?? 0); } }
