// A tiny driver for the Chrome already on this computer. It uses a separate, empty profile, never your own.
// Used to read pages that are drawn by JavaScript, and to take screenshots of EVO at iPhone and Mac sizes.
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const PLACES = [process.env.CHROME_PATH, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"];

export async function openChrome({ userAgent, port } = {}) {
  // With a port, it talks to a test browser that is already open, which saves starting one each time.
  let proc = null, profile = null, wsUrl = port ? (await fetch(`http://127.0.0.1:${port}/json/version`).then((r) => r.json()).catch(() => null))?.webSocketDebuggerUrl : null; const shared = !!wsUrl;
  if (!wsUrl) {
  const bin = PLACES.find((p) => p && existsSync(p));
  if (!bin) throw new Error("Chrome was not found on this computer");
  profile = await mkdtemp(join(tmpdir(), "evo-chrome-"));
  const flags = ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check", "--hide-scrollbars", "--mute-audio", "--disable-extensions", "--disable-sync"];
  if (userAgent) flags.push(`--user-agent=${userAgent}`);
  proc = spawn(bin, [...flags, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  wsUrl = await new Promise((ok, no) => {
    let log = "";
    const t = setTimeout(() => no(new Error("Chrome did not start in 15 s")), 15000);
    proc.stderr.on("data", (d) => { log += d; const m = log.match(/ws:\/\/[^\s]+/); if (m) { clearTimeout(t); ok(m[0]); } });
    proc.on("exit", (c) => no(new Error(`Chrome closed early (${c})`)));
  });
  }
  const ws = new WebSocket(wsUrl);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error("could not talk to Chrome")); });
  let id = 0; const waiting = new Map(); const listeners = new Set();
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) { const w = waiting.get(d.id); waiting.delete(d.id); d.error ? w.no(new Error(d.error.message)) : w.ok(d.result); }
    else for (const l of listeners) l(d);
  };
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => { const n = ++id; waiting.set(n, { ok, no }); ws.send(JSON.stringify({ id: n, method, params, sessionId })); });

  async function newPage({ width = 1280, height = 832, scale = 1, mobile = false, reducedMotion = false, dark } = {}) {
    const { targetId } = await send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
    const s = (m, p) => send(m, p, sessionId);
    const messages = [];
    listeners.add((d) => {
      if (d.sessionId !== sessionId) return;
      if (d.method === "Runtime.exceptionThrown") messages.push("ERROR " + (d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text));
      if (d.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(d.params.type)) messages.push(d.params.type + " " + d.params.args.map((a) => a.value ?? a.description ?? "").join(" "));
      if (d.method === "Network.loadingFailed" && !d.params.canceled) messages.push("network " + d.params.errorText);
      if (d.method === "Network.responseReceived" && d.params.response.status >= 400) messages.push(`HTTP ${d.params.response.status} ${d.params.response.url}`);
    });
    await Promise.all([s("Page.enable"), s("Runtime.enable"), s("Network.enable")]);
    await s("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile });
    if (mobile) await s("Emulation.setTouchEmulationEnabled", { enabled: true });
    await s("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: reducedMotion ? "reduce" : "no-preference" }, ...(dark === undefined ? [] : [{ name: "prefers-color-scheme", value: dark ? "dark" : "light" }])] });
    const page = {
      messages, send: s,
      async goto(url, { wait = 800, timeout = 25000 } = {}) {
        const loaded = new Promise((ok) => { const l = (d) => { if (d.sessionId === sessionId && d.method === "Page.loadEventFired") { listeners.delete(l); ok(); } }; listeners.add(l); });
        const nav = await s("Page.navigate", { url });
        if (nav.errorText) throw new Error(nav.errorText);
        let late; await Promise.race([loaded, new Promise((r) => { late = setTimeout(r, timeout); })]); clearTimeout(late);
        await new Promise((r) => setTimeout(r, wait));
      },
      async run(expression) {
        const r = await s("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
        return r.result.value;
      },
      async shot({ full = false, clip, format = "png", quality } = {}) {
        const r = await s("Page.captureScreenshot", { format, quality, captureBeyondViewport: full || !!clip, ...(clip ? { clip: { scale: 1, ...clip } } : full ? { clip: { x: 0, y: 0, scale: 1, ...(await page.run("({width:document.documentElement.clientWidth,height:document.documentElement.scrollHeight})")) } } : {}) });
        return Buffer.from(r.data, "base64");
      },
      async tap(selector) {
        const p = await page.run(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)return null;e.scrollIntoView({block:"center"});const r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()`);
        if (!p) throw new Error(`nothing matches ${selector}`);
        for (const type of ["mousePressed", "mouseReleased"]) await s("Input.dispatchMouseEvent", { type, ...p, button: "left", clickCount: 1 });
        await new Promise((r) => setTimeout(r, 350));
      },
      close: () => send("Target.closeTarget", { targetId }),
    };
    return page;
  }
  return {
    newPage,
    async close() {
      if (shared) { ws.close(); return; }
      let late; try { await Promise.race([send("Browser.close"), new Promise((r) => { late = setTimeout(r, 2000); })]); } catch {} clearTimeout(late);
      ws.close(); if (proc.exitCode === null) proc.kill(); proc.stderr?.destroy(); proc.unref();
      await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
    },
  };
}
