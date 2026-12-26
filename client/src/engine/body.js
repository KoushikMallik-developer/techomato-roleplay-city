// Walking, driving and the camera's line of sight, against the same city plan the server knows.
import { P, LAND, PLOT, landY, plotsOfBlock, plotInfo, toLocal } from '../../../shared/city.js';
import { planAt, here, hold } from '../../../shared/edge.js';
import { rampY } from '../../../shared/build.js';

export const STEP = 0.45; // what a person walks up without jumping
// everything solid near a point, in world coordinates. homes: Map(plot -> {shape}) from the home views
export function around(x, z, homes, reach = 14) {
  const out = [], i0 = Math.round(x / P), j0 = Math.round(z / P);
  for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) {
    const dx = Math.max(0, Math.abs(x - i * P) - P / 2), dz = Math.max(0, Math.abs(z - j * P) - P / 2); if (dx > reach || dz > reach) continue;
    const plan = planAt(i, j, here());
    for (const s of plan.solid) if (s.x1 > x - reach && s.x0 < x + reach && s.z1 > z - reach && s.z0 < z + reach) out.push(s);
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
export class Walker {
  constructor(x, z, h = 0) { Object.assign(this, { x, z, h, y: landY(x, z), vy: 0, sp: 0, air: false }); }
  // want: direction in the world (length 0..1), run: boolean
  step(dt, want, run, jump, homes) {
    const len = Math.min(1, Math.hypot(want.x, want.z)), top = len * (run ? 6.4 : 2.1); this.sp += Math.max(-26 * dt, Math.min(14 * dt, top - this.sp));
    if (len > 0.05) { const h = Math.atan2(want.x, want.z); let d = ((h - this.h + Math.PI * 3) % (Math.PI * 2)) - Math.PI; this.h += d * Math.min(1, 12 * dt); this.dx = want.x / len; this.dz = want.z / len; }
    const solids = around(this.x, this.z, homes).filter((s) => !s.carOnly), n = Math.max(1, Math.ceil((this.sp * dt) / 0.2));
    for (let i = 0; i < n; i++) { this.x += (this.dx || 0) * this.sp * (dt / n); this.z += (this.dz || 0) * this.sp * (dt / n); pushOut(this, 0.3, this.y + STEP, this.y + 1.7, solids); }
    if (here()) [this.x, this.z] = hold(this.x, this.z, here()); // the city ends here
    const g = floorY(this.x, this.z, this.y, homes, solids);
    if (jump && !this.air) { this.vy = 4.9; this.air = true; }
    if (this.air || this.y > g + 0.5) { this.air = true; this.vy -= 13 * dt; this.y += this.vy * dt; if (this.y <= g && this.vy <= 0) { this.y = g; this.vy = 0; this.air = false; } } else this.y += (g - this.y) * Math.min(1, 16 * dt);
    return this;
  }
}
export class Driver {
  constructor(car, spec, size) { Object.assign(this, { x: car.x, z: car.z, h: car.h, v: 0, st: 0, spec, W: size[0], L: size[1], slip: 0 }); }
  // gas and turn are -1..1; others: [{x, z, r}] vehicles to bump into
  step(dt, gas, turn, brake, others, homes) {
    const { vmax, acc } = this.spec, off = landY(this.x, this.z) > 0; let a = 0; const top = off ? Math.min(vmax, 16) : vmax;
    if (gas > 0) a = this.v < 0 ? 16 : acc * gas * Math.max(0, 1 - this.v / top); else if (gas < 0) a = this.v > 0.4 ? -19 : this.v > -7 ? -5 : 0; a -= this.v * (off ? 0.5 : 0.07); if (!gas) a -= Math.sign(this.v) * Math.min(Math.abs(this.v) / Math.max(dt, 1e-3), 1.6);
    if (brake) a -= Math.sign(this.v) * Math.min(Math.abs(this.v) / Math.max(dt, 1e-3), 14); this.v += a * dt;
    this.st += (turn - this.st) * Math.min(1, (Math.abs(turn) > Math.abs(this.st) ? 5 : 8) * dt); const grip = Math.min(1, 9 / Math.max(1, Math.abs(this.v))), yaw = (this.v / (this.L * 0.58)) * Math.tan(this.st * (0.12 + 0.46 * grip)) * (brake && Math.abs(this.v) > 7 ? 1.5 : 1); this.h += yaw * dt;
    const n = Math.max(1, Math.ceil((Math.abs(this.v) * dt) / 0.35)), solids = around(this.x, this.z, homes, 12);
    for (let i = 0; i < n; i++) {
      this.x += Math.sin(this.h) * this.v * (dt / n); this.z += Math.cos(this.h) * this.v * (dt / n); const r = this.W / 2, e = this.L / 2 - r; let hard = 0;
      for (const o of [e, 0, -e]) { const c = { x: this.x + Math.sin(this.h) * o, z: this.z + Math.cos(this.h) * o }, x = c.x, z = c.z; let q = pushOut(c, r, 0.35, 1.6, solids); for (const k of others || []) { const dx = c.x - k.x, dz = c.z - k.z, d = Math.hypot(dx, dz), R = r + k.r; if (d < R && d > 0.01) { c.x += (dx / d) * (R - d); c.z += (dz / d) * (R - d); c.nx = dx / d; c.nz = dz / d; q = Math.max(q, R - d); } } if (q) { this.x += c.x - x; this.z += c.z - z; const f = (Math.sin(this.h) * c.nx + Math.cos(this.h) * c.nz) * Math.sign(this.v); hard = Math.max(hard, Math.max(0, -f)); const side = c.nx * Math.cos(this.h) - c.nz * Math.sin(this.h); this.h += side * Math.sign(o) * 0.6 * dt * Math.min(6, Math.abs(this.v)) * 0.25; } }
      if (here()) { const [hx, hz] = hold(this.x, this.z, here(), true); if (Math.hypot(hx - this.x, hz - this.z) > 0.01) { this.x = hx; this.z = hz; hard = Math.max(hard, 0.25); } }
      if (hard > 0.05) { this.bump = Math.abs(this.v) * hard; this.v *= hard > 0.6 ? -0.18 : 1 - hard * 0.5; break; }
    }
    return this;
  }
}
// how far the camera can go from a towards b before something is in the way: 0..1
export function clearTo(a, b, solids) {
  let t = 1; const d = [b.x - a.x, b.y - a.y, b.z - a.z];
  for (const s of solids) { if (s.low) continue; let t0 = 0, t1 = 1; const lo = [s.x0 - 0.15, s.y0, s.z0 - 0.15], hi = [s.x1 + 0.15, s.y1 + 0.1, s.z1 + 0.15], o = [a.x, a.y, a.z]; let miss = false; for (let k = 0; k < 3 && !miss; k++) { if (Math.abs(d[k]) < 1e-7) { if (o[k] < lo[k] || o[k] > hi[k]) miss = true; continue; } let u = (lo[k] - o[k]) / d[k], v = (hi[k] - o[k]) / d[k]; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) miss = true; } if (!miss && t0 > 0 && t0 < t) t = t0; }
  return t;
}
