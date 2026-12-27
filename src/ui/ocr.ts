"use client";
// Reads the words in a picture, on this device. The reader's own files come from EVO, and the picture is sent nowhere.
import type { Worker } from "tesseract.js";
export type Words = { text: string; big: string };
let made: Promise<Worker> | null = null, tell: (n: number) => void = () => {};
async function draw(file: Blob, side: number, least = 0) {
  const url = URL.createObjectURL(file); try { const img = new Image(); img.src = url; await img.decode(); const w = img.naturalWidth, h = img.naturalHeight; if (!w || !h) throw new Error("empty picture"); const k = Math.min(side / Math.max(w, h), Math.max(1, least / Math.min(w, h))), c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k); const x = c.getContext("2d")!; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = "high"; x.drawImage(img, 0, 0, c.width, c.height); return c; } finally { URL.revokeObjectURL(url); }
}
/** Posters shout in colour. Each pixel keeps only how far it stands from its background, so pink on black reads like ink on paper. */
function plain(c: HTMLCanvasElement, how: "grey" | "strong") {
  const o = document.createElement("canvas"); o.width = c.width; o.height = c.height; const x = o.getContext("2d")!; x.drawImage(c, 0, 0); const d = x.getImageData(0, 0, o.width, o.height), p = d.data, v = new Uint8ClampedArray(p.length / 4); let sum = 0;
  for (let i = 0, j = 0; i < p.length; i += 4, j++) { v[j] = how === "strong" ? Math.max(p[i], p[i + 1], p[i + 2]) : 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]; sum += v[j]; }
  const dark = sum / v.length < 118; for (let i = 0, j = 0; i < p.length; i += 4, j++) { const n = dark ? 255 - v[j] : v[j]; p[i] = p[i + 1] = p[i + 2] = n; p[i + 3] = 255; } x.putImageData(d, 0, 0); return o;
}
async function reader() {
  return (made ??= (async () => { const { createWorker, OEM, PSM } = await import("tesseract.js"), w = await createWorker("eng", OEM.LSTM_ONLY, { workerPath: "/vendor/ocr/worker.min.js", corePath: "/vendor/ocr", langPath: "/vendor/ocr", workerBlobURL: false, logger: (m: { status: string; progress: number }) => { if (m.status === "recognizing text") tell(m.progress); } }); await w.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT, preserve_interword_spaces: "1" }); return w; })().catch((e) => { made = null; throw e; }));
}
type Line = { text: string; h: number; y: number; sure: number };
const clean = (s: string) => s.replace(/[|~_=<>\\]+/g, " ").replace(/\s+/g, " ").trim(), real = (l: Line) => l.sure > 48 && (l.text.match(/[a-z0-9]/gi)?.length ?? 0) >= Math.max(2, l.text.length * 0.55);
/** Reads it twice, once as grey and once by brightness, and keeps whichever made more sense. */
export async function readPicture(file: Blob, progress: (n: number) => void): Promise<Words> {
  const c = await draw(file, 2200, 1000), w = await reader(); let best: Line[] = [], score = -1;
  for (const [i, how] of (["grey", "strong"] as const).entries()) {
    tell = (n) => progress((i + n) / 2); const { data } = await w.recognize(plain(c, how), {}, { blocks: true, text: false }), L: Line[] = (data.blocks ?? []).flatMap((b) => b.paragraphs).flatMap((p) => p.lines).map((l) => ({ text: clean(l.text), h: l.bbox.y1 - l.bbox.y0, y: l.bbox.y0, sure: l.confidence })).filter(real).sort((a, b) => a.y - b.y || a.h - b.h), s = L.reduce((n, l) => n + l.text.length * (l.sure / 100) ** 2, 0); if (s > score) { best = L; score = s; }
  }
  tell = () => {}; const words = best.filter((l) => /[a-z]{3}/i.test(l.text)), top = Math.max(0, ...words.filter((l) => l.text.length < 60).map((l) => l.h)), at = words.findIndex((l) => l.h === top), big: Line[] = at < 0 ? [] : [words[at]];
  for (const step of [-1, 1]) for (let i = at + step; at >= 0 && i >= 0 && i < words.length && big.length < 4; i += step) { const l = words[i], near = step < 0 ? big[0] : big.at(-1)!; if (l.h < top * 0.68 || Math.abs(l.y - near.y) > top * 2.2) break; if (step < 0) big.unshift(l); else big.push(l); }
  return { text: best.map((l) => l.text).join("\n"), big: big.map((l) => l.text).join(" ") };
}
/** A small copy to keep with the event, so the poster opens with no signal. */
export async function small(file: Blob): Promise<string> { const c = await draw(file, 1100); for (const q of [0.78, 0.6, 0.45]) { const u = c.toDataURL("image/jpeg", q); if (u.length < 260000 || q === 0.45) return u; } return ""; }
