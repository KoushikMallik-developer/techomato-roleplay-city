// The car you drive: the physics from shared/physics.js in the streets, homes and walls around you.
import { Vehicle, blocks } from '../../../shared/physics.js';
import { surface, heightAt, climb } from '../../../shared/ground.js';
import { hold } from '../../../shared/edge.js';
import { Boat, Helicopter, craftOf } from '../../../shared/craft.js';
import { PLOT, plotInfo } from '../../../shared/city.js';
import { around, floorY } from '../engine/body.js';

export class Driver extends Vehicle {
  constructor(car, spec, size) { super(car.type || spec.style || 'sedan', car, spec, size); const f = surface(this.x, this.z, car.y ?? Infinity, {}), sn = Math.sin(this.h), cs = Math.cos(this.h); this.y = f.y; /* it stands along the slope from the first moment, so that a long truck on a steep bridge does not look for the road below it */ this.pitch = -(f.nx * sn + f.nz * cs) / (f.ny || 1); this.roll = -(f.nx * cs - f.nz * sn) / (f.ny || 1); this.spec = spec; this.world = { surface, solids: [], others: [], grip: 1 }; if (car.go) { this.vx = Math.sin(this.h) * car.go; this.vz = Math.cos(this.h) * car.go; } }
  // gas and turn are -1..1; others: cars to bump into, { x, z, h, W, L, vx, vz, w, m, I, free }. hit: told about every blow
  step(dt, gas, turn, hand, others, homes, hit) {
    const w = this.world, high = this.y, up = climb(this.x, this.z, this.y + 0.3, this.L / 2), reach = this.L / 2 + 1.5 + this.speed * dt; w.solids = around(this.x, this.z, homes, reach).filter((s) => !s.loose && blocks(s, high, up)); w.others = others || [];
    for (const q of this.wheels) q.floor = homes && q.kind === 'grass' ? floorY(q.x, q.z, this.y, homes) : -Infinity; // a garage floor or a terrace
    super.step(dt, gas, turn, hand, w, hit);
    { const [x, z] = hold(this.x, this.z); if (x !== this.x) { this.blow(this.vx, hit); this.x = x; this.vx = 0; } if (z !== this.z) { this.blow(this.vz, hit); this.z = z; this.vz = 0; } }
    return this;
  }
  blow(v, hit) { const dv = Math.abs(v); if (dv > this.bump) this.bump = dv; if (dv > 1) hit?.('wall', dv, { px: this.x + Math.sin(this.h) * this.L * 0.5, pz: this.z + Math.cos(this.h) * this.L * 0.5, nx: 0, nz: 0 }, null); }
  // the server moved the car: carry on from there. A small correction keeps the speed
  moveTo(x, z, h, y) { const far = Math.hypot(x - this.x, z - this.z); this.x = x; this.z = z; if (h !== undefined && far > 6) this.h = h; if (far > 2.5) this.vx = this.vz = this.w = 0; else { this.vx *= 0.6; this.vz *= 0.6; } this.y = heightAt(x, z, y ?? (far > 6 ? Infinity : this.y)); this.vy = this.wet = 0; if (far > 6) this.pitch = this.roll = this.vp = this.vr = 0; }
}

// a boat or a helicopter you steer. Everything solid around it counts, whatever its height; a home somebody has built is one block for it, so nobody flies in through the roof
const blocksOf = new WeakMap();
function homeBlocks(x, z, homes, reach) {
  const out = []; if (homes) for (const [idx, h] of homes) { if (!h.shape?.solid.length) continue; const p = plotInfo(idx); if (Math.hypot(p.x - x, p.z - z) > reach + PLOT.w) continue; let b = blocksOf.get(h.shape); if (!b) { let y1 = -1e9, y0 = 1e9; const l = around(p.x, p.z, new Map([[idx, h]]), PLOT.w).filter((s) => !s.roof && s.y1 > p.y); for (const s of l) { if (inPlot(p, s)) { y1 = Math.max(y1, s.y1); y0 = Math.min(y0, s.y0); } } let w = 0, d = 0; for (const s of h.shape.solid) { w = Math.max(w, Math.abs(s.x0), Math.abs(s.x1)); d = Math.max(d, Math.abs(s.z0), Math.abs(s.z1)); } b = y1 - y0 > 2.2 ? { x: p.x, z: p.z, h: p.h, c: Math.cos(p.h), s: Math.sin(p.h), W: w * 2, L: d * 2, y0, y1: y1 + 0.4 } : null; blocksOf.set(h.shape, b || { none: true }); } if (b && !b.none) out.push(b); } return out;
}
const inPlot = (p, s) => Math.hypot(s.x - p.x, s.z - p.z) < PLOT.w;
const steered = (Base) => class extends Base {
  constructor(car, spec) { super(car.type, car, spec); this.world = { solids: [], others: [] }; if (car.go) { this.vx = Math.sin(this.h) * car.go; this.vz = Math.cos(this.h) * car.go; } }
  step(dt, gas, turn, hand, others, homes, hit) { const w = this.world, r = Math.max(this.t.rotor, this.L / 2) + 2 + this.speed * dt; w.solids = around(this.x, this.z, null, r).filter((s) => !s.loose && (this.craft === 'air' || (s.y1 > this.y + 0.15 && s.y0 < this.y + this.t.tall))); if (this.craft === 'air') w.solids.push(...homeBlocks(this.x, this.z, homes, r)); w.others = others || []; return super.step(dt, gas, turn, hand, w, hit); }
  moveTo(x, z, h, y) { const far = Math.hypot(x - this.x, z - this.z); this.x = x; this.z = z; if (h !== undefined && far > 6) this.h = h; if (far > 2.5) this.vx = this.vz = this.w = 0; else { this.vx *= 0.6; this.vz *= 0.6; } if (y !== undefined) { this.y = y; this.vy = 0; } this.ok = null; this.wet = 0; if (far > 6) { this.pitch = this.roll = 0; this.air = false; } }
};
const Captain = steered(Boat), Pilot = steered(Helicopter);
// whatever one can sit at the controls of
export const driverOf = (car, spec, size) => { const k = craftOf(car.type); return k === 'boat' ? new Captain(car, spec) : k === 'air' ? new Pilot(car, spec) : new Driver(car, spec, size); };
