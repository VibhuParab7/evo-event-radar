"use client";
// The folded road map. Plans at one place share a flag, and flags that would overlap are joined until you zoom in.
import { useCallback, useEffect, useMemo, useRef, useState } from "react"; import { createPortal } from "react-dom";
import type { GeoJSONSource, Map as GL, Marker } from "maplibre-gl"; import "maplibre-gl/dist/maplibre-gl.css";
import type { Event, Point } from "../lib/types.ts"; import { endOf } from "../lib/rules.ts";
import { Art, drawing, Icon } from "./art.tsx"; import { calm } from "./router.tsx"; import { plural } from "./bits.tsx"; import { box, CITY, freeSide, ring, style } from "./mapstyle.ts";

export const ROUGH = "The map pin shows the area, not the exact spot.", rough = (e: Event) => !!e.flags?.includes(ROUGH);
type Spot = { key: string; at: Point; list: Event[]; rough: boolean; places: number }; type Mark = Spot & { el: HTMLElement; marker: Marker };
export type Around = { mode: "college" | "home" | "all"; at: Point; km: number; home: Point; college: Point };

/** Plans at the same place, then places closer than a flag's width at this zoom. */
function gather(map: GL, list: Event[]): Spot[] {
  const spots = new Map<string, Spot>(); for (const e of list) { if (!e.at) continue; const r = rough(e), k = `${e.at[0].toFixed(3)},${e.at[1].toFixed(3)}${r ? "~" : ""}`, s = spots.get(k); if (s) s.list.push(e); else spots.set(k, { key: k, at: e.at, list: [e], rough: r, places: 1 }); }
  const out: (Spot & { x: number; y: number })[] = [];
  for (const s of [...spots.values()].sort((a, b) => Number(a.rough) - Number(b.rough) || b.list.length - a.list.length)) { const p = map.project([s.at[1], s.at[0]]), hit = out.find((o) => Math.abs(o.x - p.x) < 42 && Math.abs(o.y - p.y) < 40); if (hit) { hit.list.push(...s.list); hit.places++; hit.rough &&= s.rough; } else out.push({ ...s, list: [...s.list], x: p.x, y: p.y }); }
  return out.map(({ x: _x, y: _y, ...s }) => ({ ...s, key: `${s.key}#${s.list.length}#${s.places}`, list: s.list.sort((a, b) => +new Date(a.start) - +new Date(b.start)) })).sort((a, b) => b.at[0] - a.at[0]);
}

export function PaperMap({ list, around, sel, onPick, big, t }: { list: Event[]; around: Around; sel: Set<string>; onPick: (l: Event[]) => void; big: boolean; t: Date }) {
  const paper = useRef<HTMLDivElement>(null), gl = useRef<GL | null>(null), lib = useRef<typeof import("maplibre-gl") | null>(null), marks = useRef(new Map<string, Mark>()), signs = useRef<{ el: HTMLElement; marker: Marker; at: Point }[]>([]), last = useRef(list);
  const [state, setState] = useState<"opening" | "ready" | "failed">("opening"), [pins, setPins] = useState<Mark[]>([]), [go, again] = useState(0); last.current = list;
  const draw = useCallback(() => {
    const map = gl.current, L = lib.current; if (!map || !L) return; const old = marks.current, next = new Map<string, Mark>();
    for (const s of gather(map, last.current)) { const had = old.get(s.key); if (had) { next.set(s.key, { ...had, ...s }); old.delete(s.key); } else { const el = document.createElement("div"); el.className = "mk"; next.set(s.key, { ...s, el, marker: new L.Marker({ element: el, anchor: s.rough ? "center" : "bottom" }).setLngLat([s.at[1], s.at[0]]).addTo(map) }); } }
    for (const o of old.values()) o.marker.remove(); marks.current = next; setPins([...next.values()]);
  }, []);
  const settle = useCallback(() => {
    const map = gl.current; if (!map) return; const { clientWidth: W, clientHeight: H } = map.getContainer(), to = (p: Point) => map.project([p[1], p[0]]);
    const flags = [...marks.current.values()].map((m): [number, number, number, number] => { const q = to(m.at); return m.rough ? [q.x - 25, q.y - 25, q.x + 25, q.y + 25] : [q.x - 24, q.y - 54, q.x + 24, q.y + 2]; }); const corner = [W - 62, H - 130, W, H] as [number, number, number, number]; flags.push(corner);
    for (const s of signs.current) { const el = s.el.firstElementChild as HTMLElement | null; if (!el) continue; const b = freeSide(to(s.at), [el.offsetWidth, el.offsetHeight], flags, [W, H], corner); el.dataset.side = b.side; el.style.setProperty("--pole", `${b.pole}px`); s.marker.setOffset([b.dx, b.dy]); /* Half off the sheet or under the zoom buttons, it says nothing. */ s.el.style.visibility = b.lost > .2 ? "hidden" : ""; }
  }, []);
  useEffect(() => {
    let off = false, map: GL | null = null; const late = setTimeout(() => { if (!off) setState((s) => (s === "opening" ? "failed" : s)); }, 20000);
    void (async () => {
      try {
        const L = await import("maplibre-gl"); if (off || !paper.current) return; lib.current = L; L.setWorkerUrl("/vendor/map-worker.mjs");
        map = new L.Map({ container: paper.current, style: style(location.origin), bounds: box(around.at, around.km * 1.06), minZoom: 7.5, maxZoom: 17.5, attributionControl: false, dragRotate: false, pitchWithRotate: false, maxPitch: 0, cooperativeGestures: true, fadeDuration: 150, locale: { "CooperativeGesturesHandler.WindowsHelpText": "Hold Ctrl and scroll to zoom the map", "CooperativeGesturesHandler.MacHelpText": "Hold ⌘ and scroll to zoom the map", "CooperativeGesturesHandler.MobileHelpText": "Use two fingers to move the map" } });
        map.touchZoomRotate.disableRotation(); map.keyboard.disableRotation(); gl.current = map; map.on("load", () => { if (off) return; clearTimeout(late); setState("ready"); draw(); }); map.on("zoomend", draw); map.on("moveend", settle); map.on("error", (e) => { if (/tiles\.openfreemap|Failed to fetch/i.test(String(e.error?.message))) setState((s) => (s === "opening" ? "failed" : s)); });
      } catch { if (!off) setState("failed"); }
    })();
    return () => { off = true; clearTimeout(late); for (const m of marks.current.values()) m.marker.remove(); marks.current = new Map(); setPins([]); map?.remove(); gl.current = null; };
  }, [go]);
  useEffect(() => { if (state === "ready") draw(); }, [list, state, draw]);
  const { mode } = around, spot = around.at.join();
  useEffect(() => { const map = gl.current; if (state !== "ready" || !map) return; (map.getSource("ring") as GeoJSONSource).setData({ type: "FeatureCollection", features: mode === "all" ? [] : [ring(around.at, around.km)] }); map.fitBounds(mode === "all" ? CITY : box(around.at, around.km * 1.06), { duration: calm() ? 0 : 700, padding: 6 }); }, [mode, spot, state]);
  useEffect(() => { const map = gl.current; if (!map) return; if (big) map.cooperativeGestures.disable(); else map.cooperativeGestures.enable(); map.resize(); }, [big, state]);
  /** The list asks for a plan to be shown: the map moves there, close enough to split joined flags. */
  useEffect(() => { const h = (x: globalThis.Event) => { const e = (x as CustomEvent<Event>).detail, map = gl.current; if (map && e.at) map.easeTo({ center: [e.at[1], e.at[0]], zoom: Math.max(map.getZoom(), rough(e) ? 13 : 14.6), duration: calm() ? 0 : 800 }); }; addEventListener("evo-show", h); return () => removeEventListener("evo-show", h); }, []);
  const seats = useMemo(() => [{ at: around.college, n: "College", c: "star" }, { at: around.home, n: "Home", c: "house" }], [around.college.join(), around.home.join()]), [homes, setHomes] = useState<{ el: HTMLElement; n: string; c: string }[]>([]);
  useEffect(() => { const map = gl.current, L = lib.current; if (state !== "ready" || !map || !L) return; const made = seats.map((s) => { const el = document.createElement("div"); el.className = "mk seat"; return { el, n: s.n, c: s.c, at: s.at, marker: new L.Marker({ element: el, anchor: "center" }).setLngLat([s.at[1], s.at[0]]).addTo(map) }; }); signs.current = made; setHomes(made); return () => { made.forEach((m) => m.marker.remove()); signs.current = []; setHomes([]); }; }, [state, seats]);
  useEffect(settle, [homes, pins, settle]);
  const pick = (m: Mark) => { onPick(m.list); const map = gl.current; if (map && m.places > 1 && map.getZoom() < 15) map.easeTo({ center: [m.at[1], m.at[0]], zoom: Math.min(15.4, map.getZoom() + 1.7), duration: calm() ? 0 : 600 }); };
  const zoom = (d: number) => gl.current?.easeTo({ zoom: gl.current.getZoom() + d, duration: calm() ? 0 : 250 });
  return <div className={`sheetmap ${state}`}>
    <div ref={paper} className="gl" role="application" aria-label="Map of the plans. Everything on it is also in the list." /><i className="folds" />
    {pins.map((m) => { const e = m.list[0], n = m.list.length, on = m.list.some((x) => sel.has(x.id)), now = m.list.some((x) => !x.timeUnknown && +new Date(x.start) <= +t && +endOf(x) > +t); return createPortal(<button className={`mflag s-${e.section} ${m.rough ? "area" : ""} ${on ? "on" : ""} ${now ? "now" : ""}`} aria-label={n === 1 ? `${e.title}, ${e.venue}` : m.places > 1 ? `${plural(n, "plan")} around ${e.area ?? e.venue}` : `${plural(n, "plan")} at ${e.venue}`} aria-pressed={on} onClick={() => pick(m)}>{m.rough || (n > 1 && m.places > 1) ? <b>{n}</b> : <><Art k={drawing(e)} w={7} />{n > 1 ? <b>{n}</b> : null}</>}</button>, m.el, m.key); })}
    {homes.map((h) => createPortal(<span className={`seat-${h.c}`}><i />{h.n}</span>, h.el, h.n))}
    {state === "ready" ? <span className="zoomers"><button onClick={() => zoom(1)} aria-label="Zoom in">+</button><button onClick={() => zoom(-1)} aria-label="Zoom out">−</button></span> : null}
    {state === "opening" ? <p className="unfold" role="status">Unfolding the map</p> : state === "failed" ? <div className="unfold" role="status"><p>{typeof navigator !== "undefined" && !navigator.onLine ? "The map needs a connection. The list below works without one." : "The map didn't load. The list below still works."}</p><button className="btn" onClick={() => { setState("opening"); again(go + 1); }}><Icon k="radar" />Try the map again</button></div> : null}
  </div>;
}
