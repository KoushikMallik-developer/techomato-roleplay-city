// What is solid and what can be stood on near a point, and the camera's line of sight, against the same city plan the server knows.
// Walking and driving themselves are in client/src/drive.
import { P, LAND, PLOT, landY, plotsOfBlock, plotInfo, toLocal } from '../../../shared/city.js';
import { planAt, here } from '../../../shared/edge.js';
import { rampY } from '../../../shared/build.js';

export { Walker } from '../drive/walker.js';
export { Driver } from '../drive/driver.js';
export const STEP = 0.45; // what a person walks up without jumping
// everything solid near a point, in world coordinates. homes: Map(plot -> {shape}) from the home views
export function around(x, z, homes, reach = 14) {
  const out = [], i0 = Math.round(x / P), j0 = Math.round(z / P);
  for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) {
    const dx = Math.max(0, Math.abs(x - i * P) - P / 2), dz = Math.max(0, Math.abs(z - j * P) - P / 2); if (dx > reach || dz > reach) continue;
    const plan = planAt(i, j, here());
    for (const s of plan.solid) if (!s.gone && s.x1 > x - reach && s.x0 < x + reach && s.z1 > z - reach && s.z0 < z + reach) out.push(s);
    if (plan.type !== 'homes' || !homes) continue;
    for (const idx of plotsOfBlock(i, j)) { const h = homes.get(idx); if (!h) continue; const q = plotInfo(idx); if (Math.abs(q.x - x) > PLOT.w / 2 + reach || Math.abs(q.z - z) > PLOT.d / 2 + reach) continue; const f = q.rot === 2 ? -1 : 1; for (const s of h.shape.solid) out.push(f > 0 ? { x0: q.x + s.x0, x1: q.x + s.x1, z0: q.z + s.z0, z1: q.z + s.z1, y0: s.y0 + LAND, y1: s.y1 + LAND } : { x0: q.x - s.x1, x1: q.x - s.x0, z0: q.z - s.z1, z1: q.z - s.z0, y0: s.y0 + LAND, y1: s.y1 + LAND }); }
  }
  return out;
}
// the highest thing to stand on that is not above the knee
export function floorY(x, z, y, homes, solids) {
  let g = landY(x, z); const lim = y + STEP + 0.02, i = Math.round(x / P), j = Math.round(z / P), plan = planAt(i, j, here());
  for (const d of plan.decks) if (x > d.x0 && x < d.x1 && z > d.z0 && z < d.z1 && d.y <= lim && d.y > g) g = d.y;
  if (plan.type === 'homes' && homes) for (const idx of plotsOfBlock(i, j)) { const h = homes.get(idx); if (!h) continue; const [u, v] = toLocal(plotInfo(idx), x, z); if (Math.abs(u) > PLOT.w / 2 + 1 || Math.abs(v) > PLOT.d / 2 + 1) continue; for (const f of h.shape.floors) { const Y = f.y + LAND; if (u >= f.b[0] - 0.05 && u <= f.b[2] + 0.05 && v >= f.b[1] - 0.05 && v <= f.b[3] + 0.05 && Y <= lim && Y > g) g = Y; } for (const r of h.shape.ramps) if (u >= r.b[0] && u <= r.b[2] && v >= r.b[1] && v <= r.b[3]) { const Y = rampY(r, u, v) + LAND; if (Y <= lim + 0.25 && Y > g) g = Y; } }
  if (solids) for (const s of solids) if (s.y1 <= lim && s.y1 > g && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) g = s.y1;
  return g;
}
// push a circle out of the boxes; returns how hard it was stopped (0 = free)
export function pushOut(p, r, y0, y1, solids) {
  let hit = 0;
  for (let k = 0; k < 3; k++) { let any = false; for (const s of solids) { if (s.y1 <= y0 || s.y0 >= y1) continue; const cx = Math.max(s.x0, Math.min(p.x, s.x1)), cz = Math.max(s.z0, Math.min(p.z, s.z1)); let dx = p.x - cx, dz = p.z - cz; const d2 = dx * dx + dz * dz; if (d2 >= r * r) continue; let d = Math.sqrt(d2), o; if (d > 1e-6) { o = r - d; dx /= d; dz /= d; } else { const e = [p.x - s.x0, s.x1 - p.x, p.z - s.z0, s.z1 - p.z], m = Math.min(...e), i = e.indexOf(m); o = m + r; dx = i === 0 ? -1 : i === 1 ? 1 : 0; dz = i === 2 ? -1 : i === 3 ? 1 : 0; } p.x += dx * o; p.z += dz * o; hit = Math.max(hit, o); any = true; p.nx = dx; p.nz = dz; } if (!any) break; }
  return hit;
}
// how far the camera can go from a towards b before something is in the way: 0..1
export function clearTo(a, b, solids) {
  let t = 1; const d = [b.x - a.x, b.y - a.y, b.z - a.z];
  for (const s of solids) { if (s.low) continue; let t0 = 0, t1 = 1; const lo = [s.x0 - 0.15, s.y0, s.z0 - 0.15], hi = [s.x1 + 0.15, s.y1 + 0.1, s.z1 + 0.15], o = [a.x, a.y, a.z]; let miss = false; for (let k = 0; k < 3 && !miss; k++) { if (Math.abs(d[k]) < 1e-7) { if (o[k] < lo[k] || o[k] > hi[k]) miss = true; continue; } let u = (lo[k] - o[k]) / d[k], v = (hi[k] - o[k]) / d[k]; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) miss = true; } if (!miss && t0 > 0 && t0 < t) t = t0; }
  return t;
}
