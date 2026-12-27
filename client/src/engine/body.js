// What is solid and what can be stood on near a point, and the camera's line of sight, against the same city plan the server knows.
// Walking and driving themselves are in client/src/drive. Solid things are boxes: x0..x1, z0..z1, or turned: x, z, h, W, L.
import { LAND, PLOT, inBox, solidsNear, standY, plotInfo, toLocal, toWorld } from '../../../shared/city.js';
import { rampY } from '../../../shared/build.js';

export { Walker } from '../drive/walker.js';
export { Driver } from '../drive/driver.js';
export const STEP = 0.45; // what a person walks up without jumping
// the walls and furniture of a home as turned boxes in the city, worked out once for every change of the home
// a box in the measures of a plot, as a turned box in the city
export function turned(p, b, c = Math.cos(p.h), s = Math.sin(p.h)) { const y = p.y + LAND, [x, z] = toWorld(p, (b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2), W = b.x1 - b.x0, L = b.z1 - b.z0; return { ...(b.low && { low: true }), x, z, h: p.h, W, L, c, s, ex: (Math.abs(c) * W + Math.abs(s) * L) / 2, ez: (Math.abs(s) * W + Math.abs(c) * L) / 2, y0: b.y0 + y, y1: b.y1 + y }; }
const homeWalls = new WeakMap();
function wallsOf(idx, shape) {
  let l = homeWalls.get(shape); if (l) return l; const p = plotInfo(idx), c = Math.cos(p.h), s = Math.sin(p.h);
  l = shape.solid.map((b) => turned(p, b, c, s)); homeWalls.set(shape, l); return l;
}
// everything solid near a point. homes: Map(plot -> {shape}) from the home views
const REACH = Math.hypot(PLOT.w, PLOT.d) / 2;
export const shut = new Set(); // what is closed only for whoever plays here, like a gate
export function around(x, z, homes, reach = 14) {
  const out = solidsNear(x, z, reach, []); for (const s of shut) if (Math.abs(s.x - x) < s.ex + reach && Math.abs(s.z - z) < s.ez + reach) out.push(s);
  if (homes) for (const [idx, h] of homes) { if (!h.shape?.solid.length) continue; const p = plotInfo(idx); if (Math.abs(p.x - x) > REACH + reach || Math.abs(p.z - z) > REACH + reach) continue; for (const s of wallsOf(idx, h.shape)) if (Math.abs(s.x - x) < s.ex + reach && Math.abs(s.z - z) < s.ez + reach) out.push(s); }
  return out;
}
// the highest thing to stand on that is not above the knee
export function floorY(x, z, y, homes, solids) {
  const lim = y + STEP + 0.02; let g = standY(x, z, y);
  if (homes) for (const [idx, h] of homes) {
    const p = plotInfo(idx); if (Math.abs(p.x - x) > REACH + 2 || Math.abs(p.z - z) > REACH + 2) continue; const [u, v] = toLocal(p, x, z), base = p.y + LAND; if (Math.abs(u) > PLOT.w / 2 + 1 || Math.abs(v) > PLOT.d / 2 + 1) continue;
    for (const f of h.shape.floors) { const Y = f.y + base; if (u >= f.b[0] - 0.05 && u <= f.b[2] + 0.05 && v >= f.b[1] - 0.05 && v <= f.b[3] + 0.05 && Y <= lim && Y > g) g = Y; }
    for (const r of h.shape.ramps) if (u >= r.b[0] && u <= r.b[2] && v >= r.b[1] && v <= r.b[3]) { const Y = rampY(r, u, v) + base; if (Y <= lim + 0.25 && Y > g) g = Y; }
  }
  if (solids) for (const s of solids) if (s.y1 <= lim && s.y1 > g && !s.roof && (s.W === undefined ? x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 : inBox(s, x, z))) g = s.y1;
  return g;
}
// push a circle out of the boxes; returns how hard it was stopped (0 = free)
export function pushOut(p, r, y0, y1, solids) {
  let hit = 0;
  for (let k = 0; k < 3; k++) {
    let any = false; for (const s of solids) {
      if (s.y1 <= y0 || s.y0 >= y1) continue; let u, v, a, b; const t = s.W !== undefined; if (t) { const dx = p.x - s.x, dz = p.z - s.z; u = dx * s.c - dz * s.s; v = dx * s.s + dz * s.c; a = s.W / 2; b = s.L / 2; } else { a = (s.x1 - s.x0) / 2; b = (s.z1 - s.z0) / 2; u = p.x - s.x0 - a; v = p.z - s.z0 - b; } if (Math.abs(u) >= a + r || Math.abs(v) >= b + r) continue;
      let nu = u - Math.max(-a, Math.min(a, u)), nv = v - Math.max(-b, Math.min(b, v)), o; const d2 = nu * nu + nv * nv; if (d2 >= r * r) continue; const d = Math.sqrt(d2);
      if (d > 1e-6) { o = r - d; nu /= d; nv /= d; } else { const e = [u + a, a - u, v + b, b - v], m = Math.min(...e), i = e.indexOf(m); o = m + r; nu = i === 0 ? -1 : i === 1 ? 1 : 0; nv = i === 2 ? -1 : i === 3 ? 1 : 0; }
      const nx = t ? nu * s.c + nv * s.s : nu, nz = t ? -nu * s.s + nv * s.c : nv; p.x += nx * o; p.z += nz * o; hit = Math.max(hit, o); any = true; p.nx = nx; p.nz = nz;
    } if (!any) break;
  }
  return hit;
}
// how far the camera can go from a towards b before something is in the way: 0..1
const LO = [0, 0, 0], HI = [0, 0, 0], O = [0, 0, 0], D = [0, 0, 0];
export function clearTo(a, b, solids) {
  let t = 1; const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  for (const s of solids) {
    if (s.low) continue; let t0 = 0, t1 = 1, miss = false; O[1] = a.y; D[1] = dy; LO[1] = s.y0; HI[1] = s.y1 + 0.1;
    if (s.W !== undefined) { const x = a.x - s.x, z = a.z - s.z, w = s.W / 2 + 0.15, l = s.L / 2 + 0.15; O[0] = x * s.c - z * s.s; O[2] = x * s.s + z * s.c; D[0] = dx * s.c - dz * s.s; D[2] = dx * s.s + dz * s.c; LO[0] = -w; HI[0] = w; LO[2] = -l; HI[2] = l; } else { O[0] = a.x; O[2] = a.z; D[0] = dx; D[2] = dz; LO[0] = s.x0 - 0.15; HI[0] = s.x1 + 0.15; LO[2] = s.z0 - 0.15; HI[2] = s.z1 + 0.15; }
    for (let k = 0; k < 3 && !miss; k++) { if (Math.abs(D[k]) < 1e-7) { if (O[k] < LO[k] || O[k] > HI[k]) miss = true; continue; } let u = (LO[k] - O[k]) / D[k], v = (HI[k] - O[k]) / D[k]; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) miss = true; } if (!miss && t0 > 0 && t0 < t) t = t0;
  }
  return t;
}
