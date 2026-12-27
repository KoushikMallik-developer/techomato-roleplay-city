// The skin of a body: one smooth surface P(u, v), cut into panels with real gaps between them, holes for glass and lamps, and round edges that turn inwards.
import { cut, M, clamp } from './mesh.js';

const E = 1e-3;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = (a) => Math.hypot(a[0], a[1], a[2]);
const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const inside = (p, t) => turn(t[0], t[1], p) > 1e-9 && turn(t[1], t[2], p) > 1e-9 && turn(t[2], t[0], p) > 1e-9;
// what is left of a small flat piece when a triangle is taken out of it
function minus(p, t) {
  for (let e = 0; e < 3; e++) { let out = true; for (const q of p) if (turn(t[e], t[(e + 1) % 3], q) > 1e-9) { out = false; break; } if (out) return [p]; }
  const o = []; let r = p; for (let e = 0; e < 3 && r.length > 2; e++) { const a = t[e], b = t[(e + 1) % 3], I = [], O = []; for (let i = 0; i < r.length; i++) { const q = r[i], s = r[(i + 1) % r.length], x = turn(a, b, q), y = turn(a, b, s); if (x >= -1e-9) I.push(q); if (x <= 1e-9) O.push(q); if ((x > 1e-9 && y < -1e-9) || (x < -1e-9 && y > 1e-9)) { const k = x / (x - y), m = [q[0] + (s[0] - q[0]) * k, q[1] + (s[1] - q[1]) * k]; I.push(m); O.push(m); } } if (O.length > 2) o.push(O); r = I; }
  return r.length > 2 ? o : [p];
}
export class Shell {
  // P: the surface. us, vs: lines along which it is bent, so that triangles follow the curve. ends: values of u where two mirrored halves meet, no gap there
  constructor(P, { us, vs, ends = [], out = 1 }) { Object.assign(this, { P, us, vs, ends, out }); }
  normal(u, v) {
    const e = E, a = this.P(u + e, v), b = this.P(u - e, v), c = this.P(u, v + e), d = this.P(u, v - e), p = sub(a, b), q = sub(c, d), n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], l = len(n) || 1; for (const s of this.ends) if (Math.abs(u - s) < 1e-6) { n[0] = 0; const k = Math.hypot(n[1], n[2]) || 1; return [0, (n[1] / k) * this.out, (n[2] / k) * this.out]; } return n.map((x) => (x / l) * this.out);
  }
  point(u, v, off = 0) { const p = this.P(u, v); if (!off) return p; const n = this.normal(u, v); return [p[0] + n[0] * off, p[1] + n[1] * off, p[2] + n[2] * off]; }
  // the outline moved inwards by g metres (outwards when g < 0)
  inset(poly, g) {
    if (!g) return poly; const n = poly.length, S = poly.map(([u, v]) => { const e = 0.004, a = len(sub(this.P(u + e, v), this.P(u - e, v))) / (2 * e), w = Math.min(v, 0.99), b = len(sub(this.P(u, w + e), this.P(u, w - e))) / (2 * e); return [Math.max(a, 0.02), Math.max(b, 0.02)]; }); let area = 0; for (let i = 0; i < n; i++) { const p = poly[i], q = poly[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; } const s = Math.sign(area) || 1;
    return poly.map(([u, v], i) => {
      const [a, b] = S[i], end = this.ends.some((x) => Math.abs(u - x) < 1e-6); let p = poly[(i + n - 1) % n], q = poly[(i + 1) % n]; const e1 = [(u - p[0]) * a, (v - p[1]) * b], e2 = [(q[0] - u) * a, (q[1] - v) * b], l1 = Math.hypot(...e1) || 1, l2 = Math.hypot(...e2) || 1; let n1 = [(-e1[1] / l1) * s, (e1[0] / l1) * s], n2 = [(-e2[1] / l2) * s, (e2[0] / l2) * s];
      if (end) { const f = this.ends.some((x) => Math.abs(p[0] - x) < 1e-6 && Math.abs(u - x) < 1e-6), h = this.ends.some((x) => Math.abs(q[0] - x) < 1e-6 && Math.abs(u - x) < 1e-6); if (f && h) return [u, v]; const m = f ? n2 : n1; return [u, v + ((Math.sign(m[1]) || 0) * g) / b]; }
      const m = [n1[0] + n2[0], n1[1] + n2[1]], k = Math.max(0.5, (m[0] * m[0] + m[1] * m[1]) / 2), w = [(m[0] / k) * g, (m[1] / k) * g]; return [u + w[0] / a, v + w[1] / b];
    });
  }
  // more points on long straight sides, so that they lie on the curved skin. rule: turns [x, y] of the drawing into [u, v]
  dense(poly, step = 0.12, map = (p) => p) { const o = []; poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / step)); for (let k = 0; k < n; k++) o.push(map([p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n])); }); return o; }
  // the same for a line that is not closed
  path(line, step = 0.12, map = (p) => p) { const o = this.dense(line, step, map), a = line[line.length - 1], p = line[0], n = Math.max(1, Math.ceil(Math.hypot(p[0] - a[0], p[1] - a[1]) / step)); return o.slice(0, o.length - n + 1); }
  // poly and holes in [u, v]. gap: half the width of the seam. fold: depth of the edge that turns in, 0 = none. off: lies this much above the skin. back: also seen from inside
  panel(k, poly, m, { holes = [], gap = 0.004, fold = 0.022, off = 0, side = M.dark, back = null, uv = null, inward = false, inner = null } = {}) {
    if (k.zone) { const c = poly.reduce((a, p) => { const q = this.P(...p); return [a[0] + q[0] / poly.length, a[1] + q[1] / poly.length, a[2] + q[2] / poly.length]; }, [0, 0, 0]), o = arguments; return void k.as(k.zone(...k.spot(c)), () => this.panel(...o)); }
    if (inward) { this.out *= -1; const sm = this.smooth; this.panel(k, poly, inner, { gap: 0, fold: 0, off: -off, back: null, uv, holes }); this.out *= -1; this.smooth = sm; return; }
    const my = this.counting ? this.seq++ : -1, once = (l) => l.filter((p, i) => { const o = l[(i + l.length - 1) % l.length]; return Math.abs(p[0] - o[0]) > 1e-5 || Math.abs(p[1] - o[1]) > 1e-5; }); poly = once(poly); holes = holes.map(once);
    if (k.q > 0) { gap = Math.min(gap, 0); fold = k.q === 1 && fold > 0.04 ? fold : 0; if (k.q === 2) back = null; } if (k.lite && gap > 0) fold = 0; const out = gap ? this.inset(poly, gap) : poly, hs = holes.map((h) => (gap ? this.inset(h, -gap * 0.4) : h)), pts = out.concat(...hs), fine = k.q === 0 && !k.lite && gap > 0 && fold > 0 && this.bevel !== 0, B = this.bevel ?? 0.0055, inO = fine ? this.inset(poly, gap + B) : out, inH = fine ? holes.map((h) => this.inset(h, -gap * 0.4 - B)) : hs, core = inO.concat(...inH), tr = cut(inO, inH), L = k.layer(m), at = new Map();
    const id = (p) => { const key = `${Math.round(p[0] * 2e4)},${Math.round(p[1] * 2e4)}`; let i = at.get(key); if (i === undefined) { i = k.v(L, p.P || this.point(p[0], p[1], off), p.N || this.normal(p[0], p[1]), m, uv?.(p)); at.set(key, i); } return i; };
    const small = (P, axis, lines) => { let parts = [P]; for (const c of lines) { const next = []; for (const q of parts) { let lo = Infinity, hi = -Infinity; for (const p of q) { lo = Math.min(lo, p[axis]); hi = Math.max(hi, p[axis]); } if (hi <= c + 1e-6 || lo >= c - 1e-6) { next.push(q); continue; } const A = [], B = []; for (let i = 0; i < q.length; i++) { const p = q[i], r = q[(i + 1) % q.length], a = p[axis] - c, b = r[axis] - c; if (a <= 0) A.push(p); if (a >= 0) B.push(p); if ((a < 0 && b > 0) || (a > 0 && b < 0)) { const t = a / (a - b), s = [p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t]; s[axis] = c; A.push(s); B.push(s); } } if (A.length > 2) next.push(A); if (B.length > 2) next.push(B); } parts = next; } return parts; };
    const box = (l) => l.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [9, 9, -9, -9]), pb = box(core), open = k.q === 0 && this.cuts ? this.cuts.filter((c) => c.seq > my && c.b[0] < pb[2] && c.b[2] > pb[0] && c.b[1] < pb[3] && c.b[3] > pb[1]).flatMap((c) => c.tris) : [];
    const bk = back && k.layer(back), bat = new Map(), bid = (p) => { const key = `${Math.round(p[0] * 2e4)},${Math.round(p[1] * 2e4)}`; let i = bat.get(key); if (i === undefined) { i = k.v(bk, this.point(p[0], p[1], off - Math.max(fold, 0.012)), this.normal(p[0], p[1]).map((x) => -x), back); bat.set(key, i); } return i; };
    for (let i = 0; i < tr.length; i += 3) { const T = [core[tr[i]], core[tr[i + 1]], core[tr[i + 2]]]; for (const a of small(T, 0, this.us)) for (const q0 of small(a, 1, typeof this.vs === 'function' ? this.vs((Math.min(...a.map((p) => p[0])) + Math.max(...a.map((p) => p[0]))) / 2) : this.vs)) for (const q of open.length ? this.around(q0, open, off) : [q0]) for (let j = 1; j < q.length - 1; j++) { const [a, b, c] = [q[0], q[j], q[j + 1]], ar = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(ar) < 1e-10) continue; const f = ar > 0 === this.out > 0; if (f) k.t(L, id(a), id(b), id(c)); else k.t(L, id(a), id(c), id(b)); if (bk) { if (f) k.t(bk, bid(a), bid(c), bid(b)); else k.t(bk, bid(a), bid(b), bid(c)); } } }
    // a small round edge catches the light all along the seams
    if (fine) for (const [a, b] of [[inO, out], ...inH.map((h, i) => [h, hs[i]])]) { const n = a.length, V = a.map((p, i) => { const o = b[i], P0 = this.point(p[0], p[1], off), P1 = this.point(o[0], o[1], off), N = this.normal(p[0], p[1]), d = sub(P1, P0), l = len(d) || 1, e = [N[0] + (d[0] / l) * 1.1, N[1] + (d[1] / l) * 1.1, N[2] + (d[2] / l) * 1.1], w = len(e), lo = B * 0.55; return { q: P0, r: [P1[0] - N[0] * lo, P1[1] - N[1] * lo, P1[2] - N[2] * lo], n: N, e: e.map((x) => x / w) }; }); for (let i = 0; i < n; i++) { const j = (i + 1) % n, p = a[i], q = a[j]; if (this.ends.some((x) => Math.abs(p[0] - x) < 1e-6 && Math.abs(q[0] - x) < 1e-6)) continue; if (open.length && open.some((t) => inside(b[i], t) || inside(b[j], t))) continue; const A = k.v(L, V[i].q, V[i].n, m, uv?.(p)), C = k.v(L, V[j].q, V[j].n, m, uv?.(q)), D = k.v(L, V[j].r, V[j].e, m, uv?.(q)), F = k.v(L, V[i].r, V[i].e, m, uv?.(p)), c1 = sub(V[j].q, V[i].q), c2 = sub(V[i].r, V[i].q), f = (c1[1] * c2[2] - c1[2] * c2[1]) * V[i].n[0] + (c1[2] * c2[0] - c1[0] * c2[2]) * V[i].n[1] + (c1[0] * c2[1] - c1[1] * c2[0]) * V[i].n[2]; if (f > 0) { k.t(L, A, C, D); k.t(L, A, D, F); } else { k.t(L, A, D, C); k.t(L, A, F, D); } } }
    const top = fine ? off - B * 0.55 : off; if (fold > 0) for (const [l, hole] of [[out, false], ...hs.map((h) => [h, true])]) this.edge(k, l, hole, top, off - fold, side);
  }
  // an opening for a lamp or a grille: everything drawn before it gets a real hole there
  opening(poly) { if (this.found) this.found.push({ poly, seq: this.seq }); }
  // look: draws everything once without keeping it, only to learn where the openings are
  openings(look) { this.found = []; this.counting = true; this.seq = 0; look(); this.counting = false; const l = this.found; this.found = null; this.cuts = l.map(({ poly, seq }) => { const t = cut(poly), tris = []; for (let i = 0; i < t.length; i += 3) { const q = [poly[t[i]], poly[t[i + 1]], poly[t[i + 2]]], a = turn(...q); if (Math.abs(a) > 1e-9) tris.push(a > 0 ? q : q.reverse()); } return { seq, tris, b: poly.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [9, 9, -9, -9]) }; }); }
  count(draw) { this.counting = true; this.seq = 0; draw(); this.counting = false; }
  // the pieces of q beside the openings. New corners stay on the flat triangles they came from, so no hairline shows between neighbours
  around(q, open, off) {
    const o = []; for (let j = 1; j < q.length - 1; j++) {
      const t = [q[0], q[j], q[j + 1]], A = turn(...t); if (Math.abs(A) < 1e-12) continue; const ps = open.reduce((l, c) => l.flatMap((p) => minus(p, c)), [t]); if (ps.length === 1 && ps[0] === t) { o.push(t); continue; } const P = t.map((p) => this.point(p[0], p[1], off)), N = t.map((p) => this.normal(p[0], p[1]));
      for (const p of ps) o.push(p.map((v) => { if (t.includes(v)) return v; const w = [turn(v, t[1], t[2]) / A, turn(t[0], v, t[2]) / A, turn(t[0], t[1], v) / A], r = [v[0], v[1]], mix = (a) => [0, 1, 2].map((i) => a[0][i] * w[0] + a[1][i] * w[1] + a[2][i] * w[2]); r.P = mix(P); r.N = mix(N); return r; }));
    } return o;
  }
  edge(k, loop, hole, o0, o1, m) {
    let area = 0; const n = loop.length; for (let i = 0; i < n; i++) { const p = loop[i], q = loop[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; } const s = area > 0 === this.out > 0;
    for (let i = 0; i < n; i++) { const p = loop[i], q = loop[(i + 1) % n]; if (this.ends.some((x) => Math.abs(p[0] - x) < 1e-6 && Math.abs(q[0] - x) < 1e-6)) continue; const a = this.point(...p, o0), b = this.point(...q, o0), c = this.point(...q, o1), d = this.point(...p, o1); if (s !== hole) k.quad(a, d, c, b, m); else k.quad(b, c, d, a, m); }
  }
}
export const lines = (a, b, step) => { const n = Math.max(1, Math.round(Math.abs(b - a) / step)); return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n); };
// part of a circle as points: angles in radians, 0 = +x, turning towards +y
export const arc = (x, y, r, a0, a1, n = 14, ry = r) => Array.from({ length: n + 1 }, (_, i) => { const t = a0 + ((a1 - a0) * i) / n; return [x + r * Math.cos(t), y + ry * Math.sin(t)]; });
// an outline with round corners
export function round(poly, r, n = 4) {
  const N = poly.length, R = Array.isArray(r) ? r : poly.map(() => r), o = []; poly.forEach((p, i) => { const a = poly[(i + N - 1) % N], b = poly[(i + 1) % N], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), k = Math.min(R[i], la * 0.45, lb * 0.45); if (k < 1e-4) { o.push(p); return; } const s = [p[0] + ((a[0] - p[0]) / la) * k, p[1] + ((a[1] - p[1]) / la) * k], e = [p[0] + ((b[0] - p[0]) / lb) * k, p[1] + ((b[1] - p[1]) / lb) * k]; for (let j = 0; j <= n; j++) { const t = j / n, u = 1 - t; o.push([u * u * s[0] + 2 * u * t * p[0] + t * t * e[0], u * u * s[1] + 2 * u * t * p[1] + t * t * e[1]]); } }); return o;
}
export { clamp };
