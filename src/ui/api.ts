"use client";
// Talks to EVO's own server. Online, every request carries your sign-in, because nothing answers without it.
import type { Choices } from "../lib/choices.ts"; import { CLOUD } from "./store.ts";
export async function call<T>(path: string, body: unknown, ms = 60000): Promise<T> {
  const h: Record<string, string> = { "content-type": "application/json" }; if (CLOUD) { const t = await (await import("./cloud.ts")).token(); if (t) h.authorization = `Bearer ${t}`; }
  const r = await fetch(path, { method: "POST", headers: h, body: JSON.stringify(body), signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error(r.status === 404 ? "signed out" : `answered ${r.status}`); return (await r.json()) as T;
}
/** On your Mac the scan reads your choices from a file. Online it reads them from your database, so nothing more is needed. */
export const tellScan = (x: Partial<Choices>) => { if (!CLOUD) void call("/api/choices", x, 8000).catch(() => {}); };
