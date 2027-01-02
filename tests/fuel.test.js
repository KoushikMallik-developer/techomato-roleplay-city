// Tank and battery: counted by the server alone, a setting that can be switched off, and nobody is ever left without a way to the pump.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FUEL, burnt, energyOf, holdsOf, rangeOf, unitOf } from '../shared/fuel.js';
import { CAR_SPEC } from '../shared/catalog.js';
import { ROADS } from '../shared/world.js';
import { city, enter, put, until } from './helpers.js';

test('a full tank is about an hour of driving, for every vehicle', () => {
  for (const [t, s] of Object.entries(CAR_SPEC)) {
    if (energyOf(t) === 'none') { assert.equal(burnt(t, 1e6, 9), 0); assert.equal(holdsOf(t), 0); continue; }
    const v = s.vmax * 0.42, h = rangeOf(t) / v / 3600; assert.ok(h > 0.5 && h < 1.8, `${t}: ${h.toFixed(2)} h`); assert.ok(Math.abs(burnt(t, rangeOf(t), v) - 100) < 1e-6); assert.ok(burnt(t, 1000, s.vmax) > burnt(t, 1000, v) * 1.9, 'flat out costs more');
    assert.ok(holdsOf(t) >= 5 && holdsOf(t) <= 200, `${t}: ${holdsOf(t)} ${unitOf(t)}`);
  }
  assert.equal(energyOf('cycle'), 'none'); assert.equal(unitOf('evsuv'), 'kWh');
});
const at = async (c, a, v) => { put(c, a, v.x + 1.6, v.z); const w = a.wait('in'); a.send({ t: 'enter', v: v.id }); await w; };
test('it goes down with the way really driven, says so in time, and an empty car rolls out', { timeout: 40000 }, async (t) => {
  const c = await city(); t.after(() => c.app.close()); const g = c.game, a = await enter(c, 'fay', 'Fay Fuel'), p = g.players.get(a.id), r = ROADS.find((x) => x.kind === 'avenue' && x.len > 300), v = g.addCar({ type: 'suv', x: p.x, z: p.z, h: 0, owner: a.id, garage: 900, cond: 100 }); assert.ok(r);
  g.conf.fuelUse = 0; await at(c, a, v); g.burn(p, v, 5000); assert.equal(v.tank ?? 100, 100, 'switched off nothing happens'); assert.equal(a.log.some((m) => m.t === 'fuel' && m.n !== null), false, 'and no gauge');
  g.conf.fuelUse = 100; const first = a.wait((m) => m.t === 'fuel' && m.n < 100); v.real = 10; g.burn(p, v, rangeOf('suv') * 0.1); assert.equal((await first).n, 90); assert.ok(Math.abs(v.tank - 90) < 0.01);
  const low = a.wait((m) => m.t === 'toast' && /getting low.* m away/.test(m.text)); v.tank = 15.5; g.burn(p, v, 800); await low; const empty = a.wait((m) => m.t === 'toast' && /tank is empty/.test(m.text)), zero = a.wait((m) => m.t === 'fuel' && m.n === 0); v.tank = 0.01; g.burn(p, v, 800); await empty; await zero; assert.equal(v.tank, 0); assert.ok(g.isDry(v));
  const z0 = v.z; v.real = 0; v.lim = 3; for (let i = 0; i < 25; i++) { a.send({ t: 'mv', v: 1, x: p.x, z: p.z + 1.6, h: 0, sp: 16, st: 0 }); await new Promise((k) => setTimeout(k, 100)); } assert.ok(v.z - z0 < 25, `nobody drives on with an empty tank: ${(v.z - z0).toFixed(1)} m`);
  const f = g.fuelIn(v, 50); assert.equal(f.n, 50); assert.equal(f.unit, 'litres'); assert.ok(Math.abs(f.amount - holdsOf('suv') / 2) < 0.01); assert.equal(g.isDry(v), false); assert.equal(Math.round(g.fuelIn(v, 90).n), 50, 'never more than fits'); assert.equal(v.tank, 100); assert.equal(g.fuelIn(v, -5).n, 0); assert.equal(g.fuelIn(v, NaN).n, 0);
  g.conf.fuelUse = 0; v.tank = 0; assert.equal(g.isDry(v), false, 'switched off again everything drives'); await a.wait((m) => m.t === 'fuel' && m.n === null);
});
test('the level stays with the car in the garage, and a little is always in it', { timeout: 40000 }, async (t) => {
  const c = await city(); t.after(() => c.app.close()); const g = c.game, a = await enter(c, 'gus', 'Gus Gallon'), p = g.players.get(a.id); g.conf.fuelUse = 100;
  await c.db.q("INSERT INTO cars (citizen_id, type, color) VALUES ($1, 'hatch', 1)", [a.id]); p.garage = await g.carsOf(a.id); const k = p.garage.at(-1); assert.equal(k.tank, 100); let v = g.carOnRoad(p, k, { x: p.x + 6, z: p.z, h: 0 }); const row = async () => (await c.db.q('SELECT tank FROM cars WHERE id = $1', [k.id]))[0].tank;
  await at(c, a, v); v.real = 8; g.burn(p, v, rangeOf('hatch') * 0.4); await until(async () => Math.abs((await row()) - 60) < 0.1, 'the level to be written down'); g.putAway(v); assert.ok(Math.abs(k.tank - 60) < 0.1); await until(async () => Math.abs((await row()) - 60) < 0.1); v = g.carOnRoad(p, k, { x: p.x + 6, z: p.z, h: 0 }); assert.ok(Math.abs(v.tank - 60) < 0.1, 'putting it away fills nothing up');
  v.tank = 0; g.putAway(v); v = g.carOnRoad(p, k, { x: p.x + 6, z: p.z, h: 0 }); assert.equal(v.tank, FUEL.reserve); assert.ok((FUEL.reserve / 100) * rangeOf('hatch') > 3000, 'enough for the way to a pump'); v.tank = 0.5; g.putAway(v); v = g.carOnRoad(p, k, { x: p.x + 6, z: p.z, h: 0 }); assert.equal(v.tank, 0.5, 'putting away and taking out again is not free driving'); g.reserves.set(k.id, Date.now() - FUEL.again - 1); g.putAway(v); v = g.carOnRoad(p, k, { x: p.x + 6, z: p.z, h: 0 }); assert.equal(v.tank, FUEL.reserve, 'an hour later again');
});
test('vehicles of the services fill up for nothing where they are kept', { timeout: 20000 }, async (t) => {
  const c = await city(); t.after(() => c.app.close()); const g = c.game, a = await enter(c, 'pol', 'Pol Ice'), p = g.players.get(a.id); g.conf.fuelUse = 100; const v = g.addCar({ type: 'police', x: p.x + 5, z: p.z, h: 0, work: a.id, keep: true }), far = g.addCar({ type: 'police', x: p.x + 9, z: p.z, h: 0, work: a.id, keep: true, base: { x: p.x + 500, z: p.z } }); v.tank = far.tank = 20; await until(() => v.tank > 40, 'the pump at the base', 9000); assert.equal(far.tank, 20);
});
