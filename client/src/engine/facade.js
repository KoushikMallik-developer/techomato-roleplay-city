// The building kit for city fronts: windows set back between piers and spandrels, openings you can look through, cornices, balconies, shopfronts, awnings and everything that stands on a roof.
import * as THREE from 'three';
import { LAND, hash2 } from '../../../shared/city.js';
import { SHOP_KINDS } from './materials.js';

export const DARK = '#2b2e33', CREAM = '#f1ece0', STONE = '#e9e3d6';
const M4 = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
const SIDES = [['s', 0], ['e', Math.PI / 2], ['n', Math.PI], ['w', -Math.PI / 2]];
export const across = (b, side) => (side === 's' || side === 'n' ? b.w : b.d);
export function eachSide(k, b, fn, y = 0) { for (const [name, ry] of SIDES) { const a = name === 's' || name === 'n'; k.at(b.x, LAND + y, b.z, ry); fn(name, a ? b.w : b.d, (a ? b.d : b.w) / 2); } k.at(b.x, LAND + y, b.z); }

// a flat wall x0..x1, y0..y1 without the holes [x0, x1, y0, y1]; emit is called for every solid piece
export function holed(x0, x1, y0, y1, holes, emit) {
  const xs = [x0, x1]; for (const h of holes) for (const v of [h[0], h[1]]) if (v > x0 && v < x1) xs.push(v); xs.sort((a, b) => a - b);
  for (let i = 0; i + 1 < xs.length; i++) { const a = xs[i], b = xs[i + 1]; if (b - a < 1e-4) continue; const m = (a + b) / 2; let y = y0; for (const h of holes.filter((q) => q[0] < m && q[1] > m).sort((p, q) => p[2] - q[2])) { if (h[2] > y) emit(a, b, y, Math.min(h[2], y1)); y = Math.max(y, h[3]); } if (y < y1) emit(a, b, y, y1); }
}
// the openings in the front of a building with an inside, measured from the ground: the door first, then the windows
export function openings(b) { const R = b.inside; if (!R) return []; const Y = R.base || 0, d = R.door; return [[d.x - d.w / 2, d.x + d.w / 2, Y, Y + d.h], ...(R.front || []).map(([a, c, y0, y1]) => [a, c, Y + y0, Y + y1])]; }

// one pane with a room behind it. rooms: the room number at the left edge, width in rooms; floor likewise. mirror 1 = office glass, 0 = home with curtains
export function pane(k, x0, x1, y0, y1, z, u0, u1, v0, v1, mirror = 0) {
  k.quad('win', [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], '#ffffff', [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
  const p = k.part('win'), c = p.col, n = p.nv * 3 - 12; [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([u, v], i) => { c[n + i * 3] = u; c[n + i * 3 + 1] = v; c[n + i * 3 + 2] = mirror; });
}
// a piece of a shop window. The shop behind it begins at X0 and is W wide and H high; kind: see SHOP_KINDS in materials.js
export function shopPane(k, x0, x1, y0, y1, z, X0, W, H, kind) { k.quad('shop', [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], '#ffffff', [[x0 - X0, y0], [x1 - X0, y0], [x1 - X0, y1], [x0 - X0, y1]]); const p = k.part('shop'), n = p.nv * 3 - 12; for (let i = 0; i < 4; i++) { p.col[n + i * 3] = (SHOP_KINDS.indexOf(kind) + 0.5) / 12; p.col[n + i * 3 + 1] = W / 32; p.col[n + i * 3 + 2] = H / 8; } }
const strip = (k, mat, x0, x1, y0, y1, z, c) => k.quad(mat, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], c);
// frame and bars of a window, front faces only
export function frame(k, x0, x1, y0, y1, z, c, { bars = 1, rails = [], t = 0.07, mat = 'paint' } = {}) {
  strip(k, mat, x0, x0 + t, y0, y1, z, c); strip(k, mat, x1 - t, x1, y0, y1, z, c); strip(k, mat, x0, x1, y1 - t, y1, z + 0.002, c); strip(k, mat, x0, x1, y0, y0 + t, z + 0.002, c);
  for (let i = 1; i <= bars; i++) { const x = x0 + ((x1 - x0) * i) / (bars + 1); strip(k, mat, x - t * 0.35, x + t * 0.35, y0, y1, z + 0.001, c); } for (const r of rails) { const y = y0 + (y1 - y0) * r; strip(k, mat, x0, x1, y - t * 0.35, y + t * 0.35, z + 0.003, c); }
}
const uvSeed = (b, side) => Math.floor(hash2(Math.round(b.x), Math.round(b.z), 91) * 60) * 8 + { s: 0, e: 47, n: 93, w: 139 }[side];
/* The grid: glass at the back, spandrels in front of it, piers in front of those.
   bay = wanted distance between windows, w and h = the window, up = its sill above the floor, pier/span = [material, colour, how far it stands out] */
export function grid(k, b, { from = 0, to = b.floors, bay = 3.2, w = 1.7, h = 2, up = 0.95, pier = [b.mat, '#ffffff', 0.24], span = pier, sill = CREAM, head = null, bars = 1, rails = [], fr = '#eceae4', mirror = 0, sides = 'senw', y = 0, blank = () => false, top = null, ends = true, ground = false } = {}) {
  eachSide(k, b, (side, width, out) => {
    if (!sides.includes(side)) return; const n = Math.max(1, Math.round(width / bay)), st = width / n, gw = Math.min(w, st - 0.3), po = pier[2], so = span[2], y0 = from * b.fh, y1 = top ?? to * b.fh, seed = uvSeed(b, side), z = out + 0.02;
    const col = (a, c, L, R) => { strip(k, pier[0], a, c, y0, y1, out + po, pier[1]); if (L) k.quad(pier[0], [a, y0, out], [a, y0, out + po], [a, y1, out + po], [a, y1, out], pier[1]); if (R) k.quad(pier[0], [c, y0, out + po], [c, y0, out], [c, y1, out], [c, y1, out + po], pier[1]); };
    const g0 = (i) => -width / 2 + st * (i + 0.5) - gw / 2; if (ends) { col(-width / 2 - po, g0(0), false, true); col(g0(n - 1) + gw, width / 2 + po, true, false); } for (let i = 1; i < n; i++) col(g0(i - 1) + gw, g0(i), true, true);
    const zs = out + so - 0.004; for (let f = from; f <= to; f++) { const a = f === from ? y0 : (f - 1) * b.fh + up + h, c = f === to ? y1 : f * b.fh + up; if (c - a < 0.02) continue; strip(k, span[0], -width / 2 - so, width / 2 + so, a, c, zs, span[1]); if (f < to) k.quad(span[0], [-width / 2, c, zs], [width / 2, c, zs], [width / 2, c, out], [-width / 2, c, out], span[1]); if (f > from) k.quad(span[0], [-width / 2, a, out], [width / 2, a, out], [width / 2, a, zs], [-width / 2, a, zs], span[1]); }
    for (let f = from; f < to; f++) for (let i = 0; i < n; i++) {
      const a = g0(i), c = a + gw, lo = f * b.fh + up, hi = lo + h; if (blank(side, f, i, n, (a + c) / 2)) { strip(k, span[0], a - 0.01, c + 0.01, lo - 0.01, hi + 0.01, zs, span[1]); continue; }
      pane(k, a, c, lo, hi, z, seed + i + 0.5 - gw / st / 2, seed + i + 0.5 + gw / st / 2, f + up / b.fh, f + (up + h) / b.fh, mirror); frame(k, a, c, lo, hi, z + 0.05, fr, { bars, rails });
      if (sill) k.box('paint', (a + c) / 2, lo - 0.1, out + so / 2 + 0.05, gw + 0.2, 0.1, so + 0.1, sill, 'nb'); if (head) k.box('paint', (a + c) / 2, hi, out + so / 2 + 0.03, gw + 0.3, head === true ? 0.2 : head, so + 0.06, sill || CREAM, 'nb');
    }
  }, y);
}
// a wall box all round, open at the front where the building is open
export function shell(k, b, mat, y0, y1, color, skip = 'b') {
  const o = y0 < 5 ? openings(b) : []; k.box(mat, 0, y0, 0, b.w, y1 - y0, b.d, color, o.length ? `${skip}s` : skip); if (!o.length) return; const z = b.d / 2, i = z - 0.32;
  holed(-b.w / 2, b.w / 2, y0, y1, o, (a, c, p, q) => strip(k, mat, a, c, p, q, z, color));
  for (const [x0, x1, l, t] of o) { k.quad(mat, [x0, l, z], [x0, l, i], [x0, t, i], [x0, t, z], color); k.quad(mat, [x1, l, i], [x1, l, z], [x1, t, z], [x1, t, i], color); k.quad(mat, [x0, t, i], [x1, t, i], [x1, t, z], [x0, t, z], color); k.quad(mat, [x0, l, z], [x1, l, z], [x1, l, i], [x0, l, i], color); }
}
// a course round the building that leaves the openings free; out = how far it stands out
export function band(k, b, mat, y, h, out, color) { const z = b.d / 2, x = b.w / 2, t = out + 0.02, o = openings(b).filter((q) => q[2] < y + h && q[3] > y), sk = y ? 'n' : 'nb'; holed(-x - out, x + out, y, y + h, o, (a, c, p, q) => k.box(mat, (a + c) / 2, p, z + out / 2, c - a, q - p, t, color, q < y + h - 0.01 ? 'n' : sk)); k.box(mat, 0, y, -z - out / 2, b.w + 2 * out, h, t, color, y ? 's' : 'bs'); for (const s of [-1, 1]) k.box(mat, s * (x + out / 2), y, 0, t, h, b.d, color, y ? 'ns' : 'bns'); }
// glass and frames in the openings of the ground floor. The filling behind them is swapped for the real room when somebody comes near
export function fronts(k, b, { fr = DARK, step = 1.5, rail = 0, sill = null, mat = 'paint', deep = 0.34 } = {}) {
  const z = b.d / 2, all = openings(b); all.slice(1).forEach(([a, c, y0, y1]) => {
    const n = Math.max(1, Math.round((c - a) / step)), t = 0.08; k.quad('pane', [a, y0, z - 0.14], [c, y0, z - 0.14], [c, y1, z - 0.14], [a, y1, z - 0.14]);
    for (let i = 0; i <= n; i++) k.box(mat, a + ((c - a) * i) / n + (i === 0 ? t / 2 : i === n ? -t / 2 : 0), y0, z - 0.14, t, y1 - y0, 0.14, fr, 'tb'); k.box(mat, (a + c) / 2, y1 - t, z - 0.14, c - a, t, 0.15, fr, 'ew'); k.box(mat, (a + c) / 2, y0, z - 0.14, c - a, t, 0.15, fr, 'ew'); if (rail) k.box(mat, (a + c) / 2, y1 - rail, z - 0.14, c - a, 0.06, 0.13, fr, 'ew');
    if (sill) k.box('wall_stone', (a + c) / 2, y0 - 0.12, z + 0.06, c - a + 0.3, 0.12, 0.3, sill, 'n');
  });
}
export function filling(b, mats) { // one mesh per building
  const g = [], uv = [], col = [], idx = [], z = b.d / 2 - 0.3; (b.inside.glassFront ? [[-b.w / 2 + 0.2, b.w / 2 - 0.2, 0.1, b.fh - 1.25]] : openings(b)).forEach(([a, c, y0, y1], q) => { const n = Math.max(1, Math.round((c - a) / 3.3)); for (let i = 0; i < n; i++) { const p = g.length / 3, x0 = a + ((c - a) * i) / n, x1 = a + ((c - a) * (i + 1)) / n, u = 7 * q + i + 3; g.push(x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z); uv.push(u, 0.02, u + 0.999, 0.02, u + 0.999, 0.9, u, 0.9); col.push(0, 0, 1, 1, 0, 1, 1, 0.2, 1, 0, 0.2, 1); idx.push(p, p + 1, p + 2, p, p + 2, p + 3); } });
  const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(g, 3)); e.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); e.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); e.setIndex(idx); e.computeVertexNormals(); const m = new THREE.Mesh(e, mats.get('win')); m.name = 'win'; m.position.set(b.x, LAND, b.z); return m;
}
// doors for a building without an inside: glass leaves in a frame
export function doors(k, b, x, z, w, h, fr = DARK, y = 0) {
  if (b.inside) { const d = b.inside.door; for (const s of [-1, 1]) k.box('paint', d.x + s * (d.w / 2 + 0.09), y, z + 0.04, 0.18, d.h + 0.18, 0.24, fr, 'nb'); k.box('paint', d.x, y + d.h, z + 0.04, d.w, 0.18, 0.24, fr, 'n'); return; }
  const n = Math.max(2, Math.round(w / 1.1)); for (const s of [-1, 1]) k.box('paint', x + s * (w / 2 + 0.07), y, z + 0.1, 0.14, h + 0.14, 0.24, fr, 'nb'); k.box('paint', x, y + h, z + 0.1, w, 0.14, 0.24, fr, 'n');
  pane(k, x - w / 2, x + w / 2, y + 0.04, y + h, z + 0.03, 0.05, 0.95, 0.02, 0.85, 1); for (let i = 0; i < n; i++) { const c = x - w / 2 + (w / n) * (i + 0.5), q = w / n / 2; frame(k, c - q + 0.01, c + q - 0.01, y + 0.02, y + h, z + 0.07, fr, { bars: 0, t: 0.08 }); k.box('metal', c + (i % 2 ? -1 : 1) * (q - 0.16), y + 0.85, z + 0.12, 0.04, 0.7, 0.05, '#d5d8da', 'n'); }
}
// cornice of three steps, with blocks under it if asked
export function cornice(k, b, y, out = 0.55, mat = 'wall_stone', color = STONE, blocks = 0) { k.box(mat, 0, y, 0, b.w + out, 0.22, b.d + out, color, 't'); k.box(mat, 0, y + 0.22, 0, b.w + out * 1.5, 0.16, b.d + out * 1.5, color, 't'); k.box(mat, 0, y + 0.38, 0, b.w + out * 2, 0.2, b.d + out * 2, color); if (blocks) eachSide(k, b, (s, w, o) => { const n = Math.round(w / blocks); for (let i = 0; i <= n; i++) k.box(mat, -w / 2 + (w * i) / n, y - 0.24, o + out * 0.35, 0.22, 0.26, out * 0.75, color, 'nt'); }); return y + 0.58; }
// flat roofs: light and dark tar, gravel
const TAR = ['#6a6965', '#56585a', '#77746c', '#4a4c4f', '#827e74'], tar = (b) => TAR[Math.floor(hash2(Math.round(b.x * 3 + b.w), Math.round(b.z * 3 + b.d), 12) * 5) % 5];
export function parapet(k, b, y, mat = 'wall_concrete', color = '#d8d5ce', h = 0.8, t = 0.32, grow = 0.2) {
  const X = b.w / 2 + grow, Z = b.d / 2 + grow; k.quad('slab', [-X, y + 0.02, Z], [X, y + 0.02, Z], [X, y + 0.02, -Z], [-X, y + 0.02, -Z], tar(b)); for (const s of [-1, 1]) { k.box(mat, 0, y, s * (Z - t / 2), 2 * X, h, t, color, 'bt'); k.box(mat, s * (X - t / 2), y, 0, t, h, 2 * Z - 2 * t, color, 'btns'); k.box('wall_concrete', 0, y + h, s * (Z - t / 2), 2 * X + 0.12, 0.08, t + 0.12, '#c9c6be'); k.box('wall_concrete', s * (X - t / 2), y + h, 0, t + 0.12, 0.08, 2 * Z - 2 * t, '#c9c6be', 'ns'); }
}
export function balustrade(k, b, y, h = 1, color = '#f2ede2', grow = 0.3) { const g = { ...b, w: b.w + grow * 2, d: b.d + grow * 2 }; k.quad('slab', [-g.w / 2, y + 0.02, g.d / 2], [g.w / 2, y + 0.02, g.d / 2], [g.w / 2, y + 0.02, -g.d / 2], [-g.w / 2, y + 0.02, -g.d / 2], tar(b)); eachSide(k, g, (s, w, o) => { const z = o - 0.16; k.box('wall_stone', 0, y, z, w, 0.16, 0.34, color, 'b'); k.box('wall_stone', 0, y + h - 0.16, z, w, 0.16, 0.34, color); const n = Math.round(w / 4); for (let i = 0; i <= n; i++) { const x = -w / 2 + 0.2 + ((w - 0.4) * i) / n; k.box('wall_stone', x, y, z, 0.42, h + 0.08, 0.42, color, 'b'); if (i < n) { const m = 9, st = (w - 0.4) / n; for (let q = 1; q < m; q++) k.box('wall_stone', x + (st * q) / m, y + 0.16, z, 0.17, h - 0.32, 0.17, color, 'tb'); } } }); }
// stones that alternate at the corners
export function quoins(k, b, y0, y1, color = STONE, h = 0.42) { let i = 0; for (let y = y0; y + h <= y1 + 0.01; y += h, i++) { const l = i % 2 ? 0.95 : 0.6; for (const sx of [-1, 1]) for (const sz of [-1, 1]) { k.box('wall_stone', sx * (b.w / 2 + 0.28 - l / 2), y + 0.02, sz * (b.d / 2 + 0.28 - (1.55 - l) / 2), l, h - 0.04, 1.55 - l, color, `tb${sx > 0 ? 'w' : 'e'}${sz > 0 ? 'n' : 's'}`); } } }
const LEAF = ['#5f8a3c', '#6f9a45', '#4f7a38', '#7fa650'], BLOOM = ['#d9486a', '#e9b13a', '#f2efe6', '#a45fc2', '#e06a35'];
// twenty triangles lit as a smooth ball: enough for leaves
export function roundLow() { const g = new THREE.IcosahedronGeometry(1, 0); g.attributes.normal.copy(g.attributes.position); return g; }
const blob = roundLow();
// a clipped bush: a lumpy ball, darker below, with single leaves that break its outline. In each green
const LEAFY = LEAF.map((c, n) => {
  const g = new THREE.IcosahedronGeometry(1, 1), P = g.attributes.position, pos = [], nor = [], uv = [], col = [], q = new THREE.Color(c), v = new THREE.Vector3(), o = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  const put = (p, d, t) => { pos.push(p.x, p.y, p.z); nor.push(d.x, d.y, d.z); uv.push(p.x + p.z, p.y); col.push(q.r * t, q.g * t, q.b * t); }, lump = (d) => 0.9 + 0.1 * Math.sin(d.x * 5.3 + n * 2 + Math.sin(d.y * 4.1)) * Math.cos(d.z * 4.7 + d.y * 3 + n);
  for (let i = 0; i < P.count; i++) { o.fromBufferAttribute(P, i).normalize(); put(v.copy(o).multiplyScalar(lump(o)), o, 0.62 + 0.42 * (o.y * 0.5 + 0.5)); }
  for (let i = 0; i < 26; i++) { const y = 1 - ((i + 0.5) / 26) * 1.5, r = Math.sqrt(1 - y * y), t = i * 2.4 + n; o.set(Math.cos(t) * r, y, Math.sin(t) * r); const l = lump(o); a.set(-o.z, 0.5 * Math.sin(i * 1.9), o.x).normalize(); b.crossVectors(o, a).normalize(); const k = 0.8 + 0.4 * hash2(i, n, 5); put(v.copy(o).multiplyScalar(l - 0.05).addScaledVector(a, 0.13), o, k); put(v.copy(o).multiplyScalar(l + 0.1).addScaledVector(b, 0.2), o, k * 1.15); put(v.copy(o).multiplyScalar(l - 0.05).addScaledVector(a, -0.13), o, k); }
  const G = new THREE.BufferGeometry(); for (const [k, l, m] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) G.setAttribute(k, new THREE.Float32BufferAttribute(l, m)); return G;
});
export function bush(k, x, y, z, w, h, d, s = 0, flowers = 0) { const n = Math.max(1, Math.round(w / 0.5)); for (let i = 0; i < n; i++) { const r = 0.86 + hash2(i, s, 3) * 0.3; k.geo('grass', k.lite ? blob : LEAFY[(i + s) & 3], LEAF[(i + s) & 3], new THREE.Matrix4().makeRotationY(i * 1.7 + s).scale(new THREE.Vector3((w / n) * 0.72 * r, h * 0.55 * r, d * 0.6 * r)).setPosition(x - w / 2 + (w / n) * (i + 0.5), y + h * 0.42, z)); for (let q = 0; q < flowers; q++) { const a = hash2(i, q, s) * 6.28, u = 0.3 + hash2(q, i, s) * 0.5; k.box('paint', x - w / 2 + (w / n) * (i + 0.5) + Math.cos(a) * (w / n) * 0.6 * u, y + h * (0.55 + 0.4 * (1 - u)), z + Math.sin(a) * d * 0.55 * u, 0.09, 0.07, 0.09, BLOOM[Math.abs(s + q) % 5], 'bn'); } } }
// a balcony on a wall that faces +z
export function balcony(k, x, y, z, w, deep, { rail = 'bars', color = '#3b4046', slab = '#e5e2db', green = 0, seed = 0 } = {}) {
  k.box('wall_concrete', x, y - 0.2, z + deep / 2, w, 0.2, deep, slab, 'n'); const f = z + deep - 0.05;
  if (rail === 'glass') { k.quad('pane', [x - w / 2, y + 0.06, f], [x + w / 2, y + 0.06, f], [x + w / 2, y + 1, f], [x - w / 2, y + 1, f]); } else if (rail === 'solid') k.box('wall_plaster_white', x, y, f, w, 0.9, 0.1, slab); else for (let i = 0; i <= Math.round(w / 0.28); i++) k.box('metal', x - w / 2 + 0.03 + ((w - 0.06) * i) / Math.round(w / 0.28), y, f, 0.03, 1, 0.03, color, 'tbn');
  k.box('metal', x, y + 1, f, w, 0.06, 0.07, color); for (const s of [-1, 1]) { k.box('metal', x + s * (w / 2 - 0.025), y + 1, z + deep / 2, 0.05, 0.06, deep, color); if (rail === 'solid') k.box('wall_plaster_white', x + s * (w / 2 - 0.05), y, z + deep / 2, 0.1, 0.9, deep - 0.1, slab); else k.quad(rail === 'glass' ? 'pane' : 'metal', [x + s * (w / 2 - 0.03), y + 0.45, z + deep], [x + s * (w / 2 - 0.03), y + 0.45, z], [x + s * (w / 2 - 0.03), y + 0.5, z], [x + s * (w / 2 - 0.03), y + 0.5, z + deep], color); }
  if (green) { k.box('wall_clay', x + (seed % 2 ? 0.25 : -0.25) * w, y, f - 0.22, w * 0.42, 0.28, 0.26, '#b56a45', 'b'); bush(k, x + (seed % 2 ? 0.25 : -0.25) * w, y + 0.24, f - 0.2, w * 0.42, 0.42, 0.42, seed, 2); }
}
export function awning(k, x, z, y, w, deep, color, { drop = 0.62, stripe = '#f4f0e6' } = {}) { const n = Math.max(4, Math.round(w / 0.55)); for (let i = 0; i < n; i++) { const a = x - w / 2 + (w * i) / n, c = a + w / n, t = i % 2 && stripe ? stripe : color; k.quad('fabric_cloth', [a, y, z + deep], [c, y, z + deep], [c, y + drop, z], [a, y + drop, z], t); k.quad('fabric_cloth', [a, y - 0.2, z + deep], [c, y - 0.2, z + deep], [c, y, z + deep], [a, y, z + deep], t); k.quad('fabric_cloth', [c, y - 0.01, z + deep], [a, y - 0.01, z + deep], [a, y + drop - 0.01, z], [c, y + drop - 0.01, z], t); } for (const s of [-1, 1]) k.tri('fabric_cloth', ...(s > 0 ? [[x + w / 2, y, z + deep], [x + w / 2, y, z], [x + w / 2, y + drop, z]] : [[x - w / 2, y, z], [x - w / 2, y, z + deep], [x - w / 2, y + drop, z]]), color); }
// a shop window with things on show, for buildings without an inside
export function shopfront(k, x, z, w, h, color, seed, { fr = null } = {}) { const f = fr || color; k.box('paint', x, 0, z + 0.05, w, 0.5, 0.3, color, 'nb'); for (const s of [-1, 1]) k.box('paint', x + s * (w / 2 - 0.14), 0.5, z + 0.05, 0.28, h - 0.5, 0.34, color, 'nb'); k.box('paint', x, h, z + 0.08, w + 0.1, 0.62, 0.4, color, 'nb'); k.box('paint', x, h + 0.62, z + 0.1, w + 0.24, 0.1, 0.5, CREAM, 'n'); const d = 1.1, side = seed % 2 ? 1 : -1, dx = x + side * (w / 2 - 0.28 - d / 2 - 0.1), a = side > 0 ? x - w / 2 + 0.28 : dx + d / 2 + 0.1, c = side > 0 ? dx - d / 2 - 0.1 : x + w / 2 - 0.28; pane(k, a, c, 0.5, h, z + 0.04, 3.02 + seed, 3.02 + seed + Math.min(0.96, (c - a) / 4), 0.1, 0.86, 1); frame(k, a, c, 0.5, h, z + 0.12, f, { bars: Math.max(1, Math.round((c - a) / 1.6) - 1), rails: [0.8], t: 0.08 }); k.box('paint', dx, 0, z + 0.05, d + 0.2, h, 0.16, f, 'nb'); pane(k, dx - d / 2 + 0.1, dx + d / 2 - 0.1, 0.35, h - 0.2, z + 0.14, 4.1 + seed, 4.5 + seed, 0.1, 0.8, 1); k.box('metal', dx - side * 0.36, 0.95, z + 0.18, 0.04, 0.5, 0.05, '#d9b45a', 'n'); }
/* ---------- on the roof ---------- */
const AC = (k, x, y, z, r) => { k.box('metal', x, y + 0.15, z, 1.9, 1.2, 1.3, '#b6bbbe', 'b'); for (const s of [-0.7, 0.7]) k.box('metal', x + s, y, z, 0.12, 0.15, 1.2, '#5a5f64'); for (let i = 0; i < 5; i++) k.box('metal', x, y + 0.32 + i * 0.18, z + 0.66, 1.6, 0.07, 0.03, '#7f868b', 'n'); k.cyl('metal', x - 0.42, y + 1.35, z, 0.38, 0.38, 0.08, '#3c4045', 12); k.cyl('metal', x + 0.42, y + 1.35, z, 0.38, 0.38, 0.08, '#3c4045', 12); };
const hut = (k, b, x, y, z) => { k.box('wall_plaster_white', x, y, z, 4.2, 2.7, 3.4, '#d9d5cb', 'b'); k.box('wall_concrete', x, y + 2.7, z, 4.6, 0.16, 3.8, '#bdbab2'); k.box('paint', x + 0.9, y, z + 1.71, 0.95, 2.05, 0.05, '#55636b', 'nb'); k.box('glow', x + 0.9, y + 2.2, z + 1.74, 0.3, 0.1, 0.08, '#fff3dc'); };
const waterTank = (k, x, y, z) => { for (const s of [-1, 1]) for (const q of [-1, 1]) k.box('metal', x + s * 0.95, y, z + q * 0.95, 0.12, 1.8, 0.12, '#4a4f54', 'tb'); k.box('metal', x, y + 1.7, z, 2.3, 0.12, 2.3, '#4a4f54'); k.cyl('timber_planks', x, y + 1.82, z, 1.15, 1.1, 2.2, '#8a5f3e', 18); for (const h of [2.1, 2.9, 3.7]) k.cyl('metal', x, y + h, z, 1.17, 1.16, 0.06, '#3c4045', 18); k.cyl('metal', x, y + 4.02, z, 1.25, 0.06, 0.7, '#5a4a3e', 18); };
const solar = (k, x, y, z, n) => { for (let i = 0; i < n; i++) { const X = x + (i - (n - 1) / 2) * 1.75; k.quad('gloss', [X - 0.8, y + 0.25, z + 0.9], [X + 0.8, y + 0.25, z + 0.9], [X + 0.8, y + 1, z - 0.7], [X - 0.8, y + 1, z - 0.7], '#1c2f4c'); for (let q = 1; q < 4; q++) { const t = q / 4; k.quad('line', [X - 0.8, y + 0.262 + 0.75 * t, z + 0.9 - 1.6 * t + 0.015], [X + 0.8, y + 0.262 + 0.75 * t, z + 0.9 - 1.6 * t + 0.015], [X + 0.8, y + 0.275 + 0.75 * t, z + 0.9 - 1.6 * t - 0.015], [X - 0.8, y + 0.275 + 0.75 * t, z + 0.9 - 1.6 * t - 0.015], '#8aa0b8'); } k.box('metal', X, y, z - 0.68, 0.06, 1, 0.06, '#8f959a', 'b'); } };
export function mast(k, x, y, z, h, red = true) { k.cyl('metal', x, y, z, 0.13, 0.04, h, '#8d9297', 8); for (let i = 0; i < 4; i++) k.box('metal', x, y + h * (0.4 + i * 0.14), z, 1.5 - i * 0.28, 0.05, 0.05, '#8d9297'); if (red) k.box('glow', x, y + h, z, 0.14, 0.14, 0.14, '#ff4a35'); }
export function roof(k, b, y, seed = 0, { green = false, tank = false, free = null } = {}) {
  const r = (n) => hash2(Math.round(b.x) + n, Math.round(b.z), seed + 50), W = b.w - 4, D = b.d - 4, taken = free ? [free] : [], put = (w, d, fn) => { for (let t = 0; t < 9; t++) { const x = (r(t + w * 7 + taken.length * 31) - 0.5) * (W - w), z = (r(t + d * 5 + taken.length * 17 + 3) - 0.5) * (D - d); if (taken.some((q) => Math.abs(q[0] - x) < (q[2] + w) / 2 + 0.5 && Math.abs(q[1] - z) < (q[3] + d) / 2 + 0.5)) continue; taken.push([x, z, w, d]); fn(x, z); return; } };
  put(4.6, 3.8, (x, z) => hut(k, b, x, y, z)); if (tank) put(2.6, 2.6, (x, z) => waterTank(k, x, y, z)); const n = b.w * b.d > 700 ? 4 : 2; for (let i = 0; i < n; i++) put(2.2, 1.7, (x, z) => AC(k, x, y, z)); if (r(1) < 0.55) put(9, 2, (x, z) => solar(k, x, y, z, 5)); put(3, 2, (x, z) => { k.box('wall_concrete', x, y, z, 2.6, 0.35, 1.7, '#c9c6be', 'b'); k.box('glassLit', x, y + 0.35, z, 2.3, 0.08, 1.4, '#ffffff', 'b'); });
  for (let i = 0; i < 3; i++) put(0.6, 0.6, (x, z) => { k.cyl('metal', x, y, z, 0.16, 0.16, 0.9, '#9aa0a5', 10); k.cyl('metal', x, y + 0.9, z, 0.28, 0.1, 0.18, '#7f868b', 10); }); if (r(2) < 0.6) put(1.2, 1.2, (x, z) => { k.cyl('metal', x, y, z, 0.05, 0.05, 1.1, '#8d9297', 8); k.geo('gloss', new THREE.SphereGeometry(0.6, 14, 6, 0, 6.2832, 0, 0.9).scale(1, 0.7, 1), '#e6e7e6', new THREE.Matrix4().makeRotationX(-0.9).setPosition(x, y + 0.75, z)); });
  if (green) for (const s of [-1, 1]) { k.box('timber_planks', s * (b.w / 2 - 1.3), y, 0, 0.9, 0.5, D * 0.6, '#a07850', 'b'); k.at(b.x + s * (b.w / 2 - 1.3), LAND, b.z, Math.PI / 2); bush(k, 0, y + 0.42, 0, D * 0.6, 0.7, 0.8, seed + s, 1); k.at(b.x, LAND, b.z); }
}
export function clock(k, x, y, z, r, rim = '#23373c', face = '#f7f4ea') { k.geo('gloss', new THREE.CylinderGeometry(r, r, 0.1, 34).rotateX(1.5708), face, M4(x, y, z)); k.geo('metal', new THREE.TorusGeometry(r * 1.03, r * 0.08, 8, 34), rim, M4(x, y, z + 0.04)); for (let i = 0; i < 12; i++) { const a = i * 0.5236, R = r * 0.8; k.geo('paint', new THREE.BoxGeometry(r * 0.05, r * 0.18, 0.01), rim, new THREE.Matrix4().makeRotationZ(-a).setPosition(x + Math.sin(a) * R, y + Math.cos(a) * R, z + 0.056)); } k.box('paint', x, y, z + 0.058, r * 0.06, r * 0.68, 0.01, rim); k.box('paint', x + r * 0.24, y - r * 0.03, z + 0.058, r * 0.48, r * 0.06, 0.01, rim); }
export function wallLamp(k, x, y, z) { k.box('metal', x, y - 0.1, z + 0.06, 0.12, 0.5, 0.12, DARK); k.box('glow', x, y, z + 0.18, 0.2, 0.3, 0.16, '#fff0d2'); k.box('metal', x, y + 0.3, z + 0.18, 0.26, 0.05, 0.22, DARK); }
export function downpipe(k, x, z, h) { k.cyl('metal', x, 0, z + 0.32, 0.055, 0.055, h, '#6f7579', 6); k.box('metal', x, h, z + 0.3, 0.28, 0.25, 0.22, '#6f7579'); }
// a sign standing by the street: name plate on two posts, readable from both sides
export const arch = (r, w, d, seg = 14) => { const s = new THREE.Shape(); s.absarc(0, 0, r + w, 0, Math.PI); s.absarc(0, 0, r, Math.PI, 0, true); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: seg }); };
export const archPane = (r) => new THREE.CircleGeometry(r, 16, 0, Math.PI);
export { strip, M4 };
// a fluted column with a base and a capital
const flute = (r0, r1, h) => { const g = new THREE.CylinderGeometry(r1, r0, h, 20, 1, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.round((Math.atan2(p.getX(i), p.getZ(i)) / 6.28318) * 20), s = a & 1 ? 0.93 : 1; p.setX(i, p.getX(i) * s); p.setZ(i, p.getZ(i) * s); } g.computeVertexNormals(); return g; };
export function column(k, x, y, z, r, h, c = '#f7f3ea', plain = false) { k.box('wall_stone', x, y, z, r * 2.7, 0.22, r * 2.7, c, 'b'); k.cyl('wall_stone', x, y + 0.22, z, r * 1.25, r * 1.1, 0.2, c, 20); if (plain) k.cyl('wall_stone', x, y + 0.42, z, r, r * 0.86, h - 1.05, c, 18); else k.geo('wall_stone', flute(r, r * 0.86, h - 1.05), c, M4(x, y + 0.42 + (h - 1.05) / 2, z)); k.cyl('wall_stone', x, y + h - 0.63, z, r * 0.88, r * 1.2, 0.3, c, 20); k.box('wall_stone', x, y + h - 0.33, z, r * 2.6, 0.33, r * 2.6, c); }
export const gable = (k, mat, x0, x1, y, h, z, d, c) => { const m = (x0 + x1) / 2; k.tri(mat, [x0, y, z], [x1, y, z], [m, y + h, z], c); k.quad(mat, [x1, y, z], [x1, y, z - d], [m, y + h, z - d], [m, y + h, z], c); k.quad(mat, [x0, y, z - d], [x0, y, z], [m, y + h, z], [m, y + h, z - d], c); k.tri(mat, [x1, y, z - d], [x0, y, z - d], [m, y + h, z - d], c); };
