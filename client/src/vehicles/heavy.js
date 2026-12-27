// Big vehicles with an upright front: the cab of a truck, the body behind it, and a whole bus. One closed skin each, with real openings for doors and glass.
import { Mesh, M, tint, of, lerp, clamp, curve, LIGHT } from './mesh.js';
import { ring, lid } from './ring.js';
import { arc, round } from './shell.js';
import { PART } from './openings.js';
import { handle, seat, steering, wheelhouse } from './parts.js';

export const L2 = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n));
export const sides = (k, f) => { f(1); k.mirror(() => f(-1)); };
const INNER = tint(M.dash, '#4a4d52'), LINING = tint(M.lining, '#a9a69e');
// a rounded box. z1 front, z0 back, y0 lower edge, y1 roof. nose: [height, how far the front stands out there]
export function hull(k, o) {
  const q = k.q, g = k.lite ? 1 : q, nose = o.nose ? curve(o.nose) : () => 0, tail = o.tail ? curve(o.tail) : () => 0, prof = o.prof ? curve(o.prof) : () => 1, W2 = o.W / 2, corner = q === 2 ? [0.5] : q ? [0.4, 0.75] : g ? [0.25, 0.5, 0.75] : [0.14, 0.28, 0.42, 0.57, 0.71, 0.86], cuts = [1, 2, 3, 4].flatMap((a) => (a === 2 ? [a, ...(q === 2 ? [] : [...(g || !(o.taperF ?? 0.02) ? [] : [0.2, 0.45, 0.8].map((d) => 2 + d / (o.z1 - o.z0))), ...L2(2, 3, Math.max(2, Math.round((o.z1 - o.z0) / (g ? 3 : 1.4)))).slice(1, -1)])] : a === 4 ? [a] : [a, ...corner.map((c) => a + c)])), bows = q ? [] : [0.35, 0.7, 4.3, 4.65];
  const r = ring({ a: (y) => W2 * prof(y), front: (y) => o.z1 + nose(y), back: (y) => o.z0 + tail(y), rf: o.rf ?? 0.2, rr: o.rr ?? 0.08, bowF: o.bowF ?? 0.08, bowR: o.bowR ?? 0, taperF: o.taperF ?? 0.02, taperR: 0, reachF: 0.8, reachR: 0.3, top: o.y1, bot: o.y0, round: o.round ?? 0.12, bend: 1.42, us: [...bows, ...cuts], vs: q === 2 ? [0.84, 0.94] : q ? [0.35, 0.86] : g ? [0.2, 0.5, 0.84, 0.92] : [0.1, 0.2, 0.3, 0.42, 0.54, 0.66, 0.76, 0.84, 0.88, 0.92, 0.96] }), sh = r.shell;
  const step = q === 2 ? 1.5 : q ? 1 : g ? 0.6 : 0.2, S = (l) => sh.dense(l, step, ([z, y]) => r.S(z, y)), F = (l) => sh.dense(l, step, ([x, y]) => r.F0(x, y)), R = (l) => sh.dense(l, step, ([x, y]) => r.R(x, y)), up = (l) => (l[0][0] === l[1]?.[0] ? l : l);
  const H = { sh, r, S, F, R, up, q, o, W2,
    // a front or a back: look() before the skin, so that lamps and grille get real holes in it, draw() after it
    look(fn) { if (q === 0) sh.openings(() => fn(new Mesh(0))); }, draw(fn) { sh.count(() => fn(k)); },
    P: r.P, at: (z, y, off = 0) => sh.point(...r.S(z, y), off), x: (z, y) => r.P(...r.S(z, y))[0],
    // the lid on top, a little arched
    roof(m, crown = 0.05, back = LINING) { const e = (u) => { const p = r.P(Math.abs(u) * 1.5, 1); return [p[0] * Math.sign(u || 1), p[1], p[2]]; }, b = (u) => { const p = r.P(5 - Math.abs(u) * 1.5, 1); return [p[0] * Math.sign(u || 1), p[1], p[2]]; }, l = lid({ side: (w) => r.P(lerp(3.5, 1.5, w), 1), front: e, back: b, bump: (u, w) => crown * (1 - u * u) * Math.sin(Math.PI * clamp(w, 0, 1)) ** 0.5, us: q ? [0] : [-0.8, -0.5, 0, 0.5, 0.8], ws: q ? [0.12, 0.88] : [0.05, 0.15, 0.5, 0.85, 0.95] }); l.shell.panel(k, l.shell.dense([[-1, 0], [1, 0], [1, 1], [-1, 1]], q ? (q === 2 ? 1 : 0.3) : g ? 0.2 : 0.1), m, { gap: 0, fold: 0, back: q < 2 ? back : null }); H.top = (x, z) => l.P(clamp(x / W2, -1, 1), clamp((z - o.z0) / (o.z1 + nose(o.y1) - o.z0), 0, 1))[1]; return l; },
    // half of the skin in one piece. foot: [z, y] along the lower edge from front to back. screen, rear: half windows at the middle, as [x, y] from the lower to the upper end. holes: outlines [z, y]
    skin(m, { foot, screen = null, rear = null, holes = [], back = INNER }) {
      const a = [r.F0(0, o.y0), ...F([[0, o.y0], [W2 * 0.7, o.y0]]).slice(1), ...sh.path(foot, step, ([z, y]) => r.S(z, y)), ...L2(4, 5, 3).map((u) => [u, r.R(0, o.y0)[1]])], up2 = rear ? sh.path(rear, step, ([x, y]) => r.R(x, y)) : [], down = screen ? [...sh.path(screen, step, ([x, y]) => r.F0(x, y))].reverse() : [];
      sh.panel(k, [...a, ...up2, [5, 1], ...L2(5, 0, q === 2 ? 10 : q ? 20 : g ? 30 : 60).slice(1, -1).map((u) => [u, 1]), [0, 1], ...down], m, { gap: 0, fold: q ? 0 : 0.03, side: M.rubber, back: q < 2 ? back : null, holes: holes.map((h) => S(h)) });
    },
    // glass in half a front or back window, with the black print around it
    pane(l, map, part, glass = M.glass, print = 0.06, close = null) { const p = close || sh.path(l, step, ([x, y]) => map(x, y)), m = q === 2 ? M.gloss : glass; k.as(part, () => { sh.panel(k, p, m, { gap: 0, fold: 0, off: -0.004 }); if (q === 0) { const i = sh.inset(p, print); sh.panel(k, p, M.gloss, { gap: 0, fold: 0, off: -0.0015, holes: [i] }); } }); },
    // a dark line in the skin where two sheets meet: from one [z, y] to the other
    line(a, b, w = 0.008, m = M.dark, map = r.S) { if (q) return; const d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d), n = [(-d[1] / l) * w * 0.5, (d[0] / l) * w * 0.5]; sh.panel(k, sh.dense([[a[0] + n[0], a[1] + n[1]], [b[0] + n[0], b[1] + n[1]], [b[0] - n[0], b[1] - n[1]], [a[0] - n[0], a[1] - n[1]]], step, ([z, y]) => map(z, y)), m, { gap: 0, fold: 0, off: 0.0015 }); },
    // a stripe or a sheet lying on the skin
    on(l, m, off = 0.003, fold = 0) { sh.panel(k, S(l), m, { gap: 0, fold: q ? 0 : fold, off, side: m }); },
  };
  return H;
}
export const rect = (z0, y0, z1, y1, r = 0) => { const l = [[z0, y0], [z1, y0], [z1, y1], [z0, y1]]; return r ? round(l, r, 4) : l; };
// the lower edge of a side from the front to the back, with round openings for the wheels. axles: [z, height of the middle, radius]
export function footline(z1, z0, y, axles, n = 18) { const o = [[z1, y]]; for (const [c, h, r] of axles) { const d = Math.asin(clamp((y - h) / r, -1, 1)); o.push(...arc(c, h, r, d, Math.PI - d, n)); } o.push([z0, y]); return o; }
// a door that opens: skin, window, lining, thickness and handle. out, win: outlines [z, y] with the front edge first
export function door(k, H, out, win, part, m, { grip = null, th = 0.05, inner = INNER, glass = M.glass, chrome = false, map = H.S, frame = true } = {}) {
  const q = k.q, sh = H.sh, o = map(out), w = win && map(win); k.as(part, () => {
    sh.panel(k, o, m, { gap: q ? 0 : 0.004, fold: 0.03, holes: w ? [w] : [], back: null }); if (w) { sh.panel(k, w, q === 2 ? M.gloss : glass, { gap: 0, fold: 0, off: -0.008 }); if (q === 0 && frame) sh.panel(k, w, M.gloss, { gap: 0, fold: 0, off: -0.004, holes: [sh.inset(w, 0.022)] }); }
    if (q === 2) return; const e = sh.inset(o, 0.006); sh.panel(k, e, M.dark, { gap: 0, fold: 0, off: -th, inward: true, inner, holes: w ? [w] : [] }); if (w) k.hide(() => sh.edge(k, w, true, -0.006, -th, inner)); k.hide(() => sh.edge(k, e, false, -0.01, -th, m)); if (grip) { const a = H.r.S(...grip); handle(k, sh.point(...a), sh.normal(...a), chrome ? M.chrome : M.black); k.soft(...H.at(grip[0], grip[1] - 0.12, -th - 0.03), 0.05, 0.05, 0.3, 0.02, M.black); }
  });
  if (q < 2) k.hide(() => { sh.edge(k, o, true, -0.012, -0.09, m); });
}
// mirrors of a truck on two arms
export function bigMirror(k, x, y, z, part, m = M.black, h = 0.42) { k.as(part, () => { if (k.q === 2) return; for (const e of [0.05, h - 0.05]) k.tube([[x - 0.04, y + e, z], [x + 0.1, y + e + 0.02, z + 0.06], [x + 0.2, y + e, z + 0.05]], 0.012, M.black, { seg: 8 }); k.soft(x + 0.2, y + h * 0.6, z + 0.04, 0.19, h * 0.68, 0.1, 0.035, m, 3); k.box(x + 0.2, y + h * 0.6, z - 0.0125, 0.15, h * 0.58, 0.004, M.mirror); k.soft(x + 0.2, y + h * 0.1, z + 0.04, 0.17, h * 0.22, 0.09, 0.03, m, 3); k.box(x + 0.2, y + h * 0.1, z - 0.0075, 0.13, h * 0.15, 0.004, M.mirror); }); }
// long wipers that rest at the foot of a big screen. at(x, y): a point on it
export function wipers(k, at, y, list) { if (k.q) return; for (const [x0, x1, h = 0.05] of list) { k.tube([at(x0, y - 0.05), at(lerp(x0, x1, 0.55), y + h * 0.6)], 0.009, M.black, { seg: 6 }); k.tube([at(lerp(x0, x1, 0.15), y + h * 0.4), at((x0 + x1) / 2, y + h * 0.7), at(x1, y + h)], 0.007, M.black, { seg: 6 }); } }
// frame rails, axles, tank and mud flaps below. axles: [z, R]
export function frame(k, { W, z0, z1, y, axles, tank = null, box = null, flaps = true }) {
  if (k.q === 2) { k.box(0, y - 0.06, (z0 + z1) / 2, W * 0.8, 0.3, z1 - z0 - 0.3, M.dark); return; } const iron = tint(M.iron, '#26282b'); for (const x of [-0.42, 0.42]) k.box(x, y, (z0 + z1) / 2, 0.08, 0.22, z1 - z0, iron); k.quad([W / 2 - 0.1, y - 0.02, z1], [W / 2 - 0.1, y - 0.02, z0], [-W / 2 + 0.1, y - 0.02, z0], [-W / 2 + 0.1, y - 0.02, z1], M.dark);
  for (const [z, R] of axles) { k.cyl(0, R, z, 0.07, W - 0.5, iron, { axis: 'x', seg: 12 }); if (z < 0) k.lathe(0, R, z, [[0, -0.2], [0.16, -0.14], [0.2, 0], [0.16, 0.14], [0, 0.2]].reverse(), iron, { axis: 'x', seg: 16 }); if (flaps && !k.q) for (const x of [-1, 1]) k.box(x * (W / 2 - 0.2), y - 0.16, z - R - 0.16, 0.34, 0.42, 0.012, M.rubber); if (!k.q) for (const x of [-0.55, 0.55]) k.at(x, R + 0.1, z, () => { for (let i = 0; i < 3; i++) k.box(0, i * 0.02, 0, 0.07, 0.014, 0.95 - i * 0.22, iron); }); }
  if (tank) { const [x, z, l] = tank; k.cyl(x, y - 0.1, z, 0.24, l, tint(M.alloy, '#8b9096'), { axis: 'z', seg: 22 }); for (const e of [-0.3, 0.3]) k.lathe(x, y - 0.1, z + e * l, [[0.246, -0.025], [0.246, 0.025]], M.black, { axis: 'z', seg: 22 }); } if (box) { const [x, z, l] = box; k.soft(x, y - 0.1, z, 0.4, 0.36, l, 0.03, iron); }
}
// the inner one of two tyres side by side: round, so nobody sees that it does not turn
export function twin(k, x, z, R, tw) { if (k.q === 2) return; k.both(() => k.lathe(x, R, z, [[R * 0.6, tw * 0.5], [R * 0.95, tw * 0.48], [R, tw * 0.3], [R, -tw * 0.3], [R * 0.95, -tw * 0.48], [R * 0.6, -tw * 0.5]].reverse(), M.tyre, { axis: 'x', seg: 36 })); }
// rows of slats, as on a roller shutter. at(a, b): point on the plane, a along the slat 0..1, b height
export function shutter(k, H, [za, ya, zb, yb], part, m = tint(M.alloy, '#a9aeb3'), map = H.r.S) {
  const q = k.q, n = q === 2 ? 1 : q || k.lite ? 7 : Math.round((yb - ya) / 0.075), P = (z, y, off) => H.sh.point(...map(z, y), off); k.as(part, () => {
    const rows = []; for (let i = 0; i < n; i++) { const a = lerp(ya, yb, i / n), b = lerp(ya, yb, (i + 1) / n), h = b - a; for (const [t, d] of q === 2 ? [[0, -0.02], [1, -0.02]] : [[0, -0.034], [0.12, -0.021], [0.5, -0.017], [0.88, -0.021]]) { const y = a + h * t; rows.push([P(za, y, d), P(zb, y, d)]); } } rows.push([P(za, yb, -0.034), P(zb, yb, -0.034)]);
    const A = rows[0], up = rows[rows.length - 1][0], ab = A[1].map((v, i) => v - A[0][i]), h = up.map((v, i) => v - A[0][i]), nn = H.sh.normal(...map((za + zb) / 2, (ya + yb) / 2)), flip = (ab[1] * h[2] - ab[2] * h[1]) * nn[0] + (ab[2] * h[0] - ab[0] * h[2]) * nn[1] + (ab[0] * h[1] - ab[1] * h[0]) * nn[2] > 0; k.net(rows, m, { flip }); if (q === 0) { const c = (za + zb) / 2, w = Math.abs(za - zb), p = P(c, ya + 0.09, 0.008); k.net([P(za, ya + 0.005, -0.012), P(zb, ya + 0.005, -0.012)].length ? [[P(za, ya + 0.005, -0.012), P(zb, ya + 0.005, -0.012)], [P(za, ya + 0.075, -0.008), P(zb, ya + 0.075, -0.008)]] : [], tint(M.alloy, '#7d8287'), { flip }); k.box(...p, map === H.r.S ? 0.03 : Math.min(0.5, w * 0.4), 0.03, map === H.r.S ? Math.min(0.5, w * 0.4) : 0.03, M.black, 0.01); }
  });
}
// the frame around an opening in the skin
export function trimmed(k, H, l, m = tint(M.alloy, '#8d9297'), w = 0.03, map = H.S) { if (k.q === 2) return; const o = map(l), i = H.sh.inset(o, -w); H.sh.panel(k, i, m, { gap: 0, fold: k.q ? 0 : 0.008, off: 0.006, side: m, holes: [o] }); }
// a flash bar: a flat clear dome on feet, lenses inside, and a dark middle. y: the roof, w: how wide
export function flash(k, y, z, w, { blue = true, amber = false, d = 0.3 } = {}) {
  const lens = (c, l) => of(M.tail, { c, l }), A = lens([255, 150, 20], LIGHT.amber), Rd = lens([225, 14, 20], LIGHT.red), B = lens([24, 74, 235], LIGHT.blue), q = k.q; k.soft(0, y + 0.035, z, w, 0.03, d, 0.012, M.black); if (q < 2) for (const s of [-1, 1]) k.soft(s * w * 0.36, y + 0.01, z, 0.05, 0.04, d * 0.7, 0.01, M.black);
  const n = q === 0 ? Math.max(6, Math.round(w / 0.16)) : 2, col = (x) => (amber ? A : blue ? (x < 0 ? Rd : B) : Rd); if (q === 0 && !k.lite) { for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * w * 0.94; if (Math.abs(x) < w * 0.09) continue; for (const e of [-1, 1]) { k.soft(x, y + 0.078, z + e * d * 0.32, (w / n) * 0.86, 0.045, 0.035, 0.008, col(x), 1); k.box(x, y + 0.078, z + e * d * 0.24, (w / n) * 0.86, 0.05, 0.01, M.reflector); } } for (const s of [-1, 1]) k.soft(s * w * 0.475, y + 0.078, z, 0.04, 0.045, d * 0.6, 0.01, col(s)); k.soft(0, y + 0.08, z, w * 0.16, 0.055, d * 0.8, 0.012, M.gloss); k.soft(0, y + 0.082, z, w, 0.078, d, 0.034, of(M.clear, { a: 0.26, c: [190, 200, 206] }), 3); }
  else { for (const s of [-1, 1]) k.soft(s * w * 0.29, y + 0.085, z, w * 0.4, 0.075, d, 0.03, col(s)); k.soft(0, y + 0.08, z, w * 0.17, 0.065, d * 0.9, 0.02, M.gloss); }
}
// what one sees through the windows of a cab: floor, dashboard, wheel, seats
export function cabin(k, { W, y, z, dashY, seats = [[-0.62, 0], [0.62, 0]], bench = null, back = null, m = tint(M.seat, '#3a3d44') }) {
  const w = W - 0.16; k.quad([w / 2, y, z], [w / 2, y, back ?? z - 2], [-w / 2, y, back ?? z - 2], [-w / 2, y, z], M.carpet); if (k.q === 2) return; k.soft(0, dashY - 0.14, z - 0.2, w, 0.3, 0.44, 0.07, tint(M.dash, '#2c2f34'), 3); k.quad([-w / 2, y, z - 0.38], [w / 2, y, z - 0.38], [w / 2, dashY - 0.24, z - 0.4], [-w / 2, dashY - 0.24, z - 0.4].slice(), M.dark); k.quad([w / 2, y, z - 0.38], [-w / 2, y, z - 0.38], [-w / 2, dashY - 0.24, z - 0.4], [w / 2, dashY - 0.24, z - 0.4], tint(M.dash, '#34373c'));
  if (!k.q) { k.soft(-0.62, dashY + 0.03, z - 0.26, 0.5, 0.1, 0.24, 0.04, M.black, 3); k.quad([-0.42, dashY + 0.0, z - 0.385], [-0.82, dashY + 0.0, z - 0.385], [-0.82, dashY + 0.07, z - 0.365], [-0.42, dashY + 0.07, z - 0.365], of(M.gloss, { c: [44, 72, 88], l: LIGHT.cabin })); k.soft(0, dashY - 0.06, z - 0.42, 0.34, 0.2, 0.04, 0.012, M.gloss); k.quad([0.13, dashY - 0.13, z - 0.442], [-0.13, dashY - 0.13, z - 0.442], [-0.13, dashY + 0.01, z - 0.442], [0.13, dashY + 0.01, z - 0.442], of(M.gloss, { c: [40, 60, 84], l: LIGHT.cabin })); for (let i = 0; i < 6; i++) k.soft(-0.1 + i * 0.04, dashY - 0.18, z - 0.424, 0.026, 0.03, 0.012, 0.004, tint(M.trim, '#d7d3c8')); }
  steering(k, -0.62, dashY + 0.02, z - 0.62, 0.23, 0.95); for (const [x, dz] of seats) { seat(k, x, y + 0.34, z - 0.98 - dz, 0.52, m, { back: 0.66, lean: 0.14 }); if (!k.q) k.soft(x, y + 0.18, z - 0.98 - dz, 0.4, 0.34, 0.4, 0.03, M.black); } if (bench !== null) { k.soft(0, y + 0.4, bench, w - 0.1, 0.16, 0.48, 0.05, m, 3); k.soft(0, y + 0.8, bench - 0.27, w - 0.1, 0.72, 0.12, 0.05, m, 3); k.box(0, y + 0.18, bench, w - 0.14, 0.32, 0.4, M.black); }
}
export { wheelhouse, INNER, PART };
