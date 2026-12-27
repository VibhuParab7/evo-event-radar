// Turns the free-licensed photos into the three print styles used by the designs:
//   dots  (A) halftone, one ink      lines (B) line-screen, one ink      px (C) small grey image, dithered live in the browser
// Usage: node scripts/make-prints.mjs <folder with jpgs> <output folder> [name name ...]
import { openChrome } from "./lib-chrome.mjs";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const [src, out, ...only] = process.argv.slice(2);
const LANES = 2; const names = readdirSync(src).filter((f) => f.endsWith(".jpg") && !f.startsWith("unused")).map((f) => f.slice(0, -4)).filter((n) => !only.length || only.includes(n));

const work = async (dataUrl, name) => {
  const img = new Image(); img.src = dataUrl; await new Promise((ok, no) => { img.onload = ok; img.onerror = no; });
  const grey = (w, h) => { // resized, auto-levelled, lightly sharpened
    const c = new OffscreenCanvas(w, h), x = c.getContext("2d", { willReadFrequently: true }); x.imageSmoothingQuality = "high";
    const r = Math.max(w / img.width, h / img.height); x.drawImage(img, (w - img.width * r) / 2, (h - img.height * r) / 2, img.width * r, img.height * r);
    const d = x.getImageData(0, 0, w, h).data, g = new Float32Array(w * h), hist = new Uint32Array(256);
    for (let i = 0; i < g.length; i++) { g[i] = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]; hist[g[i] | 0]++; }
    let lo = 0, hi = 255, a = 0; for (; a < g.length * 0.015; lo++) a += hist[lo]; for (a = 0; a < g.length * 0.03; hi--) a += hist[hi];
    const k = Math.max(2, Math.round(w / 160)), blur = new Float32Array(g.length), tmp = new Float32Array(g.length);
    for (let y = 0; y < h; y++) { let s = 0; for (let i = -k; i <= k; i++) s += g[y * w + Math.min(w - 1, Math.max(0, i))]; for (let i = 0; i < w; i++) { tmp[y * w + i] = s / (2 * k + 1); s += g[y * w + Math.min(w - 1, i + k + 1)] - g[y * w + Math.max(0, i - k)]; } }
    for (let i = 0; i < w; i++) { let s = 0; for (let y = -k; y <= k; y++) s += tmp[Math.min(h - 1, Math.max(0, y)) * w + i]; for (let y = 0; y < h; y++) { blur[y * w + i] = s / (2 * k + 1); s += tmp[Math.min(h - 1, y + k + 1) * w + i] - tmp[Math.max(0, y - k) * w + i]; } }
    for (let i = 0; i < g.length; i++) g[i] = Math.min(1, Math.max(0, (g[i] + 0.7 * (g[i] - blur[i]) - lo) / (hi - lo)));
    return g;
  };
  const save = async (w, h, ink, type = "image/webp", q = 1) => { const c = new OffscreenCanvas(w, h), x = c.getContext("2d"), im = x.createImageData(w, h); ink(im.data); x.putImageData(im, 0, 0); const b = new Uint8Array(await (await c.convertToBlob({ type, quality: q })).arrayBuffer()); let s = ""; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
  const W = 1240, H = 930, g = grey(W, H), at = (x, y) => g[Math.min(H - 1, Math.max(0, y | 0)) * W + Math.min(W - 1, Math.max(0, x | 0))];
  const dots = (cell, deg, curve) => (d) => { const t = (deg * Math.PI) / 180, cs = Math.cos(t), sn = Math.sin(t);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = (x * cs + y * sn) / cell, v = (-x * sn + y * cs) / cell, cu = Math.floor(u) + 0.5, cv = Math.floor(v) + 0.5; const px = (cu * cs - cv * sn) * cell, py = (cu * sn + cv * cs) * cell; const ink = curve(1 - at(px, py)); const r = Math.sqrt(ink) * 0.74; const on = Math.hypot(u - cu, v - cv) < r; d[(y * W + x) * 4 + 3] = on ? 255 : 0; } };
  const lines = (pitch) => (d) => { for (let y = 0; y < H; y++) { const row = Math.floor(y / pitch), mid = (row + 0.5) * pitch; for (let x = 0; x < W; x++) { const ink = Math.pow(1 - at(x, mid), 1.15); d[(y * W + x) * 4 + 3] = Math.abs(y + 0.5 - mid) < (ink * pitch) / 2 * 1.02 ? 255 : 0; } } };
  const r = {};
  r["-dots"] = await save(W, H, dots(7.5, 45, (k) => Math.pow(k, 1.25)));      // shadows, fine
  r["-big"] = await save(W, H, dots(15, 45, (k) => Math.pow(k, 1.1)));          // wall-size print
  r["-lines"] = await save(W, H, lines(9));
  const pw = 520, ph = 390, p = grey(pw, ph); r["-px"] = await save(pw, ph, (d) => { for (let i = 0; i < p.length; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = Math.round(p[i] * 255); d[i * 4 + 3] = 255; } }, "image/webp", 0.82);
  return r;
};

const chrome = await openChrome(); const t0 = Date.now();
await Promise.all([...Array(LANES).keys()].map(async (lane) => {
  const page = await chrome.newPage({ width: 300, height: 200 }); await page.send("Page.setWebLifecycleState", { state: "active" }).catch(() => {});
  for (const n of names.filter((_, i) => i % LANES === lane)) {
    const url = "data:image/jpeg;base64," + readFileSync(join(src, n + ".jpg")).toString("base64");
    const r = await page.run(`(${work})(${JSON.stringify(url)}, ${JSON.stringify(n)})`); const kb = [];
    for (const [k, v] of Object.entries(r)) { const b = Buffer.from(v, "base64"); writeFileSync(join(out, n + k + ".webp"), b); kb.push(k.slice(1) + " " + (b.length / 1024 | 0) + "K"); }
    console.log(n.padEnd(11), kb.join("  "));
  }
}));
await chrome.close(); console.log("done in", ((Date.now() - t0) / 1000).toFixed(1), "s");
