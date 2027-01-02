// The land before anybody built on it: coast, mountains, hills, rivers and the lake. Heights in metres, the sea is 0.
// Only + - * / and square roots, so every browser and the server get the same numbers to the last digit.
export const hash2 = (a, b, s = 0) => {
  let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(s, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export const BOUNDS = { x0: -4300, x1: 4300, z0: -4200, z1: 3900 };
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
export function noise(x, z, s) { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, p = u * u * u * (u * (u * 6 - 15) + 10), q = v * v * v * (v * (v * 6 - 15) + 10); return mix(mix(hash2(i, j, s), hash2(i + 1, j, s), p), mix(hash2(i, j + 1, s), hash2(i + 1, j + 1, s), p), q) * 2 - 1; }
export const fbm = (x, z, s, n = 4) => { let a = 0, k = 0.5, f = 1; for (let i = 0; i < n; i++) { a += noise(x * f, z * f, s + i) * k; f *= 2.03; k *= 0.5; } return a; };

// a smooth line through points [x, z, ...more], one new point about every step metres
export function smooth(pts, step = 32, loop = false) {
  const n = pts.length, out = [], at = (i) => (loop ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)]);
  for (let i = 0; i < (loop ? n : n - 1); i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), l = Math.sqrt((c[0] - b[0]) ** 2 + (c[1] - b[1]) ** 2), m = Math.max(1, Math.round(l / step)); for (let k = 0; k < m; k++) { const t = k / m, t2 = t * t, t3 = t2 * t; out.push(b.map((_, q) => (q < 2 ? 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3) : mix(b[q], c[q], t)))); } }
  if (!loop) out.push([...pts[n - 1]]); return out;
}
// the nearest place on a line, found through a grid so that long lines stay quick
export class Line {
  constructor(points, reach, cell = 160) { this.p = points; this.reach = reach; this.cell = cell; this.grid = new Map(); for (let i = 0; i + 1 < points.length; i++) { const [a, b] = [points[i], points[i + 1]], g = (v, s) => Math.floor((v + s * reach) / cell); for (let u = g(Math.min(a[0], b[0]), -1); u <= g(Math.max(a[0], b[0]), 1); u++) for (let v = g(Math.min(a[1], b[1]), -1); v <= g(Math.max(a[1], b[1]), 1); v++) { const k = u * 4096 + v; (this.grid.get(k) || this.grid.set(k, []).get(k)).push(i); } } }
  // { d: distance, i, t: where, side: > 0 on the right hand of the line }, or null when it is further away than reach
  near(x, z, o = {}) { const l = this.grid.get(Math.floor(x / this.cell) * 4096 + Math.floor(z / this.cell)); if (!l) return null; let best = Infinity; for (const i of l) { const a = this.p[i], b = this.p[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], q = dx * dx + dz * dz || 1, t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / q, 0, 1), ex = x - a[0] - dx * t, ez = z - a[1] - dz * t, d = ex * ex + ez * ez; if (d < best) { best = d; o.i = i; o.t = t; o.side = dx * (z - a[1]) - dz * (x - a[0]); } } o.d = Math.sqrt(best); return o.d <= this.reach ? o : null; }
  val(o, q) { const a = this.p[o.i][q], b = this.p[o.i + 1][q]; return a + (b - a) * o.t; }
}

/* ---------- the drawing: [x, z] ---------- */
// the coast from the south-west to the north-east, the sea on its right hand
export const COAST = smooth([[-4700, 3250], [-3700, 3330], [-3000, 3340], [-2350, 3390], [-1750, 3480], [-1500, 3300], [-1180, 3120], [-700, 2960], [-200, 3020], [250, 3080], [560, 2900], [760, 2780], [1010, 2800], [1300, 3000], [1700, 3060], [2050, 2860], [2350, 2450], [2750, 2200], [2950, 1850], [2780, 1480], [2650, 1180], [2900, 900], [3300, 760], [3520, 420], [3450, 0], [3150, -320], [3050, -700], [3250, -1150], [3560, -1600], [3520, -2150], [3700, -2700], [3950, -3200], [4700, -3600]], 40);
// where the mountains begin, from the south-west to the north-east, the mountains on its left hand
export const FOOT = smooth([[-4700, 2300], [-3650, 2150], [-3150, 1650], [-2980, 1250], [-2900, 700], [-3050, 0], [-2850, -700], [-2600, -1300], [-2250, -1900], [-1600, -2350], [-900, -2500], [-200, -2450], [500, -2600], [1200, -2750], [1900, -2600], [2600, -2800], [3200, -3100], [4700, -3400]], 60);
// [x, z, water level, width]
export const RIVERS = {
  main: { name: 'Sona River', p: smooth([[-1500, -4400, 96, 12], [-1350, -3500, 62, 18], [-1500, -2900, 42, 22], [-1250, -2350, 31, 28], [-1380, -1750, 25, 32], [-1000, -1250, 20, 38], [-500, -1050, 16.5, 42], [-330, -550, 13.5, 44], [60, -180, 11, 46], [560, 20, 8.5, 50], [760, 520, 6.5, 54], [620, 1050, 4.6, 58], [860, 1550, 3, 62], [1120, 1980, 1.6, 68], [960, 2450, 0.5, 80], [890, 2800, 0, 110], [900, 3100, -0.2, 170]], 36) },
  east: { name: 'Mor Creek', p: smooth([[2100, -3800, 82, 6], [1950, -2900, 40, 9], [2150, -2300, 28, 11], [1800, -1750, 23, 13], [1500, -1200, 19, 15], [1250, -650, 14, 17], [860, -250, 10.5, 20], [560, 20, 8.5, 26]], 32) },
  inflow: { name: 'Lake Stream', p: smooth([[-3600, -300, 95, 5], [-3150, -50, 48, 6], [-2800, 150, 30, 8], [-2300, 260, 20.5, 10], [-2050, 400, 17, 14]], 32) },
  outflow: { name: 'Neem Creek', p: smooth([[-1650, 660, 17, 14], [-1470, 1150, 13, 15], [-1250, 1650, 8.5, 17], [-1330, 2200, 4, 21], [-1150, 2700, 1.2, 28], [-1110, 3130, 0, 44], [-1100, 3300, -0.2, 70]], 32) },
};
export const LAKE = { name: 'Moti Lake', x: -1760, z: 460, rx: 430, rz: 290, y: 17 };
// round hills: [x, z, radius, height]
export const HILLS = [[1950, -780, 640, 64], [-880, 1760, 480, 38], [2160, 760, 420, 30], [300, -1720, 560, 40], [-2130, 1560, 480, 34], [1560, 2060, 360, 24], [-1900, -1250, 460, 32], [2750, -2000, 520, 36]];
// valleys through the mountains, for the highway and the roads: [x, z, height, width]
export const PASSES = [smooth([[-4700, 640, 74, 90], [-4100, 760, 66, 90], [-3600, 900, 52, 110], [-3050, 1010, 36, 150], [-2700, 1090, 26, 200]], 60)].map((p) => new Line(p, 420));
const coast = new Line(COAST, 900, 240), foot = new Line(FOOT, 4200, 600), rivers = Object.values(RIVERS).map((r) => new Line(r.p, 1000)), A = {}, B = {}, C = {};

// distance to the sea, negative in the water, at most 900
const LAND = [...COAST, [4700, -4700], [-4700, -4700]];
const isLand = (x, z) => { let on = false; for (let i = 0, j = LAND.length - 1; i < LAND.length; j = i++) { const a = LAND[i], b = LAND[j]; if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) on = !on; } return on; };
export function toSea(x, z) { const o = coast.near(x, z, A); if (o) return o.side > 0 ? -o.d : o.d; return isLand(x, z) ? 900 : -900; }
// distance into the mountains, negative in the lowland
export function toHills(x, z) { const o = foot.near(x, z, B); return o ? (o.side < 0 ? o.d : -o.d) : -4200; }
export function lakeAt(x, z) { const u = (x - LAKE.x) / LAKE.rx, v = (z - LAKE.z) / LAKE.rz, r = Math.sqrt(u * u + v * v), n = 1 + 0.17 * noise(x / 210 + 7, z / 210, 31) + 0.05 * noise(x / 60, z / 60, 32); return (r / n - 1) * (LAKE.rx + LAKE.rz) * 0.5; } // metres outside its shore
/* The harbour: where its ground is (the street on its +z), and the water dug out behind the quay wall, deep enough for a yacht. Metres from the middle of that ground */
export const BASIN = { x: 1705, z: 3019.7, y: 4.1, h: 3.29, x0: -64, x1: 57, z0: -124, z1: -19, quay: -26, deep: -3.7 };
const bc = -0.9890078269824328, bs = -0.14786317380431852; // cosine and sine of h, written out so that every browser has the same
// 0 outside, 1 in the deep part; the quay side falls at once, the others over ten metres
export function inBasin(x, z) { const a = x - BASIN.x, b = z - BASIN.z; if (a * a + b * b > 22500) return 0; const u = a * bc - b * bs, v = a * bs + b * bc; if (v > BASIN.z1) return 0; const e = Math.min(u - BASIN.x0, BASIN.x1 - u, v - BASIN.z0); return e <= 0 ? 0 : ease(0, 10, e); }
// the river nearest to a place: { d: metres outside its water, y: level, w: width }
export function riverAt(x, z) { let best = null; for (const r of rivers) { const o = r.near(x, z, C); if (!o) continue; const w = r.val(o, 3), d = o.d - w / 2; if (!best || d < best.d) best = { d, y: Math.max(0, r.val(o, 2)), w }; } return best; }
export function waterAt(x, z) { if (toSea(x, z) < 0 || inBasin(x, z) > 0) return 0; const l = lakeAt(x, z); if (l < 0) return LAKE.y; const r = riverAt(x, z); return r && r.d < 0 ? r.y : null; }

// 0 in the valleys, 1 on the highest crests
function crest(x, z) { let s = 0, w = 1, a = 0.58, X = x / 1050, Z = z / 1050; for (let o = 0; o < 5; o++) { let n = 1 - Math.abs(slopeNoise(X, Z, 71 + o)) * 1.75; n = n > 0 ? n * n : 0; s += n * w * a; w = Math.min(1, n * 1.9); a *= 0.43; const u = X * 1.62 - Z * 1.18; Z = X * 1.18 + Z * 1.62 + 5.3; X = u; } return Math.min(1.05, s); }
// noise without a visible grid: every corner has a direction instead of a height. About -0.7 to 0.7, stretched to -1 to 1
const DIRS = Array.from({ length: 16 }, (_, i) => [Math.cos(i * 0.3926991), Math.sin(i * 0.3926991)]);
function slopeNoise(x, z, k) { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, g = (a, b) => { const d = DIRS[(hash2(i + a, j + b, k) * 16) & 15]; return d[0] * (u - a) + d[1] * (v - b); }, f = u * u * u * (u * (u * 6 - 15) + 10), q = v * v * v * (v * (v * 6 - 15) + 10); return 1.4 * mix(mix(g(0, 0), g(1, 0), f), mix(g(0, 1), g(1, 1), f), q); }
export function terrain(x, z) {
  const s = toSea(x, z), m = toHills(x, z), low = -m;
  let y = 4 + 8 * ease(0, 900, s) + 4.5 * ease(1500, 0, low) + 14 * ease(500, 0, low) + fbm(x / 620, z / 620, 11) * 5 * ease(40, 400, s);
  const wx = x + noise(x / 260, z / 260, 41) * 130, wz = z + noise(x / 260, z / 260, 43) * 130;
  for (const [hx, hz, r, h] of HILLS) { const q = ((wx - hx) ** 2 + (wz - hz) ** 2) / (r * r); if (q < 1) y += h * (1 - q) * (1 - q) * (1 + 0.22 * fbm(x / 170, z / 170, 17, 3)); }
  // mountains: sharp ridges that branch, with valleys between them
  if (m > 0) { const X = x + fbm(x / 700, z / 700, 61, 2) * 190, Z = z + fbm(x / 700, z / 700, 63, 2) * 190, e = ease(0, 1500, m), a = crest(X, Z); y += 40 * ease(0, 420, m) * (0.5 + 0.7 * a) + 520 * e * (0.06 + 0.94 * a) + 34 * (a - 0.35) * ease(40, 500, m); }
  for (const p of PASSES) { const o = p.near(x, z, C); if (o) { const w = p.val(o, 3); y = mix(p.val(o, 2), y, ease(w * 0.5, w * 0.5 + 230, o.d)); } }
  const r = riverAt(x, z); if (r && r.d > 0 && m > -250) { const cut = r.y + 3 + r.d * (0.3 + 0.16 * noise(x / 210, z / 210, 81)) + r.d * r.d * 0.0005, k = y - cut; if (k > -20) y = k > 20 ? cut + 4 * Math.log(1 + (k - 20) * 0.06) : cut - 20 + ((k + 20) * (60 - k)) / 80 + 0; } // a river in the mountains has worn a valley
  if (r && r.d < 300) { const bank = r.y + 2.4; y = r.d < 0 ? mix(r.y - 0.6, r.y - 2.6, ease(0, r.w * 0.3, -r.d)) : mix(bank, y + Math.max(0, bank - y) * (1 - ease(170, 300, r.d)), ease(10, 190, r.d)); if (r.d >= 0 && r.d < 10) y = mix(r.y - 0.6, y, ease(0, 10, r.d)); }
  const l = lakeAt(x, z); if (l < 220) { const bank = LAKE.y + 1.6; y = l < 0 ? LAKE.y - 0.5 - 4 * ease(0, 90, -l) : l < 12 ? mix(LAKE.y - 0.5, bank, ease(0, 12, l)) : mix(bank, y, ease(12, 220, l)); }
  if (s < 70) { const beach = s < 0 ? -0.4 + s * 0.05 : 3.4 * ease(0, 70, s) - 0.4 * (1 - ease(0, 8, s)); y = s < 0 ? Math.max(-9, Math.min(beach, y)) : r && r.d < 10 ? Math.min(y, beach) : mix(beach, y, ease(30, 70, s)); }
  return y;
}
