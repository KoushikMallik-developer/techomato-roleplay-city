// Two wheels: a hard blow throws the people off, a small one does not, and it lies there until somebody picks it up
import test from 'node:test';
import assert from 'node:assert/strict';
import { CARS, isTwo, SEATS, CAR_SIZE, CAR_SPEC } from '../shared/catalog.js';
import { breakTwo, broken, canOpen, doorsOf, partOf, throws, withPart } from '../shared/harm.js';
import { Driver } from '../client/src/drive/driver.js';
import { city, enter, put, until } from './helpers.js';
import { laneAt, someStreet, SITES, setOpened } from '../shared/city.js';

setOpened(20); const L = laneAt(someStreet(SITES.cityhall)), TWO = Object.keys(CARS).filter(isTwo);
test('two wheels: which there are, no doors, and what a blow breaks', () => {
  assert.deepEqual(TWO, ['cycle', 'scooter', 'bike', 'cruiser', 'sport']); for (const t of TWO) { assert.ok(!canOpen(t)); assert.deepEqual(doorsOf(t), []); assert.ok(throws(t, 9, 0)); assert.ok(!throws(t, 3, 0)); assert.ok(!throws(t, 7, 8), 'a kerb throws nobody off'); } assert.ok(!throws('suv', 30, 0)); assert.equal(SEATS.cycle, 1);
  assert.equal(breakTwo(0, 3, 0), 0); const h = breakTwo(0, 14, 0); assert.ok(partOf(h, 'headL') && partOf(h, 'bumperF') && partOf(h, 'tyreFL')); assert.deepEqual(broken(withPart(0, 'bumperF', 1), 'bike').map((p) => [p.name, p.text]), [['Handlebar', 'Bent']]);
});
test('two wheels: they ride, brake, lean into a bend, and go backwards only at walking pace', () => {
  for (const t of TWO) { const d = new Driver({ type: t, x: 0, z: 0, h: 0 }, CAR_SPEC[t], CAR_SIZE[t]), W = { surface: (x, z, y, o = {}) => Object.assign(o, { y: 0, nx: 0, ny: 1, nz: 0, kind: 'road', water: null }), solids: [], others: [] }, go = (s, gas, turn = 0) => { for (let i = 0; i < s * 60; i++) d.sub(1 / 60, gas, turn, false, W); }; go(9, 1); const v = d.speed; assert.ok(v > (t === 'cycle' ? 6 : 17), `${t} ${v}`); assert.ok(v < CAR_SPEC[t].vmax * 1.02); go(0.6, 0.3, 1); assert.ok(Math.abs(d.roll) > 0.15 && Math.abs(d.roll) < 0.9, `${t} leans ${d.roll}`); go(6, -1); assert.ok(d.v <= 0.1 || d.speed < 2, `${t} back at ${d.speed}`); }
});
test('two wheels in the game: a crash throws both off, they lie a moment, and it can be picked up', async () => {
  const c = await city(); try {
    const g = c.app.game, a = await enter(c, 'fall_a', 'Fall One'), b = await enter(c, 'fall_b', 'Fall Two'), p = g.players.get(a.id), q = g.players.get(b.id); put(c, a, L.x, L.z); put(c, b, L.x, L.z); const v = g.addCar({ type: 'bike', x: L.x, y: L.y, z: L.z, h: L.h, owner: a.id, cond: 100 }); g.sit(p, v, 0); g.sit(q, v, 1);
    g.crashed(v, 4, 0); assert.equal(p.car, v.id, 'a bump throws nobody off'); assert.ok(!v.over); v.hit = null; g.crashed(v, 11, 0); assert.equal(p.car, null); assert.equal(q.car, null); assert.ok(v.over); assert.deepEqual(v.seats, [null, null]); assert.equal(p.a, 'down'); assert.ok(p.hp < 100 && p.hp > 50, `${p.hp}`); assert.ok(v.cond > 85); assert.ok(p.fallen > Date.now());
    const was = [p.x, p.z]; a.send({ t: 'move', x: p.x + 1.5, z: p.z, y: p.y, h: 0, sp: 2, a: 'walk' }); await until(() => true, 50); assert.deepEqual([p.x, p.z], was, 'nobody walks while lying'); const no = a.wait((m) => m.t === 'toast' && /Get up/.test(m.text)); a.send({ t: 'enter', v: v.id }); await no; p.fallen = 0; a.send({ t: 'enter', v: v.id }); await until(() => p.car === v.id, 'getting on again'); assert.ok(!v.over, 'picked up');
    v.v = 9; v.real = 9; a.send({ t: 'exit' }); await until(() => !p.car, 'jumping off'); assert.ok(p.fallen > Date.now(), 'who jumps off while riding falls'); assert.ok(v.over); g.makeWhole(v); assert.ok(!v.over); const s = g.addCar({ type: 'suv', x: L.x + 3, y: L.y, z: L.z, h: L.h, owner: a.id, cond: 100 }); p.fallen = 0; g.sit(p, s, 0); g.crashed(s, 12, 0); assert.equal(p.car, s.id, 'nobody falls out of a car');
  } finally { await c.app.close(); }
});
