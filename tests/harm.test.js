// Damage: a share of the health by the force of the crash, never everything at once. Doors, bonnet and boot: who may open what, and that none of them can trap or block anybody.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CAR_SIZE, CAR_SPEC, CARS, SEATS, isTwo } from '../shared/catalog.js';
import { CRASH, HARD, PARTS, breakParts, broken, crewLoss, doorOf, doorsOf, fitTo, inWorld, isOpen, loadOf, lookOf, lossOf, partOf, placesOf, standAt, swings, strength, withPart } from '../shared/harm.js';
import { handling } from '../shared/vehicles.js';
import { Driver } from '../client/src/drive/driver.js';
import { specOf } from '../client/src/drive/play.js';
import { city, enter, put, until } from './helpers.js';
import { landing } from '../shared/physics.js';
import { SITES, setOpened, landY } from '../shared/city.js';

setOpened(20); const A = { x: SITES.airport.x, z: SITES.airport.z }; // a wide, flat, empty place
const kmh = (n) => n / 3.6;
test('damage by speed: a bump while parking nothing much, 30 a few percent, 60 more, a wall at 100 a third, never more than 40', () => {
  for (const [v, a, b] of [[4, 0, 0], [8, 0, 1], [30, 2.5, 5], [60, 10, 15], [100, 30, 40], [180, 40, 40], [250, 40, 40]]) { const l = lossOf(kmh(v)); assert.ok(l >= a && l <= b, `${v} km/h: ${l}`); }
  for (const t of Object.keys(CARS)) { const h = handling(t), l = lossOf(60, h.tough); assert.ok(l <= CRASH.most, t); assert.ok(lossOf(kmh(60), h.tough) < 40, t); }
  assert.ok(lossOf(kmh(60), 1, HARD.soft) < lossOf(kmh(60)) / 3, 'a hedge is softer than a wall'); assert.ok(lossOf(kmh(60), 1, HARD.car) < lossOf(kmh(60)));
  assert.equal(crewLoss(4), 0); assert.ok(crewLoss(kmh(300)) <= 60, 'nobody dies from full health in one crash'); assert.ok(crewLoss(kmh(80), true) < crewLoss(kmh(80)) * 0.5, 'a belt helps');
});
test('the engine: as strong as new down to 40 percent, then weaker, and it stops at the end', () => {
  assert.equal(strength(100), 1); assert.equal(strength(40), 1); assert.ok(strength(39) < 1 && strength(20) < strength(30) && strength(5) > 0.4); assert.equal(strength(3), 0); assert.equal(strength(0), 0);
  const go = (cond, harm, s = 5) => { const d = new Driver({ type: 'suv', x: A.x, z: A.z, h: 0, go: cond < 3 ? 12 : 0 }, specOf('suv', cond, harm), CAR_SIZE.suv); for (let i = 0; i < s * 60; i++) d.step(1 / 60, 1, 0, false); return d.speed; }; const full = go(100), weak = go(12), dead = go(0, 0, 30);
  assert.ok(weak < full * 0.9 && weak > 4, `${full} ${weak}`); assert.ok(dead < 4, `a dead car rolls out: ${dead}`); assert.ok(go(100, withPart(0, 'tyreFL', 1)) < full, 'a flat tyre is slower');
});
test('what breaks: by the place and the force, step by step, and every state fits into the number', () => {
  let h = breakParts(0, 3, 0); assert.equal(h, 0, 'a nudge breaks nothing'); h = breakParts(0, 7, 1, 0, () => 0.1); assert.deepEqual(broken(h).map((p) => p.id), ['headL', 'mirrorL']); assert.equal(partOf(breakParts(0, 7, 7, 0, () => 0.1), 'headR'), 1);
  h = breakParts(0, 16, 0, 0, () => 0.1); assert.equal(partOf(h, 'bumperF'), 1, 'loose'); assert.equal(partOf(h, 'screen'), 1, 'cracked'); const again = breakParts(h, 16, 0, 3, () => 0.1); assert.equal(partOf(again, 'bumperF'), 2, 'lost by the second blow'); assert.equal(partOf(again, 'screen'), 2);
  for (let i = 0; i < 400; i++) { const f = 3 + Math.random() * 19; let x = breakParts(0, f, i % 8); if (f < 22) assert.ok(!broken(x).some((p) => p.id.startsWith('tyre')), 'no tyre bursts in an ordinary crash'); x = breakParts(x, 40, (i * 3) % 8, 3); assert.ok(x >= 0 && Number.isInteger(x) && x < 2 ** 32); }
  let all = 0; for (const p of PARTS) all = withPart(all, p.id, 9); for (const p of PARTS) assert.equal(partOf(all, p.id), p.states.length - 1, p.id); assert.equal(broken(all).length, PARTS.length); const l = lookOf(all); assert.equal(l.gone[7], 1); assert.equal(l.gone[9], 1, 'the mirror goes with the door'); assert.equal(lookOf(0).any, false);
});
test('the server: one crash counts once, repairs make whole, people inside are hurt a little and never killed from full health', { timeout: 30000 }, async (t) => {
  const c = await city(); t.after(() => c.app.close()); const g = c.game, a = await enter(c, 'ann', 'Ann Axle'), p = g.players.get(a.id), x = A.x, Z = A.z; put(c, a, x, Z); const v = g.addCar({ type: 'suv', x, z: Z, h: 0, owner: a.id, cond: 100 }); await a.ask({ t: 'enter', v: v.id }, 'in');
  for (let i = 0; i < 6; i++) g.crashed(v, 16, 0); assert.ok(v.cond > 85 && v.cond < 93, `six reports of one crash: ${v.cond}`); assert.ok(p.hp < 100 && p.hp > 60, `${p.hp}`); assert.ok(v.harm > 0 && v.dents > 0);
  v.hit = null; g.crashed(v, 60, 2); assert.ok(v.cond > 45, `one crash never takes more than 40: ${v.cond}`); assert.equal(p.downed || 0, 0); p.hp = 100; v.hit = null; g.crashed(v, 60, 0); assert.ok(p.hp >= 40 && !p.downed, `${p.hp}`);
  p.hp = 100; await a.ask({ t: 'belt', on: true }, 'belt'); v.hit = null; g.crashed(v, 60, 0); assert.ok(p.hp >= 70, `with the belt: ${p.hp}`); g.makeWhole(v); assert.deepEqual([v.cond, v.dents, v.harm, v.open || 0], [100, 0, 0, 0]);
  await g.setConf('crashLoss', 200); v.hit = null; g.crashed(v, 8, 0); assert.ok(v.cond < 96 && v.cond > 93, `twice as much, as the owner of the city set it: ${v.cond}`); await g.setConf('crashLoss', 100);
  // a dead engine: the car rolls out and does not drive again
  v.cond = 0; v.real = 12; v.v = 12; v.lim = 30; p.budget = 2; let z = v.z, sp = 12; for (let i = 0; i < 30; i++) { sp = Math.max(0, sp - 0.06); z += sp * 0.1; /* late, never early */ a.send({ t: 'mv', v: 1, x, z: +z.toFixed(2), h: 0, sp, st: 0 }); await new Promise((r) => setTimeout(r, 100)); } assert.equal(p.fixes || 0, 0, 'rolling out is honest'); v.dying = 2.4; const n = p.fixes || 0; let was = Date.now(); for (let i = 0; i < 30; i++) { z += (16 * (Date.now() - was)) / 1000; was = Date.now(); a.send({ t: 'mv', v: 1, x, z: +z.toFixed(2), h: 0, sp: 16, st: 0 }); await new Promise((r) => setTimeout(r, 100)); } assert.ok((p.fixes || 0) > n, 'but not at 58 km/h with a dead engine');
});
test('the server: doors open for the owner and nobody else, only close by and standing still, and fall shut again', { timeout: 40000 }, async (t) => {
  const c = await city(); t.after(() => c.app.close()); const g = c.game, a = await enter(c, 'ann', 'Ann Axle'), b = await enter(c, 'ben', 'Ben Brake'), x = A.x, Z = A.z, v = g.addCar({ type: 'suv', x, z: Z, h: 0, owner: a.id, cond: 100 }), at = (k, i) => { const s = inWorld(v, standAt(i, CAR_SIZE.suv)); put(c, k, s.x, s.z); }, ask = async (k, n, o = {}) => { g.players.get(k.id).doorAt = 0; k.send({ t: 'door', v: v.id, n, ...o }); await k.ask({ t: 'ledger' }, 'ledger'); return isOpen(v.open, n); };
  at(a, 5); assert.equal(await ask(a, 5), 1, 'the boot'); assert.ok(g.atBoot(g.players.get(a.id), v)); g.bootLook(v, 2); assert.equal(loadOf(v.open), 2); assert.equal(isOpen(v.open, 5), 1); assert.equal(await ask(a, 4), 0, 'the bonnet is at the other end'); at(b, 1); assert.equal(await ask(b, 1), 0, 'locked for others'); assert.equal(await ask(b, 99), 0); assert.equal(await ask(b, 1, { v: 1e9 }), 0);
  at(b, 5); assert.equal(await ask(b, 5), 0, 'anybody may close what stands open'); assert.equal(loadOf(v.open), 2, 'the load stays'); at(a, 1); assert.equal(await ask(a, 1), 1); v.harm = withPart(0, 'doorFR', 1); g.setDoor(v, 1, false); assert.equal(await ask(a, 1), 0, 'jammed'); v.harm = 0;
  // getting in opens the driver's door for a moment. Driving off shuts everything
  await a.ask({ t: 'enter', v: v.id }, 'in'); assert.equal(isOpen(v.open, doorOf('suv', 0)), 1); await until(() => !isOpen(v.open, 1), 'the door to fall shut'); g.setDoor(v, 5, true); v.v = 9; await until(() => !isOpen(v.open, 5), 'the boot to fall shut on the way'); v.v = 0; const out = a.wait('out'); a.send({ t: 'exit' }); await out; const q = g.players.get(a.id); assert.ok(q.x < v.x, 'the driver gets out on the right-hand side');
  // a car passing too close takes an open door with it, and an open door never stops anybody for long
  g.setDoor(v, 1, true); const u = g.addCar({ type: 'hatch', x: x - 2.1, z: Z + 0.3, h: 0, owner: 99, cond: 100 }); u.v = u.real = 12; await until(() => partOf(v.harm, 'doorFR') === 2, 'the door to be torn off'); assert.equal(isOpen(v.open, 1), 0); assert.ok(v.cond > 98); g.setDoor(v, 1, true); assert.equal(isOpen(v.open, 1), 0, 'a door that is gone does not open'); assert.deepEqual(doorsOf('bus'), [0, 2], 'the folding doors of the bus');
});

test('falls: a kerb does nothing, a bridge hurts, one landing counts once, whether the driver tells or not', { timeout: 30000 }, async (t) => {
  assert.equal(landing(3), 0); const of = (h) => lossOf(landing(Math.sqrt(19.6 * h))); assert.ok(of(1) < 0.5 && of(4) > 1 && of(4) < 4 && of(10) > 6 && of(10) < 12 && of(200) <= 40, `${[1, 4, 10, 200].map(of)}`); assert.deepEqual(broken(breakParts(0, 9, 8)), []); assert.equal(broken(breakParts(0, 12, 8)).length, 1);
  const c = await city(); t.after(() => c.app.close()); const g = c.game, a = await enter(c, 'ann', 'Ann Axle'), p = g.players.get(a.id), x = A.x, Z = A.z, y0 = landY(x, Z);
  // drives off something 9 m high at 36 km/h. tells: what the browser says about the landing
  const fall = async (tells, down = true) => { for (const [k, u] of g.cars) { if (u.seats[0]) g.getOut(p); g.cars.delete(k); } put(c, a, x + 2, Z); const v = g.addCar({ type: 'suv', x, z: Z, h: 0, owner: a.id, cond: 100 }); await a.ask({ t: 'enter', v: v.id }, 'in'); let y = y0 + 9, vy = 0, z = Z; v.y = p.y = y; p.hp = 100; v.real = v.v = 10; v.lim = 30; const n0 = p.fixes || 0; for (let i = 0; i < 30; i++) { if (down) { vy += 0.98; y = Math.max(y0, y - vy * 0.1); } z += 1; if (tells && y === y0 && vy) { for (let n = 0; n < 4; n++) a.send({ t: 'bump', f: tells, p: 8 }); vy = 0; tells = 0; } a.send({ t: 'mv', v: 1, x, y: +y.toFixed(2), z: +z.toFixed(2), h: 0, sp: 10, st: 0 }); await new Promise((r) => setTimeout(r, 100)); } assert.equal((p.fixes || 0) - n0, 0, 'nobody is pulled back'); return v; };
  const told = await fall(12.8); assert.ok(told.cond < 95 && told.cond > 90, `${told.cond}`); assert.equal(told.dents || 0, 0); assert.ok(p.hp > 70, `${p.hp}`); const quiet = await fall(0); assert.ok(quiet.cond < 97 && quiet.cond > 90, `silent: ${quiet.cond}`); const lied = await fall(45); assert.ok(lied.cond > 88, `not more than the height gives: ${lied.cond}`);
  // a car with nobody inside falls too
  const e = g.addCar({ type: 'hatch', x: x + 30, z: Z, h: 0, owner: 99, cond: 100 }); e.y = y0 + 9; e.free = { x: e.x, y: e.y, z: e.z, h: 0, vx: 0, vz: 3, w: 0, m: 1000, I: 2000, W: 1.7, L: 3.9, roll: true }; await until(() => e.cond < 98, 'the empty car to land hard'); await new Promise((r) => setTimeout(r, 600)); assert.ok(e.cond > 88, `${e.cond}`);
});
test('what a driver tells about a crash is held against how the car moved: no small bump for a big one, and nobody damages a car they never touched', { timeout: 30000 }, async (t) => {
  const c = await city(); t.after(() => c.app.close()); const g = c.game, a = await enter(c, 'ann', 'Ann Axle'), b = await enter(c, 'ben', 'Ben Brake'), p = g.players.get(a.id), q = g.players.get(b.id), x = A.x, Z = A.z, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const start = async () => { for (const [k, u] of g.cars) { if (u.seats[0]) g.getOut(p); g.cars.delete(k); } g.pairs?.clear(); p.noRam = 0; p.hp = 100; put(c, a, x + 2, Z); const v = g.addCar({ type: 'suv', x, z: Z, h: 0, owner: a.id, cond: 100 }); await a.ask({ t: 'enter', v: v.id }, 'in'); v.real = v.v = 20; v.lim = 60; return v; };
  // 20 m/s, then a wall. The browser says it was nothing, or says nothing
  const drive = async (v, stopAt, told, extra) => { let z = Z; for (let i = 0; i < 22; i++) { const sp = i < stopAt ? 20 : 1; z += sp * 0.1; if (i === stopAt && told) a.send({ t: 'bump', f: told, p: 0 }); if (extra) extra(i, z); a.send({ t: 'mv', v: 1, x, z: +z.toFixed(2), h: 0, sp, st: 0 }); await wait(100); } await wait(400); return v; };
  const honest = await drive(await start(), 8, 19); const lied = await drive(await start(), 8, 1.7), quiet = await drive(await start(), 8, 0); assert.ok(honest.cond < 88 && honest.cond > 75, `${honest.cond}`); assert.ok(lied.cond < 92 && Math.abs(lied.cond - quiet.cond) < 3, `a small bump told: ${lied.cond}, nothing told: ${quiet.cond}`);
  // driving past a parked car and telling again and again that it was hit
  const v = await start(), u = g.addCar({ type: 'hatch', x: x + 5, z: Z + 16, h: 0, owner: b.id, cond: 100 }); await drive(v, 99, 0, (i, z) => { if (i > 4) a.send({ t: 'ram', v: u.id, jx: 40000, jz: 0, x: u.x, z: u.z }); }); await wait(2600); assert.ok(u.cond > 99, `the parked car: ${u.cond}`); assert.ok(p.noRam > Date.now(), 'and is not listened to for a while');
  // really hitting it costs both
  const w = await start(), k = g.addCar({ type: 'hatch', x, z: Z + 20, h: 0, owner: b.id, cond: 100 }); await drive(w, 8, 11, (i, z) => { if (i === 8) a.send({ t: 'ram', v: k.id, jx: 0, jz: 16000, x: k.x, z: k.z - 1.8 }); }); assert.ok(k.cond < 98, `${k.cond}`); assert.ok(w.cond < 98, `${w.cond}`); assert.equal(p.noRam, 0); assert.ok(q);
});

test('harm: the vehicles of the services have doors and lockers of their own, within reach', () => {
  const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]); for (const t of Object.keys(CAR_SPEC)) for (const i of doorsOf(t)) { const [w, l] = CAR_SIZE[t]; for (const [x, z] of placesOf(i, [w, l], t)) { assert.ok(Math.abs(x) > w / 2 + 0.3 || Math.abs(z) > l / 2 + 0.3, `${t} ${i}: inside the vehicle`); assert.ok(Math.abs(x) < w / 2 + 1 && Math.abs(z) < l / 2 + 1, `${t} ${i}`); } assert.ok(near(placesOf(i, [w, l], t)[0], standAt(i, [w, l], t)) < 0.01); }
  for (const [t, n] of Object.entries(SEATS)) for (let s = 0; s < n; s++) assert.ok(isTwo(t) || t === 'auto' || CAR_SPEC[t].for /* open sides, and doors that stay shut */ || doorsOf(t).includes(doorOf(t, s)), `${t} seat ${s}`);
  assert.equal(doorOf('bus', 0), 0); assert.equal(doorOf('bus', 17), 2); assert.equal(doorOf('ambulance', 2), 2); assert.ok(!swings('bus', 0) && swings('ambulance', 2) && !swings('firetruck', 4)); assert.equal(placesOf(4, CAR_SIZE.firetruck, 'firetruck').length, 8);
  const h = withPart(withPart(0, 'doorRL', 2), 'headL', 1); assert.equal(partOf(fitTo('coupe', h), 'doorRL'), 0); assert.equal(partOf(fitTo('coupe', h), 'headL'), 1); assert.equal(partOf(fitTo('sedan', h), 'doorRL'), 2);
});

test('dents: they stay where the car was hit and never show more than the health that is gone', async () => {
  const { dentParts, lossOf } = await import('../shared/harm.js'), at = (d, i) => (d >> (i * 2)) & 3, sum = (d) => [0, 1, 2, 3, 4, 5, 6, 7].reduce((n, i) => n + at(d, i), 0), hit = (o, kmh, place) => { const f = kmh / 3.6; o.cond = Math.max(0, o.cond - lossOf(f)); o.d = dentParts(o.d, f, place, o.cond); return o; }, fresh = () => ({ cond: 100, d: 0 });
  let o = hit(fresh(), 10, 0); assert.equal(o.d, 0, 'a bump leaves nothing'); o = hit(fresh(), 30, 0); assert.equal(at(o.d, 0), 1); assert.equal(sum(o.d), 1); o = hit(fresh(), 60, 2); assert.equal(at(o.d, 2), 2); assert.equal(sum(o.d), 2, 'only that side');
  o = hit(fresh(), 110, 0); assert.equal(at(o.d, 0), 3); assert.ok(at(o.d, 1) <= 1 && at(o.d, 7) <= 1); for (const i of [2, 3, 4, 5, 6]) assert.equal(at(o.d, i), 0, `place ${i} was not hit`);
  o = fresh(); for (const p of [0, 2, 4, 6]) hit(o, 60, p); assert.ok(sum(o.d) <= 12 && sum(o.d) >= 4, `four crashes, ${o.cond.toFixed(0)}% left: ${sum(o.d)}`); o = fresh(); for (let i = 0; i < 30; i++) hit(o, 30, i % 8); assert.ok(sum(o.d) <= Math.ceil(((100 - o.cond) / 100) * 22) + 1); for (let d = 0; d < 65536; d += 977) for (const p of [0, 3, 7]) { const n = dentParts(d, 30, p, 50); for (let i = 0; i < 8; i++) assert.ok(at(n, i) >= at(d, i), 'a crash repairs nothing'); }
});
test('dents: several reports of one crash bend the car once', async () => {
  const c = await city(), a = await enter(c, 'bent', 'Ben Tee'), g = c.game; try { const v = g.addCar({ type: 'sedan', x: A.x, z: A.z, h: 0, owner: a.id, cond: 100 }); for (const f of [5, 7, 9, 10, 10.5]) g.crashed(v, f, 0); assert.equal(v.dents & 3, 1, 'one dent'); assert.equal(v.dents >> 2, 0); } finally { await c.app.close(); }
});
