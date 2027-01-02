// The first day of a new citizen: every counter can be walked to, and somebody impatient who clicks everything twice gets everything once.
import { LOCKED } from '../shared/bank.js';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { PRISON } from '../shared/prison.js';
import { city, enter, put, still, until } from './helpers.js';
import { books, mirror } from './books.js';
import { settle } from './chaos.js';
import { walled } from '../server/systems/steps.js';
import { SHOPS } from '../server/systems/goods.js';
import { PLACES, SPAWN, STOPS, standY, onRoad, routeTo } from '../shared/city.js';
import { HOTEL } from '../shared/homes.js';

test('every door, desk and counter can be reached on foot from the nearest street, and the streets are one net from where newcomers arrive', async () => {
  const c = await still(), g = c.game, S = 0.25, spots = [], walk = (o, name) => { if (!o || typeof o !== 'object') return; if (Number.isFinite(o.x) && Number.isFinite(o.z)) spots.push({ name, x: o.x, z: o.z }); for (const [k, v] of Object.entries(o)) walk(v, `${name}.${k}`); };
  const { parkings, ...rest } = PLACES; walk(rest, 'place'); walk(SHOPS, 'shop'); walk(HOTEL, 'hotel'); walk(STOPS.map((s) => s.wait), 'stop'); const open = spots.filter((s) => !/\.cells\.|\.flats\.hall\.|\.targets\.|\.borderPosts\./.test(s.name) && !(s.name.startsWith('place.bank.') && LOCKED.includes(s.name.split('.')[2])) && !(s.name.startsWith('place.prison.') && PRISON.closed.includes(s.name.split('.')[2])) && Math.abs(s.x) < 4300 && Math.abs(s.z) < 4200); assert.ok(open.length > 100); // cells are locked, nobody walks to the targets of a shooting range, the hall upstairs is reached by lift, and the border posts lie on tracks: tests/border.test.js walks there
  // from each one outwards, step by step, until a street is under the feet. What was reached once from a place that has a way out has one too
  const good = new Set(), shut = []; after(() => c.app.close()); for (const s of open) {
    const k0 = [Math.round(s.x / S), Math.round(s.z / S)], seen = new Set(), been = [], key = (a, b) => `${a},${b}`; let edge = [], out = false; for (let a = -6; a <= 6; a += 2) for (let b = -6; b <= 6; b += 2) { const x = (k0[0] + a) * S, z = (k0[1] + b) * S; if (!walled(g, x, z, standY(x, z))) { const n = key(k0[0] + a, k0[1] + b); edge.push([k0[0] + a, k0[1] + b]); seen.add(n); been.push(n); } }
    while (edge.length && !out && seen.size < 1200000) { const next = []; for (const [i, j] of edge) { if (good.has(key(i, j)) || onRoad(i * S, j * S)) { out = true; break; } for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = key(i + a, j + b); if (seen.has(n)) continue; seen.add(n); const x = (i + a) * S, z = (j + b) * S, y = standY(x, z); if (Math.abs(y - standY(i * S, j * S)) < 0.6 && !walled(g, x, z, y)) { next.push([i + a, j + b]); been.push(n); } } } edge = next; }
    if (out) for (const n of been) good.add(n); else shut.push(s.name); }
  assert.deepEqual(shut, []); for (const k of ['hotel', 'gov', 'store', 'bank', 'dealer', 'medical']) assert.ok(routeTo(SPAWN, PLACES[k].door).length > 1, k);
});
test('somebody impatient sends everything twice on the first day, and pays, earns and gets everything once', async () => {
  const c = await city({ strict: true }), k = await enter(c, 'hasty', 'Harry Hasty', false), g = c.game, p = () => g.players.get(k.id), go = (q) => put(c, k, q.x, q.z), q = c.db.q.bind(c.db), n = async (sql) => Number((await q(sql, [k.id]))[0].n), money = () => n('SELECT money + savings AS n FROM citizens WHERE id = $1');
  const twice = async (m) => { k.send(m); k.send(m); await settle(g); await new Promise((r) => setTimeout(r, 60)); await settle(g); }; assert.equal(await money(), 5000); assert.ok(p().in, 'a newcomer wakes up in the hotel'); g.leaveRoom(p());
  // breakfast: two clicks are two loaves, that is what a counter does. But never more than the money, and each is paid
  go(SHOPS[0].front); await twice({ t: 'buy', id: 0, item: 'bread', n: 1 }); const loaves = await n("SELECT coalesce(sum(qty), 0) AS n FROM items WHERE citizen_id = $1 AND item = 'bread'"), left = await money(); assert.equal(loaves, 2); assert.equal((5000 - left) % 2, 0);
  const had = await n('SELECT savings AS n FROM citizens WHERE id = $1'); go(PLACES.bank.counter); await twice({ t: 'loan', amount: 300 }); assert.equal(await money(), left + 300, 'one loan'); await twice({ t: 'save', amount: 100 }); assert.equal(await n('SELECT savings AS n FROM citizens WHERE id = $1'), had + 500);
  // a first shift: on duty twice, one call taken, paid once
  go(PLACES.courier.duty); await twice({ t: 'duty', dept: 'courier' }); assert.equal(p().dept, 'courier'); await until(() => [...g.calls.values()].some((x) => x.kind === 'parcel' && !x.taken), 'a parcel', 15000); const call = [...g.calls.values()].find((x) => x.kind === 'parcel' && !x.taken), before = await money(); await twice({ t: 'take', id: call.id }); assert.equal(p().task, call.id);
  for (let s = 0; s < 2; s++) { go(g.spot(call)); k.send({ t: 'hold', on: true }); k.send({ t: 'hold', on: true }); await until(() => p().hold, 'the work'); p().hold.at -= 9000; await until(() => call.step > s || call.over || !p().task, 'one step'); await settle(g); } await until(() => p().done.courier, 'the wage'); assert.equal(p().done.courier, 1); assert.ok((await money()) > before); assert.equal(await n("SELECT count(*) AS n FROM ledger WHERE citizen_id = $1 AND reason LIKE 'Parcel%'"), 1); await twice({ t: 'duty' });
  // a plot at auction, and a second page that takes over
  await g.setConf('lots', 1); await g.openLots(); const lot = [...g.lots.values()][0], cash = await money(); await twice({ t: 'bid', id: lot.id, amount: lot.start }); assert.equal(lot.bidder, k.id); assert.equal(await money(), cash - lot.bid); assert.ok(lot.bid >= lot.start);
  const again = new (await import('./helpers.js')).Client(c.base, k.cookie); await again.wait('calls'); assert.equal(await k.closed, 4001); assert.equal(g.players.size, 1); await settle(g); const b = await books(c.db), m = await mirror(g); assert.deepEqual([...b.out, ...m.out], []); await again.close(); await c.app.close();
});
