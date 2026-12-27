"use client";
// Turns a PDF ticket into pictures on this device, once. Pictures open on any phone, at any size, with no signal.
import { GlobalWorkerOptions, getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
GlobalWorkerOptions.workerSrc = "/vendor/pdf-worker.mjs";
/** Cuts away the blank edges, so the QR code is as big as it can be on a phone. An empty page gives nothing. */
function trim(c: HTMLCanvasElement) {
  const x = c.getContext("2d", { willReadFrequently: true })!, { width: w, height: h } = c, d = x.getImageData(0, 0, w, h).data; let l = w, r = 0, t = h, b = 0; for (let j = 0; j < h; j += 2) for (let i = 0; i < w; i += 2) { const n = (j * w + i) * 4; if (d[n] < 236 || d[n + 1] < 236 || d[n + 2] < 236) { if (i < l) l = i; if (i > r) r = i; if (j < t) t = j; if (j > b) b = j; } }
  if (r <= l || b <= t) return null; const p = 28, o = document.createElement("canvas"); l = Math.max(0, l - p); t = Math.max(0, t - p); o.width = Math.min(w, r + p) - l; o.height = Math.min(h, b + p) - t; const y = o.getContext("2d")!; y.fillStyle = "#fff"; y.fillRect(0, 0, o.width, o.height); y.drawImage(c, -l, -t); return o;
}
export async function pages(file: Blob, most = 6): Promise<string[]> {
  const job = getDocument({ data: new Uint8Array(await file.arrayBuffer()), enableXfa: false }), doc = await job.promise, out: string[] = [];
  for (let n = 1; n <= Math.min(most, doc.numPages); n++) { const p = await doc.getPage(n), v = p.getViewport({ scale: 1800 / p.getViewport({ scale: 1 }).width }), c = document.createElement("canvas"); c.width = Math.round(v.width); c.height = Math.round(Math.min(v.height, 4200)); await p.render({ canvas: c, viewport: v, background: "#fff" }).promise; const k = trim(c); if (k) out.push(k.toDataURL("image/jpeg", 0.88)); c.width = 0; }
  await job.destroy(); return out;
}
