// Boats and helicopters: how they move, and how high they may be. Used by the browser for the one you steer and by the server to check it.
// The same names as in physics.js: h is the heading, forwards is (sin h, cos h), left is (cos h, -sin h). pitch and roll are metres up for each metre forwards or to the left.
// A helicopter holds its height by itself (there is no way to fall out of the sky by letting go of a key), and a boat lies on the water wherever there is enough of it.
import { CAR_SIZE, CAR_SPEC } from './catalog.js';
import { asBox, touch, strike } from './physics.js';
import { handling } from './vehicles.js';
import { surface, solidsNear } from './ground.js'; // these leave out what does not matter to a car at that height
import * as city from './city.js';
import { hold } from './edge.js';

// 'boat', 'air' or null
export const craftOf = (type) => { const k = CAR_SPEC[type]?.for; return k === 'boat' || k === 'air' ? k : null; };
// rotor: radius. tall: metres over the ground or the water. draft: how deep a boat lies. lean: how far it leans in a bend. turn: radians a second. hold: how well the hull keeps its line
const D = { turn: 0.9, lean: 0.02, hold: 1.5, draft: 0.5, tall: 2, rotor: 0, up: 7, down: 6, plane: 1 };
const OWN = {
  helicopter: { rotor: 4.2, tall: 2.9, turn: 1.25, up: 7.5 }, heli_police: { rotor: 4.2, tall: 2.9, turn: 1.35, up: 8.5, down: 7 }, heli_doctor: { rotor: 4.2, tall: 2.9, turn: 1.3, up: 8 }, heli_army: { rotor: 5.6, tall: 3.8, turn: 0.95, up: 7 },
  jetski: { draft: 0.3, tall: 1.3, turn: 1.7, lean: 0.045, hold: 2.1 }, rowboat: { draft: 0.25, tall: 1.2, turn: 0.75, lean: 0.01, hold: 1.1, plane: 0 }, boat: { draft: 0.55, tall: 1.9, turn: 1.05, lean: 0.03, hold: 1.5 }, boat_police: { draft: 0.6, tall: 2.9, turn: 1.1, lean: 0.03, hold: 1.7 },
  fishing: { draft: 0.8, tall: 3.3, turn: 0.55, lean: 0.006, hold: 1, plane: 0.15 }, yacht: { draft: 1, tall: 4.2, turn: 0.5, lean: 0.01, hold: 1, plane: 0.5 },
};
const made = new Map();
export function craft(type) { let t = made.get(type); if (!t) made.set(type, (t = { ...D, ...OWN[type], ...sized(type), kind: craftOf(type) })); return t; }
function sized(type) { const t = handling(type), [W, L] = CAR_SIZE[type]; return { m: t.m, I: t.I, pull: t.pull, voice: t.voice, W, L }; }

export const CEILING = 240; // metres above the sea, and never more than OVER above the ground: over that the air carries nobody
export const OVER = 200;
export const ceilingAt = (x, z) => Math.min(CEILING + 60, Math.max(CEILING, surface(x, z, -1e9, S0).y + 60));
// how hard it was to come down at v m/s. A careful landing costs nothing
export const touchdown = (v) => Math.max(0, (v - 3.4) * 1.7);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), S0 = {}, S1 = {}, S2 = {}, STEP = 1 / 60, G = 9.81, OUT = { jx: 0, jz: 0 };

// what is below a helicopter: ground, bridge, or the top of something solid, like a roof. Nothing higher than half a metre above it
export function floorAt(x, z, y, solids, out = S0) { surface(x, z, y, out); out.roof = false; const top = roofAt(x, z); if (top !== null && top <= y + 0.5 && top > out.y) { out.y = top; out.roof = true; out.nx = out.nz = 0; out.ny = 1; out.water = null; } const deck = y < 1e4 ? city.deckY(x, z, y + 0.5) : -Infinity; /* landing places on roofs, steps, jetties */ if (deck > out.y) { out.y = deck; out.roof = true; out.nx = out.nz = 0; out.ny = 1; out.water = null; } for (const s of solids) if (s.y1 <= y + 0.5 && s.y1 > out.y && inside(s, x, z)) { out.y = s.y1; out.roof = true; out.nx = out.nz = 0; out.ny = 1; out.water = null; } return out; }
// the roof over a public building one can walk into, whose walls are the only solid things
export const roofAt = (x, z) => { const r = city.roomAt(x, z); return r?.roof ? null : r?.site ? r.site.y + city.LAND + (r.inside?.base || 0) + (r.h || 9) : null; };
const inside = (s, x, z) => (s.W === undefined ? x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 : city.inBox(s, x, z));
// where there is water under a boat, how high it stands, and how deep it is. tall: what has to fit under a bridge
export function waterAt(x, z, y, tall = 0, out = S0) { surface(x, z, y + tall, out); return out.water === null || out.deck ? null : { level: out.water, deep: out.water - out.y }; }

class Craft {
  constructor(type, at, spec) {
    const t = (this.t = { ...handling(type), ...craft(type) }); Object.assign(this, { craft: t.kind, type, x: at.x, z: at.z, h: at.h || 0, y: at.y || 0, vx: 0, vz: 0, vy: 0, w: 0, m: t.m, I: t.I, W: t.W, L: t.L, pitch: 0, roll: 0, v: 0, vl: 0, st: 0, steer: 0, gas: 0, rpm: 0, gear: 1, shift: 0, bump: 0, skid: 0, wheels: [], air: false, wet: 0, lift: 0, braking: false, hand: false, loose: 0 }); this.tune(spec);
  }
  tune({ vmax, power = 1 }) { this.vmax = vmax; this.power = power; }
  get speed() { return Math.hypot(this.vx, this.vz); }
  step(dt, gas, turn, hand, world, hit) { const n = Math.max(1, Math.ceil(dt / STEP - 1e-6)), q = dt / n; for (let i = 0; i < n; i++) { this.sub(q, gas, turn, hand, world, hit); const s = Math.sin(this.h), c = Math.cos(this.h); this.v = this.vx * s + this.vz * c; this.vl = this.vx * c - this.vz * s; } this.steer = this.st * 0.45; return this; }
  blow(f, kind, k, hit, o = null) { if (f > this.bump) this.bump = f; if (f > 1.2) hit?.(kind, f, k, o, OUT); }
  // other vehicles that are at the same height
  meet(world, hit) { for (const o of world.others || []) { if (o.y !== undefined && (o.y > this.y + this.t.tall || this.y > o.y + (o.H || 1.6))) continue; const k = touch(this, o); if (!k) continue; const part = o.free ? o.m / (o.m + this.m) : 1; this.x += k.nx * k.depth * part; this.z += k.nz * k.depth * part; if (o.free) { o.x -= k.nx * k.depth * (1 - part); o.z -= k.nz * k.depth * (1 - part); } if (o.quiet) continue; const j = strike(this, o, k, 0.15, 0.3, OUT); if (j) this.blow(j / this.m, 'car', k, hit, o); } }
}
const EDGE = [[1, 0], [0.72, 1], [0.72, -1], [0, 1], [0, -1], [-1, 0]]; // where a hull touches the bottom first: bow, its shoulders, sides, stern
export class Boat extends Craft {
  sub(dt, gas, turn, hand, world, hit) {
    const t = this.t, s = Math.sin(this.h), c = Math.cos(this.h); let vf = this.vx * s + this.vz * c, vl = this.vx * c - this.vz * s; this.st += clamp(turn - this.st, -3.2 * dt, 3.2 * dt); this.gas += clamp(gas - this.gas, -2.6 * dt, 2.2 * dt); this.hand = hand; this.braking = gas < 0 && vf > 0.6;
    const top = gas < 0 ? this.vmax * 0.22 : this.vmax, push = this.gas * t.pull * this.power * (this.gas < 0 ? 0.7 : 1), k = vf / top, drag = t.pull * (Math.abs(vf) > top ? 1.4 : 1) * k * Math.abs(k) * (gas < 0 && vf < 0 ? 0.7 : 1) + vf * (0.07 + 0.25 * (1 - Math.abs(this.gas))) + (hand ? vf * 0.6 : 0); const was = vf; vf += (push - drag) * dt; if (Math.abs(vf) < 0.02 && !gas) vf = 0; vl *= Math.exp(-t.hold * (1 + Math.min(1.5, Math.abs(vf) / 12)) * dt);
    // the rudder needs water flowing past it, or the stream of the propeller
    const flow = clamp(vf / 5, -1, 1), want = this.st * t.turn * (Math.abs(flow) * Math.sign(vf || 1) * (1 - 0.35 * clamp(vf / this.vmax, 0, 1)) + Math.max(0, this.gas) * this.power * 0.35 * (1 - Math.abs(flow))); this.w += (want - this.w) * (1 - Math.exp(-2.6 * dt)); this.vx = vf * s + vl * c; this.vz = vf * c - vl * s;
    this.h += this.w * dt; this.x += this.vx * dt; this.z += this.vz * dt; const over = Math.max(0, Math.abs(vf) - 0) / Math.max(8, this.vmax * 0.5);
    // the shore, a shoal, or a bridge that is too low
    const at = world.water || waterAt, mid = at(this.x, this.z, this.y, t.tall, S1), low = (x, z) => { const q = at(x, z, this.y, t.tall, S2); return !q || q.deep < t.draft; }; const sn = Math.sin(this.h), cs = Math.cos(this.h);
    for (const [a, b] of EDGE) { const fx = (a * t.L) / 2, fz = (b * t.W) / 2, dx = sn * fx + cs * fz, dz = cs * fx - sn * fz; if (!low(this.x + dx, this.z + dz)) continue; const l = Math.hypot(dx, dz) || 1, nx = -dx / l, nz = -dz / l, into = -(this.vx * nx + this.vz * nz); if (into > 0) { this.vx += nx * into; this.vz += nz * into; this.w *= 0.7; this.blow(into * 0.7, 'wall', { px: this.x + dx, pz: this.z + dz, nx, nz }, hit); } this.x += nx * 0.9 * dt; this.z += nz * 0.9 * dt; this.aground = 0.3; }
    this.aground = Math.max(0, (this.aground || 0) - dt); if (!mid || mid.deep < 0.2) { /* quite out of the water: back to where there was some */ if (this.ok) { this.x = this.ok.x; this.z = this.ok.z; this.vx *= -0.2; this.vz *= -0.2; } } else { this.ok = { x: this.x, z: this.z }; this.level = mid.level; }
    for (const o of world.solids || []) { const q = touch(this, asBox(o)); if (!q) continue; this.x += q.nx * q.depth; this.z += q.nz * q.depth; const j = strike(this, null, q, 0.2, 0.2); if (j) this.blow(j / this.m, 'wall', q, hit); } this.meet(world, hit);
    // how it lies: the bow comes up when it pulls away, then the hull rises and runs flat
    const q = clamp(vf / Math.max(7, this.vmax * 0.45), 0, 1), glide = t.plane * q * q, acc = dt > 0 ? (vf - was) / dt : 0, bow = t.plane * (Math.sin(Math.PI * Math.min(1, q * 1.05)) * 0.085 + 0.03 * q) + clamp(acc * 0.012, -0.05, 0.06); this.pitch += (bow - this.pitch) * (1 - Math.exp(-3.2 * dt)); this.roll += (clamp(-this.w * vf * t.lean, -0.5, 0.5) - this.roll) * (1 - Math.exp(-5 * dt));
    const y = (this.level ?? this.y) + glide * t.draft * 0.45; this.y += (y - this.y) * (1 - Math.exp(-6 * dt)); this.rpm += (Math.min(1, 0.18 + Math.abs(this.gas) * 0.5 + clamp(Math.abs(vf) / this.vmax, 0, 1) * 0.32) * (this.power > 0 ? 1 : 0) - this.rpm) * (1 - Math.exp(-5 * dt)); this.wash = over; this.skid = 0;
  }
}
const ROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export class Helicopter extends Craft {
  constructor(type, at, spec) { super(type, at, spec); this.spool = at.air ? 1 : 0; this.air = !!at.air; }
  // lift: -1 down .. 1 up, set before every step
  sub(dt, gas, turn, hand, world, hit) {
    const t = this.t, s = Math.sin(this.h), c = Math.cos(this.h), on = this.power > 0; this.spool = clamp(this.spool + (on ? dt / 3.2 : -dt / 9), 0, 1); const ready = this.spool > 0.92 || this.air, up = ready ? clamp(this.lift || 0, -1, 1) : 0; let vf = this.vx * s + this.vz * c, vl = this.vx * c - this.vz * s; this.hand = hand;
    const sol = world.solids || []; const f = floorAt(this.x, this.z, this.y + 0.1, sol, S1), y0 = f.y; this.st += clamp(turn - this.st, -5 * dt, 5 * dt); this.gas += clamp(gas - this.gas, -4 * dt, 4 * dt);
    if (this.air) {
      const k = on ? 1 : 0.35, to = this.gas * (this.gas < 0 ? this.vmax * 0.3 : this.vmax) * k, aim = (v, w, r, m) => clamp((w - v) * r, -m, m); const af = aim(vf, to, 0.7, hand ? 9 : Math.abs(this.gas) > 0.1 ? 7.5 : 5.6), al = aim(vl, 0, 1.1, 7); vf += af * dt; vl += al * dt;
      this.w += ((this.st * t.turn) / (1 + Math.abs(vf) * 0.022) - this.w) * (1 - Math.exp(-3.6 * dt)); { /* in a bend it flies round the curve instead of sliding on sideways */ const a = this.w * dt * 0.93 * clamp((Math.abs(vf) - 2) / 10, 0, 1), ca = Math.cos(a), sa = Math.sin(a), f = vf * ca - vl * sa; vl = vf * sa + vl * ca; vf = f; } let want = on ? up * (up > 0 ? t.up * (0.6 + 0.4 * this.power) : t.down) : -5.2 + Math.min(1.5, Math.abs(vf) * 0.05); const top = ceilingAt(this.x, this.z); if (this.y > top - 12) want = Math.min(want, (top - this.y) * 0.6); if (up < 0 && this.y - y0 < 5) want = Math.max(want, -1.4 - (this.y - y0) * 0.9); /* close to the ground it comes down gently by itself */ this.vy += clamp((want - this.vy) * 2.4, -9, 8) * dt;
      const tip = clamp(-af * 0.02 - (vf / this.vmax) * 0.13, -0.3, 0.24), bank = clamp(-(this.w * vf) / G - al * 0.03, -0.62, 0.62); this.pitch += (tip - this.pitch) * (1 - Math.exp(-4 * dt)); this.roll += (bank - this.roll) * (1 - Math.exp(-4 * dt));
    } else {
      const g = Math.min(1, dt * 7); vf -= vf * g; vl -= vl * g; this.w -= this.w * g; this.vy = 0; const ny = f.ny || 1; if (ny < 0.8 && !f.roof) { const a = G * dt * 0.6; this.vx += f.nx * a; this.vz += f.nz * a; } this.y += (y0 - this.y) * Math.min(1, dt * 12); this.pitch += (-(f.nx * s + f.nz * c) / ny - this.pitch) * Math.min(1, dt * 8); this.roll += (-(f.nx * c - f.nz * s) / ny - this.roll) * Math.min(1, dt * 8); if (up > 0.15 && on) { this.air = true; this.vy = 0.8; this.y += 0.03; }
    }
    this.vx = vf * s + vl * c; this.vz = vf * c - vl * s; this.h += this.w * dt; this.x += this.vx * dt; this.z += this.vz * dt; this.y += this.vy * dt; { const [x, z] = hold(this.x, this.z); if (x !== this.x) { this.x = x; this.vx = 0; } if (z !== this.z) { this.z = z; this.vz = 0; } }
    // walls for the body, and everything as high as the rotor for the rotor
    for (const o of sol) {
      if (o.y1 < this.y + 0.5 || o.y0 > this.y + t.tall + 0.4) continue; if (o.y0 < this.y + t.tall - 0.7) { const q = touch(this, asBox(o)); if (q) { this.x += q.nx * q.depth; this.z += q.nz * q.depth; const j = strike(this, null, q, 0.25, 0.2); if (j) this.blow(j / this.m, 'wall', q, hit); } }
      if (o.y1 > this.y + t.tall - 0.5 && this.spool > 0.3) { const q = disc(o, this.x, this.z, t.rotor); if (q) { this.x += q.nx * q.depth; this.z += q.nz * q.depth; const into = Math.max(0, -(this.vx * q.nx + this.vz * q.nz)); this.vx += q.nx * (into * 1.3 + 1.5); this.vz += q.nz * (into * 1.3 + 1.5); this.blow(5 + into, 'wall', q, hit); } }
    }
    // the side or the underside of a bridge
    { const sn = Math.sin(this.h), cs = Math.cos(this.h); for (const [a, b] of ROUND) { const dx = sn * a * t.rotor + cs * b * t.rotor, dz = cs * a * t.rotor - sn * b * t.rotor, q = surface(this.x + dx, this.z + dz, this.y + t.tall, S2); if (!q.deck || q.y < this.y + 0.5) continue; const nx = -dx / t.rotor, nz = -dz / t.rotor, into = Math.max(0, -(this.vx * nx + this.vz * nz)); this.vx += nx * (into * 1.3 + 1); this.vz += nz * (into * 1.3 + 1); this.vy = Math.min(this.vy, -0.5); this.blow(5 + into, 'wall', { px: this.x + dx, pz: this.z + dz, nx, nz }, hit); } }
    this.meet(world, hit);
    const g = floorAt(this.x, this.z, this.y + 0.3 - Math.min(0, this.vy * dt), sol, S2); if (this.air && this.y <= g.y + 0.02 && (this.vy <= 0 || this.y < g.y)) { const v = Math.max(0, -this.vy), side = this.speed; this.y = g.y; this.vy = 0; this.air = false; this.fell = v; const l = touchdown(v), slip = Math.max(0, side - 5) * 0.5; if (l > 0 || slip > 1) this.blow(Math.max(l, slip), 'land', { px: this.x, pz: this.z, nx: 0, nz: 0 }, hit); } else if (!this.air && this.y > g.y + 0.6) { this.air = true; }
    const deep = g.water !== null && g.water !== undefined ? g.water - this.y : 0; if (deep > 0.5) { this.wet += dt; this.vx *= Math.exp(-2 * dt); this.vz *= Math.exp(-2 * dt); } else this.wet = 0; this.rpm = this.spool * (0.72 + 0.1 * Math.max(0, up) + 0.1 * Math.min(1, Math.abs(vf) / this.vmax)); this.skid = 0;
  }
}
// a round thing against a box: how deep, and which way out
const Q = { nx: 0, nz: 0, depth: 0, px: 0, pz: 0 };
function disc(o, x, z, r) {
  const b = asBox(o), s = Math.sin(b.h || 0), c = Math.cos(b.h || 0), dx = x - b.x, dz = z - b.z, u = dx * c - dz * s, v = dx * s + dz * c, a = clamp(u, -b.W / 2, b.W / 2), e = clamp(v, -b.L / 2, b.L / 2); let nu = u - a, nv = v - e; const d = Math.hypot(nu, nv); if (d >= r) return null;
  if (d < 1e-4) { const p = b.W / 2 - Math.abs(u), q = b.L / 2 - Math.abs(v); if (p < q) { nu = Math.sign(u) || 1; nv = 0; Q.depth = p + r; } else { nu = 0; nv = Math.sign(v) || 1; Q.depth = q + r; } } else { nu /= d; nv /= d; Q.depth = r - d; } Q.depth = Math.min(Q.depth, 0.6); Q.nx = nu * c + nv * s; Q.nz = -nu * s + nv * c; Q.px = b.x + a * c + e * s; Q.pz = b.z - a * s + e * c; return Q;
}
export const makeCraft = (type, at, spec) => (craftOf(type) === 'boat' ? new Boat(type, at, spec) : new Helicopter(type, at, spec));

/* ---------- with nobody at the controls ---------- */
// o: the body the server moves by itself. A boat drifts to a stop, a helicopter comes down slowly and stands. Returns false once it is at rest
export function drift(o, type, dt) {
  const t = craft(type); if (t.kind === 'boat') { const k = Math.exp(-0.9 * dt); o.vx *= k; o.vz *= k; o.w *= Math.exp(-1.5 * dt); const x = o.x + o.vx * dt, z = o.z + o.vz * dt, q = waterAt(x, z, o.y, 0.5); if (!q || q.deep < t.draft) { o.vx *= -0.15; o.vz *= -0.15; } else { o.x = x; o.z = z; o.y += (q.level - o.y) * Math.min(1, 5 * dt); } for (const s of solidsNear(o.x, o.z, t.L / 2 + 1, o.y)) { const h = touch(o, asBox(s)); if (h) { o.x += h.nx * h.depth; o.z += h.nz * h.depth; strike(o, null, h, 0.1); } } o.h += o.w * dt; return Math.hypot(o.vx, o.vz) > 0.05; }
  const k = Math.exp(-0.8 * dt); o.vx *= k; o.vz *= k; o.w *= k; o.x += o.vx * dt; o.z += o.vz * dt; o.h += o.w * dt; const f = floorAt(o.x, o.z, o.y + 0.3, city.solidsNear(o.x, o.z, 2), S0); o.vy = Math.max(-3.2, (o.vy || 0) - 3 * dt); o.y = Math.max(f.y, o.y + o.vy * dt); if (o.y > f.y + 0.01) return true; o.vx = o.vz = o.w = o.vy = 0; return false;
}
