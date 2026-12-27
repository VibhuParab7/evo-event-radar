// @ts-nocheck: plain drawing maths, moved over from the design as it was
// One running figure, worked out from its joint angles.
// pose(t) gives joint positions for a stride phase t from 0 to 1. Units: 1 = body height. x points forward, y points down, feet touch y = 0.
const curve = (pts) => (t) => { // smooth loop through [phase, degrees] points
  t = ((t % 1) + 1) % 1; const n = pts.length; let i = 0; while (i < n && pts[i][0] <= t) i++;
  const P = (k) => { const w = Math.floor(k / n), p = pts[((k % n) + n) % n]; return [p[0] + w, p[1]]; };
  const a = P(i - 2), b = P(i - 1), c = P(i), d = P(i + 1), u = (t - b[0]) / (c[0] - b[0] || 1), m1 = ((c[1] - a[1]) / (c[0] - a[0])) * (c[0] - b[0]), m2 = ((d[1] - b[1]) / (d[0] - b[0])) * (c[0] - b[0]);
  return (2 * u ** 3 - 3 * u * u + 1) * b[1] + (u ** 3 - 2 * u * u + u) * m1 + (-2 * u ** 3 + 3 * u * u) * c[1] + (u ** 3 - u * u) * m2;
};
const hip = curve([[0, 32], [0.12, 18], [0.25, -4], [0.38, -24], [0.5, -20], [0.66, 14], [0.8, 46], [0.92, 42]]);     // thigh, + is forward
const knee = curve([[0, 14], [0.12, 38], [0.25, 26], [0.38, 12], [0.52, 62], [0.66, 112], [0.8, 84], [0.92, 24]]);     // bend
const foot = curve([[0, 12], [0.12, 0], [0.25, -8], [0.38, -52], [0.52, -44], [0.66, -20], [0.8, 0], [0.92, 14]]);     // toe up is +
const arm = curve([[0, -38], [0.25, 0], [0.5, 34], [0.75, 0]]), elbow = curve([[0, 78], [0.25, 88], [0.5, 112], [0.75, 92]]);
const R = Math.PI / 180, go = (p, deg, len) => [p[0] + Math.sin(deg * R) * len, p[1] + Math.cos(deg * R) * len];
export function pose(t, lean = 9) {
  const bob = Math.cos(4 * Math.PI * (t - 0.12)) * 0.018, H = [0, -0.52 + bob], leg = (p) => { const h = hip(p), k = go(H, h, 0.245), sh = h - knee(p), a = go(k, sh, 0.245), f = sh + 90 + foot(p); return { hip: H, knee: k, ankle: a, toe: go(a, f, 0.115), heel: go(a, f + 180, 0.035) }; };
  const S = [H[0] + Math.sin(lean * R) * 0.3, H[1] - Math.cos(lean * R) * 0.3], ar = (p) => { const s = arm(p) + lean * 0.3, e = go(S, s, 0.165), h = go(e, s + elbow(p), 0.15); return { shoulder: S, elbow: e, hand: h }; };
  const neck = [S[0] + 0.012, S[1] - 0.045], head = [neck[0] + 0.022, neck[1] - 0.075];
  return { near: leg(t), far: leg(t + 0.5), nearArm: ar(t), farArm: ar(t + 0.5), hip: H, shoulder: S, neck, head };
}
// Draws the figure as solid shapes on a canvas. look: { hair, bib, skin colours or one ink }
export function drawRunner(x, t, px, py, h, look = {}) {
  const p = pose(t, look.lean), c = { ink: "#000", ...look }, X = (q) => px + q[0] * h, Y = (q) => py + q[1] * h;
  const limb = (a, b, w1, w2, col) => { const ax = X(a), ay = Y(a), bx = X(b), by = Y(b), an = Math.atan2(by - ay, bx - ax), r1 = (w1 * h) / 2, r2 = (w2 * h) / 2; x.fillStyle = col; x.beginPath(); x.arc(ax, ay, r1, an + Math.PI / 2, an - Math.PI / 2); x.arc(bx, by, r2, an - Math.PI / 2, an + Math.PI / 2); x.closePath(); x.fill(); };
  const skin = c.skin ?? c.ink, dark = c.far ?? skin, kit = c.kit ?? c.ink, shorts = c.shorts ?? c.ink, shoe = c.shoe ?? c.ink;
  const legs = (l, s, sh, so) => { limb(l.hip, l.knee, 0.092, 0.062, s); limb(l.knee, l.ankle, 0.062, 0.034, s); limb(l.hip, [l.hip[0] + (l.knee[0] - l.hip[0]) * 0.62, l.hip[1] + (l.knee[1] - l.hip[1]) * 0.62], 0.115, 0.1, sh); limb(l.heel, l.toe, 0.042, 0.03, so); };
  const arms = (a, s) => { limb(a.shoulder, a.elbow, 0.05, 0.036, s); limb(a.elbow, a.hand, 0.036, 0.03, s); };
  arms(p.farArm, dark); legs(p.far, dark, c.farShorts ?? shorts, shoe);
  limb(p.hip, p.shoulder, 0.112, 0.135, kit); limb(p.neck, p.head, 0.045, 0.05, skin);
  x.fillStyle = skin; x.beginPath(); x.ellipse(X(p.head), Y(p.head), 0.05 * h, 0.061 * h, 0.12, 0, 7); x.fill();
  x.fillStyle = c.hair ?? c.ink; const hx = X(p.head), hy = Y(p.head), sw = Math.sin(t * 4 * Math.PI) * 0.018 * h;
  if (c.style === "tail") { x.beginPath(); x.arc(hx - 0.006 * h, hy - 0.012 * h, 0.056 * h, 2.4, 6.1); x.fill(); x.beginPath(); x.moveTo(hx - 0.04 * h, hy - 0.035 * h); x.quadraticCurveTo(hx - 0.13 * h, hy - 0.05 * h + sw, hx - 0.15 * h, hy + 0.05 * h + sw); x.quadraticCurveTo(hx - 0.09 * h, hy + 0.0 * h, hx - 0.045 * h, hy + 0.005 * h); x.fill(); }
  else if (c.style === "cap") { x.beginPath(); x.arc(hx, hy - 0.01 * h, 0.058 * h, 3.0, 6.3); x.fill(); x.fillRect(hx + 0.02 * h, hy - 0.022 * h, 0.075 * h, 0.014 * h); }
  else if (c.style === "bun") { x.beginPath(); x.arc(hx - 0.004 * h, hy - 0.012 * h, 0.056 * h, 2.5, 6.1); x.arc(hx - 0.05 * h, hy - 0.05 * h, 0.028 * h, 0, 7); x.fill(); }
  else { x.beginPath(); x.arc(hx - 0.004 * h, hy - 0.012 * h, 0.057 * h, 2.6, 6.0); x.fill(); }
  legs(p.near, skin, shorts, shoe); limb(p.hip, [p.hip[0] + 0.01, p.hip[1] - 0.05], 0.118, 0.112, shorts);
  if (c.bib) { const a = 0.35, mx = X(p.hip) * a + X(p.shoulder) * (1 - a), my = Y(p.hip) * a + Y(p.shoulder) * (1 - a); x.save(); x.translate(mx + 0.02 * h, my); x.rotate(0.15); x.fillStyle = c.bib; x.fillRect(-0.045 * h, -0.05 * h, 0.09 * h, 0.09 * h); x.restore(); }
  arms(p.nearArm, skin); if (c.sleeve !== false) limb(p.nearArm.shoulder, [p.nearArm.shoulder[0] + (p.nearArm.elbow[0] - p.nearArm.shoulder[0]) * 0.5, p.nearArm.shoulder[1] + (p.nearArm.elbow[1] - p.nearArm.shoulder[1]) * 0.5], 0.066, 0.056, kit);
}

/** The runners on Marine Drive, drawn like a two-colour print at about 13 pictures a second. */
export function runners(c, calm, big) {
  const x = c.getContext("2d"), dpr = Math.min(3, devicePixelRatio || 1), fit = () => { c.width = c.clientWidth * dpr; c.height = c.clientHeight * dpr; }; fit();
  const P = [["tail", 0.62, 0, 1.0], ["cap", 0.7, 0.31, 0.93], ["", 0.58, 0.58, 1.06], ["bun", 0.66, 0.8, 0.98], ["", 0.72, 0.15, 0.9], ["tail", 0.6, 0.44, 1.03], ["cap", 0.64, 0.7, 0.96]].slice(0, big ? 7 : 4); let raf = 0, frame = -1, on = true; const t0 = performance.now();
  const paint = (f) => { const W = c.clientWidth, H = c.clientHeight, ground = H - 26; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H); x.fillStyle = "#1a2387"; x.fillRect(0, ground, W, 26); x.fillStyle = "#ffd400"; for (let i = -1; i < W / 34 + 1; i++) x.fillRect(i * 34 - ((f * 5) % 34), ground + 9, 19, 6); P.forEach(([style, sp, ph0, k], i) => { const h = (big ? 218 : 166) * k, span = W + 300, px = ((i * span) / P.length + f * sp * 5.2) % span - 120, py = ground + 3 + (i % 2) * 3, t = f / 11 * (0.96 + sp * 0.1) + ph0; drawRunner(x, t, px + 4, py + 2, h, { style, ink: "#ff2f7d" }); drawRunner(x, t, px, py, h, { style, ink: "#1a2387" }); }); };
  const loop = (n) => { if (on && document.visibilityState === "visible") { const f = Math.floor((n - t0) / 78); if (f !== frame) { frame = f; paint(f + 16); } } raf = requestAnimationFrame(loop); }, o = new IntersectionObserver((e) => { on = e[0].isIntersecting; }), r = new ResizeObserver(() => { fit(); paint(Math.max(16, frame + 16)); }); r.observe(c);
  if (calm) paint(16); else { o.observe(c); raf = requestAnimationFrame(loop); } return () => { cancelAnimationFrame(raf); o.disconnect(); r.disconnect(); };
}
/** Head lights and tail lights on the Sea Link, as a long exposure. */
export function trails(c, calm) {
  const x = c.getContext("2d"), dpr = Math.min(2, devicePixelRatio || 1), fit = () => { c.width = c.clientWidth * dpr; c.height = c.clientHeight * dpr; }; fit(); let raf = 0, on = true, last = 0; const t0 = performance.now();
  const T = Array.from({ length: 22 }, (_, i) => { const r = (n) => ((Math.sin(i * 91.7 + n * 47.3) * 43758.5453) % 1 + 1) % 1, red = i % 2; return { red, lane: red ? -(0.16 + r(1) * 0.86) : 0.1 + r(1) * 1.0, at: r(2), len: 0.16 + r(3) * 0.26, v: 0.1 + r(4) * 0.12, w: 5 + r(5) * 8, h: 3 + r(6) * 26 }; });
  const paint = (s) => { const W = c.clientWidth, H = c.clientHeight, vx = W * 0.56, vy = H * 0.12; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H); x.globalCompositeOperation = "lighter"; x.lineCap = "round";
    const P = (lane, z, h) => { const k = 0.045 / (0.045 + z); return [vx + lane * W * 1.05 * k, vy + (H * 0.98 - h) * k, k]; };
    for (const q of T) { const u = ((q.at + s * q.v * (q.red ? 1 : -1)) % 1.4 + 1.4) % 1.4 - 0.2; for (let i = 0; i < 9; i++) { const z0 = u + (q.len * i) / 9, z1 = u + (q.len * (i + 1.15)) / 9; if (z0 < 0 || z0 > 1.1) continue; const a = P(q.lane, z0, q.h), b = P(q.lane, z1, q.h), f = Math.sin(((i + 0.5) / 9) * Math.PI); x.strokeStyle = q.red ? `rgba(255,42,36,${0.85 * f})` : `rgba(255,236,190,${0.8 * f})`; x.lineWidth = Math.max(0.7, q.w * a[2]); x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); } } };
  const loop = (n) => { if (on && document.visibilityState === "visible" && n - last > 32) { last = n; paint((n - t0) / 1000); } raf = requestAnimationFrame(loop); }, o = new IntersectionObserver((e) => { on = e[0].isIntersecting; }), r = new ResizeObserver(() => { fit(); paint(2); }); r.observe(c);
  if (calm) paint(2); else { o.observe(c); raf = requestAnimationFrame(loop); } return () => { cancelAnimationFrame(raf); o.disconnect(); r.disconnect(); };
}
