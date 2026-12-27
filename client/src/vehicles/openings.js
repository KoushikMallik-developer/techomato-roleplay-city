// Everything a car shows when it stands open: the frames of the doors, the edges of the openings, the engine and the boot.
import { M, tint, of, lerp, clamp, curve } from './mesh.js';
import { round } from './shell.js';

// Every point of a car belongs to a part. Parts turn around their hinges in the graphics card, so an open car is still drawn in one go
export const PART = { body: 0, frontLeft: 1, frontRight: 2, rearLeft: 3, rearRight: 4, bonnet: 5, boot: 6, bumperFront: 7, bumperRear: 8, mirrorLeft: 9, mirrorRight: 10, screen: 11, rearGlass: 12, load1: 13, load2: 14, load3: 15 };
export const doorPart = (i, m) => 1 + Math.min(i, 1) * 2 + (m > 0 ? 0 : 1);
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], on = (a, b, y) => lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1]));
// the line between door i and what comes behind it
export function seamOf(s, i) { const n = s.windows[i + 1], p = s.pillars?.[i]; if (!n || !s.windows[i]) return null; if (p) return [mid(p[0], p[3]), mid(p[1], p[2])]; const w = s.windows[i], lo = (l, f) => l.reduce((a, b) => (f(b, a) ? b : a)), back = [lo(w, (a, b) => a[0] - a[1] < b[0] - b[1] - 1e-6 && a[1] < 1.2 * w[0][1]), lo(w, (a, b) => a[0] - a[1] * 0.3 < b[0] - b[1] * 0.3 && a[1] > b[1])], front = [lo(n, (a, b) => a[0] - a[1] > b[0] - b[1]), lo(n, (a, b) => a[0] + a[1] * 0.3 > b[0] + b[1] * 0.3)]; return [mid(back[0], front[0]), mid(back[1], front[1])]; }
// a polygon with every edge moved outwards by far(normal)
function grow(l, far) {
  let area = 0; const n = l.length; l.forEach((p, i) => { const q = l[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; }); const s = Math.sign(area), E = l.map((p, i) => { const q = l[(i + 1) % n], d = [q[0] - p[0], q[1] - p[1]], k = Math.hypot(...d), N = [(d[1] / k) * s, (-d[0] / k) * s], f = far(N); return { p: [p[0] + N[0] * f, p[1] + N[1] * f], d: [d[0] / k, d[1] / k] }; });
  return E.map((e, i) => { const a = E[(i + n - 1) % n], c = a.d[0] * e.d[1] - a.d[1] * e.d[0]; if (Math.abs(c) < 0.02) return e.p; const t = ((e.p[0] - a.p[0]) * e.d[1] - (e.p[1] - a.p[1]) * e.d[0]) / c; return [a.p[0] + a.d[0] * t, a.p[1] + a.d[1] * t]; });
}
function clip(l, side) { const o = []; l.forEach((p, i) => { const q = l[(i + 1) % l.length], a = side(p), b = side(q); if (a >= 0) o.push(p); if ((a > 0 && b < 0) || (a < 0 && b > 0)) { const t = a / (a - b); o.push([lerp(p[0], q[0], t), lerp(p[1], q[1], t)]); } }); return o; }
const pane = (s, i) => s.windows[i] || (() => { const y = curve(s.belt), D = s.doors, h = Math.max(...s.windows[0].map((p) => p[1])); return [[D[i] - 0.05, y(D[i]) + 0.05], [D[i] - 0.05, h], [D[i + 1] + 0.05, h], [D[i + 1] + 0.05, y(D[i + 1]) + 0.05]]; })();
// how far along every door line stands at the belt: the lines lean, so that a door takes its whole window along
export const beltLines = (s) => s.doors.map((z, i) => { const S = i && seamOf(s, i - 1), n = s.doors.length - 1, y = curve(s.belt)(z), w = pane(s, Math.max(0, i - 1)), low = w.filter((p) => p[1] < y + 0.16).map((p) => p[0]); if (S) return S[0][0]; if (i && i < n) return z; return i ? Math.min(z, Math.min(...low) - 0.036) : Math.max(z, Math.max(...pane(s, 0).filter((p) => p[1] < y + 0.16).map((p) => p[0])) + 0.036); });
// the frame around the window of every door, as a line [z, y] from the belt in front over the top down to the belt behind
export function doorFrames(s) {
  const top = curve(s.belt), D = beltLines(s), o = []; for (let i = 0; i < D.length - 1; i++) {
    const F = i && seamOf(s, i - 1), B = seamOf(s, i), a = [D[i], top(D[i]) - 0.03], b = [D[i + 1], top(D[i + 1]) - 0.03]; let l = grow(pane(s, i), ([z, y]) => (y < -0.7 ? 0.3 : F && z > 0.7 ? 0.2 : B && z < -0.7 ? 0.2 : 0.027));
    if (F) l = clip(l, ([z, y]) => on(...F, y) - z); else l = clip(l, ([z]) => D[i] - z); if (B) l = clip(l, ([z, y]) => z - on(...B, y)); else l = clip(l, ([z]) => z - D[i + 1]); l = clip(l, ([z, y]) => y - lerp(b[1], a[1], (z - b[0]) / (a[0] - b[0])));
    const low = ([z, y]) => y < lerp(b[1], a[1], (z - b[0]) / (a[0] - b[0])) + 1e-4, n = l.length; let st = 0; l.forEach((p, k) => { if (low(p) && (st === null || !low(l[st]) || p[0] > l[st][0])) st = k; }); let r = [...l.slice(st), ...l.slice(0, st)]; if (low(r[1])) r = [r[0], ...r.slice(1).reverse()]; r[0] = a; r[n - 1] = b; const at = (S, p) => S && Math.abs(on(...S, p[1]) - p[0]) < 1e-4; o.push({ line: r, over: r.filter((p, k) => !(F && (k === 0 || (at(F, p) && at(F, r[k + 1])))) && !(B && i < D.length - 2 && (k === n - 1 || (at(B, p) && at(B, r[k - 1]))))) });
  } return o;
}
// the wall of an opening: along a line of the skin from one depth to another. Points on the upper edge, where a door runs on into its window, get none
export function wall(sh, k, l, o0, o1, m, turn = false, limit = 0.985) { for (let i = 0; i < l.length - 1; i++) { const p = l[i], q = l[i + 1]; if (p[1] > limit && q[1] > limit) continue; const a = sh.point(...p, o0), b = sh.point(...q, o0), c = sh.point(...q, o1), d = sh.point(...p, o1); if (turn) k.quad(a, b, c, d, m); else k.quad(b, a, d, c, m); } }

const CLOTH = tint(M.carpet, '#26282c'), BLOCK = tint(M.iron, '#5a5f65'), COVER = tint(M.black, '#1d1f22'), HOSE = tint(M.rubber, '#141517');
// under the bonnet. w: half the room between the wheels, z0 the wall to the cabin, z1 behind the radiator, top(z): how high things may stand
export function engine(k, { w, z0, z1, y0, top, electric }) {
  const q = k.q || k.lite ? 1 : 0, z = (t) => lerp(z0, z1, t), L = z1 - z0; k.quad([w + 0.3, y0, z1 + 0.1], [w + 0.3, y0, z0], [-w - 0.3, y0, z0], [-w - 0.3, y0, z1 + 0.1], M.dark); k.quad([-w - 0.35, y0, z0 + 0.004], [w + 0.35, y0, z0 + 0.004], [w + 0.35, top(z0) - 0.02, z0 + 0.004], [-w - 0.35, top(z0) - 0.02, z0 + 0.004], tint(M.dash, '#202226'));
  const h = (t, d) => top(z(t)) - d, box = (x, t, d, a, b, c, m, r = 0.02) => k.soft(x, h(t, d) - b / 2, z(t), a, b, c, r, m);
  if (electric) { box(0, 0.5, 0.1, w * 1.5, 0.3, L * 0.62, tint(M.alloy, '#8b9096'), 0.03); if (!q) for (let i = -4; i <= 4; i++) k.box(i * w * 0.15, h(0.5, 0.095), z(0.5), 0.014, 0.012, L * 0.5, tint(M.alloy, '#a5aab0')); for (const x of [-0.3, 0, 0.3]) k.tube([[x, h(0.75, 0.15), z(0.78)], [x + 0.05, h(0.85, 0.13), z(0.88)], [x + 0.12, h(0.9, 0.3), z(0.95)]], 0.014, tint(M.rubber, '#c8641a'), { seg: 8 }); }
  else {
    box(0.02, 0.5, 0.2, 0.62, 0.34, L * 0.6, BLOCK, 0.03); box(0.02, 0.5, 0.085, 0.56, 0.13, L * 0.5, COVER, 0.035); k.box(0.02, h(0.5, 0.083), z(0.42), 0.2, 0.004, 0.03, M.alloy); if (!q) { for (const x of [-0.17, 0.21]) k.box(x, h(0.5, 0.082), z(0.5), 0.012, 0.008, L * 0.42, BLOCK); k.lathe(0.17, h(0.3, 0.08), z(0.3), [[0.03, -0.01], [0.034, 0.012], [0.026, 0.02], [0, 0.021]].reverse(), M.black, { seg: 16 }); k.tube([[-0.18, h(0.28, 0.14), z(0.26)], [-0.18, h(0.26, 0.09), z(0.24)], [-0.16, h(0.26, 0.085), z(0.2)]], 0.007, tint(M.gloss, '#d8a51c'), { seg: 6 }); }
    k.tube([[0.3, h(0.62, 0.16), z(0.62)], [w * 0.75, h(0.68, 0.13), z(0.72)], [w * 0.86, h(0.8, 0.14), z(0.84)]], 0.036, HOSE, { seg: 12 }); k.tube([[-0.1, h(0.8, 0.2), z(0.78)], [-0.15, h(0.86, 0.13), z(0.9)], [-0.25, h(0.95, 0.15), z(0.99)]], 0.02, HOSE, { seg: 10 });
  }
  box(w * 0.86, 0.36, 0.1, 0.19, 0.2, 0.26, COVER, 0.012); for (const [e, c] of [[-0.08, '#b32018'], [0.08, '#1b1c1f']]) k.cyl(w * 0.86, h(0.36, 0.093), z(0.36) + e, 0.014, 0.02, tint(M.gloss, c), { seg: 8 });
  box(-w * 0.84, 0.68, 0.11, 0.17, 0.17, 0.17, tint(M.glass, '#dfe6e8') && tint(M.trim, '#d5d8d4'), 0.03); k.cyl(-w * 0.84, h(0.68, 0.1), z(0.68), 0.032, 0.03, tint(M.black, '#17181a'), { seg: 12 }); k.cyl(-w * 0.8, h(0.9, 0.12), z(0.93), 0.024, 0.03, tint(M.gloss, '#2b6fb3'), { seg: 12 }); box(-w * 0.72, 0.16, 0.1, 0.16, 0.12, 0.13, COVER, 0.02);
  for (const x of [-1, 1]) k.cyl(x * (w + 0.04), h(0.3, 0.13), z(0.18), 0.085, 0.05, tint(M.steel, '#4a4e53'), { seg: 18 });
  k.box(0, h(1, 0.07) - 0.2, z1 + 0.045, w * 1.7, 0.4, 0.035, tint(M.black, '#101113')); k.box(0, h(1, 0.055), z1 + 0.04, w * 1.86, 0.045, 0.08, COVER);
}
// the room behind the rear seats: carpet all round, and up to three layers of things that lie in it
export function trunk(k, { y, z0, z1, side, top, load = true, cloth = CLOTH }) {
  const n = 5, Z = Array.from({ length: n + 1 }, (_, i) => lerp(z0, z1, i / n)), w = Z.map((z) => side(z, y)), W = Math.min(...w); k.net(Z.map((z, i) => [[-w[i], y, z], [w[i], y, z]]), cloth, { flip: true }); k.both(() => k.net(Z.map((z, i) => [[w[i], y, z], [side(z, lerp(y, top, 0.55)), lerp(y, top, 0.55), z], [side(z, top), top, z]]), cloth, { flip: true })); k.quad([-w[0], y, z0], [w[0], y, z0], [side(z0, top), top, z0], [-side(z0, top), top, z0], cloth);
  k.quad([-w[0], y, z0], [-side(z0, top), top, z0], [side(z0, top), top, z0], [w[0], y, z0], cloth); if (load) loads(k, { W, d: Math.abs(z1 - z0), c: (z0 + z1) / 2, y, hi: clamp(top - y, 0.2, 0.6) });
}
// up to three layers of things that lie in it: a bag, a box, more bags
function loads(k, { W, d, c, y, hi }) {
  const r = k.lite ? 0 : 0.04, bag = (x, z, a, h, b, m, y0 = y, strap = true) => { k.soft(x, y0 + h / 2, z, a, h, b, Math.min(0.05, h * 0.35), m); if (strap && r) { for (const e of [-0.28, 0.28]) k.tube([[x + e * a, y0 + h * 0.4, z + b / 2 + 0.002], [x + e * a, y0 + h + 0.004, z + b * 0.2], [x + e * a, y0 + h + 0.03, z], [x + e * a, y0 + h + 0.004, z - b * 0.2], [x + e * a, y0 + h * 0.4, z - b / 2 - 0.002]], 0.008, M.black, { seg: 5 }); } };
  const b = Math.min(0.42, d * 0.62); k.as(PART.load1, () => bag(-W * 0.52, c, W * 0.7, Math.min(0.26, hi * 0.6), b * 0.8, tint(M.seat, '#6b2f28')));
  k.as(PART.load2, () => { bag(W * 0.5, c, W * 0.66, Math.min(0.3, hi * 0.7), b, tint(M.trim, '#a98457'), y, false); if (r) k.box(W * 0.5, y + Math.min(0.3, hi * 0.7) + 0.002, c, W * 0.66, 0.003, 0.05, tint(M.trim, '#c9b189')); });
  k.as(PART.load3, () => { bag(-W * 0.5, c, W * 0.6, Math.min(0.16, hi * 0.32), b * 0.7, tint(M.seat, '#2d4a63'), y + Math.min(0.27, hi * 0.62)); bag(W * 0.02, c, W * 0.2, Math.min(0.34, hi * 0.8), b * 0.6, tint(M.gloss, '#2d5a3c'), y, false); });
}
// a deep tray under the front lid of a car with its engine in the middle. top(z): the lid above it
export function tub(k, { y, z0, z1, w, load = true, top }) {
  const n = 6, Z = Array.from({ length: n + 1 }, (_, i) => lerp(z0, z1, i / n)), h = (z) => top(z) - 0.045, d = 0.03, out = [w + 0.34, z0 - 0.16];
  k.quad([-w + d, y, z1 - d], [w - d, y, z1 - d], [w - d, y, z0 + d], [-w + d, y, z0 + d], CLOTH); k.both(() => { k.net(Z.map((z) => [[w - d, y, clamp(z, z0 + d, z1 - d)], [w, h(z), z]]), CLOTH, { flip: true }); k.net(Z.map((z) => [[w, h(z), z], [out[0], h(z) - 0.05, z]]), tint(M.black, '#191b1d'), { flip: true }); });
  k.quad([w - d, y, z1 - d], [-w + d, y, z1 - d], [-w, h(z1), z1], [w, h(z1), z1], CLOTH); k.quad([-w + d, y, z0 + d], [w - d, y, z0 + d], [w, h(z0), z0], [-w, h(z0), z0], CLOTH);
  k.quad([out[0], h(z0) - 0.03, out[1]], [-out[0], h(z0) - 0.03, out[1]], [-out[0], h(z0), z0], [out[0], h(z0), z0], tint(M.black, '#191b1d')); k.quad([w, h(z1), z1], [-w, h(z1), z1], [-w, h(z1) - 0.16, z1 + 0.03], [w, h(z1) - 0.16, z1 + 0.03], tint(M.black, '#191b1d'));
  if (!k.lite) k.tube([...Z.map((z) => [w, h(z) + 0.006, z]), ...[...Z].reverse().map((z) => [-w, h(z) + 0.006, z]), [w, h(z0) + 0.006, z0]], 0.009, M.rubber, { seg: 6 }); if (load) loads(k, { W: w, d: z1 - z0, c: (z0 + z1) / 2, y, hi: Math.min(h(z1), h(z0)) - y });
}
// the engine behind the seats: two rows of cylinders in a V, their red covers, air boxes, pipes, and the braces of the frame around it
export function midEngine(k, { z0, z1, w, y0, y, paint = '#a5161a' }) {
  const L = z0 - z1, c = (z0 + z1) / 2, lite = k.lite, RED = tint(M.trim, paint), GREY = tint(M.alloy, '#8a8f94'), at = (t) => lerp(z1, z0, t); k.quad([w, y0, z0], [-w, y0, z0], [-w, y0, z1], [w, y0, z1], M.dark); k.quad([w, y0, z0], [w, y + 0.22, z0], [-w, y + 0.22, z0], [-w, y0, z0], tint(M.dash, '#1c1e21'));
  k.soft(0, y - 0.18, c + L * 0.08, 0.5, 0.34, L * 0.62, 0.03, BLOCK); for (const [t, a, b, e] of [[0.17, 0.34, 0.26, 0.1], [0.09, 0.26, 0.2, 0.08]]) { k.soft(0, y - 0.17, at(t), a, b, L * e, 0.03, GREY); if (!lite) for (const x of [-1, -0.5, 0, 0.5, 1]) k.box(x * a * 0.36, y - 0.17 + b / 2, at(t), 0.008, 0.012, L * e * 0.8, GREY); } k.cyl(0, y - 0.17, at(0.045), 0.06, 0.02, BLOCK, { seg: 14, axis: 'z' });
  k.both(() => { k.at(0.2, y - 0.02, c + L * 0.08, () => { k.soft(0, 0, 0, 0.2, 0.1, L * 0.58, 0.028, RED); if (!lite) for (let i = -4; i <= 4; i++) k.box(0, 0.051, i * L * 0.058, 0.13, 0.006, 0.008, tint(M.trim, '#7d0f12')); for (const z of [-0.2, -0.07, 0.07, 0.2]) k.cyl(0.075, 0.052, z * L * 1.25, 0.012, 0.01, GREY, { seg: 8 }); }, 0, 0, -0.5);
    // intake pipes from the box in the middle, and the exhaust along the side
    for (let i = 0; i < 4; i++) { const z = c + L * (-0.1 + i * 0.12); k.tube([[0.02, y + 0.075, z], [0.08, y + 0.1, z], [0.135, y + 0.04, z]], 0.024, GREY, { seg: lite ? 6 : 10 }); k.tube([[0.33, y - 0.1, z], [0.41, y - 0.12, z - 0.01], [0.43, y - 0.2, z - 0.05]], 0.019, tint(M.steel, '#8c7a68'), { seg: lite ? 5 : 8 }); }
    k.tube([[0.43, y - 0.2, at(0.86)], [0.43, y - 0.2, at(0.4)], [0.36, y - 0.18, at(0.2)], [0.3, y - 0.16, at(0.06)]], 0.034, tint(M.steel, '#8c7a68'), { seg: 10 }); k.soft(0.5, y + 0.0, at(0.78), 0.2, 0.16, L * 0.24, 0.04, COVER); k.tube([[0.42, y + 0.02, at(0.8)], [0.3, y + 0.1, at(0.82)], [0.1, y + 0.09, at(0.72)]], 0.036, HOSE, { seg: 10 });
    k.tube([[w - 0.06, y + 0.12, at(0.97)], [0.42, y + 0.12, at(0.5)], [w - 0.06, y + 0.05, at(0.08)]], 0.018, tint(M.gloss, '#24272b'), { seg: 8 }); k.lathe(w - 0.13, y + 0.0, at(0.32), [[0, 0.06], [0.05, 0.055], [0.055, 0.02], [0.055, -0.12]].reverse(), GREY, { axis: 'y', seg: 14 }); });
  k.soft(0, y + 0.075, c + L * 0.08, 0.13, 0.06, L * 0.5, 0.02, COVER); k.box(0, y + 0.107, c + L * 0.08, 0.05, 0.004, L * 0.3, GREY); k.soft(-0.52, y - 0.02, at(0.12), 0.14, 0.14, 0.14, 0.03, tint(M.trim, '#d5d8d4')); k.cyl(-0.52, y + 0.055, at(0.12), 0.028, 0.02, tint(M.gloss, '#1b1c1f'), { seg: 12 });
}
// the outline of a tailgate above the belt: from the belt at the corner up beside the rear window and across below the edge of the roof, as [u, v]
export function gateTop(s, up, us, step) {
  const l = s.rearGlass, top = l[l.length - 1], out = l.slice(1, -1), y0 = s.cab.y0, x0 = s.gate ? s.gate[s.gate.length - 1][0] * (s.W / 2) : s.gateEdge[0], edge = grow([[0, y0 - 0.3], [out[0][0], y0 - 0.3], ...out, [0, top[1]]], ([x, y]) => (y > 0.7 ? 0.075 : x < -0.5 || y < -0.7 ? 0 : 0.055)).slice(2, -1), first = edge[0], line = [[x0, y0], [Math.max(first[0], lerp(x0, first[0], 0.8)), Math.max(first[1], y0 + 0.03)], ...edge.slice(1), [0, edge[edge.length - 1][1]]];
  const r = us.path(line, step, ([x, y]) => up.R(x, y)).map(([u, v]) => [Math.min(5, u), clamp(v, 0.015, 0.97)]); r[0][1] = 0; r[r.length - 1][0] = 5; return r;
}
// where every part is. o: how far each one is open, 0..1 (by its number), and what is lost or shown; h: the hinges from make
export function pose(h, o, out = Array.from({ length: 16 }, () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])) {
  const turn = (m, { p, a, open, slide, roll }, t, drop = 0) => { if (roll !== undefined) { m.fill(0); m[0] = m[10] = m[15] = 1; m[5] = 1 - 0.96 * t; m[13] = roll * 0.96 * t; return; } const s = open * t, c = Math.cos(s), n = Math.sin(s), d = 1 - c, [x, y, z] = a, R = [x * x * d + c, x * y * d + z * n, x * z * d - y * n, 0, x * y * d - z * n, y * y * d + c, y * z * d + x * n, 0, x * z * d + y * n, y * z * d - x * n, z * z * d + c, 0]; for (let i = 0; i < 12; i++) m[i] = R[i]; for (let i = 0; i < 3; i++) m[12 + i] = p[i] - R[i] * p[0] - R[4 + i] * p[1] - R[8 + i] * p[2] + (slide ? (i ? slide[i] * Math.max(0, t * 1.12 - 0.12) : slide[i] * Math.min(1, t * 6)) : 0) - (i === 1 ? drop : 0); m[15] = 1; }, none = (m) => { m.fill(0); m[15] = 1; }, still = (m) => { m.fill(0); m[0] = m[5] = m[10] = m[15] = 1; };
  for (let i = 0; i < 16; i++) still(out[i]); for (let i = 1; i < 7; i++) { const g = i === 5 ? h.bonnet : i === 6 ? h.boot : h[i]; if (!g) continue; if (o.gone?.[i]) none(out[i]); else if (o.open[i]) turn(out[i], g, o.open[i]); } for (const [i, j] of h.twins || []) if (h[i]) { still(out[i]); if (o.gone?.[j]) none(out[i]); else if (o.open[j]) turn(out[i], h[i], o.open[j]); } for (let i = 0; i < 16; i++) if (i === 9 || i === 10) { for (let j = 0; j < 16; j++) out[i][j] = out[i - 8][j]; if (o.gone?.[i]) none(out[i]); }
  // a bumper that hangs: loose on one side, it drops there
  for (const i of [7, 8]) if (o.hang?.[i]) { const s = o.hang[i] > 0 ? 1 : -1, a = 0.16 * s, c = Math.cos(a), n = Math.sin(a), x = -s * 0.7, y = i === 7 ? h.cutF : h.cutR, m = out[i]; m[0] = c; m[1] = -n; m[4] = n; m[5] = c; m[12] = x - c * x - n * y; m[13] = y + n * x - c * y - 0.02; m[14] = i === 7 ? 0.03 : -0.03; }
  for (let i = 0; i < 3; i++) if (!((o.load || 0) > i)) none(out[13 + i]); return out;
}
