"use client";
// Alerts on this device. Online they are sent by EVO's server, even when the app is closed. On your own Mac, with no database yet, EVO sends them itself while the page is open.
import { alerts, type Input, type Prefs, PREFS } from "../lib/alerts.ts"; import { type Fixed, fixPlans, withFixes } from "../lib/draft.ts"; import { health, tokenDays } from "../lib/control.ts";
import { read, write } from "./db.ts"; import { go } from "./router.tsx"; import { all, CLOUD, get, me, now, one, type Person, type Pipe, type Plan, put } from "./store.ts";
const KEY = process.env.NEXT_PUBLIC_PUSH_KEY ?? "", LIVE = process.env.NODE_ENV === "production";
export type Reach = "none" | "install" | "off" | "on" | "blocked";
export const iPhone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const installed = () => matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
const able = () => "serviceWorker" in navigator && "Notification" in window, wanted = { get: () => { try { return localStorage.getItem("evo-alerts") === "1"; } catch { return false; } }, set: (on: boolean) => { try { if (on) localStorage.setItem("evo-alerts", "1"); else localStorage.removeItem("evo-alerts"); } catch { /* private window */ } } };
/** Registers the helper. While EVO is being built the helper only shows alerts and saves no files. */
export const helper = async () => { if (!("serviceWorker" in navigator)) return null; try { await navigator.serviceWorker.register(LIVE ? "/sw.js" : "/sw.js?dev=1"); return await navigator.serviceWorker.ready; } catch { return null; } };
export async function reach(): Promise<Reach> { if (iPhone() && !installed()) return "install"; if (!able() || (CLOUD && !("PushManager" in window))) return "none"; if (Notification.permission === "denied") return "blocked"; if (Notification.permission !== "granted" || !wanted.get()) return "off"; if (!CLOUD) return "on"; const s = await (await helper())?.pushManager.getSubscription(); return s ? "on" : "off"; }
const bytes = (k: string) => Uint8Array.from(atob((k + "=".repeat((4 - (k.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const idOf = async (s: PushSubscription) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s.endpoint)))].slice(0, 9).map((b) => b.toString(16).padStart(2, "0")).join("");
/** Must run straight from a tap, or the iPhone won't ask. */
export async function turnOn(): Promise<Reach> {
  if (!able()) return reach(); const ok = await Notification.requestPermission(); if (ok !== "granted") return ok === "denied" ? "blocked" : "off"; const h = await helper(); if (!h) return "none";
  if (CLOUD) { const s = (await h.pushManager.getSubscription()) ?? (await h.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(KEY) })); await put("push", await idOf(s), { ...s.toJSON(), device: iPhone() ? "iPhone" : "Mac", at: new Date().toISOString() }); }
  wanted.set(true); const p = one<Prefs>("settings", "alerts"); if (!p?.since) await put<Prefs>("settings", "alerts", { ...PREFS, ...p, since: new Date().toISOString() }); return "on";
}
export async function turnOff(): Promise<Reach> { wanted.set(false); if (CLOUD) { const s = await (await helper())?.pushManager.getSubscription(); if (s) { const id = await idOf(s); await s.unsubscribe().catch(() => {}); await put("push", id, null); } } return "off"; }
export async function sample(): Promise<boolean> { if (CLOUD) { const { call } = await import("./api.ts"); return (await call<{ sent: number }>("/api/push", { test: true }).catch(() => ({ sent: 0 }))).sent > 0; } const h = await helper(); if (!h) return false; await h.showNotification("EVO can reach you", { body: "Reminders and the Sunday Drop will look like this.", icon: "/icons/icon-192.png", tag: "sample", data: { url: "/settings" } }); return true; }

export const input = (sent: Input["sent"] = []): Input | null => { const s = get(); if (!s.feed) return null; const last = health(s.control?.runs ?? [], now()).last; const own = all<Fixed>("added"); return { feed: { ...s.feed, events: withFixes(s.feed.events, own) }, me: me(), prefs: { ...PREFS, ...one<Prefs>("settings", "alerts") }, sent, plans: fixPlans(all<Plan>("plan"), own), pipes: all<Pipe>("pipe"), people: all<Person>("people"), token: tokenDays(s.control?.keys, now()), lastScan: last?.end ?? null }; };
let going = false;
/** On your Mac only: looks every five minutes while EVO is open. Each alert goes once, even after a restart. */
export async function watch() {
  if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", (e) => { if (typeof e.data?.go === "string" && e.data.go.startsWith("/")) go(e.data.go); });
  if (CLOUD || going) return; going = true; const look = async () => { if (!able() || Notification.permission !== "granted" || !wanted.get()) return; const old = (await read<Input["sent"]>("sent")) ?? [], x = input(old); if (!x) return; const l = alerts(x, now()); if (!l.length) return; const h = await helper(); if (!h) return; for (const a of l) await h.showNotification(a.title, { body: a.body, icon: "/icons/icon-192.png", tag: a.id, data: { url: a.url } }); await write("sent", [...old, ...l.map((a) => ({ id: a.id, kind: a.kind, at: now().toISOString() }))].slice(-400)); };
  setTimeout(() => void look(), 9000); setInterval(() => void look(), 5 * 6e4);
}
