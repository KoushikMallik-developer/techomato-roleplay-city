// Where the land meets the water, and the wild land in the hills: walks along the river and the beach, piers and jetties, umbrellas and loungers, reeds,
// stones, dune grass, rocks and dead wood in the forests, view points. Like everything in shared/ it is worked out the same on the server and in the browser.
import { AREA, SITES, LAND, surface, toWorld, padAt, roadNear, riverAt, lakeAt, toSea, toHills, landUse, landY, hash2 } from './world.js';
import { noise } from './terrain.js';
import { parkAt } from './parks.js';
import { WALKS, PIERS, JETTIES, VIEWS } from './shore.data.js';
export { WALKS, PIERS, JETTIES, VIEWS };

const pick = (l, f) => l[Math.min(l.length - 1, Math.floor(f * l.length))], ID = { x: 0, z: 0, h: 0, c: 1, s: 0 }, S = {}, turn = (p) => ({ ...p, c: Math.cos(p.h), s: Math.sin(p.h) });
export const WIDTH = { river: 3.2, lake: 2.6, beach: 3.8 }; // of the walks, in metres
export const PIER = { w: 7, end: 9.5, up: 0.32 }, JETTY = { w: 2.2, in: 5.5 }, DECK = { w: 9, d: 6 }; // end: half the width of the platform at the end of a pier
const SUN = [0xf2c14a, 0xe8604c, 0x3f9bb5, 0xf4efe2, 0x4fa58a, 0xf09ab4, 0x4a6fb5], ROCK = [0xb4ada2, 0xa69f95, 0xc2bbae, 0x9a958d], PALE = [0xf4e9bf, 0xe9dcae, 0xf6efcf], REED = [0xb8d890, 0xa8cc7c, 0xd0dc98, 0x9cc070], LEAF = [0xffffff, 0xe8f0c8, 0xd8e8b8, 0xf4f0d0];
const POSTS = Object.values(SITES).filter((s) => s.id.startsWith('post_')), H = SITES.harbour, nearHarbour = (x, z, r = 100) => (x - H.x) ** 2 + (z - H.z) ** 2 < r * r;

// the pieces of the walks by square: { w: walk, i: from this point to the next }
const by = new Map(), slot = (m, x, z) => { const k = Math.round(x / AREA) * 4096 + Math.round(z / AREA); let l = m.get(k); if (!l) m.set(k, (l = [])); return l; };
for (const w of WALKS) for (let i = 0; i + 1 < w.pts.length; i++) slot(by, (w.pts[i][0] + w.pts[i + 1][0]) / 2, (w.pts[i][1] + w.pts[i + 1][1]) / 2).push({ w, i });
const piers = PIERS.map((p) => turn({ ...p, y: landY(p.x, p.z) + PIER.up })), jetties = JETTIES.map(turn), views = VIEWS.map((p) => { const q = turn({ ...p }); for (let v = -9; v <= -4; v += 1) for (const u of [-1.6, 0, 1.6]) { const [x, z] = toWorld(q, u, v); q.y = Math.max(q.y, landY(x, z)); } return q; });
const local = (p, x, z) => { const a = x - p.x, b = z - p.z; return [a * p.c - b * p.s, a * p.s + b * p.c]; };
// how far a place is from the middle of the nearest walk, at most `far`
export function walkNear(x, z, far = 6) {
  let best = far; const I = Math.round(x / AREA), J = Math.round(z / AREA), X = x - I * AREA, Z = z - J * AREA, e = AREA / 2 - far - 4; for (let i = X < -e ? -1 : 0; i <= (X > e ? 1 : 0); i++) for (let j = Z < -e ? -1 : 0; j <= (Z > e ? 1 : 0); j++) { const l = by.get((I + i) * 4096 + J + j); if (l) for (const q of l) { const [ax, az] = q.w.pts[q.i], [bx, bz] = q.w.pts[q.i + 1], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), d = Math.sqrt((x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2); if (d < best) best = d; } } return best;
}
// is there a walk, a pier, a jetty or a view point here? r: with so much room around it
export function built(x, z, r = 0) {
  if (walkNear(x, z, 2 + r) < 2 + r) return true; for (const p of piers) if (Math.abs(x - p.x) + Math.abs(z - p.z) < 300) { const [u, v] = local(p, x, z); if (Math.abs(u) < PIER.w / 2 + r && v > -3 - r && v < p.len + 12) return true; }
  for (const p of jetties) if (Math.abs(x - p.x) + Math.abs(z - p.z) < 50) { const [u, v] = local(p, x, z); if (Math.abs(u) < JETTY.w / 2 + r + 0.4 && v > -JETTY.in - 5 && v < p.len + r) return true; }
  for (const p of views) if (Math.abs(x - p.x) + Math.abs(z - p.z) < 60) { const [u, v] = local(p, x, z); if (Math.abs(u) < DECK.w / 2 + r + 1 && v > -9 - r && v < DECK.d / 2 + r + 26) return true; } // nothing stands in the view either
  return false;
}

const done = new Map(), EMPTY = { trees: [], lamps: [], solid: [], decks: [], paths: [], put: {}, big: [] };
/* ---------- one square ---------- */
function* lay(i, j) {
  const cx = i * AREA, cz = j * AREA, half = AREA / 2, sea = toSea(cx, cz), hill = toHills(cx, cz), R = riverAt(cx, cz), lake = lakeAt(cx, cz), segs = by.get(i * 4096 + j) || [];
  const mine = (x, z) => Math.round(x / AREA) === i && Math.round(z / AREA) === j, some = piers.filter((p) => Math.abs(p.x - cx) + Math.abs(p.z - cz) < 420), jet = jetties.filter((p) => mine(p.x, p.z)), see = views.filter((p) => mine(p.x, p.z));
  const wet = (R && R.d < 90) || lake < 90, beach = sea < 160 && sea > -200, wild = hill > -420 || landUse(cx, cz) === 'forest'; if (!segs.length && !wet && !beach && !wild && !some.length && !see.length) return EMPTY;
  const o = { trees: [], lamps: [], solid: [], decks: [], paths: [], put: {}, big: [] }, put = (n, x, y, z, h = 0, s = 1, t = 1, c = 0xffffff, own = 0) => { (o.put[n] ||= []).push(x, y, z, h, s, t, c, own); }, block = (x, z, y, h, W, L, top, low) => o.solid.push({ x, z, h, W, L, y0: y - 0.5, y1: y + top, ...(low && { low: true }) });
  const deck = (p, u, v, W, L, y, all) => { const [x, z] = toWorld(p, u, v); if (all || mine(x, z)) o.decks.push({ x, z, h: p.h, W, L: L + 0.06, y0: y - 0.4, y1: y, y }); }, fence = (p, u0, v0, u1, v1, y, all, top = 1.05) => { const n = Math.max(1, Math.ceil(Math.max(Math.abs(u1 - u0), Math.abs(v1 - v0)) / 12)); for (let q = 0; q < n; q++) { const a = (q + 0.5) / n, [x, z] = toWorld(p, u0 + (u1 - u0) * a, v0 + (v1 - v0) * a); if (all || mine(x, z)) o.solid.push({ x, z, h: p.h, W: Math.max(0.14, Math.abs(u1 - u0) / n), L: Math.max(0.14, Math.abs(v1 - v0) / n), y0: y - 0.3, y1: y + top }); } };
  const pierAt = (x, z, r) => some.some((p) => { const [u, v] = local(p, x, z); return Math.abs(u) < r && v > -4 && v < p.len + 14; });

  /* walks */
  for (const { w, i: a } of segs) {
    const P = w.pts, [ax, az] = P[a], [bx, bz] = P[a + 1], L = Math.sqrt((bx - ax) ** 2 + (bz - az) ** 2), dx = (bx - ax) / L, dz = (bz - az) / L, nx = -dz * w.side, nz = dx * w.side, W = WIDTH[w.kind], sandy = w.kind === 'beach', id = Math.round(P[0][0] + P[0][1]); // n points away from the water
    o.paths.push({ p: ID, a: P[a], b: P[a + 1], before: P[a - 1] || null, after: P[a + 2] || null, w: W, m: sandy ? 'boards' : 'paved', up: 0.07 }); const at = (t, off) => [ax + dx * L * t + nx * off, az + dz * L * t + nz * off], h = Math.atan2(-nx, -nz); /* looks at the water */ const g = hash2(id, a, 801);
    if (a % 4 === 1) { const [x, z] = at(0.5, W / 2 + 0.55), y = landY(x, z); if (!padAt(x, z)) { o.lamps.push({ x, z, y, h: 0, big: false, park: true }); block(x, z, y, 0, 0.28, 0.28, 4.6); } }
    if (a % 5 === 3) { const [x, z] = at(0.5, W / 2 + 0.6), y = landY(x, z); if (!padAt(x, z)) { put('bench', x, y, z, h); block(x, z, y, h, 1.9, 0.55, 0.9, true); const [X, Z] = at(0.95, W / 2 + 0.5); if (a % 10 === 3) { put('bin', X, landY(X, Z), Z, h, 1, 1, sandy ? 0x3f7f96 : 0x35403a); block(X, Z, landY(X, Z), h, 0.6, 0.6, 1.05, true); } } }
    if (w.kind === 'river') { // a railing on the side of the water, open where a jetty begins
      if (!jetties.some((p) => (p.x - (ax + bx) / 2) ** 2 + (p.z - (az + bz) / 2) ** 2 < 169 && Math.abs((p.x - ax) * dx + (p.z - az) * dz - L / 2) < L / 2 + 1.4)) { const n = Math.max(1, Math.round(L / 2)); for (let q = 0; q < n; q++) { const [x, z] = at((q + 0.5) / n, -W / 2 - 0.25), [xa, za] = at(q / n, -W / 2 - 0.25), [xb, zb] = at((q + 1) / n, -W / 2 - 0.25), y = (landY(xa, za) + landY(xb, zb)) / 2; put('railing', x, y, z, h, L / n / 2, 2 / (L / n), 0x2c3a40); block(x, z, y, h, L / n, 0.12, 1.02, true); } }
      if (a % 6 === 5 && g < 0.8) { const [x, z] = at(0.5, W / 2 + 2.6); if (!padAt(x, z) && !roadClose(x, z, 1.6)) { const y = landY(x, z); o.trees.push({ x, y, z, s: 0.95 + g * 0.5, k: 0, grows: pick(['bloom', 'maple', 'oak', 'autumn', 'bloom'], hash2(id, 1, 802)), park: true }); block(x, z, y, 0, 0.4, 0.4, 4); } }
    } else if (w.kind === 'lake' && a % 4 === 3) { const [x, z] = at(0.5, W / 2 + 2.4), y = landY(x, z); if (!padAt(x, z) && !roadClose(x, z, 1.6)) { o.trees.push({ x, y, z, s: 1.1 + g * 0.5, k: 0, grows: 'neem', park: true }); block(x, z, y, 0, 0.4, 0.4, 4); } }
    if (sandy) {
      if (a % 3 === 0) { const [x, z] = at(0.5, W / 2 + 2.2), y = landY(x, z); if (!padAt(x, z) && !roadClose(x, z, 1.4)) { o.trees.push({ x, y: y - 0.05, z, s: 0.95 + g * 0.45, k: 0, grows: 'palm' }); block(x, z, y, 0, 0.36, 0.36, 5); } }
      // umbrellas in rows, two loungers each. More of them where a pier is close
      const busy = piers.some((p) => Math.abs(p.x - ax) + Math.abs(p.z - az) < 420) ? 0.86 : 0.3, sand = (x, z) => { const s = toSea(x, z); return s > 13 && s < 54 && !pierAt(x, z, 7) && !nearHarbour(x, z) && (riverAt(x, z)?.d ?? 99) > 8; }, tower = a % 24 === 12, net = a % 30 === 20 || a % 30 === 21;
      if (tower) { const [x, z] = at(0.5, -40); if (sand(x, z)) { const y = landY(x, z); o.big.push({ t: 'tower', x, y, z, h, n: a }); block(x, z, y, h, 2.7, 2.7, 4.6); } }
      else if (net && a % 30 === 20) { const [x, z] = at(1, -30); if (sand(x, z)) { const y = landY(x, z); put('net', x, y, z, h + Math.PI / 2, 1, 1, pick(SUN, g)); for (const q of [-4.75, 4.75]) block(x + Math.sin(h) * q, z + Math.cos(h) * q, y, 0, 0.16, 0.16, 2.5); put('ball', x + 1.4, y, z + 2, 0, 1, 1, 0xf4efe2); } }
      if (!tower && !net) for (const [row, off] of [-14, -21, -28].entries()) { const q = hash2(id + row * 7, a, 803); if (q > busy) continue; const [x, z] = at(0.5 + (q * 7 % 1 - 0.5) * 0.12, off + (q * 13 % 1 - 0.5) * 0.8); if (!sand(x, z)) continue; const y = landY(x, z), c = pick(SUN, hash2(id + Math.floor(a / 9), 2, 804)), rx = Math.cos(h), rz = -Math.sin(h); put('sunshade', x, y, z, q * 6, 1, 1, c); for (const s of [-1, 1]) { const X = x + rx * s * 0.95 + Math.sin(h) * 0.35, Z = z + rz * s * 0.95 + Math.cos(h) * 0.35; put('lounger', X, landY(X, Z), Z, h + (q * 31 % 1 - 0.5) * 0.12, 1, 1, c === 0xf4efe2 ? 0x3f9bb5 : 0xf4efe2); } if (q * 17 % 1 < 0.3) { const X = x - rx * 2.1, Z = z - rz * 2.1; put('towel', X, landY(X, Z) + 0.02, Z, h + q * 2, 1, 1, pick(SUN, q * 23 % 1)); } if (q * 41 % 1 < 0.1) { const X = x + Math.sin(h) * 3.4, Z = z + Math.cos(h) * 3.4; put('castle', X, landY(X, Z), Z, q * 6); } }
      if (a % 40 === 16) { const [x, z] = at(0.5, -5.4); if (sand(x, z)) { const y = landY(x, z); o.big.push({ t: 'kiosk', x, y, z, h: h + Math.PI, n: a + id }); block(x, z, y, h, 4.4, 2.8, 3.4); } }
      if (a % 40 === 30) { const [x, z] = at(0.5, -4.2); if (sand(x, z)) { put('kayaks', x, landY(x, z), z, h + Math.PI / 2); block(x, z, landY(x, z), h + Math.PI / 2, 2, 3.4, 1.3); } }
      if (a % 20 === 8) { const [x, z] = at(0.5, -3.4); if (sand(x, z)) { put('shower', x, landY(x, z), z, h); block(x, z, landY(x, z), h, 0.3, 0.3, 2.3); } }
    }
  }
  yield;

  /* piers */
  for (const p of some) {
    const y = p.y, w = PIER.w / 2, E = PIER.end; for (let v = -1; v < p.len; v += 8) { const L = Math.min(8, p.len - v); deck(p, 0, v + L / 2, PIER.w, L, y); } deck(p, 0, p.len + E, E * 2, E * 2, y); const [mx, mz] = toWorld(p, 0, 4); if (mine(mx, mz)) o.big.push({ t: 'gate', ...p, n: 0 });
    for (const s of [-1, 1]) { fence(p, s * w, 3, s * w, p.len, y); fence(p, s * E, p.len, s * E, p.len + 2 * E, y); fence(p, s * w, p.len, s * E, p.len, y); } fence(p, -E, p.len + 2 * E, E, p.len + 2 * E, y);
    for (let v = 0; v < p.len; v += 12) { const L = Math.min(12, p.len - v), [x, z] = toWorld(p, 0, v + L / 2); if (mine(x, z)) o.big.push({ t: 'pier', x, y, z, h: p.h, L, n: v / 12, deep: v > 48 }); }
    for (let v = 9, q = 0; v < p.len - 4; v += 9, q++) for (const s of [-1, 1]) { const [x, z] = toWorld(p, s * (w - 0.35), v); if (!mine(x, z)) continue; if (q % 2 === (s > 0 ? 0 : 1)) { o.lamps.push({ x, z, y, h: 0, big: false, park: true, pier: true }); block(x, z, y, 0, 0.28, 0.28, 4.6); } else { put('bench', x, y, z, p.h - s * Math.PI / 2); block(x, z, y, p.h + Math.PI / 2, 1.9, 0.55, 0.9, true); } }
    const [ex, ez] = toWorld(p, 0, p.len + E); if (mine(ex, ez)) { o.big.push({ t: 'end', x: ex, y, z: ez, h: p.h, n: 1 }); block(ex, ez, y, p.h, 4.6, 4.6, 3.4); for (const [u, v, a] of [[-6.6, 3, -1.57], [6.6, 3, 1.57], [-6.6, -3.4, -1.57], [6.6, -3.4, 1.57], [-3, 7.8, 0], [3, 7.8, 0]]) { const [x, z] = toWorld(p, u, p.len + E + v); put('bench', x, y, z, p.h + a); block(x, z, y, p.h + a, 1.9, 0.55, 0.9, true); } for (const u of [-6.4, 0, 6.4]) { const [x, z] = toWorld(p, u, p.len + 2 * E - 0.9); put('scope', x, y, z, p.h); block(x, z, y, p.h, 0.4, 0.4, 1.4, true); } for (const u of [-8, 8]) for (const v of [-8, 8]) { const [x, z] = toWorld(p, u, p.len + E + v); o.lamps.push({ x, z, y, h: 0, big: false, park: true, pier: true }); block(x, z, y, 0, 0.28, 0.28, 4.6); } }
  }
  for (const p of jet) { deck(p, 0, (p.len - JETTY.in) / 2, JETTY.w, p.len + JETTY.in, p.y, true); o.big.push({ t: 'jetty', ...p, L: p.len + JETTY.in, n: Math.round(p.x) }); const [x, z] = toWorld(p, 1.95, p.len * 0.6), q = hash2(Math.round(p.x), Math.round(p.z), 805); if (q < 0.7) put('rowboat', x, p.y - 0.72, z, p.h + 0.04, 1, 1, pick([0x8a3b2e, 0x2f5a7a, 0x3f6f4a, 0xd9cdb8], q * 7 % 1), 0.5); const [lx, lz] = toWorld(p, -0.85, p.len - 0.6); put('lifering', lx, p.y, lz, p.h); }
  for (const p of see) { deck(p, 0, 0, DECK.w, DECK.d, p.y + 0.12, true); deck(p, 0, -DECK.d / 2 - 3, 3.4, 6.4, p.y + 0.12, true); o.big.push({ t: 'view', ...p, n: 0 }); const w = DECK.w / 2, d = DECK.d / 2, y = p.y + 0.12; fence(p, -w, d, w, d, y, true); for (const s of [-1, 1]) { fence(p, s * w, -d, s * w, d, y, true); fence(p, s * w, -d, s * 1.7, -d, y, true); } for (const [m, u, v, a] of [['bench', -2.6, -1.6, 0], ['bench', 2.6, -1.6, 0], ['scope', 0, d - 0.7, 0], ['bin', 3.9, -2.4, 0]]) { const [x, z] = toWorld(p, u, v); put(m, x, y, z, p.h + a, 1, 1, m === 'bin' ? 0x35403a : 0xffffff); block(x, z, y, p.h, m === 'bench' ? 1.9 : 0.5, 0.5, 0.9, true); } }
  if (sea < -60) return o; yield;

  /* what grows and lies about */
  const g = wet || beach ? 3.2 : 4.8, N = Math.round(AREA / g); for (let a = 0; a < N; a++) { if (a % 4 === 3) yield; for (let b = 0; b < N; b++) {
    const X = i * N + a, Z = j * N + b, q = hash2(X, Z, 811), r = hash2(X, Z, 812), x = cx - half + (a + 0.1 + 0.8 * r) * g, z = cz - half + (b + 0.1 + 0.8 * (q * 57 % 1)) * g; let d = 99, lev = 0; if (wet) { const v = riverAt(x, z); if (v) { d = v.d; lev = v.y; } const l = lakeAt(x, z); if (l < d) { d = l; lev = 17; } }
    const s = beach ? toSea(x, z) : 900, bank = d < 26 && s > 40, shore = s < 95 && s > -3; if (!bank && !shore && !wild) continue; if (d < -1.4 || (s < 60 && nearHarbour(x, z))) continue; surface(x, z, Infinity, S); if (S.deck || S.road >= 0 || S.kind === 'pave' || S.kind === 'road') continue; const y = S.y, ny = S.ny, sand = S.kind === 'sand'; if (padAt(x, z) || parkAt(x, z)) continue; const own = built(x, z, 0.5); if (own) continue;
    if (bank) {
      const clump = noise(x / 13, z / 13, 821), stony = noise(x / 19, z / 19, 822); if (d < 1.1) { if (clump > -0.4 && q < 0.9) for (let c = 0; c < 4; c++) { const A = x + (hash2(X, Z, 823 + c) - 0.5) * 2.4, B = z + (hash2(X, Z, 826 + c) - 0.5) * 2.4; put('reed', A, landY(A, B) - 0.05, B, c * 2 + q * 6, 1.05 + r * 0.8, 1, pick(REED, (r * 7 + c * 0.3) % 1)); } else if (stony > 0 && q < 0.4) put('rock', x, y - 0.05, z, q * 40, 0.2 + r * 0.45, 0.8, pick(ROCK, r * 5 % 1)); continue; }
      if (d < 6.5 && stony > -0.15 && q < 0.2 + stony * 0.3) { const n = 1 + Math.floor(r * 3); for (let c = 0; c < n; c++) { const A = x + (c * 0.7 % 1.3) - 0.4, B = z + (c * 1.1 % 1.5) - 0.5, k = (0.14 + (r * 7 + c * 0.37) % 1 * 0.36) * (c ? 0.7 : 1.3); put('rock', A, landY(A, B) - 0.04, B, q * 40 + c * 2, k, 0.75, pick(ROCK, (r * 5 + c * 0.3) % 1)); } continue; }
      if (d > 5 && d < 22 && q < 0.03) { if (ny > 0.85 && !roadClose(x, z, 2.5)) { o.trees.push({ x, y: y - 0.1, z, s: 0.95 + r * 0.7, k: 0, grows: pick(['neem', 'oak', 'neem', 'maple', 'bloom'], noise(x / 90, z / 90, 824) * 0.5 + 0.5) }); block(x, z, y, 0, 0.4, 0.4, 4); } continue; }
      if (q < (d < 9 ? 0.78 : 0.42) + clump * 0.3) { const f = q * 31 % 1; if (f < 0.07) put('bush', x, y, z, r * 6, 0.9 + r * 0.8, 0.85, pick(LEAF, r)); else if (f < 0.16) put(pick(['daisy', 'lavender', 'marigold'], noise(x / 21, z / 21, 825) * 0.5 + 0.5), x, y, z, r * 6, 0.45, 1.1); else for (let c = 0; c < (d < 9 ? 3 : 1); c++) { const A = x + (c ? (hash2(X, Z, 843 + c) - 0.5) * 2.8 : 0), B = z + (c ? (hash2(X, Z, 846 + c) - 0.5) * 2.8 : 0); put(c === 1 ? 'fern' : f < 0.5 ? 'wild' : 'meadow', A, (c ? landY(A, B) : y) - 0.02, B, r * 6 + c, (d < 7 ? 0.6 : 0.45) + ((r + c * 0.4) % 1) * 0.4, 1, pick(REED, (f * 3 + c * 0.3) % 1)); } }
      continue;
    }
    if (shore) {
      const rocky = noise(x / 85, z / 85, 831) - (piers.some((p) => Math.abs(p.x - x) + Math.abs(p.z - z) < 330) ? 0.9 : 0.12); if (rocky > 0.12 && s < 20) { if (q < 0.16 + rocky * 0.5) { const k = 0.35 + r * r * 1.7; put('rock', x, y - k * 0.12, z, q * 40, k, 0.85, pick([0x8d857a, 0x9a9187, 0x7f7a72], r * 5 % 1)); if (k > 0.7) block(x, z, y, q * 40, k * 1.5, k * 1.4, k * 0.55, k < 1.3); } continue; }
      if (s > 40 && s < 82) { const dune = noise(x / 17, z / 17, 832); if (q < 0.1 + Math.max(0, dune) * 0.75) { const n = s < 62 ? 2 : 1; for (let c = 0; c < n; c++) { const A = x + (hash2(X, Z, 833 + c) - 0.5) * 2, B = z + (hash2(X, Z, 836 + c) - 0.5) * 2; put(q * 19 % 1 < 0.3 ? 'reed' : 'meadow', A, landY(A, B) - 0.04, B, c * 3 + r * 6, 0.5 + r * 0.45, 1, pick(PALE, (r * 3 + c * 0.4) % 1)); } } else if (q > 0.984 && s > 56 && !roadClose(x, z, 3)) { const n = 1 + Math.floor(r * 3); for (let c = 0; c < n; c++) { const A = x + Math.cos(c * 2.1 + r * 6) * c * 1.5, B = z + Math.sin(c * 2.1 + r * 6) * c * 1.5; o.trees.push({ x: A, y: landY(A, B) - 0.05, z: B, s: 0.8 + ((r * 7 + c * 0.31) % 1) * 0.6, k: 0, grows: 'palm' }); block(A, B, y, 0, 0.36, 0.36, 5); } } continue; }
      if (s > 3 && s < 40 && sand) { if (q < 0.012) put('drift', x, y, z, r * 6, 0.7 + r * 0.7, 1); else if (q < 0.06) put('shells', x, y, z, r * 6, 0.8 + r * 0.6, 1, pick([0xf4e6d2, 0xe8c8b0, 0xf2f0ea], r)); else if (q > 0.994) put('rock', x, y - 0.05, z, r * 6, 0.25 + r * 0.4, 0.8, pick(ROCK, r)); }
      continue;
    }
    // forest and mountain
    if (POSTS.some((p) => Math.abs(p.x - x) < 30 && Math.abs(p.z - z) < 30) || roadClose(x, z, 2.2, true) || y > 420) continue; const use = landUse(x, z), forest = use === 'forest', heap = noise(x / 31, z / 31, 841), steep = ny < 0.84; if (use === 'field') continue;
    if (q < (steep ? 0.12 : forest ? 0.05 : 0.008) + Math.max(0, heap - 0.25) * 0.5) { const k = (steep ? 0.6 : 0.35) + r * r * (heap > 0.2 ? 2.6 : 1.5); put('rock', x, y - k * 0.2, z, q * 60, k, 0.8 + (r * 7 % 1) * 0.35, pick(ROCK, r * 5 % 1)); if (k > 0.75) block(x, z, y, q * 60, k * 1.5, k * 1.4, k * 0.6, k < 1.2); if (heap > 0.2) for (let c = 0; c < 2; c++) { const A = x + Math.cos(r * 9 + c * 2.4) * k * 1.4, B = z + Math.sin(r * 9 + c * 2.4) * k * 1.4; put('rock', A, landY(A, B) - 0.05, B, c + q * 9, k * (0.25 + c * 0.12), 0.8, pick(ROCK, (r * 3 + c * 0.4) % 1)); } continue; }
    if (!forest || steep || y > 300) continue; const f = q * 43 % 1; if (f < 0.24) put('fern', x, y - 0.03, z, r * 6, 0.7 + r * 0.7, 1, pick([0xd8f0b8, 0xc4e4a0, 0xeaf6cc], r * 3 % 1)); else if (f < 0.3) put('bush', x, y, z, r * 6, 0.8 + r * 0.9, 0.9, 0xd8e8c0); else if (f < 0.312) { put('stump', x, y - 0.03, z, r * 6, 0.8 + r * 0.5); block(x, z, y, 0, 0.6, 0.6, 0.5, true); } else if (f < 0.322) { put('fallen', x, y, z, r * 6, 0.85 + r * 0.5); block(x, z, y, r * 6, 3.6, 0.5, 0.5, true); } else if (f < 0.335) put('mushrooms', x, y, z, r * 6, 0.9 + r * 0.6, 1, r < 0.5 ? 0xc8402e : 0xd8b088); else if (f < 0.5) put('wild', x, y - 0.02, z, r * 6, 0.4 + r * 0.35, 1, pick(LEAF, r));
  } }
  return o;
}
const roadClose = (x, z, room, all = false) => { const r = roadNear(x, z, 30, all ? () => true : undefined); return !!r && r.d < (r.r.name === 'Border Track' ? 19 : r.r.half + r.r.walk + room); };
const running = new Map();
// the same in small steps, for a browser that must not stop
export function* shoreSlowly(i, j) { const k = i * 4096 + j; while (!done.has(k)) { let g = running.get(k); if (!g) running.set(k, (g = lay(i, j))); const v = g.next(); if (v.done) { running.delete(k); if (done.size > 900) done.clear(); done.set(k, v.value); } else yield; } }
export function shoreIn(i, j) { const k = i * 4096 + j; for (const _ of shoreSlowly(i, j)); return done.get(k); }
