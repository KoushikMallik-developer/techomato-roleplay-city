// Smooth bodies for everything without wheels: the cabin of a helicopter and the hull of a boat. Skins are cut along soft lines, so that glass and paint meet in one clean edge.
import { M, curve, clamp, lerp } from './mesh.js';

const pw = (c, n) => Math.sign(c) * Math.abs(c) ** (2 / n), norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((q) => q / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const fn = (u) => (typeof u === 'function' ? u : () => u);
// how long the sides of the triangles are, metres, in each level of detail
const fine = (k) => (k.lite ? 0.22 : k.q === 0 ? 0.1 : k.q === 1 ? 0.24 : 0.55);
// a surface P(a, b) for the side of +x, drawn on both sides. out(p): a point outside of it, so that it faces the right way
export function sheet(k, P, out, round = false) {
  const N = (a, b) => { const e = 1e-3, n = norm(cross(sub(P(a + e, b), P(a - e, b)), sub(P(a, b + e), P(a, b - e)))), p = P(a, b), q = out(p); return n[0] * (p[0] - q[0]) + n[1] * (p[1] - q[1]) + n[2] * (p[2] - q[2]) < 0 ? n.map((x) => -x) : n; };
  // the piece between a0 and a1, and between the lines b0(a) and b1(a). off: metres above the surface. inside: seen from inside
  const piece = (m, a0, a1, b0, b1, { off = 0, inside = false, na = 0, nb = 0, one = false, uv = null } = {}) => {
    const f = fn(b0), g = fn(b1), h = fine(k); let la = 0, lb = 0; for (let i = 0; i < 8; i++) { la += Math.hypot(...sub(P(lerp(a0, a1, (i + 1) / 8), 0.5), P(lerp(a0, a1, i / 8), 0.5))); const a = (a0 + a1) / 2; lb += Math.hypot(...sub(P(a, lerp(f(a), g(a), (i + 1) / 8)), P(a, lerp(f(a), g(a), i / 8)))); }
    const turn = k.q === 0 ? (k.lite ? 9 : 16) : k.q === 1 ? 8 : 5; if (k.q) off *= 3; const I = na || clamp(Math.ceil(la / h), 1, 90), J = nb || clamp(Math.max(Math.ceil(lb / h), round ? Math.ceil(Math.abs(g((a0 + a1) / 2) - f((a0 + a1) / 2)) * turn) : 0), 1, 40), pts = [], nor = [], map = []; for (let i = 0; i <= I; i++) { const a = lerp(a0, a1, i / I), r = [], s = []; for (let j = 0; j <= J; j++) { const b = lerp(f(a), g(a), j / J), n = N(a, b), p = P(a, b); r.push([p[0] + n[0] * off, p[1] + n[1] * off, p[2] + n[2] * off]); s.push(inside ? n.map((x) => -x) : n); } pts.push(r); nor.push(s); }
    // which way round: by the normal of the first good piece
    const i = I >> 1, j = J >> 1, a = pts[Math.min(i, I - 1)][Math.min(j, J - 1)], b = pts[Math.min(i, I - 1) + 1][Math.min(j, J - 1)], c = pts[Math.min(i, I - 1)][Math.min(j, J - 1) + 1], n = cross(sub(b, a), sub(c, a)), w = nor[Math.min(i, I - 1)][Math.min(j, J - 1)], flip = n[0] * w[0] + n[1] * w[1] + n[2] * w[2] < 0;
    const put = (uvs) => k.net(pts, m, { normals: nor, flip, uv: uvs }); if (uv) { /* a picture: it reads from the front to the back on the left side, and the other way round on the right */ const at = (s) => pts.map((r, i) => r.map((_, j) => { const t = i / I; return [lerp(uv[0], uv[2], s > 0 ? t : 1 - t), 1 - lerp(uv[1], uv[3], j / J)]; })); k.both((_, s) => put(at(s))); } else if (one) put(null); else k.both(() => put(null)); void map;
  };
  // a round strip or a seal along a line on the surface: [[a, b], ...]
  const line = (l, r, m, { off = 0, one = false, seg = 6, close = false } = {}) => { const p = l.map(([a, b]) => { const q = P(a, b), n = N(a, b); return [q[0] + n[0] * off, q[1] + n[1] * off, q[2] + n[2] * off]; }), draw = () => k.tube(p, r, m, { seg, close, cap: false }); if (one) draw(); else k.both(draw); };
  return { P, N, piece, line, both: (f) => k.both(f) };
}
// an egg along z. secs: [z, y of the middle, half width, half height, how square (2 = oval), how much flatter below], nose first. a = z, b = 0 on top .. 0.5 at the side .. 1 below
export function pod(k, secs) {
  const S = [...secs].sort((a, b) => a[0] - b[0]), c = [1, 2, 3, 4, 5].map((i) => curve(S.map((q) => [q[0], q[i] ?? (i === 4 ? 2.3 : 1)]))), P = (z, b) => { const a = Math.PI * (0.5 - b), y = c[0](z), w = c[1](z), h = c[2](z), e = c[3](z), s = pw(Math.sin(a), e); return [Math.max(0, w * pw(Math.cos(a), e)), y + h * s * (s < 0 ? c[4](z) : 1), z]; };
  const q = sheet(k, P, (p) => [0, c[0](p[2]), p[2]], true), top = (z) => c[0](z) + c[2](z), low = (z) => c[0](z) - c[2](z) * c[4](z);
  // where the side is at a height
  const B = (z, y) => { let a = 0, b = 1; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (P(z, m)[1] > y) a = m; else b = m; } return (a + b) / 2; };
  return { ...q, top, low, B, wide: c[1], mid: c[0], z0: S[0][0], z1: S[S.length - 1][0] };
}
// a hull. Lines along z: keel y, chine [x, y], edge [x, y] (the upper end of the side), and how much the side is hollow (flare > 0) or round (< 0). a = z, side: b = 0 at the edge .. 1 at the chine; bottom: 0 at the chine .. 1 at the keel
export function hull(k, { keel, chine, edge, flare = () => 0, rake = () => 0 }) {
  const K = curve(keel), cx = curve(chine.map((q) => [q[0], q[1]])), cy = curve(chine.map((q) => [q[0], q[2]])), ex = curve(edge.map((q) => [q[0], q[1]])), ey = curve(edge.map((q) => [q[0], q[2]]));
  // the bow leans forwards: each height has its own place along z
  const side = (z, b) => { const y = lerp(ey(z), cy(z), b), x = lerp(ex(z), cx(z), b) - Math.sin(Math.PI * clamp(b, 0, 1)) * fn(flare)(z); return [Math.max(0, x), y, z + fn(rake)(z) * (1 - b)]; }, bottom = (z, b) => [Math.max(0, lerp(cx(z), 0, b)), lerp(cy(z), K(z), b), z];
  return { side: sheet(k, side, (p) => [0, p[1], p[2] - 0.2]), bottom: sheet(k, bottom, (p) => [p[0], p[1] + 2, p[2]]), edge: (z) => side(z, 0), chine: (z) => side(z, 1), keel: K, ey, ex, cx, cy };
}
// rows of z between two ends
export const along = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n));
// the blade of a rotor along +x from r0 to r1: chord c, twisted a little, with a bright tip
export function blade(k, r0, r1, c, m, tip, { droop = 0, y = 0, th = 0.1, twist = 0.12 } = {}) {
  const n = k.q === 0 ? (k.lite ? 5 : 9) : k.q === 1 ? 3 : 2, prof = k.q === 0 ? [[0.5, 0], [0.38, 0.62], [0.1, 1], [-0.2, 0.7], [-0.5, 0], [-0.1, -0.5], [0.36, -0.5]] : [[0.5, 0], [0, 0.9], [-0.5, 0], [0, -0.6]], row = (t) => { const x = lerp(r0, r1, t), w = c * (t < 0.06 ? 0.5 + t * 8 : 1), a = twist * (1 - t), s = Math.sin(a), q = Math.cos(a); return prof.map(([z, h]) => { const Z = z * w, H = h * w * th; return [x, y + H * q + Z * s - droop * t * t, Z * q - H * s]; }); };
  const T = tip ? 0.9 : 1; k.net(along(0, T, n).map(row), m, { close: true, flip: true }); if (tip) k.net([T, 0.995].map(row), tip, { close: true, flip: true }); const e = row(tip ? 0.995 : 1), mid = [e[0][0], y - droop, 0]; for (let i = 0; i < e.length; i++) k.tri(mid, e[(i + 1) % e.length], e[i], tip || m);
}
export const ring = (r, y, n, x = 0, z = 0) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; });
export { M, curve, lerp, clamp };
