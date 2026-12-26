// Where another car is right now. The server tells ten times a second; in between it is carried on along its way, so two cars that meet see each other in the same place.
import { slide } from '../../../shared/physics.js';
import { handling } from '../../../shared/vehicles.js';

const turnTo = (d) => ((((d + Math.PI) % 6.283185) + 6.283185) % 6.283185) - Math.PI;
const LEAD = 0.34; // longest time a car is carried on without news, seconds
export class Motion {
  constructor(type, size) { const t = handling(type, size); Object.assign(this, { t0: 0, x: 0, z: 0, h: 0, vx: 0, vz: 0, w: 0, v: 0, st: 0, t, m: t.m, I: t.I, W: t.W, L: t.L, driven: false, fresh: true, at: 0, sx: 0, sz: 0, sh: 0, ex: 0, ez: 0, eh: 0, held: 0, acc: 0 }); }
  // news from the server: t its clock in ms
  add(t, x, z, h, v, st, driven) {
    const gap = (t - this.t0) / 1000; if (gap <= 0) return; const now = this.fresh ? null : { x: this.x, z: this.z, h: this.h }, far = Math.hypot(x - this.sx, z - this.sz) > 25;
    if (this.fresh || far || gap > 1) { this.w = 0; this.gx = this.gz = 0; this.acc = 0; } else { const w = turnTo(h - this.sh) / gap; this.w = Math.max(-3, Math.min(3, w)); this.gx = (x - this.sx) / gap; this.gz = (z - this.sz) / gap; this.acc += ((v - this.v) / gap - this.acc) * 0.5; }
    if (driven) { this.vx = Math.sin(h) * v; this.vz = Math.cos(h) * v; if (Math.abs(v) < 0.4 && this.gx !== undefined) { this.vx = this.gx; this.vz = this.gz; } } else { this.vx = this.gx || 0; this.vz = this.gz || 0; if (Math.hypot(this.vx, this.vz) < 0.05) this.vx = this.vz = this.w = 0; }
    Object.assign(this, { t0: t, sx: x, sz: z, sh: h, v, st, driven }); if (this.held > 0) return;
    this.place(t); if (now && !far) { this.ex = now.x - this.x; this.ez = now.z - this.z; this.eh = turnTo(now.h - this.h); if (Math.hypot(this.ex, this.ez) > 9) this.ex = this.ez = this.eh = 0; } else this.ex = this.ez = this.eh = 0; if (now) Object.assign(this, now); this.fresh = false;
  }
  place(t) { const s = Math.max(0, Math.min(LEAD, (t - this.t0) / 1000)), a = this.driven ? this.w * s * 0.5 : 0, c = Math.cos(a), n = Math.sin(a); this.x = this.sx + (this.vx * c + this.vz * n) * s; this.z = this.sz + (this.vz * c - this.vx * n) * s; this.h = this.sh + this.w * s; }
  // each frame: t = the server's clock in ms
  step(t, dt) {
    if (this.fresh) return; if (this.held > 0) { this.held -= dt; slide(this, dt, this.solids || [], false); if (this.held <= 0) { const x = this.x, z = this.z, h = this.h; this.vx = this.gx || 0; this.vz = this.gz || 0; this.place(t); this.ex = x - this.x; this.ez = z - this.z; this.eh = turnTo(h - this.h); this.x = x; this.z = z; this.h = h; } return; }
    this.place(t); const k = Math.exp(-9 * dt); this.ex *= k; this.ez *= k; this.eh *= k; this.x += this.ex; this.z += this.ez; this.h += this.eh;
  }
  // we pushed it: it moves at once here, and the server says the same a moment later
  hold(s, solids) { this.held = Math.max(this.held, s); this.solids = solids; }
}
