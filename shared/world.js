// The city as it stands: roads, bridges, plots and the shape of the ground, read from world.data.js.
// The server and the browser use the same numbers, so a kerb, a bridge or a garden wall is in the same place for everyone.
import parks from './parks.data.js';
import data from './world.data.js';
import { BASIN, inBasin, terrain, waterAt, toSea, toHills, riverAt, lakeAt, hash2, clamp, ease, noise, BOUNDS } from './terrain.js';
export { terrain, waterAt, riverAt, lakeAt, toSea, toHills, hash2, BOUNDS };
export const AREA = 96; // things are handed out in squares of this size
export const LAND = 0.12; // pavements and plots lie one kerb above the road
export const PLOT = { w: 24, d: 34, cell: 2, levels: 3, levelH: 3, base: 0.15 };
const raw = typeof atob === 'function' ? atob : (s) => Buffer.from(s, 'base64').toString('binary');
const nums = (s) => { const b = raw(s), o = new Uint16Array(b.length / 2); for (let i = 0; i < o.length; i++) o[i] = b.charCodeAt(i * 2) | (b.charCodeAt(i * 2 + 1) << 8); return o; };
const X = (v) => v / 7.4 - 4400, Y = (v) => v / 100 - 20, H = (v) => (v / 65535) * Math.PI * 2;
export const KINDS = data.kinds, SITES = Object.fromEntries(data.sites.map(([id, x, z, y, h, w, d]) => [id, { id, x, z, y, h, w, d }]));
export const PARKS = data.parks.map(([name, x, z, w, d, h]) => ({ name, x, z, w, d, h })), DISTRICT_NAMES = data.districts;

/* ---------- junctions and roads ---------- */
export const JUNCTIONS = [], ROADS = [];
{
  const n = nums(data.nodes); for (let i = 0; i < n.length; i += 3) JUNCTIONS.push({ id: i / 3, x: X(n[i]), z: X(n[i + 1]), y: Y(n[i + 2]), e: [] });
  const e = nums(data.edges), l = nums(data.line), names = Object.keys(KINDS); let k = 0;
  // where a street bends, two more points between every two, so that it is a curve and not a row of corners
  const bend = (p) => { const n = p.length, o = [p[0]], ang = (i) => { if (i < 1 || i > n - 2) return 0; const ux = p[i][0] - p[i - 1][0], uz = p[i][1] - p[i - 1][1], vx = p[i + 1][0] - p[i][0], vz = p[i + 1][1] - p[i][1]; return Math.abs(ux * vz - uz * vx) / (Math.sqrt((ux * ux + uz * uz) * (vx * vx + vz * vz)) || 1); }; for (let i = 0; i + 1 < n; i++) { const b = p[i], c = p[i + 1], l = Math.hypot(c[0] - b[0], c[1] - b[1]); if (l > 6 && Math.max(ang(i), ang(i + 1)) > 0.045) { const a = p[i - 1] || [2 * b[0] - c[0], 2 * b[1] - c[1]], d = p[i + 2] || [2 * c[0] - b[0], 2 * c[1] - b[1]]; for (const t of [1 / 3, 2 / 3]) { const t2 = t * t, t3 = t2 * t, q = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3); o.push([q(0), q(1), b[2] + (c[2] - b[2]) * t]); } } o.push(c); } return o; };
  const lenOf = (p) => { let l = 0; for (let i = 0; i + 1 < p.length; i++) l += Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]); return l; };
  const make = (id, a, b, kind, name, half, walk, pts) => { const was = lenOf(pts); pts = bend(pts); // near a junction the road lies flat, so that streets meet without a step
    const L = [0], P = []; let len = 0; for (let i = 0; i + 1 < pts.length; i++) len += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    // the road is level for a few metres at a junction, and then climbs a little faster for a while to get back to its own height
    const flat = a ? Math.min(half + 5, len * 0.3) : 0, soft = Math.min(48, len / 2 - flat), M = [0]; for (let i = 0; i + 1 < pts.length; i++) M.push(M[i] + Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]));
    const high = (s) => { let i = 0; while (i < pts.length - 2 && M[i + 1] < s) i++; const t = Math.max(0, Math.min(1, (s - M[i]) / (M[i + 1] - M[i] || 1))); return pts[i][2] + (pts[i + 1][2] - pts[i][2]) * t; };
    const level = (s) => { if (!flat) return high(s); const e = Math.min(s, len - s), f = e < flat ? 0 : e < flat + soft ? ((e - flat) * (flat + soft)) / soft : e; return high(s < len / 2 ? f : len - f); }, stops = flat ? [flat, flat + soft / 3, flat + (2 * soft) / 3, flat + soft].flatMap((f) => [f, len - f]).sort((p, q) => p - q) : [];
    P.push([pts[0][0], pts[0][1], level(0)]); for (let i = 0; i + 1 < pts.length; i++) { const p = pts[i], q = pts[i + 1], d = M[i + 1] - M[i]; for (const f of stops) if (f > M[i] + 0.7 && f < M[i + 1] - 0.7) { const t = (f - M[i]) / d; if (f - (P.at(-1)[3] ?? 0) > 0.7) P.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, level(f), f]); } P.push([q[0], q[1], level(M[i + 1]), M[i + 1]]); }
    P.forEach((p) => { p.length = 3; }); for (let i = 0; i + 1 < P.length; i++) L.push(L[i] + Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]));
    const o = { id, a, b, kind, name, half, walk, p: P, L, len, decks: [], lanes: KINDS[kind]?.lanes || 1, grown: len / (was || 1) }; ROADS.push(o); return o; };
  for (let i = 0; i < e.length; i += 5) { const kind = names[e[i + 2]], pts = []; for (let q = 0; q < e[i + 4]; q++, k += 3) pts.push([X(l[k]), X(l[k + 1]), Y(l[k + 2])]); const a = JUNCTIONS[e[i]], b = JUNCTIONS[e[i + 1]], r = make(ROADS.length, a, b, kind, data.names[e[i + 3]], KINDS[kind].half, KINDS[kind].walk, pts); a.e.push(r); b.e.push(r); }
  for (const [i, a, b] of data.decks) ROADS[i].decks.push([a * ROADS[i].grown, b * ROADS[i].grown]);
  for (const [name, kind, half, s] of data.air) { const v = nums(s), pts = []; for (let q = 0; q < v.length; q += 3) pts.push([X(v[q]), X(v[q + 1]), Y(v[q + 2])]); const r = make(ROADS.length, null, null, kind, name, half, 0, pts); r.air = true; r.decks = [[0, r.len]]; }
}
export const AIR = ROADS.filter((r) => r.air);
// a place on a road, s metres from its start: { x, z, y, dx, dz } with the direction it runs in
export function along(r, s, o = {}) { const L = r.L, P = r.p; let a = 0, b = L.length - 2; s = clamp(s, 0, r.len); while (a < b) { const m = (a + b + 1) >> 1; if (L[m] <= s) a = m; else b = m - 1; } const p = P[a], q = P[a + 1], l = L[a + 1] - L[a] || 1, t = (s - L[a]) / l; o.x = p[0] + (q[0] - p[0]) * t; o.z = p[1] + (q[1] - p[1]) * t; o.y = p[2] + (q[2] - p[2]) * t; o.dx = (q[0] - p[0]) / l; o.dz = (q[1] - p[1]) / l; o.up = (q[2] - p[2]) / l; return o; }
const onDeck = (r, s) => { for (const d of r.decks) if (s >= d[0] && s <= d[1]) return true; return false; };

/* ---------- how streets meet ----------
   n.arms: the roads at a junction, going round it: { r, out: 1 when the road starts here, dx, dz, a: angle, T: the junction ends this far along the road }
   n.corners[i]: between arm i and the next one: { x, z: where the kerbs would cross, tl: where the round corner starts before that, R, cx, cz: its circle } or null where the street just runs on */
const ROUND = { highway: 10, avenue: 8, street: 6, lane: 4.6, road: 7, dirt: 4 };
// no turning circle where another street runs close by
const crowded = (n) => { const own = n.arms[0].r; return ROADS.some((r) => r !== own && Math.abs(r.p[0][0] - n.x) < r.len + 30 && Math.abs(r.p[0][1] - n.z) < r.len + 30 && r.p.some((p, i) => { if (!i) return false; const a = r.p[i - 1], dx = p[0] - a[0], dz = p[1] - a[1], t = Math.max(0, Math.min(1, ((n.x - a[0]) * dx + (n.z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(n.x - a[0] - dx * t, n.z - a[1] - dz * t) < 9.4 + own.walk + r.half + r.walk; })); };
export const BULB = 9.4; // the turning circle at the end of a street
for (const n of JUNCTIONS) {
  n.arms = n.e.flatMap((r) => (r.a === n && r.b === n ? [[r, 1], [r, -1]] : [[r, r.a === n ? 1 : -1]])).map(([r, out]) => { const q = along(r, out > 0 ? Math.min(9, r.len / 2) : r.len - Math.min(9, r.len / 2)), l = Math.hypot(q.x - n.x, q.z - n.z) || 1; return { r, out, dx: (q.x - n.x) / l, dz: (q.z - n.z) / l, a: Math.atan2(q.z - n.z, q.x - n.x), T: 0 }; }).sort((p, q) => p.a - q.a); n.corners = [];
  if (n.arms.length === 1) { n.bulb = ['street', 'lane'].includes(n.arms[0].r.kind) && !crowded(n) ? BULB : 0; n.arms[0].T = n.bulb ? Math.min(BULB, n.arms[0].r.len * 0.45) : 0; } else for (let i = 0; i < n.arms.length; i++) {
    const A = n.arms[i], B = n.arms[(i + 1) % n.arms.length]; let f = B.a - A.a; if (f <= 0) f += Math.PI * 2; if (f > 2.85) { n.corners.push(null); continue; } const hA = A.r.half, hB = B.r.half, S = Math.max(0.2, Math.sin(f)), tA = (hB + hA * Math.cos(f)) / S, tB = (hA + hB * Math.cos(f)) / S, wA = hA + A.r.walk, wB = hB + B.r.walk;
    const cap = Math.min(A.r.len, B.r.len) * 0.45, tl = Math.max(0.5, Math.min(Math.min(ROUND[A.r.kind], ROUND[B.r.kind]) / Math.tan(f / 2), 14, cap - Math.max(tA, tB))), R = tl * Math.tan(f / 2), x = n.x + A.dx * tA - A.dz * hA, z = n.z + A.dz * tA + A.dx * hA, m = R / Math.sin(f / 2), bx = Math.cos(A.a + f / 2), bz = Math.sin(A.a + f / 2);
    n.corners.push({ x, z, tl, R, cx: x + bx * m, cz: z + bz * m, tA, tB, f }); A.T = Math.max(A.T, Math.min(A.r.len * 0.46, 34, Math.max(tA + tl, (wB + wA * Math.cos(f)) / S))); B.T = Math.max(B.T, Math.min(B.r.len * 0.46, 34, Math.max(tB + tl, (wA + wB * Math.cos(f)) / S)));
  }
  for (const m of n.arms) { if (n.arms.length === 2 && !n.corners.some(Boolean)) m.T = 0; m.r[m.out > 0 ? 't0' : 't1'] = m.T; }
}
// is a place inside a junction, where the kerb goes round the corner or round a turning circle? 1 road, 2 pavement, 0 neither
export function atJunction(n, x, z) {
  if (n.bulb) { const d = Math.hypot(x - n.x, z - n.z); return d < n.bulb ? 1 : d < n.bulb + n.arms[0].r.walk ? 2 : 0; }
  for (let i = 0; i < n.corners.length; i++) { const c = n.corners[i]; if (!c) continue; const ex = x - c.x, ez = z - c.z; if (ex * ex + ez * ez > c.tl * c.tl) continue; const A = n.arms[i], B = n.arms[(i + 1) % n.arms.length], D = A.dx * B.dz - A.dz * B.dx, u = (ex * B.dz - ez * B.dx) / D, v = (A.dx * ez - A.dz * ex) / D; if (u > -0.05 && v > -0.05 && u + v < c.tl && Math.hypot(x - c.cx, z - c.cz) > c.R) return 1; } return 0;
}

/* ---------- plots, houses, shops ---------- */
// every rectangle is { x, z, y, h, w, d }: its front looks along h, which is (sin h, cos h)
export const PLOTS = [], HOUSES = [], SHOPS = [];
{ const p = nums(data.plots); for (let i = 0; i < p.length; i += 7) PLOTS.push({ idx: i / 7, x: X(p[i]), z: X(p[i + 1]), y: Y(p[i + 2]), h: H(p[i + 3]), w: PLOT.w, d: PLOT.d, road: p[i + 4], no: p[i + 5], zone: p[i + 6] });
  const q = nums(data.houses); for (let i = 0; i < q.length; i += 6) HOUSES.push({ x: X(q[i]), z: X(q[i + 1]), y: Y(q[i + 2]), h: H(q[i + 3]), w: PLOT.w, d: PLOT.d, road: q[i + 4], no: q[i + 5] });
  const s = nums(data.shops); for (let i = 0; i < s.length; i += 6) SHOPS.push({ id: i / 6, x: X(s[i]), z: X(s[i + 1]), y: Y(s[i + 2]), h: H(s[i + 3]), w: Math.floor(s[i + 4] / 100), d: s[i + 4] % 100, road: s[i + 5] }); }
for (const k of parks.split(' ')) { const p = (k[0] === 's' ? SHOPS : HOUSES)[+k.slice(1)]; if (p) p.carpark = k; } // these lots are car parks
export const PLOTS_MAX = PLOTS.length;
export const DISTRICTS = DISTRICT_NAMES.map((name, id) => ({ id, name, first: PLOTS.findIndex((p) => p.zone === id), count: PLOTS.filter((p) => p.zone === id).length })).filter((d) => d.count);
export const toWorld = (p, x, z) => { const c = Math.cos(p.h), s = Math.sin(p.h); return [p.x + x * c + z * s, p.z - x * s + z * c]; };
export const toLocal = (p, x, z) => { const c = Math.cos(p.h), s = Math.sin(p.h), a = x - p.x, b = z - p.z; return [a * c - b * s, a * s + b * c]; };
const within = (r, x, z, m = 0) => { const c = Math.cos(r.h), s = Math.sin(r.h), a = x - r.x, b = z - r.z; return Math.abs(a * c - b * s) <= r.w / 2 + m && Math.abs(a * s + b * c) <= r.d / 2 + m; };
export function plotInfo(idx) { const p = PLOTS[idx]; if (p && !p.address) { p.address = `${p.no} ${ROADS[p.road].name}`; p.district = DISTRICT_NAMES[p.zone]; p.i = Math.round(p.x / AREA); p.j = Math.round(p.z / AREA); } return p; }
// plots open one after the other, when the ones before are sold. Until then somebody else's house stands there; one in nine is just a garden
let opened = 0; export const openPlots = () => opened; export function setOpened(n) { opened = Math.max(0, Math.min(PLOTS.length, n | 0)); }
export const hasHouse = (p) => p.t === 'house' || (p.t === 'plot' && p.idx >= opened && hash2(p.idx, 3, 305) > 0.11);
// where a car stands that waits in the drive, nose to the street
export function plotDrive(idx) { const p = plotInfo(idx), [x, z] = toWorld(p, DRIVE.u, p.d / 2 - 3.5); return { x, z, y: surface(x, z, Infinity, {}).y, h: p.h }; }
export function plotGate(idx) { const p = plotInfo(idx), [x, z] = toWorld(p, 0, p.d / 2 + 1); return { x, z, y: p.y + LAND, h: p.h }; }
export const plotsOfBlock = (i, j) => near(i, j).plots.map((p) => p.idx);

/* ---------- finding things by place ---------- */
const C = 24, cells = new Map(), key = (i, j) => (i + 400) * 1024 + (j + 400); // small squares: which roads and rectangles touch them
const cellOf = (x, z) => cells.get(key(Math.floor(x / C), Math.floor(z / C)));
// beside the gate of every plot a way in for a car, paved and sloping from the pavement to the ground of the plot. u: its middle along the front, in: how far it reaches into the plot
export const DRIVE = { u: 8, w: 3.6, in: 5 };
const OWN = [DRIVE];
// the ways in of a lot: plots have one, car parks theirs in the middle, sites and stations as city.js says (p.drives)
const drivesOf = (p) => (p.t === 'plot' ? (hasHouse(p) ? null : OWN) : p.drives || null);
// the way from the front of a lot to the street at one place: where the pavement begins, where the kerb is, how high both are above the lot
let bare = false; const spot = {};
function column(p, u) {
  const k = Math.round(u * 2), l = (p.cols ||= new Map()); let c = l.get(k); if (c !== undefined) return c; c = null; bare = true; let y = p.y + LAND, inner = -1, top = 0;
  for (let v = 0.15; v < 15; v += 0.3) { const [x, z] = toWorld(p, k / 2, p.d / 2 + v); surface(x, z, y + 1.2, spot); y = spot.y; if (spot.deck || spot.road < 0) { if (inner >= 0) break; continue; } if (inner < 0) { inner = v; top = y - p.y - LAND; } if (spot.kind === 'road' || spot.kind === 'dirt') { c = { inner, top, gap: Math.max(v, 0.6), low: y - p.y - LAND }; break; } }
  bare = false; l.set(k, c); return c;
}
const mid = { inner: 0, top: 0, gap: 0, low: 0 };
function front(p, d, u) { if (d.w < 4) return column(p, d.u); const q = Math.floor(u / 2) * 2, a = column(p, q), b = column(p, q + 2), t = (u - q) / 2; if (!a || !b) return a || b; for (const k in mid) mid[k] = a[k] + (b[k] - a[k]) * t; return mid; }
function slope(out, p, g) { const l = 1 / Math.sqrt(g * g + 1); out.nx = -g * p.s * l; out.ny = l; out.nz = -g * p.c * l; out.kind = 'pave'; }
// the ground outside a lot, in front of its drive: it climbs from the kerb where the lot lies higher, and fills the strip up to the pavement
function climb(c, x, z, out) { if (bare) return; for (const p of c.pads) { const l = drivesOf(p); if (!l) continue; const a = x - p.x, b = z - p.z, v = a * p.s + b * p.c - p.d / 2; if (v < 0 || v > 15) continue; const u = a * p.c - b * p.s; for (const d of l) { if (Math.abs(u - d.u) > d.w / 2) continue; const f = front(p, d, u); if (!f || v > (f.top > 0 ? f.inner + 0.1 : f.gap)) continue; const g = f.top > 0 ? f.top / (f.inner + DRIVE.in) : f.low / f.gap, y = p.y + LAND + (f.top > 0 ? g * (v + DRIVE.in) : g * v); if (y > out.y) { out.y = y; slope(out, p, g); } return; } } }
// inside the lot the drive rises to a street that lies higher
function rise(p, x, z, out) { const l = drivesOf(p); if (!l || bare) return; const a = x - p.x, b = z - p.z, v = p.d / 2 - a * p.s - b * p.c; if (v > DRIVE.in) return; const u = a * p.c - b * p.s; for (const d of l) { if (Math.abs(u - d.u) > d.w / 2) continue; out.kind = 'pave'; const f = front(p, d, u); if (f && f.top > 0) { const g = f.top / (f.inner + DRIVE.in); out.y += g * (DRIVE.in - v); slope(out, p, g); } return; } }
// does something with the radius m stand in the way of a drive, between the plot and the kerb?
export function inDrive(x, z, m = 0.3) { const c = cellOf(x, z); if (c) for (const p of c.pads) { if (p.t !== 'plot') continue; const a = x - p.x, b = z - p.z, v = a * p.s + b * p.c - p.d / 2; if (v > -DRIVE.in && v < 7 && !hasHouse(p) && Math.abs(a * p.c - b * p.s - DRIVE.u) < 1.35 + m) return true; } return false; }
const into = (i, j) => { const k = key(i, j); let c = cells.get(k); if (!c) cells.set(k, (c = { seg: [], far: [], pads: [], padsFar: [], nodes: [] })); return c; };
const REACH = 26, PADREACH = 15;
for (const r of ROADS) for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i], b = r.p[i + 1], s = { r, i, x: a[0], z: a[1], y: a[2], dx: b[0] - a[0], dz: b[1] - a[1], dy: b[2] - a[2], s0: r.L[i], l: r.L[i + 1] - r.L[i] || 1e-6 }; s.q = 1 / (s.dx * s.dx + s.dz * s.dz || 1); const w = r.half + r.walk + 0.3, F = w + (r.kind === 'dirt' || r.kind === 'road' ? REACH * 1.5 : REACH), x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), z0 = Math.min(a[1], b[1]), z1 = Math.max(a[1], b[1]); for (let u = Math.floor((x0 - F) / C); u <= Math.floor((x1 + F) / C); u++) for (let v = Math.floor((z0 - F) / C); v <= Math.floor((z1 + F) / C); v++) { const mx = (u + 0.5) * C, mz = (v + 0.5) * C, t = clamp(((mx - s.x) * s.dx + (mz - s.z) * s.dz) * s.q, 0, 1), d = Math.hypot(mx - s.x - s.dx * t, mz - s.z - s.dz * t) - C * 0.7072; if (d > F) continue; const c = into(u, v); c.far.push(s); if (d <= w) c.seg.push(s); } }
for (const n of JUNCTIONS) if (n.arms.length !== 2 || n.corners.some(Boolean)) { const R = n.bulb ? n.bulb + 14 : Math.max(...n.arms.map((a) => a.T)) + 8; for (let u = Math.floor((n.x - R) / C); u <= Math.floor((n.x + R) / C); u++) for (let v = Math.floor((n.z - R) / C); v <= Math.floor((n.z + R) / C); v++) into(u, v).nodes.push(n); }
for (const l of [HOUSES, SHOPS]) for (const p of l) if (p.carpark) p.drives = [{ u: 0, w: 6.2 }];
const PADS = []; for (const [t, l] of [['plot', PLOTS], ['house', HOUSES], ['shop', SHOPS], ['site', Object.values(SITES)]]) for (const p of l) { p.t = t; p.c = Math.cos(p.h); p.s = Math.sin(p.h); PADS.push(p); const R = Math.hypot(p.w, p.d) / 2 + PADREACH; for (let u = Math.floor((p.x - R) / C); u <= Math.floor((p.x + R) / C); u++) for (let v = Math.floor((p.z - R) / C); v <= Math.floor((p.z + R) / C); v++) { const mx = (u + 0.5) * C - p.x, mz = (v + 0.5) * C - p.z, a = Math.max(0, Math.abs(mx * p.c - mz * p.s) - p.w / 2 - C * 0.7072), b = Math.max(0, Math.abs(mx * p.s + mz * p.c) - p.d / 2 - C * 0.7072); if (a > PADREACH || b > PADREACH) continue; const c = into(u, v); c.padsFar.push(p); if (!a && !b) c.pads.push(p); } }
export function padAt(x, z) { const c = cellOf(x, z); if (c) for (const p of c.pads) { const a = x - p.x, b = z - p.z; if (Math.abs(a * p.c - b * p.s) <= p.w / 2 && Math.abs(a * p.s + b * p.c) <= p.d / 2) return p; } return null; }
export function plotAt(x, z) { const p = padAt(x, z); return p && p.t === 'plot' ? p.idx : -1; }

/* ---------- the ground ---------- */
export const STEP = 4, N = AREA / STEP; // the land between the roads is a net with a knot every 4 metres
// how the builders shaped the land: level under roads and plots, and back to nature within a few steps
export function knot(x, z) { const f = inBasin(x, z); if (!f) return dry(x, z); const y = dry(x, z); return Math.min(y, y + (BASIN.deep - y) * f); }
function dry(x, z) {
  const c = cellOf(x, z); if (!c) return terrain(x, z); let W = 0, S = 0, sunk = 0, deep = 0, cap = Infinity; // cap: the land beside a street stays below the edge of its pavement, so no grass grows through it
  const town = (x + 190) * (x + 190) + (z - 600) * (z - 600) < 430 * 430; let seen = null; // for each road only its nearest piece counts. town: there the open ground is paved as well, level with the pavements
  for (const s of c.far) { const r = s.r; if (r.air) continue; const t = clamp(((x - s.x) * s.dx + (z - s.z) * s.dz) * s.q, 0, 1), d = Math.hypot(x - s.x - s.dx * t, z - s.z - s.dz * t); if (seen) { const o = seen.get(r); if (o && o.d <= d) continue; } else seen = new Map(); seen.set(r, { d, y: s.y + s.dy * t, on: s.s0 + s.l * t }); }
  let mouth = 0, lid = Infinity; for (const n of c.nodes) { if (n.bulb) { const r = n.arms[0].r, d = Math.max(0, Math.hypot(x - n.x, z - n.z) - n.bulb + r.half), o = seen?.get(r); if (!o || d < o.d) (seen ||= new Map()).set(r, { d, y: n.y, on: n.arms[0].out > 0 ? 0 : r.len }); } else mouth ||= atJunction(n, x, z); }
  if (seen) for (const [r, o] of seen) { const w = r.half + r.walk; if (onDeck(r, o.on)) { if (o.d < w + 1.5) lid = Math.min(lid, o.y - 0.9); continue; } const wild = r.kind === 'dirt' || r.kind === 'road', F = wild ? REACH * 1.5 : REACH, y = o.y + (r.kind === 'dirt' ? 0 : LAND) - 0.03, e = Math.max(0.02, o.d - w) / F, out = o.d - w; if (e >= 1) continue; if (out < 4.5) cap = Math.min(cap, y - (town ? 0.03 : 0.12) + (out > 0 ? out * 0.15 : Math.max(-0.5, out * 0.6))); const g = ((1 - e) * (1 - e)) / (e * e); W += g; S += g * y; const inn = r.half + 0.9 - o.d; if (inn > 0) { const k = Math.min(0.62, 0.16 + inn * 0.12); deep = sunk ? Math.min(deep, y - k) : y - k; sunk = Math.max(sunk, k); } }
  for (const p of c.padsFar) { const a = x - p.x, b = z - p.z, u = Math.abs(a * p.c - b * p.s) - p.w / 2, v = Math.abs(a * p.s + b * p.c) - p.d / 2, d = Math.hypot(Math.max(0, u), Math.max(0, v)), y = p.y + LAND - 0.03; if (d >= PADREACH) continue; if (d === 0 && !sunk) { const k = Math.min(0.5, 0.05 - Math.max(u, v) * 0.12); return Math.min(y - k, cap); } const e = Math.max(0.02, d) / PADREACH, g = ((1 - e) * (1 - e)) / (e * e); W += g; S += g * y; }
  if (sunk) return Math.min(deep, lid); if (mouth && W) { let lo = S / W, q = 1e9; for (const o of seen?.values() || []) if (o.d < q) { q = o.d; lo = Math.min(S / W, o.y); } return Math.min(lid, cap, lo - 0.45); } const t = terrain(x, z); return Math.min(lid, cap, W ? (S + t) / (W + 1) : t);
}
const nets = new Map(); // heights of one square, (N + 1) x (N + 1), worked out when somebody comes near
export function net(i, j) { const k = key(i, j); let n = nets.get(k); if (n) return n; n = new Float32Array((N + 1) * (N + 1)); for (let b = 0; b <= N; b++) for (let a = 0; a <= N; a++) n[b * (N + 1) + a] = knot((i - 0.5) * AREA + a * STEP, (j - 0.5) * AREA + b * STEP); nets.set(k, n); return n; }
export function* netSlowly(i, j) { const k = key(i, j); if (nets.has(k)) return nets.get(k); const n = new Float32Array((N + 1) * (N + 1)); for (let b = 0; b <= N; b++) { for (let a = 0; a <= N; a++) n[b * (N + 1) + a] = knot((i - 0.5) * AREA + a * STEP, (j - 0.5) * AREA + b * STEP); if (b % 5 === 4) yield; } nets.set(k, n); return n; }
// all squares with a road, from the middle of the city outwards, a small piece at a time: the city program works them out while it has nothing to do, so nobody has to wait for a square nobody was in before
export function* netsAhead() { const l = [...squares.values()].filter((q) => q.through.length && !nets.has(key(q.i, q.j))).sort((a, b) => Math.hypot(a.i, a.j - 5) - Math.hypot(b.i, b.j - 5)); for (const q of l) yield* netSlowly(q.i, q.j); }
const spare = { y: 0, nx: 0, ny: 1, nz: 0 };
function netAt(x, z, o) { const i = Math.round(x / AREA), j = Math.round(z / AREA), n = net(i, j), u = (x - (i - 0.5) * AREA) / STEP, v = (z - (j - 0.5) * AREA) / STEP, a = Math.min(N - 1, Math.max(0, Math.floor(u))), b = Math.min(N - 1, Math.max(0, Math.floor(v))), p = u - a, q = v - b, k = b * (N + 1) + a, y00 = n[k], y10 = n[k + 1], y01 = n[k + N + 1], y11 = n[k + N + 2]; let gx, gz; if (p + q <= 1) { gx = y10 - y00; gz = y01 - y00; o.y = y00 + gx * p + gz * q; } else { gx = y11 - y01; gz = y11 - y10; o.y = y11 - gx * (1 - p) - gz * (1 - q); } gx /= STEP; gz /= STEP; const l = 1 / Math.sqrt(gx * gx + gz * gz + 1); o.nx = -gx * l; o.ny = l; o.nz = -gz * l; return o; }
export const netY = (x, z) => netAt(x, z, spare).y; // the bare ground, whatever is built on it
const wet = new Map(); // water level by 8 metre squares, only where there is water
export function waterLevel(x, z) { const k = key(Math.floor(x / 8) * 1, 0) * 4096 + Math.floor(z / 8) + 2048; let w = wet.get(k); if (w === undefined) { if (wet.size > 60000) wet.clear(); w = waterAt((Math.floor(x / 8) + 0.5) * 8, (Math.floor(z / 8) + 0.5) * 8) ?? (riverAt(x, z)?.d < 12 || toSea(x, z) < 12 || lakeAt(x, z) < 12 ? waterAt(x, z) ?? NaN : NaN); wet.set(k, w); } return w === w ? w : null; }
/* A dirt track is not flat: two ruts, a hump between them, bumps, long waves, and stretches where rain has left it soft and deep.
   s metres along it and o metres from its middle; gives how much higher or lower the ground is there. It runs out level at its ends, at bridges and at the edges */
export function ruts(r, s, o) {
  const a = Math.abs(o), e = Math.min(1, (3.5 - a) / 0.8); if (e <= 0) return 0; const m = Math.min(s - (r.t0 || 0), r.len - (r.t1 || 0) - s); let f = Math.min(1, (m - 1) / 8); if (f <= 0) return 0; for (const d of r.decks) f = Math.min(f, Math.max(0, (s < d[0] ? d[0] - s : s > d[1] ? s - d[1] : 0) / 8)); if (f <= 0) return 0;
  const c = (a - 1.05) / 0.5, rut = c * c < 1 ? (1 - c * c) * (1 - c * c) : 0, k = r.id * 7.13; return f * e * (-(0.055 + 0.1 * ruts.mud(r, s)) * rut + (a < 0.55 ? 0.04 * (1 - a / 0.55) : 0) + 0.13 * noise(s / 8.5, k, 811) + 0.045 * noise(s / 2.6, o / 1.6 + k, 812));
}
ruts.mud = (r, s) => clamp((noise(s / 21, r.id * 3.7, 813) - 0.12) * 3.2, 0, 1);
/* What is under a place. y: how high you are, so that somebody under a bridge gets the road below and somebody on it the bridge.
   Fills and returns out: { y, nx, ny, nz, kind: road pave grass dirt sand gravel deck, water: its level or null, deck, road: the road's number or -1 } */
// a junction that stands on posts, because every road leaves it over a bridge: whoever is below it is not on it
const inAir = (n) => (n.air ??= !n.bulb && n.arms.length > 1 && n.arms.every((a) => onDeck(a.r, a.out > 0 ? a.T + 0.5 : a.r.len - a.T - 0.5)));
export function surface(x, z, y = Infinity, out = {}) {
  const c = cellOf(x, z), top = y + 0.6; out.deck = false; out.road = -1; out.water = null; let best = null, bd = 9, bt = 0, up = null, uy = -Infinity, ut = 0, ud = 9;
  if (c) for (const s of c.seg) { const r = s.r, t = clamp(((x - s.x) * s.dx + (z - s.z) * s.dz) * s.q, 0, 1), ex = x - s.x - s.dx * t, ez = z - s.z - s.dz * t, w = r.half + r.walk, d2 = ex * ex + ez * ez; if (d2 > w * w) continue; const d = Math.sqrt(d2); if (r.decks.length && onDeck(r, s.s0 + s.l * t)) { const h = s.y + s.dy * t + (d > r.half ? LAND : 0); const k = d - r.half; /* of two at about the same height the closer one counts, not the higher one */ if (h <= top && (Math.abs(h - uy) < 1.4 ? k < ud : h > uy)) { up = s; uy = h; ut = t; ud = k; } continue; } const k = d - r.half; if (k < bd) { bd = k; best = s; bt = t; } }
  if (up && !(best && (Math.abs(best.y + best.dy * bt - uy) < 1.4 ? bd < ud : best.y + best.dy * bt > uy))) { const l = 1 / Math.sqrt((up.dy / up.l) ** 2 + 1), g = up.dy / up.l; out.y = uy; out.nx = (-g * up.dx * l) / up.l; out.ny = l; out.nz = (-g * up.dz * l) / up.l; out.kind = 'deck'; out.deck = true; out.road = up.r.id; return out; }
  if (c && c.nodes.length && (!best || bd > 0)) for (const n of c.nodes) { if (n.y > top && inAir(n)) continue; const w = atJunction(n, x, z); if (w === 1 || (w === 2 && !best)) { const r = n.arms[0].r; out.y = (best && w === 1 ? best.y + best.dy * bt : n.y) + (w === 2 ? LAND : 0); out.nx = out.nz = 0; out.ny = 1; out.kind = w === 1 ? 'road' : 'pave'; out.road = (best?.r || r).id; return out; } }
  if (best) { const r = best.r, g = best.dy / best.l, l = 1 / Math.sqrt(g * g + 1), walk = bd > 0; out.y = best.y + best.dy * bt + (walk && r.kind !== 'dirt' ? LAND : 0); out.nx = (-g * best.dx * l) / best.l; out.ny = l; out.nz = (-g * best.dz * l) / best.l; if (r.kind === 'dirt') { const s = best.s0 + best.l * bt, o = ((x - best.x) * best.dz - (z - best.z) * best.dx) / best.l, y0 = ruts(r, s, o); out.y += y0; if (y0) { const gs = g + (ruts(r, s + 0.3, o) - y0) / 0.3, go = (ruts(r, s, o + 0.3) - y0) / 0.3, dx = best.dx / best.l, dz = best.dz / best.l, n = 1 / Math.sqrt(gs * gs + go * go + 1); out.nx = -(gs * dx + go * dz) * n; out.ny = n; out.nz = -(gs * dz - go * dx) * n; } } out.kind = r.kind === 'dirt' ? 'dirt' : walk ? (r.kind === 'road' ? 'gravel' : 'pave') : 'road'; out.road = r.id; if (walk) climb(c, x, z, out); return out; }
  const p = c && padAt(x, z); if (p) { out.y = p.y + LAND; out.nx = 0; out.ny = 1; out.nz = 0; out.kind = p.t === 'plot' || p.t === 'house' ? 'grass' : 'pave'; rise(p, x, z, out); return out; }
  netAt(x, z, out); out.water = waterLevel(x, z); out.kind = out.y < 2.6 && toSea(x, z) < 70 ? 'sand' : { field: 'dirt', city: 'pave' }[landUse(x, z)] || 'grass'; if (c) climb(c, x, z, out); return out;
}
export const groundAt = (x, z) => surface(x, z, -Infinity, spare).y; // the ground itself, below any bridge
export const landY = (x, z, y = Infinity) => surface(x, z, y, spare).y;
// what grows where nobody has built
export function landUse(x, z) { const m = toHills(x, z); if (m > 30) return 'forest'; if ((x + 190) * (x + 190) + (z - 600) * (z - 600) < 430 * 430) return 'city'; if (m > -330) return noise(x / 260, z / 260, 51) > -0.05 ? 'field' : noise(x / 90, z / 90, 52) > 0.1 ? 'forest' : 'meadow'; return 'meadow'; }

/* ---------- roads for driving ---------- */
// the road nearest to a place: { r, s: metres along it, d: metres from its middle, side: +1 on the left of its direction }
export function roadNear(x, z, reach = 400, fits = (r) => !r.air) { let best = null; for (let R = 1; R * C < reach + C; R *= 2) { const i0 = Math.floor((x - R * C) / C), i1 = Math.floor((x + R * C) / C), j0 = Math.floor((z - R * C) / C), j1 = Math.floor((z + R * C) / C); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const c = cells.get(key(i, j)); if (c) for (const s of c.far) { if (!fits(s.r)) continue; const t = clamp(((x - s.x) * s.dx + (z - s.z) * s.dz) * s.q, 0, 1), ex = x - s.x - s.dx * t, ez = z - s.z - s.dz * t, d = Math.hypot(ex, ez); if (!best || d < best.d) best = { r: s.r, s: s.s0 + s.l * t, d, side: s.dx * ez - s.dz * ex < 0 ? 1 : -1 }; } } if (best && best.d < R * C) return best; } return best && best.d <= reach ? best : null; }
export const laneOf = (r) => (r.lanes > 2 ? r.half - 3.2 : r.lanes > 1 ? r.half * (1 - 0.55 / r.lanes) : r.half * 0.52); // from the middle of the road to the middle of the outer lane
// a place in the left lane, driving along the road (way 1) or back (way -1)
export function lane(r, s, way = 1, off = laneOf(r)) { const p = along(r, s), x = p.x + p.dz * off * way, z = p.z - p.dx * off * way; return { x, z, y: p.y, h: Math.atan2(p.dx * way, p.dz * way), road: r.id }; }
export function nearestRoad(x, z) { const o = roadNear(x, z, 9000, (r) => !r.air && r.kind !== 'dirt') || { r: ROADS[0], s: 20, side: 1 }, e = Math.min(16, o.r.len / 2); let s = clamp(o.s, e, o.r.len - e); if (onDeck(o.r, s)) s = s < o.r.len / 2 ? e : o.r.len - e; return lane(o.r, s, o.side); }
export function roadAt(x, z, y = Infinity) { const o = surface(x, z, y, {}); if (o.road < 0 || o.kind === 'pave') return null; const r = ROADS[o.road]; return { id: r.id, name: r.name, kind: r.kind, half: r.half }; }
export const onRoad = (x, z) => { const k = surface(x, z, Infinity, spare).kind; return k === 'road' || k === 'deck'; };
export function nearJunction(x, z, least = 3) { let b = null, bd = Infinity; const o = roadNear(x, z, 1500); if (o && o.r.a) for (const n of [o.r.a, o.r.b, ...o.r.a.e.flatMap((e) => [e.a, e.b]), ...o.r.b.e.flatMap((e) => [e.a, e.b])]) if (n.e.length >= least) { const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; b = n; } } if (!b) for (const n of JUNCTIONS) if (n.e.length >= least) { const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; b = n; } } return b; }
// the way from one place to another along the streets: a list of { x, z, y }
export function routeTo(from, to) {
  const A = roadNear(from.x, from.z, 9000), B = roadNear(to.x, to.z, 9000); if (!A || !B) return []; const part = (r, s0, s1) => { const o = [], n = Math.max(1, Math.ceil(Math.abs(s1 - s0) / 20)); for (let i = 0; i <= n; i++) { const p = along(r, s0 + ((s1 - s0) * i) / n); o.push({ x: p.x, z: p.z, y: p.y }); } return o; };
  if (A.r === B.r) return part(A.r, A.s, B.s); const cost = (r) => (r.len / KINDS[r.kind].speed) * (r.kind === 'dirt' ? 3 : 1), g = new Map(), from2 = new Map(), done = new Set(), heap = [], push = (n, c, via) => { if (c < (g.get(n) ?? Infinity)) { g.set(n, c); from2.set(n, via); const f = c + Math.hypot(n.x - to.x, n.z - to.z) / 100; let i = heap.push({ n, f }) - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p].f <= heap[i].f) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } } }, pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { const a = 2 * i + 1, b = a + 1; let m = i; if (a < heap.length && heap[a].f < heap[m].f) m = a; if (b < heap.length && heap[b].f < heap[m].f) m = b; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t.n; };
  const v = (r) => cost(r) / r.len; push(A.r.a, A.s * v(A.r), null); push(A.r.b, (A.r.len - A.s) * v(A.r), null); const end = new Map([[B.r.a, B.s * v(B.r)], [B.r.b, (B.r.len - B.s) * v(B.r)]]); let best = Infinity, last = null;
  while (heap.length) { const n = pop(); if (done.has(n)) continue; done.add(n); const c = g.get(n); if (c >= best) break; if (end.has(n) && c + end.get(n) < best) { best = c + end.get(n); last = n; } for (const e of n.e) { const o = e.a === n ? e.b : e.a; if (!done.has(o)) push(o, c + cost(e), { e, n }); } }
  if (!last) return []; const legs = []; for (let n = last; from2.get(n); n = from2.get(n).n) legs.push({ e: from2.get(n).e, to: n }); legs.reverse(); const first = legs.length ? (legs[0].e.a === legs[0].to ? legs[0].e.b : legs[0].e.a) : last, out = part(A.r, A.s, first === A.r.a ? 0 : A.r.len); for (const { e, to: t } of legs) out.push(...part(e, e.a === t ? e.len : 0, e.a === t ? 0 : e.len).slice(1)); out.push(...part(B.r, last === B.r.a ? 0 : B.r.len, B.s).slice(1)); return out;
}
/* ---------- names ---------- */
export function districtAt(x, z) { let b = null, bd = Infinity; for (let i = 0; i < ZONES.length; i++) { const d = Math.hypot(ZONES[i][0] - x, ZONES[i][1] - z); if (d < bd) { bd = d; b = DISTRICT_NAMES[i]; } } return b; }
const ZONES = DISTRICT_NAMES.map((_, i) => { let x = 0, z = 0, n = 0; for (const p of PLOTS) if (p.zone === i) { x += p.x; z += p.z; n++; } return n ? [x / n, z / n] : [-250, 480]; });
/* ---------- everything in one square ---------- */
const squares = new Map(); for (const [t, l] of [['plots', PLOTS], ['houses', HOUSES], ['shops', SHOPS], ['sites', Object.values(SITES)], ['junctions', JUNCTIONS], ['parks', PARKS]]) for (const p of l) near(Math.round(p.x / AREA), Math.round(p.z / AREA))[t].push(p); for (const r of ROADS) { const m = along(r, r.len / 2); near(Math.round(m.x / AREA), Math.round(m.z / AREA)).roads.push(r); r.mid = [m.x, m.z]; }
for (const r of ROADS) for (let i = 0; i + 1 < r.p.length; i++) near(Math.round((r.p[i][0] + r.p[i + 1][0]) / 2 / AREA), Math.round((r.p[i][1] + r.p[i + 1][1]) / 2 / AREA)).segs.push({ r, i }); for (const q of squares.values()) q.through = [...new Set(q.segs.map((s) => s.r))]; // every road that runs through it, long ones too
export function near(i, j) { const k = key(i, j); let q = squares.get(k); if (!q) squares.set(k, (q = { i, j, plots: [], houses: [], shops: [], sites: [], junctions: [], parks: [], roads: [], segs: [], through: [] })); return q; }

/* ---------- bridges: what is solid about them ---------- */
const isDeckAt = (r, s) => r.decks.some((d) => s >= d[0] - 0.01 && s <= d[1] + 0.01);
// where a pillar of a bridge stands: not on a road below it
export const PILLAR = { r: 0.95 }, pillarGap = (r) => (r.air ? 30 : 24);
const LOOK = {}, overLane = (p) => { for (let k = 0; k < 8; k++) { const o = surface(p.x + Math.sin(k * 0.785) * 1.2, p.z + Math.cos(k * 0.785) * 1.2, p.y - 1.2, LOOK); if ((o.kind === 'road' || o.kind === 'deck') && o.y < p.y - 2) return true; } return false; }; // also not in a lane of another bridge
export function pillarsOf(r, s) { const o = along(r, s, {}), w = r.half + r.walk, list = r.half > 6 ? [-0.55, 0.55] : [0]; return list.map((f) => { const x = o.x + o.dz * w * f, z = o.z - o.dx * w * f; return { x, z, y: o.y }; }).filter((p) => { const q = roadNear(p.x, p.z, 30, (e) => e !== r && !e.air); return (!q || q.d > q.r.half + 1.4 || isDeckAt(q.r, q.s)) && !overLane(p); }); }
// where a bridge has a parapet between s0 and s1 on one side: not where another road joins it, and not where a flyover still lies level with the street
export function rails(r, s0, s1, side) {
  const key = `${s0},${s1},${side}`, had = (r.rl ||= new Map()).get(key); if (had) return had; const out = [], n = Math.max(1, Math.round((s1 - s0) / 2.5)), w = r.half + r.walk; let from = null;
  for (let i = 0; i <= n; i++) { const a = s0 + ((s1 - s0) * i) / n, o = along(r, s0 + ((s1 - s0) * Math.min(n - 0.5, i + 0.5)) / n, {}), x = o.x + o.dz * w * side, z = o.z - o.dx * w * side, free = i === n || AIR.some((q) => { if (q === r) return false; const e = nearOn(q, x, z); return e.d < q.half + 0.9 && Math.abs(e.y - o.y) < 1.5; }) || !!beside(r, x, z, o.y) || (r.air && o.y - groundAt(x, z) < 0.3 && !!roadNear(x, z, 12, (q) => !q.air)); if (free) { if (from !== null) out.push([from, a]); from = null; } else if (from === null) from = a; }
  if (r.rl.size > 400) r.rl.clear(); r.rl.set(key, out); return out;
}
const beside = (r, x, z, y) => { const q = roadNear(x, z, 12, (e) => e !== r && !e.air); return q && q.d < q.r.half + 0.9 && Math.abs(along(q.r, q.s, {}).y - y) < 1.2; };
function nearOn(r, x, z) { let d = Infinity, y = 0; for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i], b = r.p[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), e = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (e < d) { d = e; y = a[2] + (b[2] - a[2]) * t; } } return { d, y }; }
// works out ahead, in small steps, what blockPlan(i, j) is going to need
export function* readySlowly(i, j) {
  for (const { r, i: v } of near(i, j).segs) { const s0 = Math.max(r.L[v], r.t0 || 0), s1 = Math.min(r.L[v + 1], r.len - (r.t1 || 0)); if (s1 - s0 < 0.05 || !(r.air || isDeckAt(r, (s0 + s1) / 2))) continue; for (const e of [1, -1]) { rails(r, s0, s1, e); yield; } }
  for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (a || b) yield* netSlowly(i + a, j + b);
}
// parapets and pillars whose middle lies in square (i, j), as turned boxes
export function bridgeWalls(i, j) {
  const out = []; for (const { r, i: v } of near(i, j).segs) {
    const s0 = Math.max(r.L[v], r.t0 || 0), s1 = Math.min(r.L[v + 1], r.len - (r.t1 || 0)), m = (s0 + s1) / 2; if (s1 - s0 < 0.05 || !(r.air || isDeckAt(r, m))) continue; const o = along(r, m, {}), w = r.half + r.walk + 0.2, top = r.walk ? LAND : 0, h = Math.atan2(o.dx, o.dz), ya = along(r, s0, {}).y, yb = along(r, s1, {}).y;
    for (const e of [1, -1]) for (const [a, b] of rails(r, s0, s1, e)) { const f = along(r, (a + b) / 2, {}), t = (a + b) / 2 - s0, u = (s1 - s0) || 1, y = ya + ((yb - ya) * t) / u, up = (Math.abs(yb - ya) * (b - a)) / u / 2; out.push({ x: f.x + o.dz * w * e, z: f.z - o.dx * w * e, h, W: 0.4, L: b - a + (r.air ? 0.1 : 0.3), y0: y - up - 1, y1: y + up + top + 0.95, low: true }); }
    const D = r.air ? 1.5 : 1.1, thick = { x: o.x, z: o.z, h, W: w * 2, L: s1 - s0, y0: Math.min(ya, yb) - D, y1: Math.min(ya, yb) - 0.12, roof: true }; const g = groundAt(o.x, o.z); if (o.y - g > 2.6) out.push(thick); if (o.y - g < 4 && waterLevel(o.x, o.z) === null) continue; const gap = pillarGap(r); for (let s = (Math.floor(s0 / gap) + 1) * gap; s < s1 + 0.01; s += gap) for (const p of pillarsOf(r, s)) out.push({ x: p.x, z: p.z, h, W: 1.8, L: 1.8, y0: groundAt(p.x, p.z) - 3, y1: p.y - D, under: true });
  }
  return out;
}
