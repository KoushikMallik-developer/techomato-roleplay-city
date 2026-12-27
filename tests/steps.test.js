// Walking and driving are checked on the server. Honest people, on good and bad connections, never notice; nobody gets through a wall, into the air or faster than their legs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { city } from './helpers.js';
import { Mute, dice } from './chaos.js';
import { Walker, Driver } from '../client/src/engine/body.js';
import { SPAWN, SITES, plotInfo, toWorld, toLocal, solidsNear, someStreet, laneAt, landY, groundOf, PLACES, tooDeep, standY } from '../shared/city.js';
import { homeShape } from '../shared/build.js';
import { BLUEPRINTS } from '../shared/blueprints.js';
import { CAR_SPEC, CAR_SIZE } from '../shared/catalog.js';
import { RUN, freeWay, mayStep } from '../server/systems/steps.js';

const real = Date.now; let ahead = 0; Date.now = () => 1.8e12 + ahead;
const c = await city({ game: { run: false } }), g = c.game; test.after(async () => { Date.now = real; await c.app.close(); });
let n = 0; const join = async () => { const { id } = (await c.signUp(`walker${n}`, `Walker ${String.fromCharCode(65 + n++)}a`)).body, ws = new Mute(); await g.join(id, ws); const p = g.players.get(id); g.leaveRoom(p); p.still = 0; return p; };
// how: how the messages arrive. steady: one by one. bursts: held back for up to two seconds, then all at once, as on a train
function post(p, how, R) { let held = [], free = 0; const box = { fixes: [], send(m) { held.push(m); if (how === 'steady' || ahead >= free) box.flush(); }, flush() { for (const m of held) { const x = p.fixes, was = [p.x, p.z]; g.move(p, JSON.parse(JSON.stringify(m))); if (p.x !== m.x || p.z !== m.z) box.fixes.push([was, m, p.fixes !== x ? 'too far' : 'wall', p.y]); else if (Math.abs(p.y - m.y) > 0.02) box.fixes.push(['height', m, p.y]); } held = []; if (how === 'bursts' && R() < 0.05) free = ahead + R() * 2000; } }; return box; }
const tell = (w) => ({ t: 'mv', x: +w.x.toFixed(2), y: +w.y.toFixed(2), z: +w.z.toFixed(2), h: 0, a: 'run', sp: +w.sp.toFixed(2) });
for (const how of ['steady', 'bursts']) test(`honest walkers run, jump and climb all over the city (${how})`, { timeout: 60000 }, async () => {
  const R = dice(how === 'steady' ? 5 : 6), p = await join(); const homes = new Map(); let steps = 0, up = 0;
  const mine = []; for (let k = 0; k < 3; k++) { const idx = await g.givePlot(p.id); mine.push(idx); const d = await g.plotData(idx); d.pieces = BLUEPRINTS[idx % BLUEPRINTS.length].pieces.map((q, id) => ({ id: id + 1, ...q })); d.locked = false; homes.set(idx, { shape: homeShape(d.pieces) }); }
  for (let trip = 0; trip < 80; trip++) {
    const at = trip % 3 === 0 ? toWorld(plotInfo(mine[trip % 9 / 3]), R() * 16 - 8, R() * 20 - 4) : (() => { const q = Object.values(SITES)[Math.floor(R() * 24)]; return [q.x + R() * 160 - 80, q.z + R() * 160 - 80]; })(); if (tooDeep(...at)) continue; const w = new Walker(...at); g.place(p, w.x, w.z); let dir = R() * 7, run = true, jump = false; const box = post(p, how, R); let last = 0; for (let k = 0; k < 40; k++) { w.step(1 / 60, { x: 0, z: 0 }, false, false, homes); ahead += 1000 / 60; }
    if (Math.hypot(w.x - at[0], w.z - at[1]) > 0.02) continue; g.place(p, w.x, w.z);
    for (let k = 0; k < 60 * 14; k++) { const fps = 60; if (R() < 0.02) dir = R() * 7; if (R() < 0.01) run = !run; jump = R() < 0.03; w.step(1 / fps, { x: Math.sin(dir), z: Math.cos(dir) }, run, jump, homes); ahead += 1000 / fps; if (ahead - last > 100) { last = ahead; steps++; box.send(tell(w)); if (w.y > landY(w.x, w.z, w.y) + 0.8) up++; if (box.fixes.length) break; } }
    box.flush(); assert.deepEqual(box.fixes.slice(0, 1), [], `trip ${trip}`);
  } assert.ok(steps > 3500, `${steps} steps`); assert.ok(up > 20, `${up} times above the ground`);
});
for (const how of ['steady', 'bursts']) test(`honest drivers race through the streets (${how})`, { timeout: 60000 }, async () => {
  const R = dice(8), p = await join(); let far = 0;
  for (let trip = 0; trip < 24; trip++) {
    const type = ['sedan', 'coupe', 'van', 'hatch'][trip % 4], o = laneAt(someStreet(Object.values(SITES)[Math.floor(R() * 24)], 600, R)), d = new Driver({ type, ...o }, CAR_SPEC[type], CAR_SIZE[type]), v = g.addCar({ type, x: d.x, y: d.y, z: d.z, h: d.h, owner: p.id }); if (p.car) g.getOut(p); p.x = v.x; p.y = v.y; p.z = v.z; p.car = v.id; p.seat = 0; v.seats[0] = p.id; p.fresh = true; p.budget = 8; const box = post(p, how, R); let last = 0, turn = 0, gas = 1;
    for (let k = 0; k < 60 * 14; k++) { if (R() < 0.03) turn = R() < 0.5 ? 0 : R() * 2 - 1; if (R() < 0.01) gas = R() < 0.8 ? 1 : -1; const x = d.x, z = d.z; d.step(1 / 60, gas, turn, R() < 0.01, []); far += Math.hypot(d.x - x, d.z - z); ahead += 1000 / 60; if (ahead - last > 100) { last = ahead; box.send({ t: 'mv', v: 1, x: +d.x.toFixed(2), y: +d.y.toFixed(2), z: +d.z.toFixed(2), h: d.h, sp: +d.v.toFixed(2), st: 0 }); if (box.fixes.length) break; } }
    box.flush(); assert.deepEqual(box.fixes.slice(0, 1), [], `${type}, trip ${trip}`); assert.ok(!v.lies, 'an honest speed is believed'); g.getOut(p); g.cars.delete(v.id);
  } assert.ok(far > 1200, `${far} m`);
});
const from = (p, x, z, y = landY(x, z)) => { g.place(p, x, z); ahead += 3000; g.move(p, { x, y, z, h: 0, sp: 0, a: 'idle' }); assert.equal(p.x, x); };
test('nobody walks or drives through a building, however slowly', async () => {
  const p = await join(); for (const id of ['cityhall', 'hospital', 'police', 'bank', 'hotel', 'flats']) {
    const S = SITES[id], b = groundOf(id).plan.buildings.find((q) => q.inside), at = (u) => toWorld(S, u, b.z), L = b.x - b.w / 2, E = b.x + b.w / 2, y = landY(...at(L - 1)), side = () => { const dx = p.x - S.x, dz = p.z - S.z; return dx * Math.cos(S.h) - dz * Math.sin(S.h); }; from(p, ...at(L - 1));
    const go = (u, up = 0) => { const [x, z] = at(u); g.move(p, { x, y: y + up, z, h: 0, sp: 5, a: 'run' }); }; for (let k = 0, u = L - 1; k < 90 && u < E + 2; k++) { u += 0.5; ahead += 100; go(u); } assert.ok(side() < L + 0.4, `${id}: ${side()} against ${L}`);
    ahead += 2000; go(E + 0.5); assert.ok(side() < L + 0.4, 'not in one long step either'); for (const up of [5, 40, 900]) { ahead += 100; go(L + 0.6, up); assert.ok(side() < L + 0.4, 'and not above it'); }
  }
});
test('nobody hangs in the air, and nobody runs faster than people do', async () => {
  const p = await join(), y0 = landY(SPAWN.x, SPAWN.z); from(p, SPAWN.x, SPAWN.z); for (let k = 0; k < 40; k++) { ahead += 100; g.move(p, { x: p.x, y: y0 + k * 0.4, z: p.z, h: 0, sp: 0, a: 'idle' }); assert.ok(p.y < y0 + 1.6, `${p.y}`); } assert.ok(p.y < y0 + 0.3, `back on the ground: ${p.y}`);
  g.move(p, { x: p.x, y: y0 - 20, z: p.z, h: 0, sp: 0, a: 'idle' }); assert.ok(p.y > y0 - 1, 'and not below it');
  const A = SITES.airport, x = A.x, z0 = A.z; from(p, x, z0); const t0 = ahead; let way = 0; for (let k = 0; k < 600; k++) { ahead += 100; const was = p.z; g.move(p, { x, y: p.y, z: k % 60 < 30 ? was + 0.95 : was - 0.95, h: 0, sp: 9.5, a: 'run' }); way += Math.abs(p.z - was); } assert.ok(way > 100 && way / ((ahead - t0) / 1000) < RUN * 1.1, `${way / ((ahead - t0) / 1000)} m/s`); assert.ok(p.sp <= RUN + 0.5);
  for (const m of [{ x: NaN, z: 0, h: 0 }, { x: '1', z: 0, h: 0 }, { x: 0, z: 1e300, h: 0 }, { x: 0, z: null, h: 0 }]) { const at = [p.x, p.z]; g.move(p, m); assert.deepEqual([p.x, p.z], at); } g.move(p, { x: p.x, y: p.y, z: p.z, h: 0, a: 'down', sp: 0 }); assert.equal(p.a, 'idle');
});
test('a driver who tells the wrong speed is measured instead', async () => {
  const p = await join(), A = SITES.airport, y = landY(A.x, A.z), v = g.addCar({ type: 'coupe', x: A.x, y, z: A.z, h: 0, owner: p.id }); p.car = v.id; p.seat = 0; v.seats[0] = p.id; p.x = v.x; p.y = y; p.z = v.z; p.fresh = true; let dir = 1, sp = 0; for (let k = 0; k < 260; k++) { ahead += 116; sp = Math.min(25, sp + 0.6); if (Math.abs(p.z - A.z) > 170) { dir = -Math.sign(p.z - A.z); } g.move(p, { v: 1, x: p.x, y, z: p.z + dir * sp * 0.116, h: 0, sp: 0.5 }); } assert.ok(v.lies && v.lies.v > 15, JSON.stringify(v.lies));
});
test('round a corner is fine, through it is not', () => { const wall = [{ x: 0.15, z: 0, W: 0.3, L: 10, c: 1, s: 0 }]; assert.ok(freeWay(wall, { x: -0.3, z: 4.8 }, { x: 0.5, z: 5.2 }, 1.2)); assert.ok(!freeWay(wall, { x: -0.3, z: 0 }, { x: 0.6, z: 0 }, 1.3)); assert.ok(freeWay(wall, { x: -1, z: 4 }, { x: 1.5, z: 4 }, 6)); });
test('a jump under a ceiling ends at the ceiling, not outside the wall', () => { // on a desk in a room 3.2 high
  const D = PLACES.police.desk || PLACES.police.duty, w = new Walker(D.x, D.z); w.y = D.y + 1.2; w.air = false; const x = w.x, z = w.z, y = w.y; for (let k = 0; k < 120; k++) { w.step(1 / 60, { x: 0, z: 0 }, false, k === 2); assert.ok(Math.hypot(w.x - x, w.z - z) < 0.6, `still in the room: ${w.x} ${w.z}`); assert.ok(w.y < y + 1.2); }
});
test('up the stairs of a home and off the roof again, seen by the server all the way', async () => {
  const p = await join(), idx = await g.givePlot(p.id), d = await g.plotData(idx), q = plotInfo(idx), at = (x, z) => toWorld(q, x, z); d.pieces = BLUEPRINTS.find((b) => b.id === 'family').pieces.map((x, id) => ({ id: id + 1, ...x })); d.locked = false; const homes = new Map([[idx, { shape: homeShape(d.pieces) }]]), w = new Walker(...at(0, 19)); g.place(p, w.x, w.z); const box = post(p, 'steady', Math.random); let last = 0, top = 0;
  const go = (x, z, s = 12) => { const [tx, tz] = at(x, z); for (let i = 0; i < s * 60; i++) { const dx = tx - w.x, dz = tz - w.z, l = Math.hypot(dx, dz); if (l < 0.25) return; w.step(1 / 60, { x: dx / l, z: dz / l }, s < 3, s < 3 && i === 3, homes); ahead += 1000 / 60; if (ahead - last > 100) { last = ahead; box.send(tell(w)); top = Math.max(top, p.y); } } };
  for (const [x, z] of [[0, 16], [1, 8], [1, 3.5], [-2, -1], [-3, -4.4], [-5, -4.6], [-5, 0]]) go(x, z); assert.ok(top > 3.1, `upstairs, ${top}`); for (let k = 0; k < 12; k++) go(-6 + (k * 7) % 12, 6 - (k * 5) % 13, 2.5); go(0, 19, 2.9); assert.deepEqual(box.fixes.slice(0, 1), []);
});
test('a thin wall holds from both sides, also in many small steps and in two', async () => {
  const p = await join(), walls = ['cityhall', 'police', 'hospital', 'hotel', 'school', 'fire', 'roads', 'station', 'fbi', 'bank'].flatMap((id) => { const S = SITES[id], y = S.y + 0.12; return solidsNear(S.x, S.z, 40).filter((s) => !s.loose && !s.carOnly && s.y0 < y + 0.4 && s.y1 > y + 2.5 && Math.min(s.W, s.L) < 0.35 && Math.max(s.W, s.L) > 5); }); assert.ok(walls.length > 20, `${walls.length} walls`); let tried = 0;
  for (const s of walls.slice(0, 60)) for (const side of [-1, 1]) for (const step of [0.02, 0.05, 0.08, 0.15, 0.3]) {
    const thinX = s.W < s.L, half = Math.min(s.W, s.L) / 2, at = (d) => toWorld(s, thinX ? side * d : 0, thinX ? 0 : side * d), depth = () => { const q = toLocal(s, p.x, p.z); return q[thinX ? 0 : 1] * side; }, y = Math.max(s.y0, landY(...at(half + 0.35))) + 0.02; g.place(p, ...at(half + 0.35), 0, y); ahead += 3000; let d = half + 0.35;
    for (let k = 0; k < 200 && d > -half - 0.4; k++) { d -= step; ahead += 100; const [x, z] = at(d); g.move(p, { x, y: p.y, z, h: 0, sp: 1, a: 'walk' }); } assert.ok(depth() > 0, `through a wall in steps of ${step}: ${JSON.stringify(s)} ${depth()}`); tried++;
  } assert.ok(tried > 200);
});
test('getting out of a car never ends behind a wall, not in the city and not in a locked home', async () => {
  const p = await join(), q = await join(), walls = ['cityhall', 'police', 'hospital', 'hotel', 'school', 'fire', 'roads', 'bank'].flatMap((id) => { const S = SITES[id], y = S.y + 0.12; return solidsNear(S.x, S.z, 40).filter((s) => !s.loose && !s.carOnly && s.y0 < y + 0.4 && s.y1 > y + 2.5 && Math.min(s.W, s.L) < 0.4 && Math.max(s.W, s.L) > 5); }); let tried = 0, beside = 0;
  const out = (x, z, h, seat, y = landY(x, z)) => { const v = g.addCar({ type: 'hatch', x, z, h, y }); v.seats[seat] = p.id; p.car = v.id; p.seat = seat; Object.assign(p, { x, z, y }); g.getOut(p); g.cars.delete(v.id); assert.equal(p.car, null); return Math.hypot(p.x - x, p.z - z) > 1; };
  for (const s of walls.slice(0, 120)) for (const side of [-1, 1]) for (const seat of [0, 1]) for (const turn of [0, Math.PI]) {
    const thinX = s.W < s.L, half = Math.min(s.W, s.L) / 2, d = side * (half + 0.95), [x, z] = toWorld(s, thinX ? d : 0, thinX ? 0 : d); if (out(x, z, s.h + (thinX ? 0 : Math.PI / 2) + turn, seat)) beside++; const now = toLocal(s, p.x, p.z)[thinX ? 0 : 1] * side; assert.ok(now > half - 0.1, `${JSON.stringify(s)} ${now}`); tried++;
  } assert.ok(tried > 500 && beside > tried * 0.8, `${beside} of ${tried} found room beside the car`); const f = laneAt(someStreet(SITES.hotel)); out(f.x, f.z, f.h, 0); assert.ok(Math.hypot(p.x - f.x, p.z - f.z) > 1 && toLocal(f, p.x, p.z)[0] < -1, 'in the open: at the driver’s door');
  const idx = await g.givePlot(q.id), data = await g.plotData(idx), { pieces } = BLUEPRINTS[0]; data.pieces = pieces.map((k, id) => ({ id: id + 1, ...k })); data.locked = true; const w = homeShape(data.pieces, true).solid.filter((s) => s.y0 < 0.5 && s.y1 - s.y0 > 2.5 && Math.max(s.x1 - s.x0, s.z1 - s.z0) > 1.5), at = plotInfo(idx), y = at.y + 0.27; assert.ok(w.length > 3);
  for (const s of w) for (const side of [-1, 1]) { const flat = s.x1 - s.x0 > s.z1 - s.z0, mu = (s.x0 + s.x1) / 2, mv = (s.z0 + s.z1) / 2, [cx, cz] = toWorld(at, flat ? mu : mu + side * 1.2, flat ? mv + side * 1.2 : mv); for (const h of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) { out(cx, cz, h, 0, y); assert.ok(g.mayPass({ ...p, id: p.id, x: cx, z: cz, y }, { x: p.x, z: p.z, y }), 'through the wall of a locked home'); } }
});
test('two pieces of a wall that only touch, or leave a crack, are one wall', () => {
  const box = (x, z, W, L) => ({ x, z, W, L, c: 1, s: 0 }), cross = (l, z, from = -0.5, to = 0.5, reach = 1.4) => freeWay(l, { x: from, z }, { x: to, z }, reach);
  for (const gap of [0, 0.05, 0.2]) { const l = [box(0, -5 - gap / 2, 0.2, 10), box(0, 5 + gap / 2, 0.2, 10)]; for (let z = -0.3; z <= 0.3; z += 0.01) { assert.ok(!cross(l, z), `a crack of ${gap} at ${z}`); assert.ok(!cross(l, z, -0.5, 0.13, 6), 'nor in two steps'); } }
  const L = [box(0, 5.1, 0.2, 10), box(3, 0, 6, 0.2)]; for (let k = 0; k <= 60; k++) assert.ok(!freeWay(L, { x: 0.5, z: 0.6 }, { x: -0.6, z: -0.3 + k * 0.01 }, 1.5), 'a corner'); // and a door stays a door
  const door = [box(0, -5.5, 0.2, 10), box(0, 5.5, 0.2, 10)]; for (let z = -0.2; z <= 0.2; z += 0.05) assert.ok(cross(door, z), 'a door of one metre');
});
test('no wall of the prison, the police and the FBI has a crack to slip through', () => {
  const g = { plots: new Map(), owned: new Set(), odd() {} }, seen = new Set(), bad = []; let n = 0;
  for (const id of ['prison', 'police', 'fbi']) { const S = SITES[id]; for (const s of solidsNear(S.x, S.z, Math.hypot(S.w, S.d) / 2 + 4, [])) { const long = Math.max(s.W, s.L), D = Math.min(s.W, s.L) / 2 + 0.35, k = `${s.x} ${s.z} ${s.y0}`; if (seen.has(k) || s.loose || s.carOnly || s.y1 - s.y0 < 2 || long < 1) continue; seen.add(k);
    const pt = (a, c) => { const [u, v] = s.L >= s.W ? [c, a] : [a, c]; return { x: s.x + u * s.c + v * s.s, z: s.z - u * s.s + v * s.c }; }; for (const e of [-1, 1]) { const row = []; for (let q = -9; q <= 9; q++) { const a = pt(e * (long / 2) + q * 0.04, D), b = pt(e * (long / 2) + q * 0.04, -D); a.y = standY(a.x, a.z, s.y0 + 0.5); b.y = standY(b.x, b.z, s.y0 + 0.5); row.push(Math.abs(a.y - b.y) > 0.7 || a.y > s.y0 + 1.2 ? null : mayStep(g, a, b, b.y, D * 2.4 + 0.4)); n++; } // open, but shut on both sides of it: a hole narrower than a person
      if (/xo{1,11}x/.test(row.map((r) => (r === null ? '-' : r ? 'o' : 'x')).join(''))) bad.push(`${id} ${s.x.toFixed(1)}, ${s.z.toFixed(1)}`); } } }
  assert.ok(n > 5000); assert.deepEqual(bad, []);
});
