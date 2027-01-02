// City Bank: nobody gets behind the counter while the doors are locked, and every room can be reached, and left for the yard, once they are open
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { PLACES, LAND, SITES, toWorld, openGate, openGates, gatesOpen, isOpen, solidsNear, inBox, onRoad } from '../shared/city.js';
import { pushOut, around } from '../client/src/engine/body.js';
import { city, enter } from './helpers.js';
const B = PLACES.bank, S = 0.4, ALL = ['bank.staff', 'bank.bars', 'bank.vault', 'bank.back'], y = B.door.y;
const reach = (from) => { const set = new Set(), a = [Math.round(from.x / S), Math.round(from.z / S)], todo = [a]; set.add(a.join()); while (todo.length) { const [i, j] = todo.pop(); for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${i + u},${j + v}`, p = { x: (i + u) * S, z: (j + v) * S }; if (set.has(k) || Math.hypot(p.x - B.door.x, p.z - B.door.z) > 62 || pushOut(p, 0.3, y + 0.45, y + 1.7, around(p.x, p.z, null, 2).filter((s) => !s.carOnly))) continue; set.add(k); todo.push([i + u, j + v]); } } return (q) => [...set].some((k) => { const [i, j] = k.split(',').map(Number); return Math.hypot(i * S - q.x, j * S - q.z) < 1.1; }); };
const behind = { vault: B.vault, bars: B.bars, control: B.control, office: B.office, back: B.back, ...Object.fromEntries(B.vault.loot.map((q, i) => [`loot ${i}`, q])) };
test('locked doors hold, each opens what lies behind it, and the yard leads to the street', () => {
  openGates([]); let to = reach(B.door); assert.ok(to(B.counter) && to(B.staff) && to(B.yard)); for (const [k, q] of Object.entries(behind)) assert.ok(!to(q), `${k} is locked away`);
  openGate('bank.staff', true); to = reach(B.door); for (const k of ['control', 'office', 'back']) assert.ok(to(behind[k]), k); assert.ok(!to(B.vault) && !to(B.vault.loot[0]));
  openGate('bank.bars', true); to = reach(B.door); assert.ok(to(B.vault.door) && !to(B.vault.loot[0])); openGate('bank.vault', true); to = reach(B.door); for (const [k, q] of Object.entries(behind)) assert.ok(to(q), k);
  openGates(['bank.back']); to = reach(B.yard); assert.ok(to(B.back) && to(B.control), 'in from the yard'); openGates(ALL); assert.deepEqual(gatesOpen(), ALL); openGates([]); assert.ok(!isOpen('bank.vault'));
});
test('a car gets out of the yard to the street', () => { for (let v = -24; v < 44; v += 0.5) for (const u of [33.4, 34.7, 36]) { const [x, z] = toWorld(SITES.bank, u, v); for (const o of solidsNear(x, z, 1)) assert.ok(o.low || o.loose || o.y1 < y + 0.3 || o.y0 > y + 2.5 || !inBox(o, x, z, 0), `${u} ${v}`); } assert.ok(onRoad(...toWorld(SITES.bank, 34.7, 46))); });
test('the server opens a door for everybody, also for who comes later', async () => {
  const c = await city(); after(() => c.app.close()); const a = await enter(c, 'ban', 'Ban Ker'), g = c.game, w = a.wait((m) => m.t === 'city' && m.gates.length); g.setGate('bank.vault', true); assert.deepEqual((await w).gates, ['bank.vault']); const b = await enter(c, 'lat', 'Lat Ecomer'); assert.deepEqual(g.cityInfo().gates, ['bank.vault']); g.setGate('bank.vault', false); assert.deepEqual(g.cityInfo().gates, []); await a.close(); await b.close();
});
