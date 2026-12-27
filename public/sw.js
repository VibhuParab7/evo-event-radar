// EVO's helper in the browser. It opens the app with no signal and shows alerts.
// It never sees your plans, people or notes. Those live in the browser's own notebook and in your private database.
const DEV = new URL(self.location.href).searchParams.has("dev"), SHELL = "evo-shell-1", FILES = "evo-files-1", KEEP = /^\/(?:_next\/static|fonts|tex|photos|icons|vendor)\//;
self.addEventListener("install", (e) => { self.skipWaiting(); if (!DEV) e.waitUntil(caches.open(SHELL).then((c) => c.add(new Request("/", { cache: "reload" }))).catch(() => {})); });
self.addEventListener("activate", (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith("evo-") && k !== SHELL && k !== FILES) await caches.delete(k); await self.clients.claim(); })()));

/** Fonts, pictures and code have names that change when they change, so a saved copy is always the right one. */
async function file(r) { const c = await caches.open(FILES), had = await c.match(r); if (had) return had; const got = await fetch(r); if (got.status === 200) await c.put(r, got.clone()).catch(() => {}); return got; }
/** Every screen is the same page. The newest copy is used when there is signal, the saved one when there isn't. */
async function page(r) {
  const c = await caches.open(SHELL), saved = () => c.match("/");
  try { const got = await Promise.race([fetch(r), new Promise((_, no) => setTimeout(() => no(new Error("slow")), 4000))]); if (got.status === 200) { await c.put("/", got.clone()).catch(() => {}); return got; } return got.status >= 500 ? (await saved()) || got : got; }
  catch { return (await saved()) || new Response("<!doctype html><meta name=viewport content='width=device-width'><title>EVO</title><body style='font:20px sans-serif;padding:40px 24px;background:#277a69;color:#fff'>No signal. Open EVO once with a connection, and after that it works without one.", { headers: { "content-type": "text/html; charset=utf-8" } }); }
}
self.addEventListener("fetch", (e) => { const r = e.request, u = new URL(r.url); if (DEV || r.method !== "GET" || u.origin !== self.location.origin || u.pathname.startsWith("/api/")) return; if (KEEP.test(u.pathname)) e.respondWith(file(r)); else if (r.mode === "navigate") e.respondWith(page(r)); });
/** After an update, code files from the old version are thrown away. */
self.addEventListener("message", (e) => { const now = e.data && e.data.files; if (!Array.isArray(now) || now.length < 5) return; e.waitUntil((async () => { const c = await caches.open(FILES), have = new Set(now); for (const r of await c.keys()) { const p = new URL(r.url).pathname; if (p.startsWith("/_next/static/") && !have.has(p)) await c.delete(r); } })()); });

const show = (d) => self.registration.showNotification(d.title || "EVO", { body: d.body || "", tag: d.id, icon: "/icons/icon-192.png", badge: "/icons/badge-96.png", lang: "en-IN", data: { url: d.url || "/" } });
self.addEventListener("push", (e) => { let d; try { d = e.data.json(); } catch { d = { title: "EVO", body: e.data ? e.data.text() : "" }; } e.waitUntil(show(d)); });
self.addEventListener("notificationclick", (e) => { e.notification.close(); const to = new URL((e.notification.data && e.notification.data.url) || "/", self.location.origin); if (to.origin !== self.location.origin) return; e.waitUntil((async () => { const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true }); if (open[0]) { await open[0].focus(); open[0].postMessage({ go: to.pathname + to.search }); } else await self.clients.openWindow(to.href); })()); });
