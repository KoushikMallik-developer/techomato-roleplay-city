// Walking, running, jumping and stairs. Works in short steps of its own, so it feels the same at any frame rate.
import { groundAt, landY, standY, tooDeep, inBox } from '../../../shared/city.js';
import { hold } from '../../../shared/edge.js';
import { around, floorY, pushOut, STEP } from '../engine/body.js';

export const WALK = 2.1, RUN = 6.4; // metres a second
const R = 0.3, TALL = 1.7, JUMP = 5, FALL = 13.5, LATE = 0.11; // LATE: a jump pressed a moment too early or too late still counts
export class Walker {
  constructor(x, z, h = 0, y = standY(x, z)) { Object.assign(this, { x, z, h, y, vx: 0, vz: 0, vy: 0, sp: 0, air: false, off: 0, want: 9, landed: 0, stuck: 0, ok: { x, z, y } }); }
  // want: direction in the world (length 0..1). run, jump: boolean. cars: { x, z, h, W, L, H } that stand in the way
  step(dt, want, run, jump, homes, cars) {
    this.landed = 0; if (jump) this.want = 0; const all = around(this.x, this.z, homes, 2 + this.sp * dt).filter((s) => !s.carOnly), n = Math.max(1, Math.ceil(dt * 60 - 0.01)), q = dt / n, x0 = this.x, z0 = this.z; for (let i = 0; i < n; i++) this.sub(q, want, run, homes, all, cars);
    // how fast we really got on: someone who walks against a wall stands still
    const real = dt > 0 ? Math.hypot(this.x - x0, this.z - z0) / dt : 0; this.sp += (Math.min(real, RUN) - this.sp) * (1 - Math.exp(-(real < this.sp ? 16 : 22) * dt)); if (this.sp < 0.02) this.sp = 0; return this;
  }
  sub(dt, want, run, homes, all, cars) {
    const len = Math.min(1, Math.hypot(want.x, want.z)), top = run ? RUN : WALK, k = len ? 1 / Math.max(1, Math.hypot(want.x, want.z)) : 0, tx = want.x * k * top, tz = want.z * k * top, grab = 1 - Math.exp(-(this.air ? 1.8 : len ? 9 : 13) * dt);
    this.vx += (tx - this.vx) * grab; this.vz += (tz - this.vz) * grab; if (!len && !this.air && Math.hypot(this.vx, this.vz) < 0.05) this.vx = this.vz = 0;
    if (len > 0.05) { const d = ((Math.atan2(want.x, want.z) - this.h + Math.PI * 3) % (Math.PI * 2)) - Math.PI; this.h += d * (1 - Math.exp(-(this.air ? 4 : 12) * dt)); }
    const m = Math.max(1, Math.ceil((Math.hypot(this.vx, this.vz) * dt) / 0.12)), bx = this.x, bz = this.z; let hit = 0;
    for (let i = 0; i < m; i++) { this.x += (this.vx * dt) / m; this.z += (this.vz * dt) / m; const o = pushOut(this, R, this.y + STEP, this.y + TALL, all); if (o) { hit = Math.max(hit, o); this.slip(this.nx, this.nz); } if (cars) for (const c of cars) if (Math.abs(this.y + 0.8 - (c.y ?? 0)) < c.H + 0.4 && this.y < c.H + (c.y ?? 0) - 0.2) this.car(c); }
    { const [x, z] = hold(this.x, this.z); if (x !== this.x) this.vx = 0; if (z !== this.z) this.vz = 0; this.x = x; this.z = z; } // the world ends here
    // nobody swims: water that comes above the waist stops you like a wall. Someone who falls into it climbs out where they last stood
    if (tooDeep(this.x, this.z, this.y)) { if (!this.air && !tooDeep(bx, bz, this.y)) { this.x = bx; this.z = bz; this.vx = this.vz = 0; } else if (!this.air || this.y < this.ok.y - 30) { Object.assign(this, this.ok); this.vx = this.vz = this.vy = 0; this.air = false; this.wet = true; } }
    // pressed deep into something for a while, by a car or a door that closed: back to the last free spot
    if (hit > 0.2) { this.stuck += dt; if (this.stuck > 0.4) { Object.assign(this, this.ok); this.vx = this.vz = this.vy = 0; this.stuck = 0; } } else { this.stuck = 0; if (!hit && !this.air && !tooDeep(this.x, this.z, this.y)) { this.ok.x = this.x; this.ok.z = this.z; this.ok.y = this.y; } }
    const g = floorY(this.x, this.z, this.y, homes, all); this.want += dt; this.off = this.air ? this.off + dt : 0;
    if (this.want < LATE && (!this.air || (this.off < LATE && this.vy <= 0))) { this.vy = JUMP; this.air = true; this.off = LATE; this.want = 9; }
    if (this.air || this.y > g + 0.5) { this.air = true; const v = this.vy; this.vy -= FALL * dt; const y0 = this.y; this.y += ((v + this.vy) / 2) * dt; if (this.vy > 0) this.head(y0, all); if (this.y <= g && this.vy <= 0) { this.landed = -this.vy; this.y = g; this.vy = 0; this.air = false; if (this.landed > 6) { this.vx *= 0.4; this.vz *= 0.4; } } } else { this.y += (g - this.y) * (1 - Math.exp(-(g > this.y ? 17 : 21) * dt)); this.vy = 0; }
    { const low = landY(this.x, this.z, this.y + 1); if (!(this.y > low - 0.6)) { this.y = Math.max(low, g); this.vy = 0; this.air = false; } } // never below the ground
  }
  // the head stops at a ceiling, a balcony or a roof. Without this, somebody who jumps on a table would be pushed out through the wall
  head(y0, all) { for (const s of all) if (s.y0 >= y0 + TALL - 0.02 && s.y0 < this.y + TALL && (s.W === undefined ? this.x > s.x0 - R && this.x < s.x1 + R && this.z > s.z0 - R && this.z < s.z1 + R : inBox(s, this.x, this.z, R))) { this.y = s.y0 - TALL; this.vy = 0; } }
  // what is left of the speed runs along the wall
  slip(nx, nz) { const v = this.vx * nx + this.vz * nz; if (v < 0) { this.vx -= v * nx; this.vz -= v * nz; } }
  car(c) {
    const s = Math.sin(c.h), k = Math.cos(c.h), dx = this.x - c.x, dz = this.z - c.z, f = dx * s + dz * k, l = dx * k - dz * s, a = c.L / 2, b = c.W / 2, qf = Math.max(-a, Math.min(a, f)), ql = Math.max(-b, Math.min(b, l)); let nf = f - qf, nl = l - ql, d = Math.hypot(nf, nl); if (d >= R) return;
    let o; if (d > 1e-6) { o = R - d; nf /= d; nl /= d; } else { const e = [a - f, a + f, b - l, b + l], m = Math.min(...e), i = e.indexOf(m); o = m + R; nf = i === 0 ? 1 : i === 1 ? -1 : 0; nl = i === 2 ? 1 : i === 3 ? -1 : 0; }
    const nx = nf * s + nl * k, nz = nf * k - nl * s; this.x += nx * o; this.z += nz * o; this.slip(nx, nz);
  }
}
// the staff can fly: where one looks is forward, through everything, down to the ground. k: the keys that are held
export function fly(w, dt, f, s, yaw, pitch, k) {
  const v = k.ShiftLeft || k.ShiftRight ? 48 : 15, c = Math.cos(pitch), up = (k.Space ? 1 : 0) - (k.KeyQ ? 1 : 0), x = Math.sin(yaw) * c * f + Math.cos(yaw) * s, z = Math.cos(yaw) * c * f - Math.sin(yaw) * s, y = -Math.sin(pitch) * f + up, l = Math.max(1, Math.hypot(x, y, z));
  [w.x, w.z] = hold(w.x + (x / l) * v * dt, w.z + (z / l) * v * dt); const low = groundAt(w.x, w.z); w.y = Math.max(low, Math.min(low + 490, w.y + (y / l) * v * dt)); w.vx = w.vz = w.vy = w.sp = 0; w.air = false; w.off = 0; if (f || s) w.h = yaw; return w;
}
