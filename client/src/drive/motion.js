// Where other people and their cars are right now. The server tells ten times a second, and every position comes with the moment it was measured.
// Two ways to show it: a little in the past, between two known positions, which is always smooth; or carried on to this very moment, so that two cars that meet see each other in the same place.
import { slide } from '../../../shared/physics.js';
import { handling } from '../../../shared/vehicles.js';

const turnTo = (d) => ((((d + Math.PI) % 6.283185) + 6.283185) % 6.283185) - Math.PI, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const GAP = 105; // ms between two messages
const LEAST = 130, MOST = 650; // how far in the past somebody is shown, at least and at most
const EASE = 0.14, SOON = 0.3; // how quickly that may change: seconds in each second. SOON: for a car that comes close
export class Trail {
  // ahead: how long something is carried on without news, seconds. jump: metres that are no movement but a new place
  constructor({ ahead = 0.2, jump = 40 } = {}) { Object.assign(this, { b: [], ahead, jump, late: 0, back: null, T: 0, x: 0, y: 0, z: 0, h: 0, v: 0, st: 0, vx: 0, vz: 0, w: 0, ex: 0, ez: 0, eh: 0, fresh: true }); }
  // news. now: the clock of the server when it wrote this, age: how old the position was then, here: its clock now, as far as we know it. s: { x, y, z, h, v, st, driven }. False when it is nothing new
  add(now, age, here, s) {
    const l = this.b.at(-1); let t = now - age; if (age >= 1000 && !l) t = now; if (l && (t <= l.t || age >= 1000)) { if (Math.hypot(l.x - s.x, l.z - s.z) < 0.3 || now <= l.t) return false; t = now; } // the server has put them somewhere else
    const lag = clamp(here - t, 0, 700), gap = l ? (t - l.t) / 1000 : 0, q = { t, y: 0, v: 0, st: 0, vx: 0, vz: 0, w: 0, acc: 0, side: 0, ...s }, far = l ? Math.hypot(s.x - l.x, s.z - l.z) : 0;
    if (!l || far > this.jump + Math.abs(q.v) * gap * 1.3 || gap > 4) { this.b.length = 0; this.fresh = true; this.late ||= lag; } else {
      this.late += (lag - this.late) * (lag > this.late ? 0.55 : 0.025); const gx = (s.x - l.x) / gap, gz = (s.z - l.z) / gap; q.w = clamp(turnTo(s.h - l.h) / gap, -3.2, 3.2);
      if (s.driven) { const m = l.h + turnTo(s.h - l.h) / 2; q.side = l.side + ((gx * Math.cos(m) - gz * Math.sin(m)) - l.side) * 0.6; q.vx = Math.sin(s.h) * q.v + Math.cos(s.h) * q.side; q.vz = Math.cos(s.h) * q.v - Math.sin(s.h) * q.side; q.acc = clamp((q.v - l.v) / gap, -14, 12) * 0.5 + l.acc * 0.5; } else { q.vx = gx; q.vz = gz; if (Math.hypot(gx, gz) < 0.05) q.vx = q.vz = q.w = 0; }
    }
    const was = this.fresh ? null : { x: this.x, z: this.z, h: this.h }; this.b.push(q); if (this.b.length > 16) this.b.shift();
    if (was) { this.put(this.T); this.ex = was.x - this.x; this.ez = was.z - this.z; this.eh = turnTo(was.h - this.h); if (Math.hypot(this.ex, this.ez) > 30) this.ex = this.ez = this.eh = 0; Object.assign(this, was); }
    return true;
  }
  // how far in the past there is always a next position to go to, on this connection
  get delay() { return clamp(this.late + GAP, LEAST, MOST); }
  // puts x, z, h and the speeds to the moment t
  put(t) {
    const b = this.b; let i = b.length - 1; while (i > 0 && b[i].t > t) i--; const p = b[i], q = b[i + 1];
    if (q && t > p.t) { // on the curve between two positions
      const g = (q.t - p.t) / 1000, f = (t - p.t) / (q.t - p.t), f2 = f * f, f3 = f2 * f, a = 2 * f3 - 3 * f2 + 1, c = f3 - 2 * f2 + f, d = -2 * f3 + 3 * f2, e = f3 - f2, soft = q.driven && g < 0.6 ? g : 0;
      if (soft) { this.x = a * p.x + c * p.vx * soft + d * q.x + e * q.vx * soft; this.z = a * p.z + c * p.vz * soft + d * q.z + e * q.vz * soft; } else { this.x = p.x + (q.x - p.x) * f; this.z = p.z + (q.z - p.z) * f; }
      this.h = p.h + turnTo(q.h - p.h) * f; this.y = p.y + (q.y - p.y) * f; this.v = p.v + (q.v - p.v) * f; this.st = p.st + (q.st - p.st) * f; this.vx = p.vx + (q.vx - p.vx) * f; this.vz = p.vz + (q.vz - p.vz) * f; this.w = q.w; return;
    }
    // further than we know: on along its way, for a moment
    const s = clamp((t - p.t) / 1000, 0, this.ahead), w = p.w * (s > 0 ? (0.6 * (1 - Math.exp(-s / 0.6))) / s : 1), sp = Math.hypot(p.vx, p.vz), long = sp > 0.5 ? clamp(1 + (0.5 * p.acc * Math.sign(p.v || 1) * Math.min(s, 0.35)) / sp, 0.3, 1.4) * s : s, a = p.driven ? w * s * 0.5 : 0, c = Math.cos(a), n = Math.sin(a);
    this.x = p.x + (p.vx * c + p.vz * n) * long; this.z = p.z + (p.vz * c - p.vx * n) * long; this.h = p.h + w * s; this.y = p.y; this.v = p.v; this.st = p.st; this.vx = p.vx; this.vz = p.vz; this.w = p.w; if (t - p.t > this.ahead * 1000 + 300) this.vx = this.vz = this.w = 0;
  }
  // each frame. now: the clock of the server. live: carried on to this very moment
  step(now, dt, live = false) {
    if (!this.b.length) return; const want = live ? 0 : this.delay / 1000; if (this.back === null || this.fresh) this.back = want; else { const most = this.live !== live || Math.abs(want - this.back) > 0.12 ? SOON : EASE, r = clamp((want - this.back) * 1.6, -most, most); this.rate = (this.rate || 0) + (r - (this.rate || 0)) * (1 - Math.exp(-5 * dt)); this.back = Math.max(0, this.back + this.rate * dt); } this.live = live;
    this.T = Math.max(this.T - 30, now - this.back * 1000); this.put(this.T); if (this.fresh) { this.fresh = false; this.ex = this.ez = this.eh = 0; return; }
    const k = Math.exp(-(Math.hypot(this.ex, this.ez) > 3 ? 4 : 6.5) * dt); this.ex *= k; this.ez *= k; this.eh *= k; this.x += this.ex; this.z += this.ez; this.h += this.eh;
  }
}
// a car: also something one can bump into
export class Motion extends Trail {
  constructor(type, size) { super({ ahead: 0.8, jump: 25 }); const t = handling(type, size); Object.assign(this, { t, m: t.m, I: t.I, W: t.W, L: t.L, held: 0 }); }
  get driven() { return !!this.b.at(-1)?.driven; }
  step(now, dt, live) {
    if (this.held <= 0) { super.step(now, dt, live); return; }
    this.held -= dt; slide(this, dt, this.solids || [], false); if (this.held > 0 || !this.b.length) return; const { x, z, h } = this; this.T = now - (this.back || 0) * 1000; this.put(this.T); this.ex = x - this.x; this.ez = z - this.z; this.eh = turnTo(h - this.h); Object.assign(this, { x, z, h });
  }
  add(...a) { if (this.held <= 0) return super.add(...a); const { x, z, h, vx, vz, w } = this, f = this.fresh; const r = super.add(...a); if (!f) Object.assign(this, { x, z, h, vx, vz, w }); return r; }
  // we pushed it: it moves at once here, and the server says the same a moment later
  hold(s, solids) { this.held = Math.max(this.held, s); this.solids = solids; }
}
