// Puts the shapes of a vehicle together. Plain numbers only, no three.js, so that it also runs in a worker beside the game.
// A material is one line of numbers kept with every point, so a whole vehicle is drawn in one go:
// c colour, p how much of the owner's paint shows, r roughness, m metal, k clear lacquer, l which light it belongs to, a how solid glass is.
export const LIGHT = { none: 0, head: 1, tail: 2, brake: 3, left: 4, right: 5, back: 6, red: 7, blue: 8, amber: 9, sign: 10, day: 11, cabin: 12 };
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const mat = (c, o = {}) => ({ c: hex(c), p: 0, r: 0.5, m: 0, k: 0, l: 0, ...o });
export const M = {
  paint: mat('#ffffff', { p: 1, r: 0.36, k: 1 }), black: mat('#141518', { r: 0.62 }), gloss: mat('#0c0d0f', { r: 0.2, k: 1 }), dark: mat('#08090a', { r: 0.95 }), rubber: mat('#17181a', { r: 0.9 }), tyre: mat('#1b1c1e', { r: 0.95 }), chrome: mat('#d9dcdf', { r: 0.12, m: 1 }), steel: mat('#9da2a7', { r: 0.42, m: 0.9 }), alloy: mat('#b4b8bd', { r: 0.28, m: 0.9 }), iron: mat('#3b3e42', { r: 0.6, m: 0.6 }), mirror: mat('#c9d3db', { r: 0.04, m: 1 }),
  seat: mat('#50535b', { r: 0.92 }), beige: mat('#b7a688', { r: 0.9 }), dash: mat('#3a3d43', { r: 0.82 }), trim: mat('#8a877f', { r: 0.92 }), lining: mat('#b3afa6', { r: 0.95 }), carpet: mat('#303236', { r: 1 }),
  head: mat('#dfe7ee', { r: 0.07, m: 0.75, l: LIGHT.head }), day: mat('#f4f7fa', { r: 0.2, l: LIGHT.day }), tail: mat('#a90f12', { r: 0.22, l: LIGHT.tail }), brake: mat('#8f0c10', { r: 0.22, l: LIGHT.brake }), left: mat('#d9791a', { r: 0.25, l: LIGHT.left }), right: mat('#d9791a', { r: 0.25, l: LIGHT.right }), back: mat('#e6e6e6', { r: 0.25, l: LIGHT.back }), reflector: mat('#c3c8cd', { r: 0.18, m: 0.95 }),
  glass: mat('#0a0f11', { r: 0.03, a: 0.7 }), privacy: mat('#07090a', { r: 0.04, a: 0.9 }), clear: mat('#cfd8dc', { r: 0.03, a: 0.16 }), smoked: mat('#1a1c1f', { r: 0.05, a: 0.4 }), redglass: mat('#8f0a0e', { r: 0.05, a: 0.55 }),
};
export const of = (m, o) => ({ ...m, ...(typeof o === 'string' ? { c: hex(o) } : o) });
export const tint = (m, h) => ({ ...m, c: hex(h) });

const lerp = (a, b, t) => a + (b - a) * t;
export { lerp };
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// a soft line through [x, y] points that never overshoots
export function curve(keys) {
  const n = keys.length, X = keys.map((k) => k[0]), Y = keys.map((k) => k[1]), d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (3 * (X[i + 1] - X[i - 1])) / ((2 * (X[i + 1] - X[i]) + (X[i] - X[i - 1])) / d[i - 1] + ((X[i + 1] - X[i]) + 2 * (X[i] - X[i - 1])) / d[i]));
  return (x) => { if (x <= X[0]) return Y[0]; if (x >= X[n - 1]) return Y[n - 1]; let i = 0; while (x > X[i + 1]) i++; const h = X[i + 1] - X[i], t = (x - X[i]) / h, a = t * t, b = a * t; return (2 * b - 3 * a + 1) * Y[i] + (b - 2 * a + t) * h * m[i] + (3 * a - 2 * b) * Y[i + 1] + (b - a) * h * m[i + 1]; };
}
// straight pieces with small round corners: [x, y, r], r = half the length of the corner. For edges that shall be seen
export function bent(keys) {
  const n = keys.length, S = []; for (let i = 0; i < n - 1; i++) S.push((keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0])); const [x0, y0] = keys[0];
  return (x) => { let y = y0 + S[0] * (x - x0); for (let i = 1; i < n - 1; i++) { const r = keys[i][2] ?? 0.01, t = x - keys[i][0]; if (t <= -r) break; y += (S[i] - S[i - 1]) * (t < r ? ((t + r) * (t + r)) / (4 * r) : t); } return y; };
}
export const shape = (keys) => (keys.some((k) => k.length > 2) ? bent(keys) : curve(keys));
const norm = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

class Layer {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.surf = []; this.uv = []; this.idx = []; this.more = []; this.n = 0; }
  pack() { const n = this.n, nor = new Int16Array(n * 4), l = this.more.length ? this.idx.concat(this.more) : this.idx, idx = n > 65535 ? new Uint32Array(l) : new Uint16Array(l); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) nor[i * 4 + k] = Math.round(this.nor[i * 3 + k] * 32767); return { n, pos: new Float32Array(this.pos), nor, col: new Uint8Array(this.col), surf: new Uint8Array(this.surf), uv: new Uint16Array(this.uv), idx, shown: this.idx.length }; }
}
export class Mesh {
  // q: 0 = seen from close by, 1 = from across the street, 2 = far away, 3 = close by, but light enough for phones and full car parks: the shapes of 0 with fewer points
  constructor(q = 0) { this.lite = q === 3; this.q = q === 3 ? 0 : q; this.parts = { body: { solid: new Layer(), glass: new Layer() } }; this.part = 'body'; this.T = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]; this.stack = []; this.flip = false; this.tag = 0; this.zone = null; }
  // everything fn draws belongs to one part of the vehicle (see openings.js). zone: a function that tells the part from the place
  as(tag, fn) { const o = [this.tag, this.zone]; this.tag = tag; this.zone = null; fn(this); [this.tag, this.zone] = o; return this; }
  by(zone, fn) { const o = this.zone; this.zone = zone; fn(this); this.zone = o; return this; }
  spot(p) { const T = this.T; return [T[0] * p[0] + T[1] * p[1] + T[2] * p[2] + T[9], T[3] * p[0] + T[4] * p[1] + T[5] * p[2] + T[10], T[6] * p[0] + T[7] * p[1] + T[8] * p[2] + T[11]]; }
  into(name) { this.parts[name] ||= { solid: new Layer(), glass: new Layer() }; this.part = name; return this; }
  // draws fn moved, turned (radians, order y x z) or mirrored left to right
  at(x, y, z, fn, ry = 0, rx = 0, rz = 0) {
    const o = this.T, cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz);
    const R = [cy * cz + sy * sx * sz, sy * sx * cz - cy * sz, sy * cx, cx * sz, cx * cz, -sx, cy * sx * sz - sy * cz, sy * sz + cy * sx * cz, cy * cx]; this.stack.push([o, this.flip]);
    const N = new Array(12); for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) N[i * 3 + j] = o[i * 3] * R[j] + o[i * 3 + 1] * R[3 + j] + o[i * 3 + 2] * R[6 + j]; N[9 + i] = o[i * 3] * x + o[i * 3 + 1] * y + o[i * 3 + 2] * z + o[9 + i]; } this.T = N; fn(this); [this.T, this.flip] = this.stack.pop(); return this;
  }
  mirror(fn) { const o = this.T; this.stack.push([o, this.flip]); this.T = [-o[0], o[1], o[2], -o[3], o[4], o[5], -o[6], o[7], o[8], o[9], o[10], o[11]]; this.flip = !this.flip; fn(this, -1); [this.T, this.flip] = this.stack.pop(); return this; }
  // the same on both sides. fn gets 1 for the side of +x (left, seen by the driver), -1 for the other
  both(fn) { fn(this, 1); return this.mirror(fn); }
  layer(m) { return this.parts[this.part][m.a !== undefined ? 'glass' : 'solid']; }
  v(L, p, n, m, uv) {
    const T = this.T, w = this.spot(p); L.pos.push(w[0], w[1], w[2]); const q = norm(T[0] * n[0] + T[1] * n[1] + T[2] * n[2], T[3] * n[0] + T[4] * n[1] + T[5] * n[2], T[6] * n[0] + T[7] * n[1] + T[8] * n[2]); L.nor.push(q[0], q[1], q[2]);
    let l = m.l; if (this.flip && (l === LIGHT.left || l === LIGHT.right)) l = l === LIGHT.left ? LIGHT.right : LIGHT.left;
    L.col.push(m.c[0], m.c[1], m.c[2], Math.round((m.a ?? m.p) * 255)); L.surf.push(Math.round(m.r * 255), Math.round(m.m * 255), Math.round(m.k * 255), l * 16 + (this.zone ? this.zone(...w) : this.tag)); L.uv.push(uv ? Math.round(clamp(uv[0], 0, 1) * 65000) + 535 : 0, uv ? Math.round(clamp(uv[1], 0, 1) * 65000) + 535 : 0); return L.n++;
  }
  t(L, a, b, c) { const l = this.within ? L.more : L.idx; if (this.flip) l.push(a, c, b); else l.push(a, b, c); }
  // only to be seen while something stands open or is broken: it costs nothing on a closed car
  hide(fn) { const o = this.within; this.within = true; fn(this); this.within = o; return this; }
  tri(a, b, c, m, n = null) { const L = this.layer(m); n ||= cross(sub(b, a), sub(c, a)); if (Math.hypot(...n) < 1e-12) return; const N = norm(...n); this.t(L, this.v(L, a, N, m), this.v(L, b, N, m), this.v(L, c, N, m)); }
  // four corners, counter-clockwise seen from outside. uv: [u0, v0, u1, v1], a goes to u0 v0 and c to u1 v1
  quad(a, b, c, d, m, uv = null) { const L = this.layer(m), n = norm(...cross(sub(c, a), sub(d, b))), q = uv && [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]], i = this.v(L, a, n, m, q?.[0]), j = this.v(L, b, n, m, q?.[1]), k = this.v(L, c, n, m, q?.[2]), l = this.v(L, d, n, m, q?.[3]); this.t(L, i, j, k); this.t(L, i, k, l); }
  // a net of points with soft normals. pts[i][j]; close: the j direction is a ring
  net(pts, m, { close = false, flip = false, normals = null, uv = null, flat = false } = {}) {
    const L = this.layer(m), I = pts.length, J = pts[0].length; if (flat) { for (let i = 0; i < I - 1; i++) for (let j = 0; j < J - (close ? 0 : 1); j++) { const k = (j + 1) % J; if (flip) this.quad(pts[i][k], pts[i + 1][k], pts[i + 1][j], pts[i][j], m); else this.quad(pts[i][j], pts[i + 1][j], pts[i + 1][k], pts[i][k], m); } return; }
    const id = pts.map((row, i) => row.map((p, j) => { let n = normals?.[i][j]; if (!n) { const a = pts[Math.max(0, i - 1)][j], b = pts[Math.min(I - 1, i + 1)][j], c = close ? row[(j + J - 1) % J] : row[Math.max(0, j - 1)], d = close ? row[(j + 1) % J] : row[Math.min(J - 1, j + 1)]; n = cross(sub(b, a), sub(d, c)); if (Math.hypot(...n) < 1e-10) { const e = pts[i ? i - 1 : 1], f = e[(j + 1) % J], g = e[(j + J - 1) % J]; n = cross(i ? sub(p, e[j]) : sub(e[j], p), sub(f, g)); } if (flip) n = n.map((q) => -q); } return this.v(L, p, n, m, uv?.[i][j]); }));
    for (let i = 0; i < I - 1; i++) for (let j = 0; j < J - (close ? 0 : 1); j++) { const k = (j + 1) % J, a = id[i][j], b = id[i + 1][j], c = id[i + 1][k], d = id[i][k]; if (flip) { this.t(L, a, c, b); this.t(L, a, d, c); } else { this.t(L, a, b, c); this.t(L, a, c, d); } }
  }
  // a block with its middle at x y z. b: how much of the edges is cut off
  box(x, y, z, w, h, d, m, b = 0) {
    const X = w / 2, Y = h / 2, Z = d / 2; if (this.q > 0 || this.lite || b <= 0) { const p = (a, c, e) => [x + a * X, y + c * Y, z + e * Z]; for (const [a, c, e, f] of [[[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]]) this.quad(p(...a), p(...c), p(...e), p(...f), m); return; }
    this.soft(x, y, z, w, h, d, Math.min(b, X * 0.98, Y * 0.98, Z * 0.98), m, 1);
  }
  // a block with round edges
  soft(x, y, z, w, h, d, r, m, seg = 2) {
    if (this.q === 2 || (this.lite && Math.max(w, h, d) < 0.18)) return this.box(x, y, z, w, h, d, m); if (this.q === 1 || this.lite) seg = 1; r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4); const L = this.layer(m), N = seg + 1, A = [w / 2 - r, h / 2 - r, d / 2 - r], S = []; for (let i = 0; i <= seg; i++) S.push([-1, -Math.tan((1 - i / seg) * 0.7853982)]); for (let i = 0; i <= seg; i++) S.push([1, Math.tan((i / seg) * 0.7853982)]);
    for (const [u, v, k, s] of [[1, 2, 0, 1], [2, 1, 0, -1], [2, 0, 1, 1], [0, 2, 1, -1], [0, 1, 2, 1], [1, 0, 2, -1]]) { const id = S.map(([su, tu]) => S.map(([sv, tv]) => { const n = [0, 0, 0]; n[k] = s; n[u] = tu; n[v] = tv; const e = norm(...n), p = [0, 0, 0]; p[k] = s * A[k] + e[k] * r; p[u] = su * A[u] + e[u] * r; p[v] = sv * A[v] + e[v] * r; return this.v(L, [x + p[0], y + p[1], z + p[2]], e, m); })); for (let i = 0; i < 2 * N - 1; i++) for (let j = 0; j < 2 * N - 1; j++) { this.t(L, id[i][j], id[i + 1][j], id[i + 1][j + 1]); this.t(L, id[i][j], id[i + 1][j + 1], id[i][j + 1]); } }
  }
  sides(n) { return Math.max(this.lite ? 4 : 5, Math.round(this.lite ? n * 0.42 : this.q === 0 ? n : this.q === 1 ? n * 0.5 : n * 0.3)); }
  // turned shape around an axis through x y z: prof [[radius, along], ...], from the outer face inwards. axis 'x' | 'y' | 'z'
  lathe(x, y, z, prof, m, { axis = 'y', seg = 24, sharp = false, from = 0, to = Math.PI * 2 } = {}) {
    const n = this.sides(seg), put = (r, a, t) => { const u = r * Math.cos(t), v = r * Math.sin(t); return axis === 'y' ? [x + v, y + a, z + u] : axis === 'x' ? [x + a, y + u, z + v] : [x + u, y + v, z + a]; }, whole = to - from > 6.28;
    const ring = (r, a) => Array.from({ length: whole ? n : n + 1 }, (_, i) => put(r, a, from + ((to - from) * i) / n)); if (!sharp) return this.net(prof.map(([r, a]) => ring(r, a)), m, { close: whole, flip: true }); for (let i = 0; i < prof.length - 1; i++) this.net([ring(...prof[i]), ring(...prof[i + 1])], m, { close: whole, flip: true });
  }
  cyl(x, y, z, r, h, m, { axis = 'y', seg = 16, r2 = r, cap = true } = {}) { const a = -h / 2, b = h / 2; this.lathe(x, y, z, [[r2, b], [r, a]].reverse(), m, { axis, seg }); if (cap) { this.lathe(x, y, z, [[r2, b], [0, b]], m, { axis, seg }); this.lathe(x, y, z, [[0, a], [r, a]], m, { axis, seg }); } }
  // a pipe along points
  tube(path, r, m, { seg = 8, close = false, cap = true } = {}) {
    const n = this.sides(seg), P = path.length, rows = []; let up = null; for (let i = 0; i < P; i++) { const a = path[close ? (i + P - 1) % P : Math.max(0, i - 1)], b = path[close ? (i + 1) % P : Math.min(P - 1, i + 1)], d = norm(...sub(b, a)); if (!up) up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; const s = norm(...cross(d, up)); up = norm(...cross(s, d)); const R = typeof r === 'function' ? r(i / (P - 1)) : r; rows.push({ p: Array.from({ length: n }, (_, j) => { const t = (j / n) * 6.283185, c = Math.cos(t) * R, e = Math.sin(t) * R; return [path[i][0] + s[0] * c + up[0] * e, path[i][1] + s[1] * c + up[1] * e, path[i][2] + s[2] * c + up[2] * e]; }), n: Array.from({ length: n }, (_, j) => { const t = (j / n) * 6.283185, c = Math.cos(t), e = Math.sin(t); return [s[0] * c + up[0] * e, s[1] * c + up[1] * e, s[2] * c + up[2] * e]; }) }); } if (close) rows.push(rows[0]);
    this.net(rows.map((q) => q.p), m, { close: true, normals: rows.map((q) => q.n) }); if (cap && !close && this.q === 0) for (const [k, s] of [[0, 1], [P - 1, -1]]) { const c = path[k], q = rows[k].p; for (let j = 0; j < n; j++) { const a = q[j], b = q[(j + 1) % n]; if (s > 0) this.tri(c, a, b, m); else this.tri(c, b, a, m); } }
  }
  // a flat outline [[a, b], ...] given thickness. plane 'zy': outline runs along z and y, thickness along x from x0 to x1; 'xy': along z; 'xz': along y
  plate(out, plane, c0, c1, m, side = m) {
    const put = (a, b, c) => (plane === 'zy' ? [c, b, a] : plane === 'xy' ? [a, b, c] : [a, c, b]), hand = plane === 'xy' ? 1 : -1, turn = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); let area = 0; for (let i = 0; i < out.length; i++) { const p = out[i], q = out[(i + 1) % out.length]; area += p[0] * q[1] - q[0] * p[1]; }
    if (c0 > c1) [c0, c1] = [c1, c0]; for (const [i, j, k] of this.fan(out)) { const [p, q, r] = [out[i], out[j], out[k]], ccw = turn(p, q, r) * hand > 0, l = ccw ? [p, q, r] : [p, r, q]; this.tri(...l.map((e) => put(...e, c1)), m); this.tri(...l.reverse().map((e) => put(...e, c0)), m); }
    if (this.q < 2) for (let i = 0; i < out.length; i++) { const p = out[i], q = out[(i + 1) % out.length], l = [put(...p, c0), put(...q, c0), put(...q, c1), put(...p, c1)]; this.quad(...(area * hand > 0 ? l : l.reverse()), side); }
  }
  fan(out) { return cut(out).reduce((l, v, i) => { if (i % 3 === 0) l.push([v]); else l[l.length - 1].push(v); return l; }, []); }
  pack() { const o = {}; for (const [k, p] of Object.entries(this.parts)) { o[k] = {}; for (const l of ['solid', 'glass']) if (p[l].n) o[k][l] = p[l].pack(); } return o; }
}
import { Earcut } from 'three/src/extras/Earcut.js';
export const cut = (pts, holes = []) => { const flat = [], at = []; for (const p of pts) flat.push(p[0], p[1]); for (const h of holes) { at.push(flat.length / 2); for (const p of h) flat.push(p[0], p[1]); } return Earcut.triangulate(flat, at, 2); };
// where the part depends on the place (by), every shape belongs whole to the part its middle lies in
const mean = (l) => { const o = [0, 0, 0]; for (const p of l) for (let i = 0; i < 3; i++) o[i] += p[i] / l.length; return o; }, xyz = (x, y, z) => [x, y, z];
for (const [name, at] of Object.entries({ tri: (...a) => mean(a.slice(0, 3)), quad: (...a) => mean(a.slice(0, 4)), net: (l) => mean(l.flat()), box: xyz, soft: xyz, lathe: xyz, cyl: xyz, tube: (l) => mean(l), plate: (out, plane, a, b) => mean(out.map(([p, q]) => (plane === 'zy' ? [(a + b) / 2, q, p] : plane === 'xy' ? [p, q, (a + b) / 2] : [p, (a + b) / 2, q]))) })) { const f = Mesh.prototype[name]; Mesh.prototype[name] = function (...a) { return this.zone ? this.as(this.zone(...this.spot(at(...a))), () => f.apply(this, a)) : f.apply(this, a); }; }
