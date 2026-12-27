"use client";
// The shell: the wall, the light, the ticket-case menu and whichever screen the address asks for.
import { type ComponentType, lazy, Suspense, useEffect, useState } from "react";
import { dayKey } from "../lib/time.ts"; import { MUMBAI } from "../lib/campus.ts"; import { SECTIONS } from "../lib/rules.ts";
import { Gecko, Icon } from "./art.tsx"; import { A, useRoute } from "./router.tsx";
import { helper, watch } from "./push.ts"; import { CLOUD, dress, now, refresh, set, start, useStore } from "./store.ts";
import { Blank, Cal, css, Say, Toast } from "./bits.tsx"; import { Home } from "./pages/home.tsx"; import { EventPage } from "./pages/event.tsx";

const loads: (() => Promise<unknown>)[] = [], page = <K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) => { loads.push(load); return lazy(async () => ({ default: (await load())[name] })); };
/** Once the first screen is up, the rest are fetched quietly, so every screen opens with no signal later. */
async function gather() { if (!navigator.onLine) return; for (const l of loads) await l().catch(() => {}); const files = performance.getEntriesByType("resource").map((e) => new URL(e.name)).filter((u) => u.origin === location.origin).map((u) => u.pathname); navigator.serviceWorker?.controller?.postMessage({ files }); }
const PAGES: Record<string, ComponentType> = {
  home: Home, event: EventPage,
  iit: page(() => import("./pages/iit.tsx"), "Iit"), contest: page(() => import("./pages/contest.tsx"), "ContestPage"), fest: page(() => import("./pages/iit.tsx"), "FestPage"), abroad: page(() => import("./pages/abroad.tsx"), "Abroad"), trip: page(() => import("./pages/trip.tsx"), "TripPage"),
  world: page(() => import("./pages/world.tsx"), "World"), worlds: page(() => import("./pages/worlds.tsx"), "Worlds"), radar: page(() => import("./pages/radar.tsx"), "Radar"),
  plan: page(() => import("./pages/plan.tsx"), "PlanPage"), stamps: page(() => import("./pages/plan.tsx"), "Stamps"), circle: page(() => import("./pages/circle.tsx"), "Circle"),
  ask: page(() => import("./pages/ask.tsx"), "Ask"), add: page(() => import("./pages/add.tsx"), "Add"), control: page(() => import("./pages/control.tsx"), "ControlRoom"), settings: page(() => import("./pages/settings.tsx"), "Settings"), login: page(() => import("./pages/login.tsx"), "Login"),
};
const MENU: [string, string, string][] = [["home", "/", "Home"], ["radar", "/radar", "Radar"], ["iit", "/iit", "IIT IIM"], ["abroad", "/abroad", "Abroad"], ["worlds", "/worlds", "Worlds"], ["plan", "/plan", "My plan"]];
const MORE: [string, string, string][] = [["ask", "/ask", "Ask EVO"], ["circle", "/circle", "Circle"], ["add", "/add", "Add an event"], ["control", "/control", "Control room"], ["settings", "/settings", "Settings"]];
const UNDER: Record<string, string> = { event: "home", contest: "iit", fest: "iit", trip: "abroad", world: "worlds", stamps: "plan" };

/** On the Mac the calendar pad hangs in the rail and tears as you scroll through the days. */
function Rail({ on }: { on: string }) {
  const [day, set] = useState(""); useEffect(() => { const h = (e: Event) => set((e as CustomEvent<string>).detail); addEventListener("evo-day", h); return () => removeEventListener("evo-day", h); }, []);
  const next = () => { const l = [...document.querySelectorAll<HTMLElement>("[data-day]")], i = l.findIndex((x) => x.dataset.day === day), to = l[i + 1] ?? l[0]; to?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  return <aside id="rail"><A className="brand" href="/" aria-label="EVO, home">EVO</A><Cal day={day || dayKey(now())} onTear={on === "home" ? next : undefined} /><nav className="tickets" aria-label="All screens">{[...MENU, ...MORE].map(([k, to, n]) => <A key={k} href={to} aria-current={k === on ? "page" : undefined}><Icon k={k} /><span>{n}</span></A>)}</nav></aside>;
}
function Lizard() { const [p, go] = useState({ x: 0, y: 0, r: 0 }); return <button className="gecko" aria-label="Shoo the gecko" onClick={() => go({ x: (Math.random() - (innerWidth < 900 ? 0.25 : 0.9)) * innerWidth * 0.55, y: Math.random() * 240, r: Math.random() * 320 })} style={{ translate: `${p.x}px ${p.y}px`, rotate: `${p.r}deg` }}><Gecko /></button>; }

export function App() {
  const r = useRoute(), net = useStore((s) => s.net), has = useStore((s) => !!s.feed), at = r.page, city = useStore((s) => at === "fest" && !!s.feed?.fests.some((x) => x.id === r.a && MUMBAI.has(x.inst))), on = city ? "worlds" : UNDER[at] ?? at, [up, ready] = useState(false);
  useEffect(() => { ready(true); void start(); const t = setInterval(dress, 6e4); performance.setResourceTimingBufferSize?.(1500); void helper(); void watch(); const calm = setTimeout(() => void gather(), 6000); return () => { clearInterval(t); clearTimeout(calm); }; }, []);
  useEffect(() => { document.body.dataset.page = at || "home"; if (at !== "event") document.body.dataset.world = at === "world" ? r.a : ""; const n = MENU.concat(MORE).find(([k]) => k === at)?.[2]; if (n) document.title = at === "home" ? "EVO" : `${n}, EVO`; }, [at, r.a]);
  const P = PAGES[at] ?? Home, stock = at === "world" && SECTIONS.some((s) => s.id === r.a) ? r.a : undefined;
  return (
    <>
      <a className="skip" href="#app">Skip to the list</a>
      <div id="wall" aria-hidden="true"><i className="tube" /><i className="damp" /></div><div id="light" aria-hidden="true" />
      <Rail on={on} /><Lizard />
      <main id="app" tabIndex={-1}>{!up || (net === "loading" && !has) ? <Loading stock={stock} /> : net === "signin" ? <SignIn /> : net === "setup" ? <Setup /> : !has && net !== "ready" ? <Broken /> : <Suspense fallback={<Loading stock={stock} />}><P key={at === "world" || at === "event" || at === "contest" || at === "trip" ? r.a : at} /></Suspense>}</main>
      <nav id="nav" aria-label="Main screens">{MENU.map(([k, to, n]) => <A key={k} href={to} aria-current={k === on ? "page" : undefined}><Icon k={k} /><span>{n === "My plan" ? "Plan" : n}</span></A>)}</nav>
      <Toast />
    </>
  );
}
/** Blank sheets while the list is on its way, already on the paper of the section you are opening. */
const Loading = ({ stock }: { stock?: string }) => <div className={stock ? `wait world w-${stock}` : "wait"}><header className="head"><div className="top"><span className="brand">EVO</span></div><h1 className="painted"><span>Pasting up</span><small>Putting the newest plans on the wall</small></h1></header><Blank n={3} tall={!stock} stock={stock} /></div>;
const Broken = () => { const why = useStore((s) => s.why); return <div className="wait"><header className="head"><div className="top"><span className="brand">EVO</span></div></header><Say id="broken" title={why === "offline" ? "No signal, and nothing saved yet" : "The list didn't open"} text={why === "offline" ? "Open EVO once with a connection. After that it works without one." : "EVO couldn't read its own list. Try again. If it keeps happening, look at the last scan in the Control room."} tone="buff"><button className="btn" onClick={() => { set({ net: "loading" }); void refresh(); }}>Try again</button></Say></div>; };
const Setup = () => <div className="wait"><header className="head"><div className="top"><span className="brand">EVO</span></div></header><Say id="setup" title="Not connected yet" text="This copy of EVO has no private database behind it, so it shows nothing to anyone. On your Mac, run the setup steps in README.md." tone="blue" /></div>;
const SignIn = () => { const L = PAGES.login; return <Suspense fallback={<Loading />}><L /></Suspense>; };
export const mode = CLOUD ? "cloud" : "mac"; void css;
