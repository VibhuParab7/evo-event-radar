// Turns a public PDF, such as a college's yearly calendar, into rows of text. Nothing in the file is run, only its text is read.
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
type Bit = { str?: string; transform?: number[]; width?: number };
export async function pdfRows(bytes: Uint8Array, max = 60): Promise<string[]> {
  const task = getDocument({ data: bytes, isEvalSupported: false, useSystemFonts: true, disableFontFace: true, verbosity: 0 } as Parameters<typeof getDocument>[0]), doc = await task.promise, out: string[] = [];
  try {
    for (let i = 1; i <= Math.min(doc.numPages, max); i++) {
      const bits = ((await (await doc.getPage(i)).getTextContent()).items as Bit[]).filter((b) => b.str?.trim() && b.transform).map((b) => ({ s: b.str!, x: b.transform![4], y: b.transform![5], w: b.width ?? 0 })).sort((a, b) => b.y - a.y || a.x - b.x), rows: { y: number; l: typeof bits }[] = [];
      for (const b of bits) { const r = rows.at(-1); if (r && Math.abs(r.y - b.y) < 4) r.l.push(b); else rows.push({ y: b.y, l: [b] }); }
      // Words that touch are one word. A wide gap is a new column, kept as a bar so a date and its event stay apart.
      for (const r of rows) { r.l.sort((a, b) => a.x - b.x); let s = "", end = -1; for (const b of r.l) { const gap = b.x - end; s += end < 0 ? b.s : gap > 14 ? ` | ${b.s}` : gap > .8 ? ` ${b.s}` : b.s; end = b.x + b.w; } out.push(s.replace(/\s+/g, " ").trim()); }
    }
  } finally { await task.destroy(); }
  return out.filter(Boolean);
}

/** Every run of words with its place on the page, measured from the top left. For posters and calendars set in columns, where rows alone would mix two events. */
export type Box = { x: number; y: number; w: number; h: number; s: string };
export async function pdfBoxes(bytes: Uint8Array, max = 24): Promise<Box[][]> {
  const task = getDocument({ data: bytes.slice(), isEvalSupported: false, useSystemFonts: true, disableFontFace: true, verbosity: 0 } as Parameters<typeof getDocument>[0]), doc = await task.promise, out: Box[][] = [];
  try { for (let i = 1; i <= Math.min(doc.numPages, max); i++) { const page = await doc.getPage(i), top = page.getViewport({ scale: 1 }).height; out.push(((await page.getTextContent()).items as (Bit & { height?: number })[]).filter((b) => b.str?.trim() && b.transform).map((b) => ({ x: b.transform![4], y: top - b.transform![5], w: b.width ?? 0, h: b.height ?? 0, s: b.str!.trim() }))); } } finally { await task.destroy(); }
  return out;
}
