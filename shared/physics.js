// Physics for everything on wheels: springs, tyres, engine, brakes and crashes. No library, about ten kilobytes.
// Used by the browser for the car you drive, and by the server for cars that get pushed. h is the heading: forwards is (sin h, cos h), left is (cos h, -sin h).
import { handling } from './vehicles.js';
import { GRIP, HEAVY, LOOSE, uneven } from './ground.js';

export const G = 9.81;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const STEP = 1 / 120; // the longest step the springs and tyres are worked out in
export const HULL = [0.35, 1.6]; // a car bumps into things between these heights above the ground

/* ---------- boxes that touch ---------- */
// a and b: { x, z, h, W, L }. Gives where and how deep they overlap, with (nx, nz) pointing from b to a, or null
const A1 = new Float64Array(8), B1 = new Float64Array(8);
function corners(o, s, c, out) { const w = o.W / 2, l = o.L / 2; for (let i = 0; i < 4; i++) { const f = i < 2 ? l : -l, q = i % 2 ? w : -w; out[i * 2] = o.x + s * f + c * q; out[i * 2 + 1] = o.z + c * f - s * q; } }
export function touch(a, b) {
  const dx = a.x - b.x, dz = a.z - b.z, far = (a.L + a.W + b.L + b.W) / 2; if (Math.abs(dx) > far || Math.abs(dz) > far) return null;
  const sa = Math.sin(a.h), ca = Math.cos(a.h), sb = Math.sin(b.h || 0), cb = Math.cos(b.h || 0); let best = Infinity, nx = 0, nz = 0;
  for (let k = 0; k < 4; k++) {
    const ux = k === 0 ? sa : k === 1 ? ca : k === 2 ? sb : cb, uz = k === 0 ? ca : k === 1 ? -sa : k === 2 ? cb : -sb;
    const ra = (Math.abs(sa * ux + ca * uz) * a.L + Math.abs(ca * ux - sa * uz) * a.W) / 2, rb = (Math.abs(sb * ux + cb * uz) * b.L + Math.abs(cb * ux - sb * uz) * b.W) / 2, d = dx * ux + dz * uz, o = ra + rb - Math.abs(d);
    if (o <= 0) return null; if (k === 3 && b.low && o < 0.75 && best < o) best = Infinity; /* along a parapet of many pieces: the end of the next piece is no wall across the road */ if (o < best - 1e-9) { best = o; const g = d < 0 ? -1 : 1; nx = ux * g; nz = uz * g; }
  }
  // the middle of the corners that stick into the other box
  corners(a, sa, ca, A1); corners(b, sb, cb, B1); let n = 0, px = 0, pz = 0;
  for (let i = 0; i < 8; i += 2) { let x = A1[i] - b.x, z = A1[i + 1] - b.z; if (Math.abs(x * sb + z * cb) <= b.L / 2 + 0.03 && Math.abs(x * cb - z * sb) <= b.W / 2 + 0.03) { px += A1[i]; pz += A1[i + 1]; n++; } x = B1[i] - a.x; z = B1[i + 1] - a.z; if (Math.abs(x * sa + z * ca) <= a.L / 2 + 0.03 && Math.abs(x * ca - z * sa) <= a.W / 2 + 0.03) { px += B1[i]; pz += B1[i + 1]; n++; } }
  if (n) { px /= n; pz /= n; } else { const r = (Math.abs(sa * nx + ca * nz) * a.L + Math.abs(ca * nx - sa * nz) * a.W) / 2 - best / 2; px = a.x - nx * r; pz = a.z - nz * r; }
  return { nx, nz, depth: best, px, pz };
}
// the push between two bodies at a contact. b may be null for a wall. Returns the size of the blow, in kg m/s, and puts the push on b in out
export function strike(a, b, c, bounce = 0.15, rub = 0.35, out = null) {
  const ax = c.px - a.x, az = c.pz - a.z, bx = b ? c.px - b.x : 0, bz = b ? c.pz - b.z : 0, ia = 1 / a.m, ka = 1 / a.I, ib = b ? 1 / b.m : 0, kb = b ? 1 / b.I : 0;
  const rx = a.vx + a.w * az - (b ? b.vx + b.w * bz : 0), rz = a.vz - a.w * ax - (b ? b.vz - b.w * bx : 0), vn = rx * c.nx + rz * c.nz; if (out) out.jx = out.jz = 0; if (vn >= 0) return 0;
  const ta = c.nx * az - c.nz * ax, tb = b ? c.nx * bz - c.nz * bx : 0, j = (-(1 + (vn < -2 ? bounce : 0)) * vn) / (ia + ib + ta * ta * ka + tb * tb * kb);
  const qx = -c.nz, qz = c.nx, vt = rx * qx + rz * qz, sa = qx * az - qz * ax, sb = b ? qx * bz - qz * bx : 0, f = clamp(-vt / (ia + ib + sa * sa * ka + sb * sb * kb), -rub * j, rub * j);
  const jx = c.nx * j + qx * f, jz = c.nz * j + qz * f; a.vx += jx * ia; a.vz += jz * ia; a.w += (jx * az - jz * ax) * ka;
  if (b) { b.vx -= jx * ib; b.vz -= jz * ib; b.w -= (jx * bz - jz * bx) * kb; } if (out) { out.jx = -jx; out.jz = -jz; } return j;
}
// a push at a point, for a body with m, I, x, z
export function push(o, jx, jz, px, pz) { o.vx += jx / o.m; o.vz += jz / o.m; o.w = clamp(o.w + (jx * (pz - o.z) - jz * (px - o.x)) / o.I, -5, 5); }

const S1 = { x: 0, z: 0, h: 0, W: 0, L: 0 };
// solid things come as x0..x1, z0..z1, or turned: x, z, h, W, L
export const asBox = (s) => { if (s.W !== undefined) return s; S1.x = (s.x0 + s.x1) / 2; S1.z = (s.z0 + s.z1) / 2; S1.W = s.x1 - s.x0; S1.L = s.z1 - s.z0; return S1; };
export const blocks = (s, g = 0, up = 0) => s.y1 > g + HULL[0] + (s.roof || s.under ? up : 0) && s.y0 < g + HULL[1];

/* ---------- a car with nobody at the wheel, sliding after a push or rolling to a stop ---------- */
// o: { x, z, h, vx, vz, w, m, I, W, L }, and y, vy with a landscape. roll: it is out of gear, so it goes on forwards more easily. surface: from ground.js, for hills and drops. Returns false once it stands still
const S2 = {};
export function slide(o, dt, solids, roll = false, surface = null) {
  const n = Math.max(1, Math.ceil(dt / 0.025)), q = dt / n;
  for (let i = 0; i < n; i++) {
    const s = Math.sin(o.h), c = Math.cos(o.h); let f = o.vx * s + o.vz * c, l = o.vx * c - o.vz * s; const v = Math.hypot(f, l), k = v > 0.01 ? Math.max(0, 1 - (6.6 * q) / v) : 0; if (roll) { f -= Math.sign(f) * Math.min(Math.abs(f), 3.2 * q); l -= Math.sign(l) * Math.min(Math.abs(l), 7 * q); } else { f *= k; l *= k; }
    if (surface) { if (o.y === undefined) o.y = surface(o.x, o.z, Infinity, S2).y; else surface(o.x, o.z, o.y, S2); o.vy = (o.vy || 0) - G * q; o.y += o.vy * q; if (o.y <= S2.y + 0.02) { if (o.vy < -6) o.hard = Math.max(o.hard || 0, -o.vy); o.y = S2.y; o.vy = 0; } o.fall = o.y - S2.y; if (o.fall > 0.3) { f = o.vx * s + o.vz * c; l = o.vx * c - o.vz * s; } else if (v > 0.3 || roll) { const a = G * q * S2.ny; f += (S2.nx * s + S2.nz * c) * a; l += (S2.nx * c - S2.nz * s) * a; } }
    o.vx = f * s + l * c; o.vz = f * c - l * s; o.w -= Math.sign(o.w) * Math.min(Math.abs(o.w), 4.2 * q); o.x += o.vx * q; o.z += o.vz * q; o.h += o.w * q;
    for (const w of solids) { const hit = touch(o, asBox(w)); if (hit) { o.x += hit.nx * hit.depth; o.z += hit.nz * hit.depth; strike(o, null, hit, 0.1); } }
  }
  return Math.hypot(o.vx, o.vz) > 0.03 || Math.abs(o.w) > 0.03 || o.fall > 0.1;
}

/* ---------- a car with a driver ---------- */
// how hard a landing at v m/s, measured against the ground, is for the car: the springs take the first part
export const landing = (v) => Math.max(0, (v - 3) * 1.25);
const torque = (x) => (x > 1 ? Math.max(0, 0.89 - (x - 1) * 7) : 1 - 0.55 * (x - 0.55) ** 2); // how strongly the engine pulls, x = share of its highest speed
const tyre = (a) => Math.sin(1.46 * Math.atan(9.5 * a)); // sideways grip by slip angle: most at about ten degrees, less when it slides, so that it can break away and be caught again
const loose = (a) => Math.sin(1.3 * Math.atan(5.2 * a)); // on earth and sand: it gives way sooner, but goes on holding while it slides, because the tyre pushes the ground aside
const UPHILL = 7.5; // and how fast it climbs at most
const KICK = 4.5; // metres a second: how hard rising ground may throw a car upwards in one moment
const CLIFF = 0.9; // metres above a wheel that no wheel climbs
const STEEP = 0.66; // how much the ground may face the sky before it is a wall: about 49 degrees
export class Vehicle {
  constructor(type, at, spec, size) {
    this.t = handling(type, size); const t = this.t; Object.assign(this, { x: at.x, z: at.z, h: at.h || 0, vx: 0, vz: 0, w: 0, m: t.m, I: t.I, W: t.W, L: t.L, y: at.y || 0, vy: 0, pitch: 0, vp: 0, roll: 0, vr: 0, st: 0, gas: 0, gear: 1, rpm: 0, shift: 0, v: 0, vl: 0, bump: 0, skid: 0, spin: 0, pins: [], jam: 0, air: false, wet: 0, slope: 0, hand: false, braking: false });
    this.wheels = (t.wheels === 2 ? [[t.front, 0], [t.rear, 0]] : t.wheels === 3 ? [[t.front, 0], [t.rear, t.track / 2], [t.rear, -t.track / 2]] : [[t.front, t.track / 2], [t.front, -t.track / 2], [t.rear, t.track / 2], [t.rear, -t.track / 2]]).map(([a, b]) => ({ a, b, front: a > 0, n: 0, slip: 0, up: 0, g: 0, x: 0, z: 0, floor: -Infinity, s: { y: 0, nx: 0, ny: 1, nz: 0, kind: 'road', water: null } }));
    const f = this.wheels.filter((q) => q.front).length, r = this.wheels.length - f, share = t.front / (t.front - t.rear); for (const q of this.wheels) { q.n0 = q.n = (t.m * G * (q.front ? 1 - share : share)) / (q.front ? f : r); q.drive = (t.drive === 'a' ? 1 / this.wheels.length : ((t.drive === 'f') === q.front ? 1 - (t.drive === 'f' && r > 1 ? 0.34 : 0) : t.drive === 'f' && r > 1 ? 0.34 : 0) / (q.front ? f : r)) /* a car with driven front wheels gets some help from behind, or it would never get away */; q.stop = (q.front ? 0.62 : 0.38) / (q.front ? f : r); }
    const hz = 1.55 / Math.sqrt(t.soft); this.k = (hz * 2 * Math.PI) ** 2 / G; this.c = (2 * 0.36 * hz * 2 * Math.PI) / G; this.Ip = (t.m * t.L * t.L) / 12; this.Ir = t.m * Math.max(0.3, (t.W * t.W) / 7); this.tune(spec);
  }
  // top speed from the catalogue, less for a worn car
  // power: what is left of the engine, 0 to 1. hold: of the grip of the tyres
  tune({ vmax, power = 1, hold = 1 }) { const t = this.t; this.vmax = vmax; this.power = power; this.hold = hold; const n = t.gears, lo = vmax * 1.06 * t.low, hi = vmax * 1.06; this.tops = Array.from({ length: n }, (_, i) => (n === 1 ? hi : lo * (hi / lo) ** (i / (n - 1)))); this.gear = Math.min(this.gear, n); this.lo = lo; this.rest = 0.13; const x = vmax / hi; this.drag = Math.max(0.0002, ((t.pull * lo) / hi * torque(x) - this.rest) / (vmax * vmax)); }
  get speed() { return Math.hypot(this.vx, this.vz); }
  // gas, turn: -1..1. hand: handbrake. pitch and roll are slopes: metres up for each metre along. world: { surface(x, z, y, out), solids: [boxes], others: [cars] }. Calls hit(kind, blow, contact, other) for every crash
  step(dt, gas, turn, hand, world, hit) {
    const n = Math.max(1, Math.ceil(dt / STEP - 1e-6)), q = dt / n; for (let i = 0; i < n; i++) this.sub(q, gas, turn, hand, world, hit); return this;
  }
  sub(dt, gas, turn, hand, world, hit) {
    const t = this.t, s = Math.sin(this.h), c = Math.cos(this.h), two = t.wheels === 2; let vf = this.vx * s + this.vz * c; const vl = this.vx * c - this.vz * s, av = Math.abs(vf);
    // pedals: the same key brakes and then reverses
    let go = 0, stop = 0; if (gas > 0) { if (vf < -0.6) stop = gas; else go = gas; } else if (gas < 0) { if (vf > 0.6) stop = -gas; else go = gas; }
    this.gas += clamp(go - this.gas, -9 * dt, 5 * dt); if (go * this.gas < 0) this.gas = 0; this.braking = stop > 0.05 || (hand && av > 0.5); this.hand = hand;
    // the steering wheel turns less far at speed, and lets go towards where the car is heading
    const wb = t.front - t.rear, most = Math.min(t.turn, Math.atan((wb * 1.12 * t.grip * G) / Math.max(1, vf * vf)) + 0.035), rate = (Math.abs(turn) < Math.abs(this.st) || turn * this.st < 0 ? 7.5 : 4.2) / (1 + av * 0.012); this.st += clamp(turn - this.st, -rate * dt, rate * dt);
    const slipping = av > 4 ? Math.atan2(vl, av) : 0, lead = vf > 4 ? clamp(slipping * 0.75, -0.55, 0.55) : 0, steer = clamp(this.st * most + lead, -t.turn, t.turn); this.steer = steer;
    // engine and gears
    const back = vf < 0.5 && gas < 0, top = this.tops[this.gear - 1]; if (this.shift > 0) this.shift -= dt; else if (!back) { const x = vf / top; if (x > (this.gas > 0.6 ? 0.96 : 0.72) && this.gear < t.gears && t.pull * (this.lo / this.tops[this.gear]) > G * this.slope + 0.15) { this.gear++; this.shift = 0.16; } else if (this.gear > 1 && vf < this.tops[this.gear - 2] * (this.gas > 0.6 ? 0.8 : 0.5)) { this.gear--; this.shift = 0.08; } }
    const x = back ? Math.min(1, -vf / 7.5) : vf / this.tops[this.gear - 1], rev = clamp(Math.max(x, 0.16 + Math.abs(this.gas) * (x < 0.3 ? 0.2 : 0)), 0, 1.05); this.rpm += (rev - this.rpm) * Math.min(1, 14 * dt);
    let pull = 0; if (this.shift <= 0 || t.gears === 1) pull = this.power * (back ? this.gas * t.pull * 0.72 * Math.max(0, 1 + vf / (two ? 1.4 : 7.5)) : this.gas * t.pull * (this.lo / this.tops[this.gear - 1]) * torque(Math.max(0, x))) * (this.pitch * (back ? -1 : 1) > 0.05 ? Math.max(1, 1 + (4.4 / t.pull - 1) * Math.min(1, Math.abs(this.pitch) * 5) * Math.min(1, Math.max(0, 2 - av / 5))) : 1); /* a crawler gear, so that a loaded bus gets up a mountain road */ if (!back && !go && av > 1.2 && this.shift <= 0) pull -= Math.sign(vf) * 0.35 * (this.lo / this.tops[this.gear - 1]) * 2;
    // springs and tyres
    let fx = 0, fz = 0, tq = 0, up = -t.m * G, tp = 0, tr = 0, skid = 0, touching = 0, off = 0, wet = 0, gl = 0, gr = 0, sx = 0, sz = 0, low = -Infinity, rise = 0, bx = 0, bz = 0, high = 0, lx = 0, lz = 0; const mass = t.m, y0 = this.y;
    for (const o of this.wheels) {
      const px = this.x + s * o.a + c * o.b, pz = this.z + c * o.a - s * o.b; o.x = px; o.z = pz; let g; const at = this.y + o.a * this.pitch + o.b * this.roll, S = world.surface(px, pz, at, o.s), ux = this.vx + this.w * (pz - this.z), uz = this.vz - this.w * (px - this.x), dn = this.vy + o.a * this.vp + o.b * this.vr + (ux * S.nx + uz * S.nz) / S.ny; g = o.floor > S.y ? o.floor : S.y + (av > 0.4 ? uneven(S.kind, px, pz) * Math.min(1, av / 5) : 0); let sink = g - at; const cliff = sink > CLIFF && S.ny < STEEP && o.floor < S.y; if (cliff) { bx += S.nx; bz += S.nz; if (++high < this.wheels.length) { sink = 0; g = at; } } o.g = g; const need = g - o.a * this.pitch - o.b * this.roll; if (need > low) { low = need; rise = -(ux * S.nx + uz * S.nz) / S.ny; lx = S.nx / S.ny; lz = S.nz / S.ny; } if (S.water !== null && S.water > at + 0.15) wet = Math.max(wet, S.water - at); if (sink > t.stroke) { if (S.ny < STEEP && o.floor < S.y) { bx += S.nx; bz += S.nz; } sink = t.stroke + (sink - t.stroke) * 3; } // the end of the spring
      o.n = cliff ? 0 : Math.max(0, Math.min(o.n0 * 3.4, o.n0 * (1 + sink * this.k - dn * this.c))); o.up = clamp(g - at, -0.03 - t.stroke * 0.6, t.stroke * 0.9); up += o.n; tp += o.a * o.n; tr += o.b * o.n; if (o.b > 0) gl += g; else gr += g; o.kind = o.floor >= S.y ? 'pave' : S.kind;
      if (o.n <= 0) { o.slip = 0; continue; } touching++; off += (HEAVY[o.kind] || 0) * t.rough; const X0 = (o.n * S.nx) / S.ny, Z0 = (o.n * S.nz) / S.ny; fx += X0; fz += Z0; sx += X0; sz += Z0; tq += X0 * (pz - this.z) - Z0 * (px - this.x);
      const cs = o.front ? Math.cos(steer) : 1, sn = o.front ? Math.sin(steer) : 0, wx = s * cs + c * sn, wz = c * cs - s * sn, kx = c * cs - s * sn, kz = -s * cs - c * sn; // rolling direction, and left of it
      const a = ux * wx + uz * wz, b = ux * kx + uz * kz, sp = Math.hypot(a, b), grip = t.grip * this.hold * 1.02 * Math.max(0.3, 1 - (1 - (GRIP[o.kind] || 1)) * t.rough) * (world.grip || 1) * o.n, own = o.n0 / G;
      let F, Q;
      if (hand && !o.front && sp > 1e-4 && !two) { const f = Math.min(grip * 0.7, (own * sp) / dt); F = (-f * a) / sp; Q = (-f * b) / sp; o.slip = sp > 2 ? 1 : 0; } else {
        Q = -grip * (LOOSE[o.kind] ? loose : tyre)(Math.atan2(b, Math.max(Math.abs(a), 0.6))); const cap = (own * Math.abs(b) * 0.55) / dt; Q = clamp(Q, -cap, cap);
        F = pull * mass * o.drive; if (hand && two && !o.front) F = -Math.sign(a) * Math.min(grip * 0.7, (own * Math.abs(a)) / dt); const room = Math.sqrt(Math.max(grip * grip * 0.12, grip * grip - Q * Q)); if (stop) { F = -Math.sign(a) * Math.min(stop * t.brake * mass * G * 0.98 * o.stop, (own * Math.abs(a)) / dt); F = clamp(F, -room, room); } else { const free = Math.max(room, grip * Math.max(t.loose, t.drive !== 'f' && t.wheels > 2 ? (LOOSE[o.kind] || 0) * 0.72 : 0)); /* on loose ground the wheels dig and the tail comes round */ if (Math.abs(F) > free) { F = Math.sign(F) * free; if (t.loose) o.slip = 0.6; } }
        const all = Math.hypot(F, Q); if (all > grip) { if (o.drive && !stop) Q = Math.sign(Q) * Math.sqrt(Math.max(0, grip * grip - F * F)); else { F *= grip / all; Q *= grip / all; } }
        const side = Math.abs(Math.atan2(b, Math.max(Math.abs(a), 2))); o.slip = sp > 3 && side > 0.17 ? Math.min(1, side * 2.4) : stop > 0.9 && sp > 9 ? 0.3 : Math.abs(F) >= grip * 0.9 && go ? 0.5 : 0;
      }
      skid = Math.max(skid, o.slip * Math.min(1, sp / 6)); const X = wx * F + kx * Q, Z = wz * F + kz * Q; fx += X; fz += Z; tq += X * (pz - this.z) - Z * (px - this.x);
    }
    // a slope too steep to drive on is a wall, not a ramp that throws a car into the sky
    if (bx || bz) { const l = Math.hypot(bx, bz) || 1, nx = bx / l, nz = bz / l, into = -(this.vx * nx + this.vz * nz); if (into > 0) { this.vx += nx * into; this.vz += nz * into; if (into > this.bump) this.bump = into; if (into > 1.2) hit?.('wall', into, { px: this.x - nx * this.L * 0.5, pz: this.z - nz * this.L * 0.5, nx, nz }, null, OUT); } rise = Math.min(rise, 0); const f = fx * nx + fz * nz; if (f < 0) { fx -= nx * f; fz -= nz * f; } }
    this.air = !touching; this.skid = skid; off /= this.wheels.length; this.slope = touching ? -(sx * s + sz * c) / (mass * G) : 0;
    // air and rolling drag. The pavement and grass hold a car back
    const v = this.speed, hold = touching ? this.rest + off * (0.45 + v * 0.07) : 0; if (v > 0.01) { const f = Math.min((this.drag * v * v + hold) * mass, (mass * v) / dt); fx -= (this.vx / v) * f; fz -= (this.vz / v) * f; }
    // a hand on the wheel: keeps an ordinary car from spinning round, but not with the handbrake on
    if (touching && !hand && av > 5) { const want = (vf * Math.tan(clamp(this.st * most, -t.turn, t.turn))) / wb; tq += (want - this.w) * this.I * 2.2; }
    this.vx += (fx / mass) * dt; this.vz += (fz / mass) * dt; this.w += (tq / this.I) * dt; this.w -= this.w * Math.min(1, (av < 1 ? 5 : 0.25) * dt);
    // the body on its springs: it dives under braking and leans in a bend
    const ff = (fx - sx) * s + (fz - sz) * c, fl = (fx - sx) * c - (fz - sz) * s; this.vy += (up / mass) * dt; if (touching && this.vy > Math.max(rise, 0) + 3) this.vy = Math.max(rise, 0) + 3; this.y += this.vy * dt; tp += ff * t.cg * 0.95; this.vp += (tp / this.Ip) * dt; this.pitch += this.vp * dt;
    if (two) { const lean = -Math.atan((vf * this.w) / G) * clamp(av / 3, 0, 1), k = 1 - Math.exp(-9 * dt); this.vr = 0; this.roll += (clamp(lean, -0.85, 0.85) - this.roll) * k; } else { const flat = touching ? clamp((gl - gr) / (t.track * (t.wheels === 3 ? 1 : 2)), -0.8, 0.8) : clamp(this.roll, -0.8, 0.8); tr += fl * t.cg * 0.95 - (this.roll - flat) * mass * G * 0.55; this.vr += (tr / this.Ir) * dt; this.roll += this.vr * dt; const tip = 0.16 * Math.max(1, Math.min(1.35, t.soft)); if (Math.abs(this.roll - flat) > tip) { this.roll = clamp(this.roll, flat - tip, flat + tip); this.vr *= 0.3; } }
    if (Math.abs(this.pitch) > 0.8) { this.pitch = clamp(this.pitch, -0.8, 0.8); this.vp *= 0.3; } if (!touching) { this.vp += ((this.vy / Math.max(6, v)) * 0.8 - this.pitch) * 3 * dt; this.vp *= Math.exp(-1.6 * dt); this.vr *= Math.exp(-2 * dt); } if (this.y < low - 0.2) { let v = rise - this.vy; this.y = Math.min(low - 0.2, Math.max(y0, this.y + (3 + this.speed) * dt)); /* never up a cliff in one go */ if (v > 0) { const l = Math.hypot(lx, lz); const over = Math.max(v - KICK, rise - UPHILL); if (over > 0 && rise > KICK && l > 0.05) { /* a bank beside the road stops a car, it is no ski jump */ const cut = over / l; this.vx += (lx / l) * cut; this.vz += (lz / l) * cut; rise -= over; v -= over; /* told as a wall, not as a landing as well */ if (cut > this.bump) this.bump = cut; if (cut > 1.2) hit?.('wall', cut, { px: this.x - (lx / l) * this.L * 0.5, pz: this.z - (lz / l) * this.L * 0.5, nx: lx / l, nz: lz / l }, null, OUT); } this.vy = rise; this.vp *= 0.6; if (v > 6) { if (v > this.bump) this.bump = v; hit?.('land', landing(v), { px: this.x, pz: this.z, nx: 0, nz: 0 }, null, OUT); } } }
    // water: it holds the car back and lets it sink slowly
    if (wet > 0) { const k = Math.min(1, wet); this.wet += dt * (wet > 0.7 ? 1 : 0.2); const f = Math.exp(-2.6 * k * dt); this.vx *= f; this.vz *= f; this.w *= f; this.vy += (Math.min(1.05, wet) * G * 0.9 - this.vy * 2.4 * k) * dt; } else this.wet = 0;
    this.h += this.w * dt; this.x += this.vx * dt; this.z += this.vz * dt;
    // crashes
    // wedged between two things that push against each other, with the driver trying to get out: for as long as that lasts the body gives way a little
    const jam = this.jam > 1.2, W0 = this.W, L0 = this.L; if (jam) { this.W *= 0.86; this.L *= 0.92; } let pinch = false; const T = this.pins; for (let i = T.length - 1; i >= 0; i--) if ((T[i][2] -= dt) < 0) T.splice(i, 1);
    for (const o of world.solids) { const k = touch(this, asBox(o)); if (!k) continue; if (this.speed < 0.8) { let old = false; for (const q of T) { const c = q[0] * k.nx + q[1] * k.nz; if (c < -0.25) pinch = true; if (c > 0.95) { q[2] = 2.5; old = true; } } if (!old && T.length < 6) T.push([k.nx, k.nz, 2.5]); } this.x += k.nx * k.depth; this.z += k.nz * k.depth; const j = strike(this, null, k, 0.18, 0.3); if (j) this.knock(j, k, hit, 'wall', o); }
    if (jam) { this.W = W0; this.L = L0; } this.jam = Math.abs(gas) > 0.3 && this.speed < 0.6 && (pinch || jam) ? Math.min(2, (this.jam || 0) + dt) : Math.max(0, (this.jam || 0) - dt * 0.7);
    for (const o of world.others) { if (o.y !== undefined && Math.abs(o.y - this.y) > 1.7) continue; const k = touch(this, o); if (!k) continue; const part = o.free ? o.m / (o.m + this.m) : 1; this.x += k.nx * k.depth * part; this.z += k.nz * k.depth * part; if (o.free) { o.x -= k.nx * k.depth * (1 - part); o.z -= k.nz * k.depth * (1 - part); } if (o.quiet) continue; const j = strike(this, o, k, 0.15, 0.3, OUT); if (j) this.knock(j, k, hit, 'car', o); }
    // standing still means still
    vf = this.vx * s + this.vz * c; if (!go && touching && (hand || stop > 0 || Math.hypot(sx, sz) < mass * G * 0.035) && Math.hypot(this.vx, this.vz) < 0.12 && Math.abs(this.w) < 0.1) { this.vx = this.vz = this.w = 0; vf = 0; } const s2 = Math.sin(this.h), c2 = Math.cos(this.h); this.v = this.vx * s2 + this.vz * c2; this.vl = this.vx * c2 - this.vz * s2; this.spin += this.v * dt;
  }
  knock(j, k, hit, kind, o) { const dv = j / this.m; if (dv > this.bump) this.bump = dv; if (dv > 1.2) { this.vp += clamp(-dv * 0.05 * Math.sign((k.px - this.x) * Math.sin(this.h) + (k.pz - this.z) * Math.cos(this.h)), -0.5, 0.5); this.vy += Math.min(0.5, dv * 0.03); } hit?.(kind, dv, k, o, OUT); }
}
const OUT = { jx: 0, jz: 0 };
// which of the eight parts of a car was hit: 0 = front, then round to the left. px, pz in the world
export const partOf = (o, px, pz) => { const x = px - o.x, z = pz - o.z, f = (x * Math.sin(o.h) + z * Math.cos(o.h)) / (o.L / 2), l = (x * Math.cos(o.h) - z * Math.sin(o.h)) / (o.W / 2); return ((Math.round(Math.atan2(l, f) / 0.7854) % 8) + 8) % 8; };
