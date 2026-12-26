// Pieces that many vehicles share: wheels, seats, dashboards, mirrors, lamps, grilles.
import { M, tint, of, lerp, clamp, LIGHT } from './mesh.js';
import { arc, round } from './shell.js';

const PI2 = Math.PI * 2;
/* ---------- wheels: the middle at 0 0 0, outside towards +x ---------- */
export function wheel(k, { R, tw = 0.19, rim = 0.64, style = 'five', cap = '#b9bdc2' }) {
  const q = k.q, h = tw / 2, r = R * rim, tyre = M.tyre, n = q === 0 ? 40 : 24; k.lathe(0, 0, 0, (q === 2 ? [[r, h * 0.9], [R, h * 0.7], [R, -h * 0.7], [r, -h * 0.9]] : [[r * 0.97, h * 0.84], [r * 1.05, h * 0.98], [lerp(r, R, 0.6), h * 1.02], [R * 0.965, h * 0.9], [R, h * 0.66], [R, h * 0.3], [R, -h * 0.3], [R, -h * 0.66], [R * 0.965, -h * 0.9], [lerp(r, R, 0.5), -h], [r * 0.97, -h * 0.84]]), tyre, { axis: 'x', seg: n });
  if (q === 0) for (const x of [-0.36, 0.36]) k.lathe(0, 0, 0, [[R + 0.0012, h * (x + 0.05)], [R + 0.0012, h * (x - 0.05)]], M.dark, { axis: 'x', seg: n }); const metal = style === 'steel' ? tint(M.iron, cap) : style === 'black' ? tint(M.alloy, '#2b2d31') : tint(M.alloy, cap);
  k.lathe(0, 0, 0, [[r * 0.99, h * 0.86], [r * 0.93, h * 0.8], [r * 0.9, h * 0.1], [r * 0.88, -h * 0.7]], metal, { axis: 'x', seg: n }); k.lathe(0, 0, 0, [[r * 0.92, h * 0.12], [0, h * 0.1]], M.dark, { axis: 'x', seg: n });
  if (q === 2) { k.lathe(0, 0, 0, [[r * 0.8, h * 0.6], [0, h * 0.5]], metal, { axis: 'x', seg: n }); return; }
  if (q === 0) { k.lathe(0, 0, 0, [[r * 0.74, h * 0.2], [r * 0.3, h * 0.24]], M.steel, { axis: 'x', seg: 28 }); k.box(0, r * 0.62, -r * 0.1, h * 0.5, r * 0.26, r * 0.5, M.iron, 0.01); }
  const side = tint(metal, '#5a5e64'), spoke = (a, w0, w1, x0, x1, th) => k.at(0, 0, 0, () => { const y0 = r * 0.14, y1 = r * 0.93, P = (y, z, x) => [x, y, z]; const A = [P(y0, -w0, x0), P(y0, w0, x0), P(y1, w1, x1), P(y1, -w1, x1)], B = A.map(([x, y, z]) => [x - th, y, z * 1.18]); k.quad(A[0], A[3], A[2], A[1], metal); k.quad(A[3], A[0], B[0], B[3], side); k.quad(A[1], A[2], B[2], B[1], side); }, 0, a);
  if (style === 'steel' || style === 'dish') { const d = style === 'dish'; k.lathe(0, 0, 0, [[r * 0.9, h * 0.3], [r * 0.8, h * (d ? 0.0 : 0.5)], [r * 0.55, h * (d ? -0.1 : 0.62)], [r * 0.4, h * (d ? 0.35 : 0.5)], [r * 0.24, h * (d ? 0.75 : 0.62)], [0, h * (d ? 0.8 : 0.66)]], metal, { axis: 'x', seg: n }); if (q === 0) for (let i = 0; i < (d ? 8 : 10); i++) { const a = (i / (d ? 8 : 10)) * PI2; k.cyl(h * (d ? 0.06 : 0.56), Math.cos(a) * r * 0.67, Math.sin(a) * r * 0.67, r * 0.09, 0.012, M.dark, { axis: 'x', seg: 8 }); } }
  else if (style === 'cover') { k.lathe(0, 0, 0, [[r * 0.95, h * 0.72], [r * 0.86, h * 0.86], [r * 0.5, h * 0.92], [r * 0.2, h * 0.86], [0, h * 0.88]], metal, { axis: 'x', seg: n }); for (let i = 0; i < 9; i++) { const a = (i / 9) * PI2; k.at(0, 0, 0, () => k.plate(round([[-r * 0.1, r * 0.5], [r * 0.1, r * 0.5], [r * 0.15, r * 0.82], [-r * 0.15, r * 0.82]], 0.012, 2), 'zy', h * 0.84, h * 0.925, M.dark), 0, a); } }
  else { const [num, a, b, two] = { five: [5, 0.16, 0.11, 0], seven: [7, 0.1, 0.085, 0], ten: [10, 0.075, 0.05, 0], split: [5, 0.07, 0.05, 0.17], black: [6, 0.13, 0.1, 0], wire: [16, 0.015, 0.015, 0] }[style]; for (let i = 0; i < num; i++) for (const s of two ? [-1, 1] : [0]) spoke((i / num) * PI2 + s * two, r * a, r * b, h * 0.62, h * 0.8, h * 0.4); k.lathe(0, 0, 0, [[r * 0.24, h * 0.4], [r * 0.22, h * 0.7], [r * 0.12, h * 0.78], [0, h * 0.78]], metal, { axis: 'x', seg: 18 }); }
}
// the dark half pipe above a wheel. x: outer end
export function wheelhouse(k, x, y, z, r, deep) { if (k.q === 2) return; const n = k.q ? 8 : 14, a = arc(z, y, r, -0.35, Math.PI + 0.35, n); k.net([a.map(([c, b]) => [x, b, c]), a.map(([c, b]) => [x - deep, b, c])], M.dark, { flip: false }); k.net([a.map(([c, b]) => [x - deep, b, c]), a.map(([c, b]) => [x - deep, y, lerp(c, z, 0.98)])], M.dark, { flip: false }); }

/* ---------- inside ---------- */
// x < 0 is the right-hand side seen by the driver: that is where the wheel is
export function seat(k, x, y, z, w = 0.48, m = M.seat, { head = true, back = 0.62, lean = 0.24, deep = 0.48 } = {}) {
  k.soft(x, y + 0.08, z, w, 0.16, deep, 0.05, m); k.at(x, y + 0.12, z - deep / 2 + 0.04, () => { k.soft(0, back / 2, 0, w, back, 0.13, 0.05, m); if (k.q === 0) { for (const s of [-1, 1]) k.soft(s * (w / 2 - 0.045), back * 0.42, 0.05, 0.07, back * 0.7, 0.1, 0.03, m); } if (head) { k.soft(0, back + 0.12, 0.0, w * 0.52, 0.17, 0.1, 0.04, m); if (k.q === 0) for (const s of [-1, 1]) k.cyl(s * 0.06, back + 0.02, 0, 0.007, 0.08, M.steel, { seg: 6 }); } }, 0, -lean);
}
export function steering(k, x, y, z, r = 0.185, tilt = 0.42, m = M.black) {
  k.at(x, y, z, () => { k.tube(Array.from({ length: k.q ? 12 : 22 }, (_, i) => { const a = (i / (k.q ? 12 : 22)) * PI2; return [Math.cos(a) * r, Math.sin(a) * r, 0]; }), 0.014, m, { seg: 6, close: true }); if (k.q) return; k.soft(0, -0.01, 0.015, 0.13, 0.1, 0.05, 0.03, m); for (const a of [0.1, Math.PI - 0.1, -Math.PI / 2]) k.box(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, 0.008, Math.abs(Math.cos(a)) > 0.5 ? r * 0.75 : 0.03, Math.abs(Math.cos(a)) > 0.5 ? 0.028 : r * 0.7, 0.014, m); k.cyl(0, 0, 0.16, 0.025, 0.28, m, { axis: 'z', seg: 8 }); }, 0, tilt);
}
export function dash(k, s) {
  const g = s.cab, z = g.f0 - 0.42, y = s.dashY ?? g.y0 - 0.04, w = s.W - 0.3, c = s.dashColor || M.dash; k.soft(0, y - 0.1, z, w, 0.22, 0.44, 0.07, c); k.box(0, y - 0.32, z + 0.1, w, 0.3, 0.2, c); if (k.q) { steering(k, -0.36, y + 0.0, z - 0.34); return; }
  k.soft(-0.36, y + 0.03, z - 0.09, 0.36, 0.09, 0.24, 0.04, c); k.quad([-0.5, y + 0.0, z - 0.215], [-0.5, y + 0.065, z - 0.2], [-0.22, y + 0.065, z - 0.2], [-0.22, y + 0.0, z - 0.215], of(M.gloss, { c: [40, 66, 82], l: LIGHT.cabin })); k.box(0, y - 0.06, z - 0.225, 0.26, 0.15, 0.015, M.gloss, 0.004); k.quad([-0.115, y - 0.115, z - 0.234], [-0.115, y - 0.005, z - 0.234], [0.115, y - 0.005, z - 0.234], [0.115, y - 0.115, z - 0.234], of(M.gloss, { c: [26, 48, 74], l: LIGHT.cabin }));
  for (const x of [-0.62, 0.62, -0.17, 0.17]) k.box(x, y - 0.05, z - 0.223, 0.09, 0.06, 0.01, M.black, 0.004); k.soft(0, y - 0.42, z - 0.55, 0.2, 0.22, 0.95, 0.04, c); k.cyl(0, y - 0.24, z - 0.42, 0.012, 0.14, M.chrome, { seg: 6 }); k.lathe(0, y - 0.16, z - 0.42, [[0, -0.03], [0.026, -0.02], [0.028, 0.01], [0, 0.03]].reverse(), M.black, { seg: 10 }); steering(k, -0.36, y + 0.0, z - 0.36);
}
export function seats(k, s) { const m = s.seat || M.seat, y = s.seatY ?? 0.36, [a, b] = s.seatZ; for (const x of [-0.36, 0.36]) seat(k, x, y, a, 0.5, m); if (b !== undefined) { k.soft(0, y + 0.1, b, s.W - 0.5, 0.18, 0.46, 0.05, m); k.at(0, y + 0.16, b - 0.2, () => { k.soft(0, 0.3, 0, s.W - 0.52, 0.6, 0.12, 0.05, m); if (k.q === 0) for (const x of [-0.42, 0.42]) k.soft(x, 0.66, 0, 0.24, 0.13, 0.09, 0.04, m); }, 0, -0.26); } if (s.shelfZ && k.q === 0) k.box(0, s.cab.y0 - 0.03, s.shelfZ, s.W - 0.36, 0.02, 0.5, M.carpet); }

/* ---------- outside ---------- */
export function mirror(k, s, body) {
  const [x, y, z] = s.mirror; if (k.q === 1) { k.box(x + 0.09, y + 0.07, z, 0.17, 0.12, 0.09, body); return; } k.soft(x + 0.09, y + 0.07, z, 0.18, 0.115, 0.1, 0.04, s.mirrorColor || body, 2); k.box(x + 0.09, y + 0.07, z - 0.0505, 0.145, 0.084, 0.004, M.mirror); k.soft(x - 0.01, y + 0.03, z + 0.012, 0.09, 0.05, 0.06, 0.02, M.black); k.box(x + 0.15, y + 0.085, z + 0.041, 0.04, 0.012, 0.03, M.left);
}
export function handle(k, p, n, m) { if (k.q) return; const [x, y, z] = p; k.soft(x - 0.004, y, z, 0.012, 0.055, 0.15, 0.005, M.dark, 1); k.at(x + 0.018, y + 0.004, z, () => { k.soft(0, 0, 0, 0.018, 0.026, 0.19, 0.008, m); }, 0, 0, Math.asin(clamp(n[1], -1, 1))); for (const e of [-0.085, 0.085]) k.box(x + 0.006, y + 0.004, z + e, 0.026, 0.022, 0.014, m); }
export function wiper(k, up, s) { for (const [x0, x1] of [[-0.05, -0.58], [0.52, 0.02]]) { const y = s.screen[0][1] + 0.0, at = (x, h) => { const [u, v] = up.F0(Math.abs(x), h), p = up.shell.point(u, v, 0.014); return [p[0] * Math.sign(x || 1), p[1], p[2]]; }; k.tube([at(x0, y + 0.0), at((x0 + x1) / 2, y + 0.022), at(x1, y + 0.05)], 0.007, M.black, { seg: 5 }); k.tube([at(x0, y - 0.03), at(lerp(x0, x1, 0.5), y + 0.028)], 0.009, M.black, { seg: 5 }); } }
// where a number plate goes. The plate itself is added in the game, because every car has its own
export function plateSpot(k, x, y, z, tilt = 0, back = false, w = 0.5, h = 0.12) { k.plates ||= []; k.plates.push({ x, y, z, tilt, back, w, h }); if (k.q < 2) k.at(x, y, z, () => k.box(0, 0, 0, w + 0.016, h + 0.016, 0.012, M.black, 0.003), back ? Math.PI : 0, -tilt); else k.at(x, y, z, () => k.quad([-w / 2, -h / 2, 0.006], [w / 2, -h / 2, 0.006], [w / 2, h / 2, 0.006], [-w / 2, h / 2, 0.006], tint(M.black, '#dcdcd6')), back ? Math.PI : 0, -tilt); }

/* ---------- lamps and grilles lie on the skin ---------- */
// x, y -> u, v is the caller's: `on` = [shell, map]. A lamp is a dark tray, what shines inside, and a clear cover
export function lamp(k, sh, poly, { tray = M.gloss, bulbs = [], strips = [], cover = M.clear, proud = 0.02, frame = null } = {}) {
  const q = k.q; if (q === 2) { sh.panel(k, poly, strips[0]?.m || bulbs[0]?.m || M.head, { gap: 0, fold: 0, off: 0.006 }); return; } sh.panel(k, poly, tray, { gap: 0, fold: 0, off: 0.006 }); if (frame) sh.panel(k, poly, frame, { gap: 0, fold: 0, off: 0.006, holes: [sh.inset(poly, 0.012)] });
  for (const b of strips) sh.panel(k, b.at, b.m, { gap: 0, fold: 0, off: b.off ?? 0.01 });
  for (const { at, r, m, style = 'eye' } of bulbs) { const p = sh.point(...at, 0.007), n = sh.normal(...at), yaw = Math.atan2(n[0], n[2]) * 0.92; k.at(p[0], p[1], p[2], () => { if (style === 'eye') { k.lathe(0, 0, 0, [[r * 1.15, 0.003], [r * 1.12, 0.006], [r * 0.95, 0.005], [r * 0.9, 0.001]], M.chrome, { axis: 'z', seg: 20 }); k.lathe(0, 0, 0, [[r * 0.9, 0.001], [r * 0.7, 0.005], [0, 0.008]], m, { axis: 'z', seg: 18 }); } else { k.lathe(0, 0, 0, [[r, 0.003], [r * 0.8, 0.011], [0, 0.013]], m, { axis: 'z', seg: 18 }); } }, yaw, -Math.asin(clamp(n[1], -0.6, 0.6)) * 0.8); }
  if (cover) sh.panel(k, poly, cover, { gap: 0, fold: 0, off: proud }); if (q === 0) sh.edge(k, poly, false, proud, 0, tray);
}
// bars or a net in front of a dark opening
export function grille(k, sh, map, poly, { frame = M.chrome, bars = 0, posts = 0, net = false, m = M.gloss, deep = M.dark, y0, y1, x1, w = 0.012, rim = 0.014 } = {}) {
  sh.panel(k, poly, deep, { gap: 0, fold: 0, off: 0.007 }); if (k.q === 2) return; if (frame) sh.panel(k, poly, frame, { gap: 0, fold: k.q ? 0 : 0.008, off: 0.018, side: frame, holes: [sh.inset(poly, rim)] });
  const inX = (y) => { let best = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], v = map(0.001, y)[1]; if ((a[1] - v) * (b[1] - v) <= 0 && a[1] !== b[1]) best = Math.max(best, a[0] + ((b[0] - a[0]) * (v - a[1])) / (b[1] - a[1])); } return best; };
  const bar = (y, h, off) => { const u = inX(y); if (u < 0.02) return; const v0 = map(0.001, y - h / 2)[1], v1 = map(0.001, y + h / 2)[1]; sh.panel(k, [[0, v0], [u, v0], [u, v1], [0, v1]], m, { gap: 0, fold: k.q ? 0 : 0.008, off, side: m }); };
  for (let i = 1; i <= bars; i++) bar(lerp(y0, y1, i / (bars + 1)), w, 0.016); if (net && k.q === 0) { const n = Math.round((y1 - y0) / 0.026); for (let i = 1; i < n; i++) bar(lerp(y0, y1, i / n), 0.006, 0.012); }
  if ((posts || net) && k.q === 0) { const n = posts || Math.round(x1 / 0.045); for (let i = 0; i <= n; i++) { const x = (x1 * (i + 0.5)) / (n + 0.5); let lo = y1, hi = y0; for (let j = 0; j <= 12; j++) { const y = lerp(y0, y1, j / 12); if (map(x, y)[0] < inX(y)) { lo = Math.min(lo, y); hi = Math.max(hi, y); } } if (hi - lo < 0.02) continue; const h = (posts ? w : 0.007) / 2; sh.panel(k, [map(Math.max(0, x - h), lo), map(x + h, lo), map(x + h, hi), map(Math.max(0, x - h), hi)], m, { gap: 0, fold: posts ? 0.008 : 0, off: posts ? 0.017 : 0.013, side: m }); } }
}
