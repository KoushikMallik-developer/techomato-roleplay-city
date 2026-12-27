// Receptions and the general store
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { PLACES } from '../shared/city.js';
import { DEPTS } from '../shared/jobs.js';
import { BAG, CARRY, GOODS, STORE, STORE_CONF } from '../shared/goods.js';
import { RECEPTIONS, RING, atReception } from '../shared/reception.js';
import { walled } from '../server/systems/steps.js';
import { books, mirror } from './books.js';
import { bad, city, enter, put, until } from './helpers.js';

const c = await city({ strict: true }), g = c.game, G = (k) => g.players.get(k.id), at = (k, q) => Object.assign(put(c, k, q.x, q.z), { y: q.y }), fine = async () => { assert.deepEqual((await books(c.db)).out, []); assert.deepEqual((await mirror(g)).out, []); }; after(() => c.app.close());
const me = (f) => (m) => m.t === 'me' && f(m), good = (r) => (m) => m.t === 'toast' && r.test(m.text);

test('every office has one receptionist with something to say, and a visitor can reach the desk', () => {
  for (const k of [...Object.keys(DEPTS), 'dealer', 'bank', 'sports', 'hotel', 'agency', 'fbi']) { const r = RECEPTIONS[k]; assert.ok(r, k); assert.ok(r.name && r.look && r.about && r.hello.length > 2, k); assert.ok(atReception(k, r.to), k); assert.ok(!walled({ x: r.to.x, z: r.to.z, y: r.to.y }, { x: r.to.x + 0.01, z: r.to.z, y: r.to.y }), k); }
  const names = Object.values(RECEPTIONS).map((r) => r.name); assert.equal(new Set(names).size, names.length); assert.equal(g.players.size, 0, 'none of them is a citizen');
});
test('a visitor hears who is on duty, calls them once, and only from the desk', async () => {
  const a = await enter(c, 'vis', 'Vis Itor'), b = await enter(c, 'cop', 'Cop Per'), R = RECEPTIONS.police; assert.match((await a.ask({ t: 'recAsk', id: 'police' }, bad)).text, /Go to the reception/); for (const id of ['nobody', '__proto__', 'constructor', null, 5, {}]) await a.ask({ t: 'recAsk', id }, bad); at(a, R.to); let m = await a.ask({ t: 'recAsk', id: 'police' }, 'reception'); assert.deepEqual(m.duty, []); assert.match((await a.ask({ t: 'recCall', id: 'police' }, bad)).text, /Nobody/);
  at(b, PLACES.police.duty); await b.ask({ t: 'duty', dept: 'police' }, me((x) => x.dept === 'police')); m = await a.ask({ t: 'recAsk', id: 'police' }, 'reception'); assert.equal(m.duty[0].name, 'Cop Per'); assert.deepEqual(Object.keys(m.duty[0]).sort(), ['id', 'look', 'name', 'rank']); const heard = b.wait(good(/Vis Itor .* reception/)), mark = b.wait('mark'); await a.ask({ t: 'recCall', id: 'police' }, good(/got your call/)); await heard; assert.equal((await mark).x, R.to.x); assert.match((await a.ask({ t: 'recCall', id: 'police' }, bad)).text, /heard you/); assert.match((await b.ask({ t: 'recCall', id: 'police' }, bad)).text, /yourself|Go to/);
  at(a, RECEPTIONS.bank.to); G(a).rungAt = 0; assert.match((await a.ask({ t: 'recCall', id: 'bank' }, bad)).text, /Nobody can be called/); await a.close(); await b.close();
});
test('a message reaches the leader also when they are away, and the team, and nobody can flood them', async () => {
  const a = await enter(c, 'wri', 'Wri Ter'), l = await enter(c, 'led', 'Lea Der'); await c.db.q("INSERT INTO service (citizen_id, dept, done) VALUES ($1, 'fire', 400)", [l.id]); await g.setLead('fire', l.id, 'test'); await l.close(); await until(() => !g.players.has(l.id)); at(a, RECEPTIONS.fire.to); assert.equal((await a.ask({ t: 'recAsk', id: 'fire' }, 'reception')).lead, 'Lea Der'); await a.ask({ t: 'recNote', id: 'fire', body: 'short' }, bad); await a.ask({ t: 'recNote', id: 'fire', body: { x: 1 } }, bad);
  for (let k = 0; k < RING.notes; k++) await a.ask({ t: 'recNote', id: 'fire', body: `The hydrant leaks, number ${k}` }, good(/Lea Der/)); assert.match((await a.ask({ t: 'recNote', id: 'fire', body: 'And another one here' }, bad)).text, /messages a day/); const n = await c.db.q('SELECT title, body FROM notices WHERE citizen_id = $1', [l.id]); assert.equal(n.filter((x) => /hydrant/.test(x.body)).length, 3); const [r] = await c.db.q("SELECT count(*)::int AS n FROM teamreports WHERE org = 'fire'"); assert.equal(r.n, 3); await a.close();
});
test('the general store: a whole basket at once, the price that was shown, and nothing that is not on the shelf', async () => {
  const a = await enter(c, 'buy', 'Buy Er'), p = G(a); assert.match((await a.ask({ t: 'store' }, bad)).text, /general store/); at(a, PLACES.store.till); const s = await a.ask({ t: 'store' }, 'store'), price = Object.fromEntries(s.goods); assert.equal(s.goods.length, Object.values(STORE).flat().length); for (const [k, x] of s.goods) assert.ok(x > GOODS[k].price * 0.99 && x >= g.cityPrice(k), k);
  const list = { samosa: 2, chai: 1, bandage: 1 }, total = 2 * price.samosa + price.chai + price.bandage; for (const [l, t] of [[{ medikit: 1 }, 1], [{ paint: 1 }, 1], [{ samosa: -1 }, -price.samosa], [{ samosa: 1.5 }, 1], [{ samosa: 0 }, 0], [{ __proto__x: 1 }, 1], [{ constructor: 1 }, 1], [[], 0], [null, 0], ['samosa', 1], [{}, 0], [list, total - 1], [list, 0], [list, undefined], [{ samosa: 21 }, 21 * price.samosa]]) assert.ok((await a.ask({ t: 'storeBuy', list: l, total: t }, bad)).text, JSON.stringify(l)); assert.equal(p.funds, 5000);
  const d = await a.ask({ t: 'storeBuy', list, total }, 'storeDone'); assert.deepEqual([d.n, d.sum], [4, total]); assert.equal(p.funds, 5000 - total); assert.deepEqual({ ...p.bag }, { samosa: 2, chai: 1, bandage: 1 }); await fine();
  // too much to carry, too dear, and the same basket sent ten times in one moment
  await a.ask({ t: 'storeBuy', list: { water: 20 }, total: 20 * price.water }, 'storeDone'); assert.match((await a.ask({ t: 'storeBuy', list: { chai: 1 }, total: price.chai }, bad)).text, /carry/); assert.equal(Object.values(p.bag).reduce((x, y) => x + y, 0), CARRY); assert.ok(BAG > 0); await fine();
  await c.db.q('DELETE FROM items WHERE citizen_id = $1', [a.id]); await g.reloadBag(p); for (let k = 0; k < 10; k++) a.send({ t: 'storeBuy', list: { biscuits: 5 }, total: 5 * price.biscuits }); await until(() => p.bag.biscuits === 20); await new Promise((r) => setTimeout(r, 150)); assert.equal(p.bag.biscuits, 20, 'only what one can carry'); await fine(); await a.close();
});
test('staff set the prices of the store and take things off the shelf, others cannot', async () => {
  const o = await enter(c, 'own', 'Own Er'), a = await enter(c, 'cus', 'Cus Tomer'); await c.db.q("UPDATE citizens SET role = 'chief' WHERE id = $1", [o.id]); G(o).role = 'chief'; at(a, PLACES.store.till); const before = Object.fromEntries((await a.ask({ t: 'store' }, 'store')).goods); assert.ok((await a.ask({ t: 'admCity', what: 'store', n: 200 }, bad)).text); for (const n of [STORE_CONF.store[0] - 1, 301, 1.5, null, '150']) await o.ask({ t: 'admCity', what: 'store', n }, bad); await o.ask({ t: 'admCity', what: 'store', n: 200 }, 'admHome'); assert.match((await a.ask({ t: 'storeBuy', list: { chai: 1 }, total: before.chai }, bad)).text, /just changed/); const h = await o.ask({ t: 'admCity', what: 'storeOff', item: 'chai', on: false }, 'admHome'); assert.deepEqual(h.conf.storeOff, ['chai']); assert.ok(!(await a.ask({ t: 'store' }, 'store')).goods.some(([k]) => k === 'chai')); await a.ask({ t: 'storeBuy', list: { chai: 1 }, total: 16 }, bad); await o.ask({ t: 'admCity', what: 'storeOff', item: 'medikit', on: true }, bad); await o.ask({ t: 'admCity', what: 'storeOff', item: 'chai', on: true }, 'admHome'); assert.ok((await a.ask({ t: 'store' }, 'store')).goods.some(([k]) => k === 'chai')); await o.close(); await a.close();
});
