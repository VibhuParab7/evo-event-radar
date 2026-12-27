"use client";
// A small router over the browser's own history, so every screen has an address and works offline.
import { type AnchorHTMLAttributes, type MouseEvent, type ReactNode, useSyncExternalStore } from "react";
import { flushSync } from "react-dom"; import { unsafe } from "../lib/unsafe.ts";

export type Route = { page: string; a: string; b: string; q: URLSearchParams; key: string };
const read = (): Route => { const [, page = "", a = "", b = ""] = location.pathname.split("/").map(decodeURIComponent); return { page: page || "home", a, b, q: new URLSearchParams(location.search), key: location.pathname + location.search }; };
let now: Route | null = null; const ears = new Set<() => void>(), places = new Map<string, number>(); let at = 0, bound = false;
const tell = () => ears.forEach((l) => l());
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function show(next: () => void, y: number, same: boolean) {
  const paint = () => { flushSync(next); scrollTo(0, y); };
  document.documentElement.dataset.nav = same ? "same" : "new";
  if (!document.startViewTransition || calm() || document.visibilityState !== "visible") return paint();
  const t = document.startViewTransition(paint); t.finished.catch(() => {}); t.ready.catch(() => {});
}
function bind() {
  if (bound) return; bound = true; history.scrollRestoration = "manual"; at = history.state?.at ?? 0; history.replaceState({ at }, "");
  addEventListener("popstate", (e) => { places.set(String(at), scrollY); at = e.state?.at ?? 0; const was = now?.page; show(() => { now = read(); tell(); }, places.get(String(at)) ?? 0, was === read().page); });
}
/** Opens a screen. `replace` swaps the address without adding a step to go back to. */
export function go(to: string, o: { replace?: boolean; keep?: boolean } = {}) {
  const u = new URL(to, location.href); if (u.origin !== location.origin) { location.href = u.href; return; }
  for (const k of ["now", "rain", "state"]) { const v = new URLSearchParams(location.search).get(k); if (v && !u.searchParams.has(k)) u.searchParams.set(k, v); }
  if (u.pathname + u.search === location.pathname + location.search) { scrollTo({ top: 0, behavior: calm() ? "auto" : "smooth" }); return; }
  const y = scrollY; if (o.replace) history.replaceState({ at }, "", u); else { places.set(String(at), y); at++; history.pushState({ at }, "", u); }
  const was = now?.page; show(() => { now = read(); tell(); }, o.keep ? y : 0, was === read().page);
}
export const back = (to = "/") => { if (at > 0) history.back(); else go(to, { replace: true }); };
const server: Route = { page: "", a: "", b: "", q: new URLSearchParams(), key: "" };
export const useRoute = () => useSyncExternalStore((l) => { bind(); ears.add(l); return () => ears.delete(l); }, () => (now ??= read()), () => server);

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children?: ReactNode };
export function A({ href, onClick, ...rest }: Props) {
  const click = (e: MouseEvent<HTMLAnchorElement>) => { onClick?.(e); if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go(href); };
  return <a href={href} onClick={click} {...rest} />;
}
/** A link to another website. Only http and https addresses are ever opened. */
/** The only way out of the app. An address that was taken over by someone else is shown as plain words. */
export function Out({ href, ...rest }: Props) { return /^https?:\/\//i.test(href) && !unsafe(href) ? <a href={href} target="_blank" rel="noopener noreferrer" {...rest} /> : <span {...(rest as object)} />; }
