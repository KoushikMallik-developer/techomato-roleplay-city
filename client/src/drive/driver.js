// The car you drive: the physics from shared/physics.js in the streets, homes and walls around you.
import { Vehicle, blocks } from '../../../shared/physics.js';
import { surface, heightAt, climb } from '../../../shared/ground.js';
import { hold } from '../../../shared/edge.js';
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
