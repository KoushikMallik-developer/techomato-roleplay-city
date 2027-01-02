// What happens to cars on the road: crashes, dents, cars that push each other, and cars that roll on with nobody inside.
// Each browser moves its own car. Everything it says about a crash is held against the speeds the server measured, and the damage is worked out here.
import { touch, slide, push, partOf, landing } from '../../shared/physics.js';
import { handling } from '../../shared/vehicles.js';
import { isTwo } from '../../shared/catalog.js';
import { FALLS, HARD, breakParts, breakTwo, crashOf, crewLoss, dentParts, fitTo, lossOf, throws } from '../../shared/harm.js';
import { roomAt, inBox } from '../../shared/city.js';
import { hold } from '../../shared/edge.js';
import { surface, heightAt, nearestRoad, solidsNear } from '../../shared/ground.js';
import { ceilingAt, craft, craftOf, drift, floorAt, touchdown, waterAt } from '../../shared/craft.js';
import { PLACES, solidsNear as allNear } from '../../shared/city.js';
import { PARKINGS } from '../../shared/parking.js';
import { need } from './util.js';

const PAIR = 420; // the same crash is reported by both drivers: the second report within this many ms counts for nothing
const num = (v) => typeof v === 'number' && Number.isFinite(v);
const size = (v) => (v.k ||= handling(v.type));
const S = {}, soaked = (g, v) => { v.bumpAt = Date.now(); g.wearDown(v, 30); }, HARDS = ['wall', 'car', 'pole', 'tree', 'soft', 'loose'];
const depth = (h) => landing(Math.sqrt(19.6 * Math.max(0, h))); // the blow of a fall of h metres
// how fast a car can have been going in the last second: what we measured, or what the driver told us before the crash, whichever is less, and a little for the delay
const fastest = (v, now) => (v.top && now - v.top.at < 1100 ? v.top.v : Math.abs(v.v)) * 1.3 + 1.5;
const change = (a, b) => Math.min(Math.hypot(a.ux - b.ux, a.uz - b.uz), Math.hypot(a.dx - b.dx, a.dz - b.dz)); // how much its speed changed between two messages
const fewer = (d) => { let o = 0; for (let i = 0; i < 8; i++) o |= Math.max(0, ((d >> (i * 2)) & 3) - 1) << (i * 2); return o; };
const methods = {
  // a blow of f m/s against part p of a car: a share of its health by the force, and what breaks at that place. Everything within a moment is one crash,
  // which counts once, by its hardest blow, so bouncing along a wall is not ten crashes
  crashed(v, f, part, hard = 1) {
    const t = size(v), T = crashOf(this.conf), t0 = Date.now(), loss = lossOf(f, t.tough, hard, T), one = v.hit && t0 - v.hit.at < 1600 ? v.hit : (v.hit = { at: t0, loss: 0, f: 0, dents: v.dents || 0 }), more = Math.max(0, loss - one.loss), harder = f > one.f; one.loss = Math.max(one.loss, loss);
    if (more > 0) this.wearDown(v, more); if (harder) { const was = one.f; one.f = f; for (const [seat, id] of v.seats.entries()) { const p = id && this.players.get(id); if (p) this.shaken(p, crewLoss(f * Math.sqrt(hard), p.belt, T) - crewLoss(was * Math.sqrt(hard), p.belt, T), seat); } }
    if (harder && v.cond !== undefined) v.harm = fitTo(v.type, isTwo(v.type) ? breakTwo(v.harm, f * Math.sqrt(hard), part) : breakParts(v.harm, f * Math.sqrt(hard * t.tough), part, ((v.dents || 0) >> (part * 2)) & 3)); if (harder && throws(v.type, f * Math.sqrt(hard), part)) this.throwOff(v); if (harder && part !== 8) v.dents = dentParts(one.dents, f * Math.sqrt(t.tough * hard), part, v.cond ?? 60);
  },
  // a driver told that they hit another car. Whoever hits something is slowed or turned by it themselves, so the blow counts once their own car shows it
  weigh(v, now) {
    v.claims = v.claims.filter((q) => {
      const l = (v.moves || []).filter((k) => k.at > q.at - 900 && k.at < q.at + 2500); let most = 0; for (const a of l) for (const b of l) if (b.at >= a.at) most = Math.max(most, change(a, b) - 13 * Math.max(0, (b.at - a.at) / 1000 - 0.05)); // more than brakes can do
      if (q.own > 3 && most < q.own * 0.3) { if (now - q.at < 2500) return true; const p = this.players.get(q.by); if (p && q.own > 5) { p.noRam = now + 15000; this.odd(p, 'ram'); } return false; }
      const { u } = q; if (this.cars.get(u.id) === u) { if (u.hit && Math.abs(u.hit.at - q.at) < 1600) u.hit.at = now; u.bumpAt = now; this.crashed(u, q.dv, q.part, HARD.car); } if (v.hit && Math.abs(v.hit.at - q.at) < 1600) v.hit.at = now; this.crashed(v, q.own, q.mine, HARD.car); return false;
    }); if (!v.claims.length) v.claims = null;
  },
  // somebody inside a car that crashed
  shaken(p, n) { n = Math.round(n); if (!(n > 0) || p.downed || p.in) return; p.hp -= n; if (p.hp <= 0) this.knockOut(p, 'You were hurt in a crash'); this.me(p); this.send(p, { t: 'hit' }); },
  // a car that is told to go faster than the driver could make it, by a push
  shoved(v, jx, jz, x, z) { const t = size(v); v.used = Date.now(); if (v.seats[0]) { v.lim = (v.lim ?? 60) + Math.hypot(jx, jz) / t.m; return; } const o = (v.free ||= { vx: 0, vz: 0, w: 0, m: t.m, I: t.I, W: t.W, L: t.L }); Object.assign(o, { x: v.x, y: v.y ?? heightAt(v.x, v.z), z: v.z, h: v.h }); push(o, jx, jz, x, z); const s = Math.hypot(o.vx, o.vz); if (s > 32) { o.vx *= 32 / s; o.vz *= 32 / s; } },
  // two wheels: everybody on it falls off, and it lies on its side until somebody picks it up
  throwOff(v, loss = 0) {
    v.over = true; const now = Date.now(); for (const id of [...v.seats]) { const p = id && this.players.get(id); if (!p) continue; if (loss) this.shaken(p, loss); if (p.car !== v.id) continue; p.fallen = now + FALLS.ms; this.getOut(p); p.a = 'down'; } if (v.free) v.free.roll = false;
  },
  // a helicopter in the air, and what is right below it
  overGround(v) { return v.y - floorAt(v.x, v.z, v.y + 0.3, allNear(v.x, v.z, 2), S).y; },
  flying(v) { return craftOf(v.type) === 'air' && this.overGround(v) > 1.2; },
  // where something for the showroom, the airfield or the harbour is sold
  soldAt(type) { const k = craftOf(type); return k === 'air' ? { at: PLACES.airport.duty, name: 'the Helicopter Club at the airport' } : k === 'boat' && PLACES.harbour?.duty ? { at: PLACES.harbour.duty, name: 'the harbour' } : { at: PLACES.dealer.duty, name: 'Motor House' }; },
  // the place a helicopter or a boat is brought back to when it lies where it cannot stay
  homeOf(v) { const k = craftOf(v.type), l = PARKINGS.filter((q) => q.for === k).flatMap((q) => q.bays); if (!k || !l.length) return nearestRoad(v.x, v.z); l.sort((a, b) => Math.hypot(a.x - v.x, a.z - v.z) - Math.hypot(b.x - v.x, b.z - v.z)); return l.find((b) => ![...this.cars.values()].some((u) => u !== v && Math.hypot(u.x - b.x, u.z - b.z) < 9)) || l[0]; },
  // the driver got out while it was moving
  rollOn(v) { if (craftOf(v.type)) { const t = size(v), s = Math.max(-40, Math.min(40, Math.min(Math.abs(v.v), (v.real ?? 0) + 4) * Math.sign(v.v || 1))); if (Math.abs(s) > 0.3 || this.flying(v)) v.free = { x: v.x, y: v.y, z: v.z, h: v.h, vx: Math.sin(v.h) * s, vz: Math.cos(v.h) * s, vy: 0, w: 0, m: t.m, I: t.I, W: t.W, L: t.L, craft: true }; return; } if (Math.abs(v.v) < 1 || Math.abs(v.v) > (v.real ?? 0) + 4) return; const t = size(v), s = Math.min(Math.abs(v.v), 32) * Math.sign(v.v); v.free = { x: v.x, y: v.y ?? heightAt(v.x, v.z), z: v.z, h: v.h, vx: Math.sin(v.h) * s, vz: Math.cos(v.h) * s, w: 0, m: t.m, I: t.I, W: t.W, L: t.L, roll: true }; },
};
export default {
  methods,
  // every position a driver sends. Says no to a car inside a building, and to one that gains speed faster than its engine can
  drove(g, p, v, m, d, dt) {
    // the speed a driver tells against the way the car really made, over a hundred messages, so that a bad connection changes nothing
    const o = (v.odo ||= { n: 0, d: 0, said: 0, at: Date.now() }); o.n++; o.d += d; o.said += Math.abs(p.sp) * 0.13; if (o.n >= 100) { const s = Math.max(1, (Date.now() - o.at) / 1000); if (o.d > o.said * 2 + 40) { v.lies = { v: Math.min(60, o.d / s) }; g.odd(p, 'speed'); } else v.lies = null; v.odo = null; }
    const now = Date.now(); v.hand = m.k === 1 ? 1 : 0; const sp = Math.min(Math.abs(p.sp), (v.real ?? 0) + 3); if (!v.top || now - v.top.at > 700 || sp >= v.top.v) v.top = { v: sp, at: now };
    // off a bridge or a hill: how deep it fell since it left the ground. One landing is one crash, and who says nothing about it gets it all the same
    if (craftOf(v.type)) flown(g, v, now, dt); else { const high = v.y - heightAt(v.x, v.z, v.y); if (high > 0.6) { v.drop = Math.max(v.drop ?? v.y, v.y); v.fell = null; } else if (v.drop !== undefined && v.drop !== null) { const f = depth(v.drop - v.y); v.drop = null; if (f > 0) { v.fell = { f, at: now }; if (f > 8) v.odd = { f: f * 0.8, at: now, part: 8 }; } } }
    // a car that stops much harder than brakes can, without a word about a crash: it is worked out here
    // both have to show it: the speed the driver tells, which a hiccup in the messages does not change, and the way really made since the last message, which a spin does not change
    const ux = Math.sin(p.h) * p.sp, uz = Math.cos(p.h) * p.sp, was = v.was, dx = was ? (v.x - was.x) * 9 : ux, dz = was ? (v.z - was.z) * 9 : uz, k = { ux, uz, dx, dz, x: v.x, z: v.z, at: now }; v.was = k; (v.moves ||= []).push(k); if (v.moves.length > 40) v.moves.splice(0, 10);
    if (was && v.cond !== undefined && now - was.at < 600) { const over = change(was, k) - 13 * (dt + 0.1) - 3; if (over > 1.5 && !v.odd) v.odd = { f: over + 4, at: now }; /* all of it, but for what the brakes did */ }
  },
  tick(g, now, dt) {
    for (const v of g.cars.values()) {
      if (v.cond !== undefined) { if ((v.dents || v.harm) && v.cond > (v.wore ?? 100) + 5) { if (v.cond >= 95) { v.dents = 0; v.harm = 0; } else v.dents = fewer(v.dents); } v.wore = v.cond; } // a repair takes dents out
      // what a driver told is checked against how the car really stopped: a hard crash is never a small bump
      if (v.odd && now - v.odd.at > 700) { const { f, at, part = 0 } = v.odd, told = v.hit && Math.abs(v.hit.at - at) < 1600 ? v.hit.f : 0; if (told < f * 0.7) { v.bumpAt = now; g.crashed(v, f, part); } v.odd = null; }
      if (v.claims) g.weigh(v, now);
      const o = v.free; if (!o) continue; if (v.seats[0]) { v.free = null; continue; } o.hard = 0; const own = craftOf(v.type), go = own ? drift(o, v.type, dt) : slide(o, dt, solidsNear(o.x, o.z, 9, o.y), o.roll, surface); if (o.hard > 6) g.crashed(v, landing(o.hard), 8); const [x, z] = hold(o.x, o.z); if (x !== o.x) o.vx *= -0.1; if (z !== o.z) o.vz *= -0.1; o.x = x; o.z = z;
      if (Math.hypot(o.vx, o.vz) > 0.4) for (const u of g.cars.values()) if (u !== v && !u.seats[0] && Math.abs((u.y ?? o.y) - o.y) < 1.7 && Math.abs(u.x - o.x) < 14 && Math.abs(u.z - o.z) < 14) { const t = size(u), k = touch(o, { x: u.x, z: u.z, h: u.h, W: t.W, L: t.L }); if (!k) continue; const into = -(o.vx * k.nx + o.vz * k.nz); if (into <= 0) continue; const j = (into * o.m * t.m) / (o.m + t.m); g.shoved(u, -k.nx * j, -k.nz * j, k.px, k.pz); push(o, k.nx * j, k.nz * j, k.px, k.pz); o.x += k.nx * k.depth; o.z += k.nz * k.depth; }
      v.x = o.x; v.y = o.y; v.z = o.z; v.h = o.h; v.v = o.vx * Math.sin(o.h) + o.vz * Math.cos(o.h); if (!go) { v.v = 0; v.free = null; if (own !== 'boat' && surface(v.x, v.z, v.y, S).water > v.y + 0.6) { const r = g.homeOf(v); Object.assign(v, { x: r.x, y: r.y, z: r.z, h: r.h }); soaked(g, v); } } for (const id of v.seats) { const q = id && g.players.get(id); if (q) { q.x = v.x; q.y = v.y; q.z = v.z; } }
    }
  },
  actions: {
    // our car lies in deep water. The server looks for itself, then a crane puts it back on the nearest road
    wet(p) { const v = p.car && this.cars.get(p.car); need(v && !p.seat, 'You are not driving'); const y = v.y ?? heightAt(v.x, v.z); if (craftOf(v.type) === 'boat' || !(surface(v.x, v.z, y, S).water > y + 0.3)) return; const r = this.homeOf(v); Object.assign(v, { x: r.x, y: r.y, z: r.z, h: r.h, v: 0, real: 0, lim: undefined, was: null, top: null }); soaked(this, v); for (const id of v.seats) { const q = id && this.players.get(id); if (q) { Object.assign(q, { x: r.x, y: r.y, z: r.z, h: r.h, sp: 0, budget: 8 }); this.send(q, { t: 'fix', x: r.x, y: r.y, z: r.z, h: r.h, hard: true }); this.toast(q, craftOf(v.type) ? 'Your helicopter was pulled out of the water and brought to a pad. It needs a repair.' : 'Your car was pulled out of the water. It needs a repair.', 'bad'); } } },
    // our own car took a blow
    bump(p, m) {
      const v = p.car && this.cars.get(p.car); if (!v || p.seat || !num(m.f) || !(m.f > 1.6)) return; const now = Date.now(); if (now - (v.bumpAt || 0) < 300) return; v.bumpAt = now; const under = m.p === 8, down = v.fell && now - v.fell.at < 1300 ? v.fell.f : v.drop ? depth(v.drop - v.y + 2) : 0; let f = Math.min(m.f, under ? down + 1 : fastest(v, now) + (v.pushed && now - v.pushed.at < 900 ? v.pushed.v : 0)); f = Math.min(f, 45); if (f > 1.6) this.crashed(v, f, under ? 8 : Number.isInteger(m.p) ? m.p & 7 : 0);
    },
    // we pushed another car: jx, jz is the push in kg m/s, at x, z
    ram(p, m) {
      const v = p.car && this.cars.get(p.car), u = this.cars.get(m.v); if (!v || !u || u === v || p.seat || p.noRam > Date.now() || ![m.jx, m.jz, m.x, m.z].every(num)) return; const now = Date.now(), a = size(v), b = size(u), gap = Math.hypot(v.x - u.x, v.z - u.z), run = fastest(v, now), other = u.seats[0] ? fastest(u, now) : 0;
      if (gap > (a.L + b.L) / 2 + 2.5 + (run + other) * 0.45 || Math.hypot(m.x - u.x, m.z - u.z) > b.L / 2 + 2.5) return;
      const key = v.id < u.id ? `${v.id}:${u.id}` : `${u.id}:${v.id}`, pairs = (this.pairs ||= new Map()), was = pairs.get(key); if (was && was.by !== v.id && now - was.at < PAIR) return; if (pairs.size > 400) for (const [k, q] of pairs) if (now - q.at > 2000) pairs.delete(k); pairs.set(key, { by: v.id, at: now });
      // no more than two cars of these weights at these speeds can give each other
      let j = Math.hypot(m.jx, m.jz); const most = ((a.m * b.m) / (a.m + b.m)) * 1.35 * (run + other), k = j > most ? most / j : 1, jx = m.jx * k, jz = m.jz * k; j *= k; const dv = j / b.m; if (dv < 0.03) return;
      const driver = u.seats[0] && this.players.get(u.seats[0]); this.shoved(u, jx, jz, m.x, m.z); if (driver) { u.pushed = { v: dv * 1.3 + 1, at: now }; this.send(driver, { t: 'push', v: u.id, by: v.id, jx: Math.round(jx), jz: Math.round(jz), x: m.x, z: m.z }); } if (dv > 1.6 && (v.claims ||= []).length < 4) v.claims.push({ at: now, by: p.id, u, dv, own: j / a.m, part: partOf({ x: u.x, z: u.z, h: u.h, W: b.W, L: b.L }, m.x, m.z), mine: partOf({ x: v.x, z: v.z, h: v.h, W: a.W, L: a.L }, m.x, m.z) });
    },
  },
};
// how fast a helicopter came down, by what the server saw itself: over about half a second, so that a hiccup changes nothing
function flown(g, v, now, dt) {
  if (craftOf(v.type) !== 'air') return; const over = g.overGround(v), l = (v.sank ||= []); l.push([now, v.y]); while (l.length > 2 && now - l[0][0] > 450) l.shift(); const s = (now - l[0][0]) / 1000, down = s > 0.15 ? (l[0][1] - v.y) / s : 0;
  if (over > 0.6) { v.aloft = true; v.sink = Math.max(down, (v.sink || 0) - 12 * dt); v.fell = null; } else if (v.aloft) { v.aloft = false; const f = touchdown(Math.max(0, v.sink || 0)); v.sink = 0; v.sank = null; if (f > 0) { v.fell = { f: f + 1.5, at: now }; if (f > 6) v.odd = { f: f * 0.8, at: now, part: 8 }; } }
}
// how high a boat or a helicopter can be. null: a boat cannot be there. A helicopter gains height only as fast as it can climb, never over the limit, and with a dead engine it comes down
export function craftHeight(g, p, v, m, dt) {
  const t = craft(v.type), want = num(m.y) ? m.y : p.y; if (t.kind === 'boat') { const q = waterAt(m.x, m.z, p.y, 0.6, S); return q && q.deep > 0.15 ? Math.max(q.level - 0.4, Math.min(q.level + 0.8, want)) : null; }
  const dead = g.isDry(v) || (v.cond ?? 100) <= 3; v.climb = Math.min(dead ? 1.5 : t.up * 1.5, (v.climb ?? 4) + (dead ? 0 : t.up * 1.15 * dt)); if (dead && v.aloft) v.climb = Math.max(-6, v.climb - 2.6 * dt); let y = Math.min(want, p.y + v.climb, ceilingAt(m.x, m.z) + 3); const f = surface(m.x, m.z, Math.max(y, p.y), S).y; y = Math.max(f - 0.3, y); v.climb -= y - p.y; v.climb = Math.min(v.climb, t.up * 1.5); return y;
}
// is the middle of a car inside something it cannot be in?
export function inside(x, z, y = 0) {
  const r = roomAt(x, z); if (r?.site && y < r.site.y + (r.h || 9) - 1) return true;
  for (const s of solidsNear(x, z, 1, y)) if (s.y1 > y + 1.2 && inBox(s, x, z, -0.25)) return true; return false;
}
