// A printed road map of Mumbai: butter-yellow paper, blue sea, red main roads and a grid of squares. The shapes are OpenStreetMap's, served free by OpenFreeMap.
import type { StyleSpecification } from "maplibre-gl"; import type { Point } from "../lib/types.ts";

/** Squares of about 2 km, lettered across and numbered down, like the index at the back of a street atlas. I and O are left out, because they look like 1 and 0. */
const G = { w: 72.74, n: 19.38, dx: 0.019, dy: 0.018, cols: 24, rows: 30 }, ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ";
export function square(at?: Point | null) { if (!at) return null; const c = Math.floor((at[1] - G.w) / G.dx), r = Math.floor((G.n - at[0]) / G.dy); return c < 0 || c >= G.cols || r < 0 || r >= G.rows ? null : `${ABC[c]}${r + 1}`; }
const line = (pts: [number, number][], p = {}) => ({ type: "Feature" as const, properties: p, geometry: { type: "LineString" as const, coordinates: pts } });
export const grid = () => ({ type: "FeatureCollection" as const, features: [
  ...Array.from({ length: G.cols + 1 }, (_, c) => line([[G.w + c * G.dx, G.n], [G.w + c * G.dx, G.n - G.rows * G.dy]])), ...Array.from({ length: G.rows + 1 }, (_, r) => line([[G.w, G.n - r * G.dy], [G.w + G.cols * G.dx, G.n - r * G.dy]])),
  ...Array.from({ length: G.cols * G.rows }, (_, i) => { const c = i % G.cols, r = Math.floor(i / G.cols); return { type: "Feature" as const, properties: { t: `${ABC[c]}${r + 1}` }, geometry: { type: "Point" as const, coordinates: [G.w + c * G.dx, G.n - r * G.dy] } }; })] });
/** A circle drawn with a compass around college or home. */
export const ring = (at: Point, km: number) => line(Array.from({ length: 97 }, (_, i) => { const a = (i / 96) * 2 * Math.PI; return [at[1] + (km / 105.3) * Math.cos(a), at[0] + (km / 111.2) * Math.sin(a)] as [number, number]; }));
export const box = (at: Point, km: number): [[number, number], [number, number]] => [[at[1] - km / 105.3, at[0] - km / 111.2], [at[1] + km / 105.3, at[0] + km / 111.2]];
export const CITY: [[number, number], [number, number]] = [[72.77, 18.89], [73.05, 19.29]];

const INK = "#3b2412", name = ["coalesce", ["get", "name:en"], ["get", "name:latin"], ["get", "name"]], cls = (...c: string[]) => ["match", ["get", "class"], c, true, false], grow = (...s: number[]) => ["interpolate", ["exponential", 1.55], ["zoom"], ...s];
const road = (id: string, c: string[], fill: string, edge: string, w: number[], min = 0) => [
  { id: `${id}-edge`, type: "line", source: "osm", "source-layer": "transportation", minzoom: min, filter: ["all", cls(...c), ["!=", ["get", "brunnel"], "tunnel"]], layout: { "line-cap": "butt", "line-join": "round" }, paint: { "line-color": edge, "line-gap-width": grow(...w), "line-width": ["interpolate", ["linear"], ["zoom"], 9, 0.5, 14, 1.1, 17, 1.6] } },
  { id, type: "line", source: "osm", "source-layer": "transportation", minzoom: min, filter: ["all", cls(...c), ["!=", ["get", "brunnel"], "tunnel"]], layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": fill, "line-width": grow(...w) } },
];
const label = (id: string, layer: string, filter: unknown, size: unknown, color: string, o: { font?: string; min?: number; max?: number; layout?: object; paint?: object } = {}) => ({ id, type: "symbol", source: "osm", "source-layer": layer, minzoom: o.min ?? 0, maxzoom: o.max ?? 24, filter, layout: { "text-field": name, "text-font": [o.font ?? "Khand Bold"], "text-size": size, "text-max-width": 7, "text-line-height": 1, "text-padding": 6, ...o.layout }, paint: { "text-color": color, "text-halo-color": "#fff6cf", "text-halo-width": 1.6, ...o.paint } });

export function style(origin: string): StyleSpecification {
  const F = (n: string) => `${origin}/fonts/${n}.woff2`;
  return { version: 8, "font-faces": { "Khand Bold": F("khand-700"), "Khand Semi": F("khand-600"), "Kalam": F("kalam-700") },
    sources: { osm: { type: "vector", url: "https://tiles.openfreemap.org/planet" }, grid: { type: "geojson", data: grid() }, ring: { type: "geojson", data: { type: "FeatureCollection", features: [] } } },
    layers: [
      { id: "land", type: "background", paint: { "background-color": "#fff0b3" } },
      { id: "town", type: "fill", source: "osm", "source-layer": "landuse", filter: cls("residential", "suburb", "neighbourhood", "commercial", "retail"), paint: { "fill-color": "#ffe59a" } },
      { id: "works", type: "fill", source: "osm", "source-layer": "landuse", filter: cls("industrial", "railway", "military"), paint: { "fill-color": "#f6d9a2" } },
      { id: "wood", type: "fill", source: "osm", "source-layer": "landcover", filter: cls("wood", "grass", "wetland", "farmland"), paint: { "fill-color": ["match", ["get", "class"], "wood", "#b9dd94", "wetland", "#c4e3bd", "#d6e9a6"], "fill-antialias": false } },
      { id: "park", type: "fill", source: "osm", "source-layer": "park", paint: { "fill-color": "#a9d483", "fill-opacity": 0.55 } },
      { id: "pitch", type: "fill", source: "osm", "source-layer": "landuse", minzoom: 12, filter: cls("pitch", "stadium", "playground", "cemetery", "school", "college", "university", "hospital"), paint: { "fill-color": ["match", ["get", "class"], ["pitch", "stadium", "playground"], "#9fd07c", ["school", "college", "university"], "#ffd1b8", "hospital", "#ffd3dc", "#cfe3a4"] } },
      { id: "sea", type: "fill", source: "osm", "source-layer": "water", paint: { "fill-color": "#8fd0ea", "fill-outline-color": "#1f78ab" } },
      { id: "nala", type: "line", source: "osm", "source-layer": "waterway", minzoom: 11, paint: { "line-color": "#4aa9d2", "line-width": grow(11, 0.6, 16, 3) } },
      { id: "runway", type: "line", source: "osm", "source-layer": "aeroway", filter: cls("runway", "taxiway"), paint: { "line-color": "#d8cfb8", "line-width": grow(10, 1, 16, 26) } },
      { id: "house", type: "fill", source: "osm", "source-layer": "building", minzoom: 14, paint: { "fill-color": "#f3cd83", "fill-outline-color": "#cf9d4d" } },
      ...road("lane", ["minor", "service", "track"], "#fffdf2", "#d3b56b", [12.5, 0.6, 14, 2.2, 17, 13], 12.5), ...road("third", ["tertiary"], "#ffffff", "#b8924a", [11, 0.7, 14, 3.6, 17, 17], 11), ...road("second", ["secondary"], "#ffcf4a", "#8a5a10", [9.5, 0.8, 14, 4.8, 17, 20], 9.5), ...road("first", ["primary"], "#ff9d2e", "#7d3a08", [8, 0.9, 14, 5.8, 17, 23]), ...road("trunk", ["motorway", "trunk"], "#ec3d2a", "#6d130a", [7, 1, 14, 6.8, 17, 26]),
      { id: "rail", type: "line", source: "osm", "source-layer": "transportation", filter: cls("rail"), paint: { "line-color": INK, "line-width": grow(8, 0.8, 14, 3.6, 17, 6) } }, { id: "sleepers", type: "line", source: "osm", "source-layer": "transportation", minzoom: 10, filter: cls("rail"), paint: { "line-color": "#fff", "line-width": grow(10, 0.5, 14, 1.9, 17, 3.4), "line-dasharray": [4, 4] } },
      { id: "metro", type: "line", source: "osm", "source-layer": "transportation", minzoom: 10, filter: cls("transit"), paint: { "line-color": "#6b2fa0", "line-width": grow(10, 0.9, 14, 2.4, 17, 4), "line-dasharray": [2, 1] } },
      { id: "squares", type: "line", source: "grid", filter: ["==", ["geometry-type"], "LineString"], paint: { "line-color": "#1d63b8", "line-width": 1, "line-opacity": 0.42 } },
      { id: "ring", type: "line", source: "ring", paint: { "line-color": "#1c3fb5", "line-width": 2.6, "line-opacity": 0.9, "line-dasharray": [6, 1.2] } },
      label("lane-name", "transportation_name", cls("minor", "tertiary", "service"), 13, INK, { font: "Khand Semi", min: 14.6, layout: { "symbol-placement": "line", "text-max-width": 30 } }), label("road-name", "transportation_name", cls("motorway", "trunk", "primary", "secondary"), ["interpolate", ["linear"], ["zoom"], 12, 13, 16, 17], INK, { font: "Khand Semi", min: 12.3, layout: { "symbol-placement": "line", "text-max-width": 30, "symbol-spacing": 320 } }),
      label("sea-name", "water_name", ["all"], ["interpolate", ["linear"], ["zoom"], 9, 15, 14, 19], "#0d5c8c", { font: "Kalam", paint: { "text-halo-color": "#c9ebf7" } }),
      { id: "stop", type: "circle", source: "osm", "source-layer": "poi", minzoom: 11.5, filter: ["all", cls("railway"), ["==", ["get", "subclass"], "station"]], paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 11, 3, 15, 5.5], "circle-color": "#fff", "circle-stroke-color": "#000", "circle-stroke-width": 2 } },
      label("stop-name", "poi", ["all", cls("railway"), ["==", ["get", "subclass"], "station"]], 14.5, "#000", { min: 12.2, layout: { "text-anchor": "left", "text-offset": [0.6, 0.05], "text-optional": true } }),
      label("park-name", "poi", ["all", cls("park", "stadium", "garden"), ["<", ["get", "rank"], 30]], 13.5, "#1c5a1f", { font: "Khand Semi", min: 14 }),
      label("quarter", "place", cls("quarter", "neighbourhood"), ["interpolate", ["linear"], ["zoom"], 12, 14, 15, 18], "#7a1a10", { font: "Khand Semi", min: 12.6 }), label("suburb", "place", cls("suburb", "town", "village"), ["interpolate", ["linear"], ["zoom"], 9, 14, 13, 22, 16, 26], "#7a1a10", { min: 9.2 }), label("city", "place", cls("city"), ["interpolate", ["linear"], ["zoom"], 7, 18, 11, 30], INK, { max: 11 }),
      { id: "square-name", type: "symbol", source: "grid", minzoom: 11.2, filter: ["==", ["geometry-type"], "Point"], layout: { "text-field": ["get", "t"], "text-font": ["Khand Bold"], "text-size": ["interpolate", ["linear"], ["zoom"], 11, 12, 14, 19], "text-anchor": "top-left", "text-offset": [0.3, 0.25], "text-allow-overlap": true, "text-ignore-placement": true }, paint: { "text-color": "#1d63b8", "text-opacity": 0.85 } },
    ] } as unknown as StyleSpecification;
}

/** The College and Home signs take the side of their point where they cover the fewest flags. A short pole points back at the spot. */
const SIDES: [side: "up" | "down" | "right" | "left", pole: number][] = [["up", 22], ["down", 14], ["right", 20], ["left", 20], ["down", 44], ["up", 62]];
export function freeSide(at: { x: number; y: number }, [w, h]: [number, number], flags: [number, number, number, number][], [W, H]: [number, number], corner: [number, number, number, number] = [W, H, W, H]) {
  let best = { side: "up" as (typeof SIDES)[number][0], pole: 22, dx: 0, dy: -22 - h / 2, cost: Infinity, lost: 0 };
  SIDES.forEach(([side, pole], n) => {
    const dx = side === "right" ? pole + w / 2 : side === "left" ? -pole - w / 2 : 0, dy = side === "up" ? -pole - h / 2 : side === "down" ? pole + h / 2 : 0, a = [at.x + dx - w / 2, at.y + dy - h / 2, at.x + dx + w / 2, at.y + dy + h / 2];
    const under = (b: number[]) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1])), out = w * h - under([0, 0, W, H]), cost = flags.reduce((s, b) => s + under(b), 0) + out + n * 12;
    if (cost < best.cost) best = { side, pole, dx, dy, cost, lost: (out + under(corner)) / (w * h) };
  });
  return best;
}
