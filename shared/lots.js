// Which building stands on a lot of the city, and where its walls are. The server and the browser both use this file, so nobody walks through a wall
// that others can see. client/src/engine/usa.js draws the buildings; tests/lots.test.js checks that the walls here lie where they are drawn.
import { hash2, toSea, ROADS } from './world.js';

export const pick = (l, f) => l[Math.min(l.length - 1, Math.floor(f * l.length))];
const COAST = new Set(['Marina', 'Palm Beach', 'Silver Bay', 'Sunrise Point']), OLD = new Set(['Ashoka Park', 'Kamal Nagar', 'Chandni Garden', 'Lakeside', 'Riverside', 'Green Park', 'Mango Grove']), WORK = new Set(['Old Harbour', 'Banyan Fields', 'Airport City', 'Westgate']);
const ROWS = new Set(['Ashoka Park', 'Kamal Nagar', 'Chandni Garden', 'Lakeside', 'Rajpath', 'Lotus Bank']);
// a fixed random number of this lot: v(1), v(2) ...
export const lotV = (p) => { const s = p.t === 'house' || p.t === 'plot' ? Math.round(p.x * 5 + p.z * 11) : p.id; return (n) => hash2(s, n, 311); };
// fuel stations: one about every 800 metres along the main roads. The others that would come out as one become something else
export const FUEL = new Set([310, 541, 550, 574, 597, 660, 686, 855, 963, 974, 1063, 1105, 1145, 1168, 1243, 1307, 1331, 1368, 1391, 1516, 1671, 1674, 1692, 1742, 1778, 1892, 2064]);
export function kindOf(p, district, avenue) {
  const k = lotKind(p, district, avenue); return k === 'petrol' && !FUEL.has(p.id) ? ['diner', 'strip', 'motel', 'main'][Math.floor(hash2(p.id, 6, 305) * 4)] : k;
}
// where things stand on the lot of a fuel station, in the lot's metres: pumps on two islands, a bay on either side of each, a charging post, air and water
export function pumps(p) { const w = p.w - 7, zc = p.d / 2 - 7, bays = []; for (const s of [-1, 1]) for (const q of [-1, 1]) bays.push({ x: s * w * 0.3 + q * 2.15, z: zc, h: s < 0 ? Math.PI : 0, pump: [s * w * 0.3 + q * 0.36, zc] }); return { bays, charge: { x: p.w / 2 - 3.7, z: -2.4, h: Math.PI / 2, post: [p.w / 2 - 0.62, -2.4] }, air: [-p.w / 2 + 1, -3.4], till: [1.7, -p.d / 2 + 8.2], shop: [0, -p.d / 2 + 8.6] }; }
function lotKind(p, district, avenue) {
  if (p.carpark) return 'carpark';
  const r = hash2(p.id, 5, 301), big = p.w >= 28; if (hash2(p.id, 3, 302) < 0.045) return 'parking';
  if (district === 'Rajpath' || district === 'Lotus Bank') { const m = Math.hypot(p.x + 170, p.z - 620) / 520; if (big && r > 0.93) return 'garage'; if (m < 0.75) return big ? pick(['setback', 'glass', 'glass', 'office', 'setback'], r / 0.93) : pick(['loft', 'setback', 'office', 'loft'], r); return big ? pick(['loft', 'office', 'loft', 'setback'], r / 0.93) : pick(['loft', 'main'], r); }
  if (OLD.has(district)) return avenue ? pick(big ? ['apartments', 'main', 'brownstone', 'main', 'strip', 'petrol'] : ['main', 'brownstone', 'main'], r) : pick(['brownstone', 'apartments', 'brownstone'], r);
  if (COAST.has(district)) return pick(big ? ['deco', 'deco', 'motel', 'strip', 'diner', 'main'] : ['deco', 'main'], r);
  if (WORK.has(district)) return pick(big ? ['warehouse', 'warehouse', 'strip', 'petrol', 'diner', 'motel'] : ['main', 'loft'], r);
  return pick(big ? ['strip', 'main', 'diner', 'petrol', 'motel', 'apartments', 'strip'] : ['main', 'main', 'apartments'], r);
}
export function houseOf(p, district) {
  if (p.carpark) return 'carpark';
  const r = hash2(Math.round(p.x * 3), Math.round(p.z * 3), 303); if (ROWS.has(district) && hash2(p.road, 9, 304) < 0.5) return 'brownstone';
  if (toSea(p.x, p.z) < 190) return pick(['beach', 'cape', 'beach', 'ranch', 'colonial'], r); // on posts only where the sea is
  if (OLD.has(district) || COAST.has(district)) return pick(['craftsman', 'victorian', 'colonial', 'craftsman', 'cape'], r); return pick(['ranch', 'colonial', 'craftsman', 'cape', 'ranch', 'colonial', 'victorian'], r);
}

// apartment houses on a main road have a row of shops in front
export const shopsBelow = (p) => p.t === 'shop' && ROADS[p.road]?.kind === 'avenue';

/* ---------- walls ---------- */
// [x0, z0, x1, z1, top, bottom, low] in metres on the lot: x across, z towards the street. low: the camera looks over it
const SHAPES = {
  setback: (p) => [[-(p.w - 0.3) / 2, -(p.d - 1.2) / 2, (p.w - 0.3) / 2, (p.d - 1.2) / 2, 40]],
  glass: (p) => { const W = (p.w - 3.4) / 2, D = (p.d - 5) / 2, i = 1.7, o = [[-W + i, -0.6 - D + i, W - i, -0.6 + D - i, 6.4], [-W, -0.6 - D, W, -0.6 + D, 60, 6.4]], n = Math.max(2, Math.round((W * 2) / 7)); for (let q = 0; q <= n; q++) for (const s of [-1, 1]) { const x = -W + 0.7 + ((W * 2 - 1.4) * q) / n, z = -0.6 + s * (D - 0.7); o.push([x - 0.4, z - 0.4, x + 0.4, z + 0.4, 6.4]); } return o; },
  office: (p) => [[-(p.w - 1) / 2, -(p.d - 2) / 2, (p.w - 1) / 2, (p.d - 2) / 2, 30]],
  loft: (p) => [[-(p.w - 0.1) / 2, -(p.d - 1.4) / 2, (p.w - 0.1) / 2, (p.d - 1.4) / 2, 18]],
  main: (p) => [[-p.w / 2, -(p.d - 1.4) / 2, p.w / 2, (p.d - 1.4) / 2, 11]],
  brownstone(p, v) {
    const n = Math.max(2, Math.round(p.w / 6.6)), w = p.w / n, D = Math.min(15, p.d - 6.4), cz = p.d / 2 - 5.8 - D / 2, f = cz + D / 2, o = [[-p.w / 2, cz - D / 2, p.w / 2, f, 13]], same = v(20) < 0.35;
    if (p.d > 26) o.push(...yard(p.w / 2 - 0.1, -p.d / 2 + 0.1, null)); const zf = p.d / 2 - 0.25;
    for (let i = 0; i < n; i++) { const V = (q) => v(q + (same ? 0 : i) * 13 + 200), x = -p.w / 2 + w * (i + 0.5), dx = x - w * 0.27; for (let q = 0; q < 4; q++) o.push([dx - 1, f, dx + 1, f + 2.75 - q * 0.65, 0.42 * (q + 1), 0, 1]); if (V(6) < 0.45) o.push([x + w * 0.155 - 1.25, f, x + w * 0.155 + 1.25, f + 0.7, 8]); o.push([x - w * 0.02, zf - 0.04, x + w / 2, zf + 0.04, 1.1, 0, 1], [x - w / 2, zf - 0.04, dx - 0.95, zf + 0.04, 1.1, 0, 1]); } return o;
  },
  apartments: (p) => { const W = (p.w - 0.6) / 2, D = (p.d - 4.4) / 2, zf = p.d / 2 - 0.3; const f = p.d / 2 - 0.7; if (shopsBelow(p)) return [[-W, -1.6 - D, W, -1.6 + D, 20], [1.75, -1.6 + D, W, f, 4.6], [-W, -1.6 + D, -1.75, f, 4.6]]; return [[-W, -1.6 - D, W, -1.6 + D, 20], [2.2, zf - 0.04, W, zf + 0.04, 1.1, 0, 1], [-W, zf - 0.04, -2.2, zf + 0.04, 1.1, 0, 1]]; },
  diner: (p) => { const w = Math.min(17, p.w - 5) / 2, z = -p.d / 2 + 5.7; return [[-w, z - 3.2, w, z + 3.2, 3.6], [-1.6, z + 3.2, 1.6, z + 5.4, 3.1], ...post(p.w / 2 - 3.6, p.d / 2 - 1.2), ...post(p.w / 2 - 1.6, p.d / 2 - 1.2)]; },
  carpark(p) {
    const c = carpark(p), a = p.w / 2, b = p.d / 2, o = [[-a + 0.25, -b + 0.25, -a + 0.95, b - 1.2, 0.95, 0, 1], [a - 0.95, -b + 0.25, a - 0.25, b - 1.2, 0.95, 0, 1], [-a + 0.95, -b + 0.25, a - 0.95, -b + 0.95, 0.95, 0, 1], [-a + 0.95, b - 1.9, -4.6, b - 1.2, 0.95, 0, 1], [4.6, b - 1.9, a - 0.95, b - 1.2, 0.95, 0, 1]];
    o.push([-5.3, b - 0.95, -5.1, b - 0.75, 4.4]);
    for (const [x, z] of c.lamps) o.push([x - 0.12, z - 0.12, x + 0.12, z + 0.12, 6]); for (const q of c.bays) if (q.charge) { const x = q.x + Math.sign(q.x) * (q.len / 2 + 0.35); o.push([x - 0.2, q.z - 0.25, x + 0.2, q.z + 0.25, 1.6]); } return o;
  },
  petrol(p) { const w = p.w - 7, zs = -p.d / 2 + 4.2, zc = p.d / 2 - 7, F = zs + 3, a = w * 0.33 - 1, o = [[-w * 0.375, zs - 3, w * 0.375, F, 3.9], [-w / 2 - 0.2, zc - 4.5, w / 2 + 0.2, zc + 4.5, 6.15, 5], [-a - 0.9, F, -a + 0.9, F + 0.75, 1.6], [a - 0.95, F, a + 0.95, F + 0.75, 1.65], [-w * 0.12, p.d / 2 - 1.65, w * 0.12, p.d / 2 - 0.55, 0.8, 0, 1], [p.w / 2 - 2.35, p.d / 2 - 1.35, p.w / 2 - 0.85, p.d / 2 - 1.05, 2.5]]; for (const s of [-1.15, 1.15]) o.push([-p.w / 2 + 2 + s - 0.15, p.d / 2 - 1.37, -p.w / 2 + 2 + s + 0.15, p.d / 2 - 1.03, 7.6]);
    for (const x of [-w * 0.3, w * 0.3]) o.push([x - 0.2, zc - 0.75, x + 0.2, zc + 0.75, 1.13, 0, 1]); // no gap in which somebody gets squeezed
    for (const x of [-w * 0.3, w * 0.3]) for (const s of [-1, 1]) o.push([x - 0.21, zc + s * 2.6 - 0.21, x + 0.21, zc + s * 2.6 + 0.21, 5], [x - 0.33, zc + s * 1.2 - 0.5, x + 0.33, zc + s * 1.2 + 0.5, 2.3], [x - 0.1, zc + s * 3.05 - 0.35, x + 0.1, zc + s * 3.05 + 0.35, 1.05, 0, 1]); for (const [x, z] of [pumps(p).charge.post, pumps(p).air]) o.push([x - 0.25, z - 0.3, x + 0.25, z + 0.3, 2]); return o; },
  strip(p) { const w = (p.w - 1) / 2, z = -p.d / 2 + 5.35, f = z + 4.75, n = Math.max(2, Math.round((w * 2) / 6.5)), o = [[-w, z - 4.75, w, f, 5], [-w, f, w, f + 1.65, 5, 3.3]]; for (let i = 0; i <= n; i++) { const x = Math.min(w - 0.18, -w + 0.18 + ((w * 2) * i) / n); o.push([x - 0.18, f + 1.32, x + 0.18, f + 1.68, 3.3]); } return o; },
  motel(p) { const w = (p.w - 1.5) / 2, z = -p.d / 2 + 4.55, f = z + 3.75, n = Math.round((w * 2) / 4.2), o = [[-w, z - 3.75, w, f, 6], [-w, f, w, f + 1.6, 3.05, 2.85], ...post(-p.w / 2 + 1.1, p.d / 2 - 1.2), ...post(-p.w / 2 + 3.3, p.d / 2 - 1.2)]; for (let i = 0; i <= n; i++) { const x = -w + 0.06 + ((w * 2 - 0.12) * i) / n; o.push([x - 0.05, f + 1.45, x + 0.05, f + 1.55, 2.85]); } for (let i = 0; i < 7; i++) o.push([w - 5, f + 1.65, w - 0.8 - i * 0.6, f + 2.85, 0.15 + (2.9 * (i + 1)) / 7, 0, 1]); return o; },
  parking: (p) => [[-p.w / 2 + 0.1, -p.d / 2 + 1.5, -p.w / 2 + 0.7, p.d / 2 - 1.5, 0.8, 0, 1], [p.w / 2 - 0.7, -p.d / 2 + 1.5, p.w / 2 - 0.1, p.d / 2 - 1.5, 0.8, 0, 1], ...post(p.w / 2 - 1, p.d / 2 - 0.7), [-p.w / 2 + 1.15, p.d / 2 - 0.9, -p.w / 2 + 1.65, p.d / 2 - 0.5, 1.5, 0, 1]],
  garage(p, v) { const W = (p.w - 1) / 2, D = (p.d - 1.6) / 2, n = 4 + Math.floor(v(1) * 3), m = Math.max(2, Math.round((W * 2) / 7)), o = [[-W, -D, W, D, n * 3.1 + 1, 2.75], [-W, D - 4.7, -W + 4.2, D, 12]]; for (const q of [-1, 1]) o.push([W * 0.36 + q * 0.6 - 0.15, D, W * 0.36 + q * 0.6 + 0.15, D + 0.4, 1.1, 0, 1]); for (let i = 0; i <= m; i++) { const x = -W + 0.35 + ((W * 2 - 0.7) * i) / m; for (const s of [-1, 1]) o.push([x - 0.3, s * (D - 0.35) - 0.3, x + 0.3, s * (D - 0.35) + 0.3, 2.75]); } return o; },
  deco: (p) => { const W = (p.w - 1.2) / 2, D = (p.d - 4.6) / 2, z = -1.9 + D; return [[-W, -1.9 - D, W, z, 15], [-2.1, z, 2.1, z + 0.95, 18]]; },
  warehouse(p) { const W = (p.w - 1) / 2, D = p.d - 8, z = -p.d / 2 + 0.5; return [[-W, z, W, z + D, 8], [-W, z + D, W, z + D + 1.5, 1.15, 0, 1]]; },
  ranch(p, v) { const s = v(6) < 0.5 ? 1 : -1, hx = s > 0 ? [-10.4, 4.2] : [-4.2, 10.4], gx = s > 0 ? [4.2, 10.4] : [-10.4, -4.2], dx = s * 1.4; return [[hx[0], -4, hx[1], 5.5, 4], [gx[0], -3, gx[1], 6.7, 4], ...steps(dx, 5.5, 2.6, 1.5), ...yard(p.w / 2 - 0.1, -p.d / 2 + 0.1, -4)]; },
  colonial(p, v) { const s = v(6) < 0.5 ? 1 : -1, a = -s * 1.9, g = [a + s * 5.2, s * 10.4].sort((x, y) => x - y); return [[a - 5.2, -3.6, a + 5.2, 5.2, 7], [g[0], -2.6, g[1], 4.2, 4], ...steps(a, 5.2, 3, 1.8), chim(a - s * 5.55, 0.8), ...yard(p.w / 2 - 0.1, -p.d / 2 + 0.1, -3.6)]; },
  craftsman(p, v) { const s = v(6) < 0.5 ? 1 : -1, x0 = -5.4 - s * 2, x1 = 5.4 - s * 2, m = (x0 + x1) / 2, dx = m + s * 1.2, gy = s > 0 ? x1 + 2.1 : x0 - 2.1, o = [[x0, -6, x1, 3.6, 5], [x0, 3.6, x1, 6.3, 0.62, 0, 1], [dx - 1, 6.3, dx + 1, 6.75, 0.4, 0, 1], [gy - 1.9, -9.5, gy + 1.9, -4, 3], chim(s > 0 ? x0 - 0.3 : x1 + 0.3, -2), ...yard(p.w / 2 - 0.1, -p.d / 2 + 0.1, -6)]; for (const x of [x0 + 0.4, dx - 1.35, dx + 1.35, x1 - 0.4]) o.push([x - 0.4, 5.6, x + 0.4, 6.3, 3]); o.push([x0 + 0.8, 5.9, dx - 1.75, 6, 1.5, 0.6, 1], [dx + 1.75, 5.9, x1 - 0.8, 6, 1.5, 0.6, 1]); return o.filter((b) => b[2] > b[0]); },
  cape(p, v) { const s = v(6) < 0.5 ? 1 : -1, a = -s * 2; return [[a - 5, -3.4, a + 5, 4.6, 6], [s * 7 - 2.1, -3.4, s * 7 + 2.1, 3.1, 4], ...steps(a, 4.6, 2.4, 1.4), s > 0 ? [-p.w / 2 + 0.1, -2.94, a - 5, -2.86, 1.2, 0, 1] : [a + 5, -2.94, p.w / 2 - 0.1, -2.86, 1.2, 0, 1], ...yard(p.w / 2 - 0.1, -p.d / 2 + 0.1, -3.4)]; },
  victorian(p, v) { const s = v(6) < 0.5 ? 1 : -1, x0 = -5 - s * 2, x1 = 5 - s * 2, m = (x0 + x1) / 2, wing = m - s * 2.4, dx = m + s * 2.6, a = Math.min(wing + s * 2.3, m + s * 5), b = Math.max(wing + s * 2.3, m + s * 5); return [[x0, -6.5, x1, 3, 9], [wing - 2.3, 3, wing + 2.3, 4.7, 8], [a, 3, b, 5.2, 0.62, 0, 1], [dx - 0.85, 5.2, dx + 0.85, 5.8, 0.4, 0, 1], [a + 0.1, 4.95, a + 0.3, 5.15, 3.2], [b - 0.3, 4.95, b - 0.1, 5.15, 3.2], ...yard(p.w / 2 - 0.1, -p.d / 2 + 0.1, -6.5)]; },
  beach(p, v) { const s = v(6) < 0.5 ? 1 : -1, x0 = -5.6, x1 = 5.6, z0 = -6.5, z1 = 2.5, pz = 5.5, y = 2.9, o = [[x0, z0, x1, pz, y, 2.6], [x0, z0, x1, z1, 6.5, y]]; for (const x of [x0 + 0.3, -0.2, x1 - 0.3]) for (const z of [z0 + 0.3, -2, z1 - 0.3, pz - 0.2]) o.push([x - 0.16, z - 0.16, x + 0.16, z + 0.16, 2.6]); o.push([x0, pz - 0.1, x1, pz, y + 0.95, y, 1], [x0, z1, x0 + 0.1, pz, y + 0.95, y, 1], [x1 - 0.1, z1, x1, pz, y + 0.95, y, 1]); for (let i = 0; i < 7; i++) o.push([-s * 4.7 - 0.65, pz, -s * 4.7 + 0.65, pz + 3.35 - i * 0.48, (y * (i + 1)) / 7, 0, 1]); return [...o, ...yard(p.w / 2 - 0.1, -p.d / 2 + 0.1, -6.5)]; },
};
const post = (x, z) => [[x - 0.12, z - 0.12, x + 0.12, z + 0.12, 5]], chim = (x, z) => [x - 0.48, z - 0.36, x + 0.48, z + 0.36, 9];
const steps = (x, z, w, d) => [[x - w / 2, z, x + w / 2, z + d, 0.42, 0, 1], [x - w / 2, z + d, x + w / 2, z + d + 0.35, 0.21, 0, 1]];
// the fence of a back garden, up to z = to on both sides
function yard(W, z0, to) { const o = [[-W, z0 - 0.04, W, z0 + 0.04, 1.7]]; if (to !== null) o.push([-W - 0.04, z0, -W + 0.04, to, 1.7], [W - 0.04, z0, W + 0.04, to, 1.7]); return o; }
export const lotShape = (p, kind) => (SHAPES[kind] ? SHAPES[kind](p, lotV(p)) : []);
// A car park on a lot, in the lot's own metres: a lane in the middle, bays on both sides, open to the street.
// bays: { n, x, z, h, len, wid }, and charge (electric cars), wheel (wheelchair users) or long (vans)
export const LANE = 3.1, BAY = { wid: 2.8, len: 5.5 };
const lotsMade = new WeakMap();
export function carpark(p) {
  let c = lotsMade.get(p); if (c) return c; const a = p.w / 2, b = p.d / 2, z0 = -b + 1.3, rows = Math.floor((b - 5.4 - z0) / BAY.wid), deep = a - LANE - 1.4, bays = []; let n = 1;
  for (const s of [-1, 1]) for (let i = 0; i < rows; i++) { // from the entrance to the back, on the left first
    const k = rows - 1 - i, z = z0 + (k + 0.5) * BAY.wid, h = (-s * Math.PI) / 2, wheel = s > 0 && i < (rows > 7 ? 2 : 1), long = s < 0 && deep >= 8.2 && k < 2, len = long ? 8 : BAY.len, charge = s > 0 && k < 2;
    bays.push({ n: n++, x: s * (LANE + len / 2), z, h, len, wid: BAY.wid, ...(wheel && { wheel }), ...(charge && { charge }), ...(long && { long }), row: k });
  }
  const side = LANE + BAY.len; c = { bays, rows, z0, z1: z0 + rows * BAY.wid, side, lamps: [[-Math.min(a - 1.3, side + 3.4), z0 + rows * 1.4], [side + 0.75, z0 + rows * 1.4]], trees: [] };
  for (const [x, z] of [[-side + 1.2, c.z1 + 1.4], [side - 0.7, c.z1 + 1.5]]) c.trees.push({ x, z, s: 0.62, k: 1 }); if (a - side > 3) for (const s of [-1, 1]) for (let z = -b + 4; z < b - 4; z += 8.5) if (!(s < 0 && deep >= 8.2 && z < z0 + 7) && c.lamps.every((l) => Math.hypot(l[0] - s * (a - 1.7), l[1] - z) > 2)) c.trees.push({ x: s * (a - 1.7), z, s: 0.7 + (Math.abs(z * 7) % 1) * 0.2, k: 0 });
  lotsMade.set(p, c); return c;
}
export const LOT_KINDS = Object.keys(SHAPES);
