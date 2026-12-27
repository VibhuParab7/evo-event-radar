"use client";
// Everything the screens show. The public list comes from the nightly scan. Your own things are kept on this device first, then copied to your private database.
import { BLANK } from "../lib/who.ts"; import { useMemo, useSyncExternalStore } from "react";
import type { Event, Feed, Me, Stage, Status } from "../lib/types.ts";
import type { Books } from "../lib/control.ts"; import { type Fixed, withFixes } from "../lib/draft.ts"; import { apply, endOf, live } from "../lib/rules.ts"; import { partOfDay } from "../lib/time.ts"; import { tasteOf } from "../lib/diary.ts";
import { type College, type Colleges, fromOff } from "../lib/choices.ts"; import { onCampus } from "../lib/campus.ts"; import COLLEGES from "../../data/hand/colleges.json" with { type: "json" }; import { read, write } from "./db.ts";

export type Kind = "plan" | "pipe" | "people" | "rating" | "added" | "review" | "watch" | "settings" | "seen" | "ticket" | "push";
export type Rec<T = unknown> = { kind: Kind; id: string; data: T; updated: string; gone?: boolean };
export type Plan = { status: Status; event: Event; at: string; note?: string };
/** A picture or PDF of your ticket, kept on this device so it opens with no signal. */
export type Ticket = { pages?: string[]; file?: string; name?: string; code?: string; at: string };
export type Pipe = { stage: Stage; name: string; inst: string; regClose: string; team?: string; docs?: string; note?: string; result?: string; at: string };
export type Person = { name: string; met?: string; metAt?: string; on?: string; insta?: string; link?: string; note?: string; next?: string; nextNote?: string; done?: boolean };
export type Rating = { crowd: number; vibe: number; again: boolean; at: string; title: string; organiser: string; section: string };
export type Account = { handle: string; name: string; section?: string; state: "on" | "ask" | "off"; how?: string; from?: string[]; added?: string; gone?: string };
export type Control = Books & { watch: Account[] };
export type Net = "loading" | "ready" | "offline" | "error" | "signin" | "setup";
type State = { net: Net; why: string; feed: Feed | null; control: Control | null; base: Me | null; mine: Record<string, Rec>; clock: number | null; rain: boolean; temp: number | null; sync: "device" | "saving" | "saved" | "waiting"; email: string | null; v: number };

let state: State = { net: "loading", why: "", feed: null, control: null, base: null, mine: {}, clock: null, rain: false, temp: null, sync: "device", email: null, v: 0 };
const ears = new Set<() => void>(); export const get = () => state;
export function set(p: Partial<State>) { state = { ...state, ...p, v: state.v + 1 }; ears.forEach((l) => l()); }
const sub = (l: () => void) => { ears.add(l); return () => { ears.delete(l); }; }, first = state;
export const useStore = <T,>(pick: (s: State) => T): T => useSyncExternalStore(sub, () => pick(state), () => pick(first));
export const CLOUD = !!process.env.NEXT_PUBLIC_SUPABASE_URL;

// ---- The clock. On this Mac, ?now=2026-12-31T21:00 lets me check how any moment looks.
const drift = () => { if (typeof location === "undefined" || !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return null; const v = new URLSearchParams(location.search).get("now"); return v ? +new Date(v.includes("+") ? v : `${v}+05:30`) : null; };
let base: { at: number; real: number } | null = null;
export const now = () => new Date(base ? base.at + (Date.now() - base.real) : Date.now());
export function dress() { const part = partOfDay(now()), d = document.documentElement; d.dataset.part = part; d.dataset.rain = state.rain ? "1" : "0"; try { localStorage.setItem("evo-look", JSON.stringify({ part, rain: d.dataset.rain })); } catch { /* private window */ } }

// ---- Your own records
const key = (k: Kind, id: string) => `${k}:${id}`; type Push = (rows: Rec[]) => Promise<boolean>; let push: Push | null = null; let dirty = new Set<string>();
export async function put<T>(kind: Kind, id: string, data: T | null) {
  const k = key(kind, id), r: Rec = { kind, id, data: data ?? {}, updated: new Date().toISOString(), ...(data === null ? { gone: true } : {}) };
  dirty.add(k); set({ mine: { ...state.mine, [k]: r } }); await write("mine", state.mine); await write("dirty", [...dirty]); void flush();
}
export const one = <T,>(kind: Kind, id: string) => { const r = state.mine[key(kind, id)]; return r && !r.gone ? (r.data as T) : undefined; };
export const all = <T,>(kind: Kind, m = state.mine) => Object.values(m).filter((r) => r.kind === kind && !r.gone) as Rec<T>[];
export async function flush() { if (!push || !dirty.size || !navigator.onLine) return; const rows = [...dirty].map((k) => state.mine[k]).filter(Boolean); set({ sync: "saving" }); const ok = await push(rows).catch(() => false); if (ok) { for (const r of rows) if (state.mine[key(r.kind, r.id)]?.updated === r.updated) dirty.delete(key(r.kind, r.id)); await write("dirty", [...dirty]); } set({ sync: ok ? "saved" : "waiting" }); }
/** Rows from the database win only when they are newer than the ones here. */
export async function take(rows: Rec[]) { const m = { ...state.mine }; let n = 0; for (const r of rows) { const k = key(r.kind, r.id); if (!m[k] || m[k].updated < r.updated) { m[k] = r; n++; } } if (n) { set({ mine: m }); await write("mine", m); } }
export const setPush = (p: Push | null) => { push = p; };

export const useOne = <T,>(kind: Kind, id: string) => { const r = useStore((s) => s.mine[key(kind, id)]); return r && !r.gone ? (r.data as T) : undefined; };
export const useAll = <T,>(kind: Kind) => { const m = useStore((s) => s.mine); return useMemo(() => all<T>(kind, m), [m, kind]); };
const NOBODY: Me = BLANK;
export const useMe = (): Me & { known: boolean } => { const b = useStore((s) => s.base), own = useOne<Me>("settings", "me"), rated = useAll<Rating>("rating"); return useMemo(() => { const m = own ? { ...own, purse: own.purse ?? b?.purse } : b; return { ...NOBODY, ...m, known: !!m, ...(rated.length ? { taste: tasteOf(rated.map((r) => r.data)) } : {}) }; }, [b, own, rated]); };
export const me = (): Me => ({ ...NOBODY, ...(one<Me>("settings", "me") ?? state.base ?? {}) });

/** The list with anything you added, and with your saved plans even after a site takes them down. */
export const colleges = COLLEGES as College[];
export function useEvents(): Event[] {
  const feed = useStore((s) => s.feed), mine = useStore((s) => s.mine), off = useOne<Colleges>("settings", "colleges")?.off;
  return useMemo(() => { const own = all<Fixed>("added", mine), l = withFixes((feed ? [...feed.events, ...onCampus(feed)] : []).filter((e) => !off?.length || !fromOff(e, off, colleges)), own).slice(), ids = new Set(l.map((e) => e.id)); for (const r of own) if (!ids.has(r.id)) { l.push(r.data); ids.add(r.id); } for (const r of all<{ keep: boolean }>("review", mine)) if (r.data.keep && !ids.has(r.id)) { const e = feed?.review.find((x) => x.id === r.id); if (e) { l.push(e); ids.add(e.id); } } return l; }, [feed, mine, off]);
}
export const useLive = (t: Date) => { const l = useEvents(), hour = Math.floor(+t / 3e5); return useMemo(() => live(l, t), [l, hour]); };
export const visible = (l: Event[], m: Me, t: Date) => apply(l, {}, m, t);
export function findEvent(id: string, l: Event[]) { return l.find((e) => e.id === id) ?? one<Plan>("plan", id)?.event ?? state.feed?.review.find((e) => e.id === id); }
export const past = (e: Event, t: Date) => endOf(e) <= t;

// ---- Opening and refreshing
export type Bundle = { feed: Feed | null; control: Control | null; me: Me | null };
export async function got(b: Bundle) { if (b.feed) { const old = state.feed; set({ feed: b.feed, control: b.control ?? state.control, base: b.me ?? state.base, net: "ready", why: "" }); await write("feed", b.feed); if (b.control) await write("control", b.control); if (b.me) await write("me", b.me); follow(old, b.feed); } }
/** Saved plans keep up with changes to time, place and price, and remember what changed. */
function follow(old: Feed | null, fresh: Feed) { const now = new Map([...fresh.events, ...onCampus(fresh)].map((e) => [e.id, e])); for (const r of all<Plan>("plan")) { const e = now.get(r.id); if (e && JSON.stringify([e.start, e.venue, e.price, e.status, e.changes]) !== JSON.stringify([r.data.event.start, r.data.event.venue, r.data.event.price, r.data.event.status, r.data.event.changes])) void put<Plan>("plan", r.id, { ...r.data, event: e }); } void old; }
let started = false;
export async function start() {
  if (started) return; started = true; const at = drift(); if (at) base = { at, real: Date.now() }; dress();
  const [feed, control, m, mine, d] = await Promise.all([read<Feed>("feed"), read<Control>("control"), read<Me>("me"), read<Record<string, Rec>>("mine"), read<string[]>("dirty")]); dirty = new Set(d ?? []);
  set({ mine: mine ?? {}, ...(feed ? { feed, control: control ?? null, base: m ?? null, net: "ready" as Net } : {}) });
  addEventListener("online", () => void refresh()); addEventListener("offline", () => set({ net: state.feed ? "offline" : "error", why: "offline" })); document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && +new Date() - last > 15 * 6e4) void refresh(); });
  await refresh(); void weather();
}
let last = 0;
export async function refresh() {
  last = Date.now(); const q = new URLSearchParams(location.search).get("state"), test = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? q : null; if (test === "loading") { set({ net: "loading", feed: null }); return; }
  if (!navigator.onLine || test === "offline") { set({ net: state.feed ? "offline" : "error", why: "offline" }); return; }
  try {
    if (CLOUD) { const c = await import("./cloud.ts"); setPush(c.push); const r = await c.pull(); if (r === "signin") { set({ net: "signin" }); return; } await got(r); void flush(); }
    else { const r = await fetch("/api/feed", { cache: "no-store" }); if (r.status === 404) { set({ net: state.feed ? "ready" : "setup" }); return; } if (!r.ok) throw new Error(`answered ${r.status}`); await got((await r.json()) as Bundle); }
    if (test === "error") set({ net: "error", why: "test" });
  } catch (e) { set({ net: state.feed ? (navigator.onLine ? "error" : "offline") : "error", why: String((e as Error).message ?? e) }); }
}
/** Rain and temperature in Powai from Open-Meteo, at most once an hour. */
async function weather() {
  const q = new URLSearchParams(location.search).get("rain"); if (q && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) { set({ rain: q === "1" }); dress(); return; }
  try { const c = JSON.parse(localStorage.getItem("evo-rain") ?? "null") as { at: number; rain: boolean; temp: number } | null; let w = c; if (!c || Date.now() - c.at > 36e5) { const r = await fetch("https://api.open-meteo.com/v1/forecast?latitude=19.12&longitude=72.91&current=precipitation,temperature_2m&timezone=Asia%2FKolkata"); if (!r.ok) return; const j = await r.json(); w = { at: Date.now(), rain: j.current.precipitation >= 0.2, temp: Math.round(j.current.temperature_2m) }; localStorage.setItem("evo-rain", JSON.stringify(w)); } if (w) { set({ rain: w.rain, temp: w.temp }); dress(); } } catch { /* the wall just stays dry */ }
}
