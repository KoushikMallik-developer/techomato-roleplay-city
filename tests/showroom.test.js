// Marine Drive Motors: luxury and super cars are sold there and nowhere else, and the car waits under the canopy
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../shared/city.js';
import { CARS, CAR_SIZE, soldAt } from '../shared/catalog.js';
import { city, enter, put } from './helpers.js';
const c = await city(), g = c.game, G = (k) => g.players.get(k.id); after(() => c.app.close());
const buy = async (k, type) => { try { await g.act(G(k), { t: 'buyCar', type, color: 1 }); return null; } catch (e) { return e.message; } };
test('each car has its one shop, and the showroom has room for what it shows', () => {
  const S = C.PLACES.showroom, fine = Object.keys(CARS).filter((t) => soldAt(t) === 'showroom'); assert.ok(fine.length >= 10 && Object.keys(CARS).length - fine.length >= 15); assert.equal(soldAt('__proto__'), 'dealer'); assert.equal(S.spots.length, 6);
  const hall = C.GROUNDS.find((q) => q.id === 'showroom').plan.buildings.find((b) => b.room === 'luxhall').inside; for (const [t] of hall.cars) assert.equal(soldAt(t), 'showroom');
  for (const q of S.garage) { const [w, l] = CAR_SIZE.strathen, s = Math.sin(q.h), n = Math.cos(q.h); for (const u of [-w / 2, 0, w / 2]) for (const v of [-l / 2, 0, l / 2]) { const x = q.x + u * n + v * s, z = q.z - u * s + v * n; assert.ok(!C.onRoad(x, z)); for (const o of C.solidsNear(x, z, 1)) assert.ok(o.y1 < q.y + 0.3 || !C.inBox(o, x, z, 0), 'free'); } }
});
test('a luxury car is bought at the showroom, waits outside it, and cannot be had at Motor House', async () => {
  const a = await enter(c, 'lux', 'Lux Lover'); await c.db.q('UPDATE citizens SET money = 90000 WHERE id = $1', [a.id]); const at = (q) => put(c, a, q.x, q.z), n = () => G(a).garage.length;
  at(C.PLACES.dealer.duty); assert.match(await buy(a, 'corvanto'), /Marine Drive Motors/); at(C.PLACES.showroom.duty); assert.match(await buy(a, 'hatch'), /Motor House/); for (const t of ['x', '__proto__', null, 5, {}]) assert.ok(await buy(a, t)); assert.equal(n(), 0);
  assert.equal(await buy(a, 'corvanto'), null); assert.equal(n(), 1); const v = [...g.cars.values()].find((q) => q.owner === a.id), P = C.PLACES.showroom.pickup; assert.ok(Math.hypot(v.x - P.x, v.z - P.z) < 1); const [r] = await c.db.q('SELECT money, savings FROM citizens WHERE id = $1', [a.id]); assert.ok(Number(r.money) + Number(r.savings) >= 90000 - CARS.corvanto.price); await a.close();
});
