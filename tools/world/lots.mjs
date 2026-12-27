// Heights of the roads, and everything that stands beside them: headquarters, buildings and plots.
import { terrain, waterAt, toSea, toHills, lakeAt, riverAt, hash2, noise, clamp } from '../../shared/terrain.js';
import { Bins, segDist, inRect } from './streets.mjs'; import { KINDS } from './roads.mjs';
export function resample(p, step) { const out = [p[0]]; let l = 0; const L = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1])), T = L.reduce((a, b) => a + b, 0), n = Math.max(1, Math.round(T / step)), d = T / n; let i = 0, acc = 0; for (let k = 1; k < n; k++) { const want = k * d; while (acc + L[i] < want) acc += L[i++]; const t = (want - acc) / L[i]; out.push(p[i].map((v, q) => v + (p[i + 1][q] - v) * t)); } out.push(p[p.length - 1]); return out; }
const GRADE = { highway: 0.045, avenue: 0.055, street: 0.075, lane: 0.085, road: 0.1, dirt: 0.13 };
export function heights(G) {
  const V = [], nodeV = new Map(), pairs = [], tgt = (x, z) => { let s = 0; for (const [a, b] of [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]]) s += terrain(x + a, z + b); return s / 5; }, mk = (x, z) => { let w = -99; for (const [a, b] of [[0, 0], [9, 0], [-9, 0], [0, 9], [0, -9]]) w = Math.max(w, waterAt(x + a, z + b) ?? -99); const r = riverAt(x, z), clear = r && r.w > 30 ? 5 : 2.6, v = { x, z, t: tgt(x, z), lo: w > -99 ? w + clear : -99, wet: waterAt(x, z) !== null }; v.t = Math.max(v.t, 2.2); v.y = Math.max(v.t, v.lo); V.push(v); return v; };
  for (const n of G.nodes) nodeV.set(n, mk(n.x, n.z));
  for (const e of G.edges) { e.pts = resample(e.pts, 15); e.v = e.pts.map((p, i) => (i === 0 ? nodeV.get(e.a) : i === e.pts.length - 1 ? nodeV.get(e.b) : mk(...p))); for (let i = 0; i + 1 < e.v.length; i++) { const d = Math.hypot(e.v[i].x - e.v[i + 1].x, e.v[i].z - e.v[i + 1].z), end = i === 0 || i === e.v.length - 2; pairs.push([e.v[i], e.v[i + 1], d * GRADE[e.kind] * (end && e.v.length > 3 ? 0.25 : 1)]); } }
  for (let it = 0; it < 900; it++) { if (it < 700) for (const v of V) v.y += (v.t - v.y) * 0.012; if (it % 3 === 0 && it < 780) for (const e of G.edges) for (let i = 1; i + 1 < e.v.length; i++) e.v[i].y += ((e.v[i - 1].y + e.v[i + 1].y) / 2 - e.v[i].y) * 0.5; for (const v of V) if (v.y < v.lo) v.y = v.lo; for (const [a, b, m] of it % 2 ? pairs : [...pairs].reverse()) { const d = b.y - a.y, x = Math.abs(d) - m; if (x > 0) { const s = Math.sign(d) * x, wa = a.y - s / 2 < a.lo ? 0 : 1; a.y += s * 0.5; b.y -= s * 0.5; if (a.y < a.lo) a.y = a.lo; if (b.y < b.lo) b.y = b.lo; } } }
  let worst = 0; for (const e of G.edges) { e.pts = e.v.map((v) => [v.x, v.z, v.y]); for (let i = 0; i + 1 < e.pts.length; i++) worst = Math.max(worst, Math.abs(e.pts[i + 1][2] - e.pts[i][2]) / Math.hypot(e.pts[i + 1][0] - e.pts[i][0], e.pts[i + 1][1] - e.pts[i][1])); } for (const n of G.nodes) n.y = nodeV.get(n).y; return worst;
}
const corners = (r, m = 0) => { const c = Math.cos(r.h), s = Math.sin(r.h), a = r.w / 2 + m, b = r.d / 2 + m; return [[-a, -b], [a, -b], [a, b], [-a, b]].map(([u, v]) => [r.x + u * c + v * s, r.z - u * s + v * c]); };
const apart = (A, B) => { for (const P of [A, B]) for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4], nx = b[1] - a[1], nz = a[0] - b[0]; let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity; for (const [x, z] of A) { const d = x * nx + z * nz; a0 = Math.min(a0, d); a1 = Math.max(a1, d); } for (const [x, z] of B) { const d = x * nx + z * nz; b0 = Math.min(b0, d); b1 = Math.max(b1, d); } if (a1 <= b0 || b1 <= a0) return true; } return false; };
export class Ground {
  constructor(G, air) { this.G = G; this.roads = new Bins(40); this.rects = new Bins(60); const put = (e, half) => { for (let i = 0; i + 1 < e.pts.length; i++) { const a = e.pts[i], b = e.pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 25)), s = { a, b, half, e }; for (let k = 0; k <= n; k++) this.roads.add(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, s); } }; for (const e of G.edges) put(e, e.half + KINDS[e.kind].walk); for (const e of air) put(e, e.half + 2.5); for (const n of G.nodes) if (n.e.length === 1 && !n.e[0].big) put({ pts: [[n.x, n.z], [n.x + 0.1, n.z]], half: 0 }, 13); }
  add(r) { const c = (r.c = corners(r)), R = Math.hypot(r.w, r.d) / 2; r.R = R; for (let u = r.x - R; u <= r.x + R + 59; u += 60) for (let v = r.z - R; v <= r.z + R + 59; v += 60) this.rects.add(Math.min(u, r.x + R), Math.min(v, r.z + R), r); }
  // is there room for this rectangle? gap: distance to the next one
  fits(r, gap = 1.2, { dry = 7, level = 8 } = {}) {
    const c = corners(r, -0.05), g = corners(r, gap), R = Math.hypot(r.w, r.d) / 2, seen = new Set();
    for (const q of this.rects.near(r.x, r.z, R + 60)) { if (seen.has(q)) continue; seen.add(q); if (Math.hypot(q.x - r.x, q.z - r.z) < q.R + R + gap && !apart(g, q.c)) return false; }
    seen.clear(); const cs = Math.cos(r.h), sn = Math.sin(r.h); for (const s of this.roads.near(r.x, r.z, R + 32)) { if (seen.has(s)) continue; seen.add(s); // the street as a box, against the plot grown by its width
      const loc = ([x, z]) => { const dx = x - r.x, dz = z - r.z; return [dx * cs - dz * sn, dx * sn + dz * cs]; }, [ax, az] = loc(s.a), [bx, bz] = loc(s.b); let best = Infinity; for (let k = 0; k <= 8; k++) { const u = ax + ((bx - ax) * k) / 8, v = az + ((bz - az) * k) / 8; best = Math.min(best, Math.hypot(Math.max(0, Math.abs(u) - r.w / 2), Math.max(0, Math.abs(v) - r.d / 2))); } if (best < s.half - 0.02) return false; }
    let lo = Infinity, hi = -Infinity; for (const [x, z] of [...c, [r.x, r.z], [(c[0][0] + c[1][0]) / 2, (c[0][1] + c[1][1]) / 2], [(c[2][0] + c[3][0]) / 2, (c[2][1] + c[3][1]) / 2]]) { if (toSea(x, z) < 34 || lakeAt(x, z) < dry + 6) return false; const w = riverAt(x, z); if (w && w.d < dry) return false; const y = terrain(x, z); lo = Math.min(lo, y); hi = Math.max(hi, y); } return hi - lo < level;
  }
}
// goes along both sides of a street and calls fn(place) every step metres; fn answers how far to jump
export function frontage(e, trim, fn) {
  const L = [0]; for (let i = 0; i + 1 < e.pts.length; i++) L.push(L[i] + Math.hypot(e.pts[i + 1][0] - e.pts[i][0], e.pts[i + 1][1] - e.pts[i][1])); const T = L[L.length - 1], at = (s) => { let i = 0; while (i < L.length - 2 && L[i + 1] < s) i++; const t = clamp((s - L[i]) / (L[i + 1] - L[i] || 1), 0, 1), a = e.pts[i], b = e.pts[i + 1], l = L[i + 1] - L[i] || 1; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, (b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  for (const side of [1, -1]) { let s = trim; while (s < T - trim) s += fn({ at, s, T, side, edge: e }) || 2; }
}
// a rectangle w x d with its front along the street at distance s. Its front looks at the street
export function facing({ at, s, side, edge }, w, d, set = 0.35) {
  const [x, z, y] = at(s), p = at(s - w * 0.42), q = at(s + w * 0.42), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, dx = (q[0] - p[0]) / l, dz = (q[1] - p[1]) / l, nx = -dz * side, nz = dx * side; // n points away from the street
  let bow = 0; for (const f of [-0.5, -0.25, 0, 0.25, 0.5]) { const [a, b] = at(s + w * f); bow = Math.max(bow, (a - x) * nx + (b - z) * nz); } const off = edge.half + KINDS[edge.kind].walk + set + bow + d / 2;
  return { x: x + nx * off, z: z + nz * off, w, d, h: Math.atan2(-nx, -nz), y, s, side, edge };
}
