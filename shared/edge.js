// Where the city ends: hills behind a wall in the north and west, a seafront with a pier in the south, a beach in the east.
// The last road, its pavement and everything beyond it move outwards when the city grows by a ring.
import { inCell, CELLS, P, INNER, WALK, ROAD_HALF, LAND, blockPlan, solidOf, setBeyond, hash2 } from './city.js';

export const edgeOf = (R) => (R + 0.5) * P; // the centre line of the last road
export const SHORE = {
  wall: 9.3, // hills: the stone wall, metres from that centre line
  quay: 20, // sea: the end of the promenade
  sand: 46, // how far you can wade on the beach
  water: -1.25, // height of the sea
  pier: { half: 3.2, from: 20, neck: 62, to: 80, head: 9 }, // goes out from the middle of the south side
  drive: 6.6, // cars stay on the road and the kerb
};
const S = SHORE;
// the four sides: a = along the side, d = metres out from the last road
export const SIDES = { s: { turn: 0, sea: true }, e: { turn: 1, sea: true, beach: true }, n: { turn: 2 }, w: { turn: 3 } };
export const spotAt = (side, R, a, d) => { const o = edgeOf(R) + d; return side === 's' ? [a, o] : side === 'n' ? [-a, -o] : side === 'e' ? [o, -a] : [-o, a]; };

// the closest place to (x, z) that a player may be in a city of R rings
export function hold(x, z, R, drive = false) {
  if (inCell(x, z)) { const i = Math.round(x / P) * P, j = CELLS.j * P; return [Math.max(i - 40, Math.min(i + 40, x)), Math.max(j - 40, Math.min(j + 40, z))]; }
  const e = edgeOf(R); if (drive) { const m = e + S.drive; return [Math.max(-m, Math.min(m, x)), Math.max(-m, Math.min(m, z))]; }
  const lo = -e - S.wall + 0.45, hi = e + S.quay - 0.45, X = Math.max(lo, Math.min(hi, x)), Z = Math.max(lo, Math.min(hi, z));
  if (z > hi && Math.abs(x) < S.pier.head + 2) { const half = z > e + S.pier.neck - 0.4 ? S.pier.head : S.pier.half; return [Math.max(-half + 0.4, Math.min(half - 0.4, x)), Math.min(e + S.pier.to - 0.4, z)]; }
  if (x > hi && Z < e + 5 && Z > -e - 5) return [Math.min(e + S.sand, x), Z];
  return [X, Z];
}
// how high the ground is outside the last road; null inside the city
export function groundAt(x, z, R) {
  if (inCell(x, z)) return LAND;
  const e = edgeOf(R), dx = Math.abs(x) - e, dz = Math.abs(z) - e, d = Math.max(dx, dz); if (d < -ROAD_HALF) return null; if (d < ROAD_HALF) return d < 0 ? null : 0;
  if (x - e > S.quay && dz < S.quay) return sandY(x - e);
  return LAND;
}
export const sandY = (d) => LAND - 0.5 - (Math.max(0, d - S.quay) * 0.95) / (S.sand - S.quay);
export function nameAt(x, z, R) { if (inCell(x, z)) return null; const e = edgeOf(R) + ROAD_HALF; if (Math.abs(x) <= e && Math.abs(z) <= e) return null; if (x > e && x - e > z - e && Math.abs(z) <= e) return x > e + 15 ? 'City Beach' : 'Beach Promenade'; if (z > e) return Math.abs(x) < S.pier.head && z > e + 15 ? 'City Pier' : 'Seafront'; return z < -e ? 'Hill Road, north' : 'Hill Road, west'; }

// one stretch of the edge, as long as a block. It looks like a block plan, so the same code draws and bumps into it
const cache = new Map();
export function edgePlan(i, j, R) {
  const key = `${i},${j},${R}`; if (cache.has(key)) return cache.get(key);
  const ox = i > R ? 1 : i < -R ? -1 : 0, oz = j > R ? 1 : j < -R ? -1 : 0, plan = { i, j, type: 'edge', name: '', x: i * P, z: j * P, buildings: [], trees: [], pave: [], props: [], lamps: [], solid: [], decks: [], side: null, corner: null };
  const box = (x0, z0, x1, z1, h, low = true) => plan.solid.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), y0: -2, y1: LAND + h, low });
  if (Math.max(Math.abs(i), Math.abs(j)) !== R + 1) { cache.set(key, plan); return plan; }
  if (ox && oz) plan.corner = [ox, oz];
  else {
    const side = oz > 0 ? 's' : oz < 0 ? 'n' : ox > 0 ? 'e' : 'w', { turn, sea, beach } = SIDES[side]; plan.side = side; const mid = side === 's' ? i * P : side === 'n' ? -i * P : side === 'e' ? -j * P : j * P, n = Math.round(mid / P), pier = side === 's' && n === 0;
    const at = (a, d) => spotAt(side, R, mid + a, d), Pr = (t, a, d, r = 0, o = {}) => { const [x, z] = at(a, d); plan.props.push({ t, x, z, r: (turn + r) % 4, y: d > S.quay ? sandY(d) - LAND : 0, ...o }); }, T = (a, d, s, k) => { const [x, z] = at(a, d); plan.trees.push({ x, z, s, k }); }, wall = (a0, a1, d0, d1, h) => { const [x0, z0] = at(a0, d0), [x1, z1] = at(a1, d1); box(x0, z0, x1, z1, h); };
    for (const a of [-24, 24]) { const [x, z] = at(a, 6); plan.lamps.push({ x, z, r: (turn + 2) % 4 }); }
    if (sea) {
      for (const a of [-40, -28, -16, 16, 28, 40]) { T(a, 10.4, 0.72 + hash2(i + a, j, 4) * 0.2, 1); Pr('grate', a, 10.4); }
      for (const a of [-34, -22, 22, 34]) Pr('bed', a, 10.4, 0, { w: 7, d: 1.5 });
      for (const a of [-36, -12, 12, 36]) Pr('globe', a, 18.4); for (const a of [-31, -17, 17, 31]) Pr('bench', a, 17.8); for (const a of [-24, 24]) Pr('bin', a, 18.2);
      if ((n + 9) % 3 === 0) { Pr('kiosk', 5, 13.4, 2); Pr('cafe', 9.5, 14.4, 0, { c: '#1f6fa8' }); Pr('cafe', 12.4, 15.6, 0, { c: '#f3f1ec' }); Pr('cafe', 0.6, 14.8, 0, { c: '#c8381f' }); } else if ((n + 9) % 3 === 1) { Pr('bikes', -5, 11, 0); Pr('board', 4, 9.4, 0); } else Pr('telescope', -7, 19, 0);
      // the rail along the water, open at the steps to the beach and at the pier
      const gap = beach ? 3 : pier ? S.pier.half : 0; if (gap) { wall(-48, -gap, 19.8, 20.1, 1.1); wall(gap, 48, 19.8, 20.1, 1.1); } else wall(-48, 48, 19.8, 20.1, 1.1); plan.gap = gap;
      if (beach) for (let q = 0; q < 7; q++) { const a = -42 + q * 14 + (hash2(q, n, 7) - 0.5) * 5, d = 26 + hash2(q, n, 8) * 9; if (Math.abs(a) > 5) Pr('sunbed', a, d, hash2(q, n, 9) < 0.5 ? 0 : 1, { v: Math.floor(hash2(q, n, 10) * 4) }); }
      if (beach && n % 2 === 0) Pr('lifeguard', 10, 37, 0); if (pier) { wall(-S.pier.half - 0.15, -S.pier.half + 0.05, 20, S.pier.neck, 1.1); wall(S.pier.half - 0.05, S.pier.half + 0.15, 20, S.pier.neck, 1.1); }
    } else { wall(-48, 48, S.wall, S.wall + 0.7, 1.15); for (const a of [-8, 8]) if (hash2(i + a, j, 3) < 0.5) Pr('bench', a, 8.3, 2); if (hash2(i, j, 6) < 0.4) Pr('hydrant', -30, 6.2, 0); }
  }
  for (const t of plan.trees) box(t.x - 0.25 * t.s, t.z - 0.25 * t.s, t.x + 0.25 * t.s, t.z + 0.25 * t.s, 4, false); for (const l of plan.lamps) box(l.x - 0.12, l.z - 0.12, l.x + 0.12, l.z + 0.12, 6, false);
  for (const p of plan.props) { const q = solidOf(p); if (q) plan.solid.push(q); }
  cache.set(key, plan); return plan;
}
// what stands in square (i, j) of a city with R rings: a block, or a stretch of the edge
export const planAt = (i, j, R) => (R && j !== CELLS.j && Math.max(Math.abs(i), Math.abs(j)) > R ? edgePlan(i, j, R) : blockPlan(i, j));
// tells the ground and the street names where the city ends. Only the browser does this: it shows one city, the server may run several
let rings = 0;
export const here = () => rings;
export function setEdge(R) { rings = R; setBeyond(R ? { land: (x, z) => groundAt(x, z, R), name: (x, z) => nameAt(x, z, R), out: (x, z) => !inCell(x, z) && Math.max(Math.abs(x), Math.abs(z)) > edgeOf(R) } : null); }
