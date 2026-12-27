// Turns the free-licensed pictures of cities and campuses into one-ink engraved stamps for the Abroad pages.
// Usage: node scripts/make-stamps.mjs <folder with jpgs> <output folder> <crops.json> [name name ...]
// crops.json: { "name": [centre x 0-1, centre y 0-1, zoom, gamma?] }. Zoom 1 fills the stamp. Below 1 a tall tower fits whole, and its sides fade into the paper.
import { openChrome } from "./lib-chrome.mjs"; import { readdirSync, readFileSync, writeFileSync } from "node:fs"; import { join } from "node:path";
const [src, out, cropFile, ...only] = process.argv.slice(2), crops = JSON.parse(readFileSync(cropFile, "utf8")), STYLE = process.env.STYLE ?? "lines";
const names = readdirSync(src).filter((f) => f.endsWith(".jpg")).map((f) => f.slice(0, -4)).filter((n) => crops[n] && (!only.length || only.includes(n)));

const work = async (dataUrl, [fx, fy, zoom, gamma = 1], style) => {
  const img = new Image(); img.src = dataUrl; await new Promise((ok, no) => { img.onload = ok; img.onerror = no; });
  const W = 504, H = 368, c = new OffscreenCanvas(W, H), x = c.getContext("2d", { willReadFrequently: true }); x.imageSmoothingQuality = "high"; x.fillStyle = "#fff"; x.fillRect(0, 0, W, H);
  const r = Math.max(W / img.width, H / img.height) * zoom, w = img.width * r, h = img.height * r, at = (len, box, f) => (len <= box ? (box - len) / 2 : Math.min(0, Math.max(box - len, box / 2 - len * f))), left = at(w, W, fx), top = at(h, H, fy); x.drawImage(img, left, top, w, h);
  const d = x.getImageData(0, 0, W, H).data, g = new Float32Array(W * H), hist = new Uint32Array(256); let n = 0;
  for (let i = 0; i < g.length; i++) { g[i] = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]; const px = i % W; if (px >= left && px < left + w) { hist[g[i] | 0]++; n++; } }
  let lo = 0, hi = 255, a = 0; for (; a < n * 0.02; lo++) a += hist[lo]; for (a = 0; a < n * 0.04; hi--) a += hist[hi];
  const k = 5, blur = new Float32Array(g.length), tmp = new Float32Array(g.length);
  for (let y = 0; y < H; y++) { let s = 0; for (let i = -k; i <= k; i++) s += g[y * W + Math.min(W - 1, Math.max(0, i))]; for (let i = 0; i < W; i++) { tmp[y * W + i] = s / (2 * k + 1); s += g[y * W + Math.min(W - 1, i + k + 1)] - g[y * W + Math.max(0, i - k)]; } }
  for (let i = 0; i < W; i++) { let s = 0; for (let y = -k; y <= k; y++) s += tmp[Math.min(H - 1, Math.max(0, y)) * W + i]; for (let y = 0; y < H; y++) { blur[y * W + i] = s / (2 * k + 1); s += tmp[Math.min(H - 1, y + k + 1) * W + i] - tmp[Math.max(0, y - k) * W + i]; } }
  const fade = (px) => { if (w >= W) return 1; const m = Math.min(px - left, left + w - px); return m <= 0 ? 0 : Math.min(1, m / 46); };
  for (let i = 0; i < g.length; i++) { const v = Math.min(1, Math.max(0, (g[i] + 1.1 * (g[i] - blur[i]) - lo) / (hi - lo))); g[i] = Math.pow(1 - v, gamma) * fade(i % W); } // g is now ink, 0 to 1
  const ink = (px, py) => g[Math.min(H - 1, Math.max(0, py | 0)) * W + Math.min(W - 1, Math.max(0, px | 0))], im = x.createImageData(W, H), o = im.data;
  for (let y = 0; y < H; y++) for (let px = 0; px < W; px++) { let on = 0;
    if (style === "dots") { const cell = 7, t = Math.PI / 4, cs = Math.cos(t), sn = Math.sin(t), u = (px * cs + y * sn) / cell, v = (-px * sn + y * cs) / cell, cu = Math.floor(u) + 0.5, cv = Math.floor(v) + 0.5; on = Math.hypot(u - cu, v - cv) < Math.sqrt(Math.pow(ink((cu * cs - cv * sn) * cell, (cu * sn + cv * cs) * cell), 1.15)) * 0.74 ? 1 : 0; }
    else { // engraved: one set of lines that swell with the shadow, and a second set that crosses it in the darkest parts
      const p = 6.2, wave = Math.sin(px / 34) * 1.6, v = (y + wave) / p, m = Math.abs(v - Math.floor(v) - 0.5) * 2, k1 = ink(px, y), t1 = 0.1 + 0.86 * Math.pow(k1, 1.05); const l1 = k1 > 0.07 ? Math.min(1, Math.max(0, (t1 - m) * p / 2 + 0.5)) : 0;
      const q = (px * 0.82 + y * 0.57) / p, m2 = Math.abs(q - Math.floor(q) - 0.5) * 2, k2 = Math.max(0, (k1 - 0.5) / 0.5), l2 = style === "cross" && k2 > 0.02 ? Math.min(1, Math.max(0, (0.08 + 0.6 * k2 - m2) * p / 2 + 0.5)) : 0; on = Math.max(l1, l2); }
    o[(y * W + px) * 4 + 3] = on > 0.5 ? 255 : 0; } // pure ink or bare paper: a tenth of the size, and the screen smooths it
  x.clearRect(0, 0, W, H); x.putImageData(im, 0, 0); const b = new Uint8Array(await (await c.convertToBlob({ type: "image/webp", quality: 0.7 })).arrayBuffer()); let s = ""; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s);
};
const chrome = await openChrome(process.env.PORT ? { port: Number(process.env.PORT) } : {}), page = await chrome.newPage({ width: 300, height: 200 }); let kb = 0;
for (const n of names) { const b = Buffer.from(await page.run(`(${work})(${JSON.stringify("data:image/jpeg;base64," + readFileSync(join(src, n + ".jpg")).toString("base64"))}, ${JSON.stringify(crops[n])}, ${JSON.stringify(STYLE)})`), "base64"); writeFileSync(join(out, `go-${n}.webp`), b); kb += b.length / 1024; }
await chrome.close(); console.log(`${names.length} stamps, ${kb | 0} KB in all`);
