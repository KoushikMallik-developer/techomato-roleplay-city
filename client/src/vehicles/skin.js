// A soft body along a line: tanks, seats, tails and noses of two-wheelers, later hulls and cabins. Its skin is cut into panels like that of a car.
import { M, Mesh, clamp, lerp } from './mesh.js';
import { Shell } from './shell.js';

// a soft line through all rows of numbers
const spline = (s) => (t) => { const n = s.length - 1, x = clamp(t, 0, 1) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i, a = s[Math.max(0, i - 1)], b = s[i], c = s[i + 1], d = s[Math.min(n, i + 2)]; return b.map((_, e) => { const p = (c[e] - a[e]) / 2, q = (d[e] - b[e]) / 2, w = c[e] - b[e]; const m = p * w <= 0 ? 0 : Math.sign(p) * Math.min(Math.abs(p), 3 * Math.abs(w)), k = q * w <= 0 ? 0 : Math.sign(q) * Math.min(Math.abs(q), 3 * Math.abs(w)); return b[e] + f * (m + f * (3 * w - 2 * m - k + f * (m + k - 2 * w))); }); };
const pw = (c, n) => Math.sign(c) * Math.abs(c) ** (2 / n);
// secs: [z, y of the middle, half width, half height, how square (2 = oval), how much narrower below (0..1)], from one end to the other, at least the ends small and round.
// The half with +x is described. u: 0 on top .. 0.5 at the side .. 1 below. v: 0 at the first section .. 1 at the last
export function skin(k, secs, { nu = 8, nv = 3, x0 = 0 } = {}) {
  const [a0, a9] = [secs[0], secs[secs.length - 1]]; secs = [[a0[0], a0[1], 0.0008, 0.0008, 2], ...secs, [a9[0], a9[1], 0.0008, 0.0008, 2]]; let K = k;
  const at = spline(secs.map(([z, y, w, h, e = 2.5, t = 0]) => [z, y, w, h, e, t])), n = secs.length - 1, q = k.q, lite = k.lite, NU = q === 0 && !lite ? nu : q === 2 ? 3 : 4, NV = n * (q === 0 && !lite ? nv : q === 2 ? 1 : 2);
  const P = (u, v) => { const [z, y, w, h, e, t] = at(v), a = Math.PI * (0.5 - u), s = pw(Math.sin(a), e), c = pw(Math.cos(a), e); return [x0 + c * w * (1 - t * clamp(-s, 0, 1)), y + s * h, z]; };
  // no more lines than the size of the thing calls for
  const sh = new Shell(P, { us: Array.from({ length: NU - 1 }, (_, i) => (i + 1) / NU), vs: Array.from({ length: NV - 1 }, (_, i) => (i + 1) / NV), ends: [0, 1] }); if (sh.normal(0.5, 0.5)[0] < 0) sh.out = -1;
  const down = secs[0][0] > secs[n][0], V = (z) => { let a = 0, b = 1; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (at(m)[0] > z === down) a = m; else b = m; } return (a + b) / 2; };
  // a place on the side, given by z and y; or by z and the width, on top (or below)
  const S = (z, y) => { const v = V(z), [, c, , h, e] = at(v), s = clamp((y - c) / Math.max(h, 1e-4), -1, 1); return [0.5 - Math.asin(Math.sign(s) * Math.abs(s) ** (e / 2)) / Math.PI, v]; }, U = (z, x, below = false) => { const v = V(z), [, , w, , e] = at(v), c = clamp((x - x0) / Math.max(w, 1e-4), 0, 1), a = Math.acos(c ** (e / 2)); return [below ? 0.5 + a / Math.PI : 0.5 - a / Math.PI, v]; };
  const step = q === 0 && !lite ? 0.045 : 0.12, side = (l) => sh.dense(l, step, ([z, y]) => S(z, y)), over = (l) => sh.dense(l, step, ([z, x]) => U(z, x)), both = (f) => K.both(() => f());
  const rows = Array.from({ length: Math.max(2, NV) + 1 }, (_, i) => i / Math.max(2, NV));
  return { sh, S, U,
    // what lies in it gets a real hole: lamps and grilles. fn draws everything, on the mesh it is given
    draw(fn) { if (q === 0) { K = new Mesh(0); K.lite = lite; sh.openings(() => fn(K)); K = k; } sh.count(() => fn(k)); },
    V, at, side, over, P,
    // everything, or the ring between two places along it (v), or between two lines u0(v), u1(v)
    all(m, { v0 = 0, v1 = 1, u0 = 0, u1 = 1, ...o } = {}) { const f = (u) => (typeof u === 'function' ? u : () => u), a = f(u0), b = f(u1), L = [v0, ...rows.filter((v) => v > v0 + 0.004 && v < v1 - 0.004), v1]; const curved = typeof u0 === 'function' || typeof u1 === 'function', l = curved ? L : [v0, v1]; both(() => sh.panel(K, [...l.map((v) => [a(v), v]), ...[...l].reverse().map((v) => [b(v), v])], m, { gap: 0, fold: 0, ...o })); },
    piece(poly, m, o = {}) { both(() => sh.panel(K, poly, m, { gap: 0, fold: 0, ...o })); } };
}
// a curved plate with two faces and an edge, on both sides. f(u, v) gives a place, th its thickness inwards. u 0 may lie in the middle
export function plate3(k, f, m, { th = 0.012, inner = M.black, nu = 10, nv = 10, mid = true, out = 1, both = true } = {}) {
  const q = k.q, NU = q === 0 && !k.lite ? nu : 4, NV = q === 0 && !k.lite ? nv : 4, grid = (n) => Array.from({ length: n - 1 }, (_, i) => (i + 1) / n), sh = new Shell(f, { us: grid(NU), vs: grid(NV), ends: mid ? [0] : [], out }), g = (o, i, j) => { const u = i / NU, v = j / NV, p = sh.point(clamp(u, 0, 1), v, 0); if (!o) return p; const n = sh.normal(u, v); return [mid && !i ? 0 : p[0] - n[0] * o, p[1] - n[1] * o, p[2] - n[2] * o]; };
  const draw = () => { const O = Array.from({ length: NU + 1 }, (_, i) => Array.from({ length: NV + 1 }, (_, j) => g(0, i, j))), a = sh.normal(0.5, 0.5), p = O[1][1], c1 = [0, 1, 2].map((d) => O[2][1][d] - p[d]), c2 = [0, 1, 2].map((d) => O[1][2][d] - p[d]), n = (c1[1] * c2[2] - c1[2] * c2[1]) * a[0] + (c1[2] * c2[0] - c1[0] * c2[2]) * a[1] + (c1[0] * c2[1] - c1[1] * c2[0]) * a[2], fl = n < 0; k.net(O, m, { flip: fl }); if (q === 2) return; const I = O.map((r, i) => r.map((_, j) => g(th, i, j))); k.net(I, inner, { flip: !fl });
    const strip = (A, B, t) => k.net([A, B], m, { flip: t }); strip(O[NU], I[NU], fl); strip(O.map((r) => r[0]), I.map((r) => r[0]), fl); strip(O.map((r) => r[NV]), I.map((r) => r[NV]), !fl); if (!mid) strip(O[0], I[0], !fl); };
  if (both) k.both(draw); else draw(); return sh;
}
export { lerp };
