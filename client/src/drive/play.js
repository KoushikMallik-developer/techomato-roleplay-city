// Everything on wheels in the running game: your car, the cars around you, what happens when they meet, and what the server has to know about it.
import { surface, heightAt, LOOSE } from '../../../shared/ground.js';
import { CAR_SIZE, CAR_SPEC } from '../../../shared/catalog.js';
import { paved } from '../../../shared/city.js'; import { roadNear, ruts } from '../../../shared/world.js';
import { slowOf } from '../../../shared/goods.js';
import { CRASH, OPENS, doorsOf, inWorld, isOpen, loadOf, lookOf, nameOf, partOf as part, placesOf, strength } from '../../../shared/harm.js';
import { partOf, push } from '../../../shared/physics.js';
import { driverOf } from './driver.js';
import { craft, craftOf } from '../../../shared/craft.js';
import { Wake, show as showCraft, steer } from './craft.js';
import { Motion } from './motion.js';
import { Effects } from './effects.js';
import { Loose } from './loose.js';
import { around } from '../engine/body.js';

const flats = (harm) => ['tyreFL', 'tyreFR', 'tyreRL', 'tyreRR'].reduce((n, id) => n + part(harm, id), 0);
export const specOf = (type, cond, harm = 0, weak = CRASH.weak, dry = false) => { const n = flats(harm); return { ...CAR_SPEC[type], vmax: CAR_SPEC[type].vmax * slowOf(cond, weak) * (n ? 0.6 : 1), power: dry ? 0 : strength(cond, { ...CRASH, weak }), hold: 1 - 0.13 * n }; };
const TALL = { helicopter: 2.9, heli_police: 2.9, heli_doctor: 2.9, heli_army: 3.8, rowboat: 0.7, jetski: 1, boat: 1.3, boat_police: 2.6, fishing: 3.2, yacht: 4.6, police_fast: 1.6, police_bike: 1.5, police_van: 2.2, fib_suv: 1.87, fib_car: 1.56, doctor: 1.78, falkoren: 1.48, harvenn: 1.67, cairnor: 1.92, arvessa: 1.56, orlenza: 1.82, strathen: 1.87, rosvanta: 1.31, astrelle: 1.3, sylphor: 1.18, corvanto: 1.21, aurenza: 1.17, city: 1.57, hatch: 1.53, evhatch: 1.56, compact: 1.52, sedan: 1.5, eighties: 1.48, family: 1.48, coupe: 1.35, taxi: 1.52, school: 1.57, micro: 1.68, grand: 1.84, offroad: 1.86, pickup: 1.86, suv: 1.74, big: 1.88, seven: 1.75, mini: 1.68, evsuv: 1.7, tall: 1.67, police: 1.9, classic: 1.62, van: 2.05, courier: 2.05, ambulance: 2.8, firetruck: 3.1, service: 2.2, utility: 2.2, bus: 3.2, auto: 1.75, lorry: 3, army_truck: 3, minitruck: 1.85, army_jeep: 1.95, army_carrier: 2.2, cycle: 1.05, scooter: 1.12, bike: 1.1, cruiser: 1.15, sport: 1.1 };
const GROUND = {};
export class Traffic {
  constructor(game) { this.g = game; this.fx = new Effects(game.scene); this.wake = new Wake(game.scene); this.craftOf = craft; this.paved = paved; game.cars3.garage.height = heightAt; this.loose = new Loose({ scene: game.scene, mats: game.mats, amber: game.cars3.mat.amber }); this.met = new Map(); this.send = 0; this.blow = null; this.shove = new Map(); this.shake = 0; this.list = []; }
  // a row about a car from the server
  row(c, now, x, z, h, v, st, flags, driver, dents, y, open = 0, harm = 0, age = 0, here = now) { c.m ||= new Motion(c.type, CAR_SIZE[c.type]); c.m.H = TALL[c.type] || 1.45; c.m.add(now, age, here, { x, y, z, h, v, st, driven: !!driver }); c.siren = !!(flags & 1); c.slides = !!(flags & 2); c.o.lying = !!(flags & 4) && !driver; c.o.dent?.(dents || 0); if (open !== (c.open || 0) || harm !== (c.harm || 0) || c.stated === undefined) { const g = this.g, shut = (c.open || 0) & ~open & 63, opened = open & ~(c.open || 0) & 63; if (c.stated && (shut || opened)) { const p = g.cam.position; g.sound.door?.(!!shut, Math.hypot(p.x - x, p.z - z)); } if (g.ride !== undefined && c === g.cars.get(g.ride) && g.drive && flats(harm) !== flats(c.harm)) g.drive.tune(specOf(c.type, c.health ?? 100, harm, this.g.carWeak, this.dry)); c.open = open; c.harm = harm; c.o.state?.(open & 63, lookOf(harm), loadOf(open), c.stated === undefined); c.stated = true; } }
  // the door or lid somebody on foot stands at
  partNear(id, c, me, mine) { const m = c.m; if (!m || Math.abs(m.v || 0) > 1) return null; let best = null, b = 1.25; for (const n of doorsOf(c.type)) { const d = Math.min(...placesOf(n, CAR_SIZE[c.type], c.type).map((a) => { const s = inWorld(m, a); return Math.hypot(s.x - me.x, s.z - me.z); })), open = !!isOpen(c.open, n); if (d > b || !(mine || open) || part(c.harm, OPENS[n]) > 1) continue; b = d; best = { id, n, open, type: c.type, label: `${open ? 'Close' : 'Open'} the ${nameOf(c.type, n)}` }; } return best; }
  start(m) { this.dry = false; const d = driverOf({ ...m, air: craftOf(m.type) === 'air' && m.y > heightAt(m.x, m.z, m.y + 0.5) + 1.2 && !m.still }, specOf(m.type, m.cond ?? 100, this.g.cars.get(m.v)?.harm, this.g.carWeak), CAR_SIZE[m.type]); this.met.clear(); this.shove.clear(); this.blow = null; this.back = 0; return d; }

  // we get out: the car goes on from where we saw it
  leave() { this.g.sound.road?.(0, 0); const g = this.g, d = g.drive, m = g.cars.get(g.ride)?.m; if (!d || !m) return; m.ex = d.x - m.x; m.ez = d.z - m.z; m.eh = 0; }

  /* ---------- your own car, once a frame ---------- */
  drive(dt, gas, turn, hand, lift = 0) {
    if (this.g.drive.craft) { steer(this, dt, gas, turn, hand, lift); return; }
    const g = this.g, d = g.drive, near = []; d.bump = 0; const reach = 9 + d.speed * 0.12;
    for (const [id, c] of g.cars) { if (id === g.ride || !c.m || c.o.gone) continue; const q = c.m; if (Math.abs(q.x - d.x) > reach + q.L || Math.abs(q.z - d.z) > reach + q.L) continue; q.id = id; q.free = !q.driven; q.quiet = (this.met.get(id) || 0) > g.t + 0.3; near.push(q); }
    d.step(dt, gas, turn, hand, near, g.homes, (kind, dv, k, o, out) => this.hit(kind, dv, k, o, out));
    if (d.bump > 1.4) { g.sound.bump(d.bump); if (d.bump > 3) g.pad?.thud?.(d.bump); this.shake = Math.min(1, this.shake + d.bump * 0.07); } if (g.t - this.send > 0.1) this.flush(); if (d.wet > 1.4 && g.t - (this.wetAt || -9) > 3) { this.wetAt = g.t; g.net?.send({ t: 'wet' }); }
    const c = g.cars.get(g.ride); if (c) { this.up = (this.up ?? 0) + (paved(d.x, d.z) - (this.up ?? 0)) * (1 - Math.exp(-12 * dt)); const w2 = d.t.wheels === 2 && !d.air, [f, r] = d.wheels, base = w2 && Math.abs((f.g + r.g) / 2 - d.y) < 0.4 ? f.g + ((r.g - f.g) * f.a) / (f.a - r.a) : d.y; c.o.root.position.set(d.x, base + this.up, d.z); c.o.root.rotation.y = d.h; c.o.update(dt, d.v, d.steer / 0.45, c.siren, g.t, d); }
    if (d.power === 0 || !d.t.voice) g.sound.engine(null); else g.sound.engine(d.v, d.gas > 0.1 && d.shift <= 0, d.rpm, d.t.voice); g.sound.road?.(d.speed, d.air ? 0 : d.wheels.some((w) => ROUGH[w.kind]) ? 1 : 0); g.pad?.feel?.(d, this.shake); g.sound.skid?.(d.skid); this.dt = dt; { let n = 0, hard = 0; for (const w of d.wheels) { if (LOOSE[w.kind] && w.n > 0) n++; const j = dt > 0 ? (w.up - (w.was ?? w.up)) / dt : 0; w.was = w.up; if (w.n > 0) hard = Math.max(hard, j); } d.loose = n / d.wheels.length; if (hard > 0.9 && d.speed > 3 && g.t - (this.thump || -9) > 0.11) { this.thump = g.t; const k = Math.min(1, hard / 3.2); g.sound.thump?.(k); if (k > 0.45) g.pad?.shake?.(k * 0.5, k * 0.3, 70); } } this.marks('me', d, d.wheels.map((w) => [w.x, w.g, w.z, w.slip * Math.min(1, d.speed / 6)]), d.t); this.back = d.v < -1 ? this.back + dt : 0;
  }
  hit(kind, dv, k, o, out) {
    const g = this.g, d = g.drive; if (dv > 2.2) this.fx.crash(k.px, d.y + 0.55, k.pz, k.nx, k.nz, dv); if (dv > 2.6 && (!this.blow || dv > this.blow.f)) this.blow = { f: dv, p: kind === 'land' ? 8 : partOf(d, k.px, k.pz) };
    if (kind !== 'car') return; this.met.set(o.id, g.t + 0.45); const s = this.shove.get(o.id) || { jx: 0, jz: 0 }; s.jx += out.jx; s.jz += out.jz; s.x = k.px; s.z = k.pz; this.shove.set(o.id, s); if (o.free) o.hold(0.3, around(o.x, o.z, null, 7).filter((q) => !q.loose && q.y1 > 0.5 && q.y0 < 1.6));
  }
  flush() { const g = this.g; this.send = g.t; if (this.blow) { g.net?.send({ t: 'bump', f: +this.blow.f.toFixed(1), p: this.blow.p }); this.blow = null; } for (const [v, s] of this.shove) { const m = this.g.cars.get(v)?.m; if (m && Math.hypot(s.jx, s.jz) > m.m * 0.04) g.net?.send({ t: 'ram', v, jx: Math.round(s.jx), jz: Math.round(s.jz), x: +s.x.toFixed(2), z: +s.z.toFixed(2) }); } this.shove.clear(); }
  // somebody drove into us
  on_push(m) { const g = this.g, d = g.drive; if (!d || m.v !== g.ride || (this.met.get(m.by) || 0) > g.t) return; push(d, m.jx, m.jz, m.x, m.z); const dv = Math.hypot(m.jx, m.jz) / d.m; this.met.set(m.by, g.t + 0.6); if (dv > 1.2) { this.shake = Math.min(1, this.shake + dv * 0.07); g.sound.bump(dv); this.fx.crash(m.x, d.y + 0.55, m.z, 0, 0, dv); } }

  /* ---------- everyone else's ---------- */
  smoke(c, m, dt) { if (c.type === 'cycle') return; const cond = c.health ?? 100, weak = this.g.carWeak ?? CRASH.weak; if (cond >= weak || !(c.d || cond > CRASH.dead)) return; const k = 1 - cond / weak; c.puff = (c.puff || 0) + dt * (1.5 + 7 * k); if (c.puff < 1) return; c.puff = 0; const p = inWorld(m, [0, m.L * 0.42]); this.fx.puff(p.x + (Math.random() - 0.5) * 0.7, (c.y ?? m.y ?? 0) + 0.95, p.z + (Math.random() - 0.5) * 0.7, (m.vx || 0) * 0.3, (m.vz || 0) * 0.3, 0.4 + k * 0.6, k > 0.6 ? [0.2, 0.2, 0.21] : [0.75, 0.75, 0.77], 0.12 + 0.3 * k, 1.5); }
  others(dt) {
    const g = this.g, now = g.net ? g.net.now() : Date.now(), eye = g.cam.position; let siren = 0, rotor = 0; this.wake.t.value = g.t; this.wake.light.value = 1 - 0.88 * (g.sky?.night || 0); this.list.length = 0;
    for (const [id, c] of g.cars) {
      const m = c.m; if (!m) continue; m.step(now, dt, !!g.drive && id !== g.ride && Math.abs(m.x - g.drive.x) + Math.abs(m.z - g.drive.z) < 90); /* those we could bump into are shown where they are this moment, all others a little later and perfectly smooth */ if (Math.hypot(m.x - eye.x, m.z - eye.z) < 70) this.smoke(c, id === g.ride && g.drive ? g.drive : m, dt); const mine = id === g.ride && g.drive; if (mine) { if (c.siren) siren = 1; this.list.push(g.drive); continue; } const r = c.o.root, far = Math.hypot(m.x - eye.x, m.z - eye.z); r.visible = far < (c.craft ??= !!craftOf(c.type)) * 340 + 260 || id === g.ride; /* the one you sit in always: you go where it goes */ if (c.siren) siren = Math.max(siren, 1 - far / 160); if (!r.visible) continue; if (c.craft) { rotor = Math.max(rotor, showCraft(this, id, c, m, dt, far)); continue; } if (far < 130) this.list.push(m);
      const s = Math.sin(m.h) * m.L * 0.32, k = Math.cos(m.h) * m.L * 0.32, hy = (c.y ?? m.y ?? 0) + 0.3, near = Math.abs(hy - 0.3 - (m.y ?? 0)) > 1.5 ? (m.y ?? 0) + 0.3 : hy, high = !m.driven && m.y > heightAt(m.x, m.z, near) + 0.4, a = high ? m.y : heightAt(m.x + s, m.z + k, near), b = high ? m.y : heightAt(m.x - s, m.z - k, near), f = 1 - Math.exp(-14 * dt); c.y = c.y === undefined ? (a + b) / 2 : c.y + ((a + b) / 2 - c.y) * f; c.tip = (c.tip || 0) + ((a - b) / (m.L * 0.64) - (c.tip || 0)) * f; if (far < 60) { const up = Math.max(paved(m.x + s, m.z + k), paved(m.x - s, m.z - k)); c.up = c.up === undefined ? up : c.up + (up - c.up) * f; } r.position.set(m.x, c.y + (c.up || 0), m.z); r.rotation.y = m.h; c.o.update(dt, m.driven ? m.v : m.vx * Math.sin(m.h) + m.vz * Math.cos(m.h), m.st, c.siren, g.t, null, m.w, c.tip);
      if (far < 90) { const bad = c.slides || (!m.driven && Math.hypot(m.vx, m.vz) > 1.5), fast = Math.hypot(m.vx, m.vz); if (fast > 1.5 && g.t - (c.asked || -9) > 0.25) { c.asked = g.t; c.loose = !!LOOSE[surface(m.x, m.z, c.y + 0.3, GROUND).kind]; } if (bad || c.marked || (c.loose && fast > 1.5)) { const sn = Math.sin(m.h), cs = Math.cos(m.h), t = m.t || m; this.marks(id, m, c.o.wheels.map((w) => [m.x + sn * w.position.z + cs * w.position.x, c.y, m.z + cs * w.position.z - sn * w.position.x, bad ? 0.7 : 0]), t); c.marked = bad || (c.loose && fast > 1.5); } }
    }
    if (g.drive?.craft !== 'air') g.sound.rotor?.(rotor, 0); const me = g.drive || g.walk; this.loose.look(me.x, me.z, Math.min(2, g.q.radius)); this.loose.step(dt, me, this.list, g.ride ? null : g.walk, (c, m, into, o) => { if (c === g.drive) { c.vx *= 1 - Math.min(0.2, m / c.m); c.vz *= 1 - Math.min(0.2, m / c.m); if (into > 2) { g.sound.knock?.(into); this.shake = Math.min(1, this.shake + 0.05); } } if (into > 6 && o.kind !== 'cone') this.fx.puff(o.x, o.y + 0.4, o.z, 0, 0, 0.7, [0.6, 0.58, 0.55], 0.25, 0.7); });
    if (!g.drive) g.sound.skid?.(0); this.fx.light.value = 1 - 0.9 * (g.sky?.night || 0); this.fx.update(dt); this.shake *= Math.exp(-5 * dt); return Math.max(0, siren);
  }
  // black lines and smoke where tyres slide, dust on grass
  marks(id, d, wheels, t) { const wide = (t.wheels || 4) < 4 ? 0.11 : d.W > 2.2 ? 0.3 : 0.2; wheels.forEach(([x, y, z, k], i) => { const kind = surface(x, z, (y ?? 0) + 0.2, GROUND).kind, road = kind === 'road' || kind === 'deck'; const v = Math.hypot(d.vx, d.vz), soil = LOOSE[kind], high = d.air && y !== undefined; this.fx.mark(`${id}:${i}`, x, y ?? GROUND.y, z, d.h, wide, road ? k : soil && v > 1 && !high ? 0.3 + 0.3 * k : 0); if (soil && !high && v > 3) { if (Math.random() < this.dt * Math.min(18, v * 0.75) * (1 + k * 1.5) * (i > 1 || wheels.length < 4 ? 1 : 0.35)) { const n = kind === 'dirt' && roadNear(x, z, 5, TRACK), wet = n ? ruts.mud(n.r, n.s) : 0; if (wet > 0.4) { this.fx.splash(x, y ?? GROUND.y, z, d.vx, d.vz, v, wet); if (id === 'me' && this.g.t - (this.wet || -9) > 0.16) { this.wet = this.g.t; this.g.sound.splash?.(Math.min(1, v / 18) * wet); } } else this.fx.dust(kind, x, y ?? GROUND.y, z, d.vx, d.vz, v, 1 + k * 0.5); } return; } if (k > 0.55 && Math.random() < 0.3) this.fx.puff(x, (y || 0) + 0.15, z, d.vx * 0.15, d.vz * 0.15, road ? 0.75 : 0.95, road ? [0.82, 0.82, 0.84] : [0.62, 0.55, 0.42], road ? 0.2 * k : 0.16, 1.2); }); }
  // cars as boxes for someone on foot, only the close ones
  boxes(w) { const out = []; for (const [id, c] of this.g.cars) { const m = c.m; if (!m || id === this.g.ride || Math.abs(m.x - w.x) > m.L || Math.abs(m.z - w.z) > m.L) continue; out.push(m); } return out; }
}

const TRACK = (r) => r.kind === 'dirt';
/* ---------- the camera behind a car ---------- */
const turnTo = (d) => ((((d + Math.PI) % 6.283185) + 6.283185) % 6.283185) - Math.PI;
export class Chase {
  constructor() { this.a = 0; this.lift = 0; }
  // how the view turns after the car: it looks where the car is heading, so a slide is easy to catch. free: the driver is looking around
  yaw(yaw, d, dt, free) { if (d.craft && !free) return yaw + turnTo(d.h + d.st * 0.08 - yaw) * (1 - Math.exp(-(d.craft === 'air' ? 2.6 : 2.2) * dt)); if (free || Math.abs(d.v) < 1.2) return yaw; const slide = d.speed > 5 && d.v > 0 ? Math.max(-0.6, Math.min(0.6, Math.atan2(d.vl, d.v))) * 0.6 : 0, want = d.h + slide + d.st * Math.min(0.1, d.speed * 0.008); return yaw + turnTo(want - yaw) * (1 - Math.exp(-(2.4 + Math.min(3.6, d.speed * 0.2)) * dt)); }
  // on a slope the view tips with the road
  tilt(d, dt) { this.lift += (Math.max(-0.35, Math.min(0.35, d.air ? this.lift : Math.atan(d.pitch))) * 0.75 - this.lift) * (1 - Math.exp(-3 * dt)); return this.lift; }
  // sets back when the car pulls away and with speed, comes closer under braking. Metres
  reach(d, dt) { const acc = dt > 0 ? (d.v - (this.v ?? d.v)) / dt : 0; this.v = d.v; this.a += (Math.max(-11, Math.min(9, acc)) - this.a) * (1 - Math.exp(-3.2 * dt)); return this.a * 0.1 + Math.min(1.9, Math.abs(d.v) * 0.042); }
  // everything else the view does by itself. out: how far the picture is moved (x to the right, y up), how far it leans, how wide it is, and what it looks at, metres ahead and to the side
  feel(d, dt, t, shock = 0) {
    const o = (this.o ||= { x: 0, y: 0, lean: 0, fov: 58, ahead: 0, side: 0, drop: 0 }), v = d.speed, f = (k) => 1 - Math.exp(-k * dt), two = d.t.wheels === 2, lat = Math.max(-9, Math.min(9, d.v * d.w));
    o.fov += (57 + 23 * (1 - Math.exp(-((v / 44) ** 1.4))) + Math.max(-2, Math.min(2.5, this.a * 0.35)) - o.fov) * f(4); // wider with speed, and for a moment when it pulls
    o.lean += (lat * (two ? 0.006 : 0.0026) - o.lean) * f(3.5); o.side += ((d.st * Math.min(1.5, v * 0.06) + Math.max(-1.6, Math.min(1.6, d.vl * 0.12))) - o.side) * f(2.6); o.ahead += (Math.min(3, Math.max(0, d.v) * 0.075) - o.ahead) * f(2); o.drop += (Math.min(0.32, v * 0.0085) - o.drop) * f(1.6);
    const rough = d.air ? 0 : Math.max(0, ...d.wheels.map((w) => ROUGH[w.kind] || 0)) * Math.min(1, v / 14) * (d.t.rough < 0.8 ? 0.35 : 0.6), fast = Math.max(0, Math.min(1, (v - 20) / 42)) ** 1.6, k = fast * 0.022 + rough * 0.03 + d.skid * Math.min(1, v / 10) * 0.009, n = (a, b, c) => Math.sin(t * a) * 0.5 + Math.sin(t * b + 1.7) * 0.3 + Math.sin(t * c + 4.1) * 0.2;
    o.x = n(31, 53, 87) * k + Math.sin(t * 71) * shock * 0.09; o.y = n(37, 61, 97) * k * 1.3 + Math.sin(t * 83 + 1) * shock * 0.09; return o;
  }
}
const ROUGH = { grass: 1, dirt: 0.9, gravel: 0.8, sand: 0.7 };
