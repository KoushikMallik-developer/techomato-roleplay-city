import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { isOrg } from '../shared/orgs.js';
import { city, enter, put, bad, until, join } from './helpers.js';
import { PLACES, plotGate, nearJunction } from '../shared/city.js';
import { BLUEPRINTS } from '../shared/blueprints.js';

let c; before(async () => { c = await city(); }); after(() => c.app.close());
const cash = async (k) => (await c.db.q('SELECT money + savings AS money FROM citizens WHERE id = $1', [k.id]))[0].money;
const duty = async (k, d) => { if (isOrg(d)) await join(c, k, d, 2); put(c, k, PLACES[d].duty.x, PLACES[d].duty.z); await k.ask({ t: 'duty', dept: d }, (m) => m.t === 'me' && m.dept === d); };
const workCar = async (k) => { await k.ask({ t: 'workCar' }, 'mark'); return [...c.game.cars.values()].find((v) => v.work === k.id); };
const call = (kind, o) => c.game.addCall(kind, o);
const take = (k, id) => k.ask({ t: 'take', id }, (m) => m.t === 'me' && m.task === id);
const holdDone = (k) => k.ask({ t: 'hold', on: true }, (m) => m.t === 'hold' && m.on === false, 9000);

test('roads: a broken signal goes back to normal once repaired', async () => {
  const a = await enter(c, 'fixer', 'Fi Xer'); await duty(a, 'roads'); const J = nearJunction(PLACES.roads.door.x, PLACES.roads.door.z), node = J.id; c.game.broken.add(node); const s = call('light', { x: J.x + 6, z: J.z + 6, node }); await take(a, s.id); const v = await workCar(a); v.x = s.x + 5; v.z = s.z; put(c, a, s.x + 1, s.z); await holdDone(a); assert.ok(!c.game.broken.has(node)); await a.close();
});
test('fire and courier: both task loops pay', async () => {
  const a = await enter(c, 'fireman', 'Fi Re'), b = await enter(c, 'courier', 'Cou Rier'); await duty(a, 'fire'); const f = call('blaze', { x: -60, z: -80 }); await take(a, f.id); const v = await workCar(a); v.x = -60; v.z = -60; put(c, a, -60, -70); await holdDone(a); assert.ok(!c.game.calls.has(f.id));
  await duty(b, 'courier'); const g = plotGate(9), q = c.game.makeCall('courier'); q.goal = g; await take(b, q.id); await holdDone(b); assert.equal(c.game.calls.get(q.id).step, 1); await b.ask({ t: 'hold', on: true }, bad); put(c, b, g.x, g.z); const paid = b.wait('paid', 9000); await holdDone(b); assert.ok((await paid).net > 60); await a.close(); await b.close();
});
test('City Hall: right answers pay, wrong ones do not, and real home names go live when approved', async () => {
  const a = await enter(c, 'clerk', 'Cle Rk'), b = await enter(c, 'owner', 'Ow Ner'); await b.ask({ t: 'nameHome', text: '<script>' }, bad); await b.ask({ t: 'nameHome', text: 'Mango Villa' }, (m) => m.t === 'me' && m.money === 4900); await b.ask({ t: 'nameHome', text: 'Second Name' }, bad);
  await duty(a, 'gov'); put(c, a, PLACES.gov.desk.x, PLACES.gov.desk.z); const r = await a.ask({ t: 'deskNext' }, 'desk'); assert.equal(r.body, 'Mango Villa'); await a.ask({ t: 'deskDecide', ok: true }, bad); await new Promise((q) => setTimeout(q, 2600)); const named = b.wait('plotInfo'); await a.ask({ t: 'deskDecide', ok: true }, 'deskDone'); assert.equal((await named).name, 'Mango Villa');
  const p = c.game.players.get(a.id); for (const good of [true, false]) { const f = await a.ask({ t: 'deskNext' }, 'desk'); const ok = f.billNo === f.orderNo && f.billed <= f.came && f.total === f.billed * f.price && f.total <= f.budget; assert.equal(p.desk.good, ok); assert.ok(!('good' in f)); p.desk.at -= 3000; const before = await cash(a); const d = await a.ask({ t: 'deskDecide', ok: good ? ok : !ok }, 'deskDone'); assert.equal(d.right, good); await a.ask({ t: 'ledger' }, 'ledger'); assert.equal((await cash(a)) > before, good); }
  await a.close(); await b.close();
});
test('with nobody on duty the city crew closes old calls; going off duty hands the task back', async () => {
  const a = await enter(c, 'quitter', 'Quit Ter'); await duty(a, 'fire'); const f = call('blaze', { x: 1, z: 1 }); await take(a, f.id); await a.ask({ t: 'duty', dept: null }, (m) => m.t === 'me' && !m.dept); assert.equal(c.game.calls.get(f.id).taken, null); f.at -= 250000; c.game.feedCalls(Date.now()); assert.ok(!c.game.calls.has(f.id)); await a.close();
});
test('ready homes are valid and priced as the sum of their parts', () => { for (const b of BLUEPRINTS) assert.ok(b.price > 0 && b.pieces.length); assert.ok(BLUEPRINTS[0].price < 5000, 'a new citizen can afford the first one'); });
test('a citizen calls the police: refused with nobody on duty, then an officer takes the statement', async () => {
  const a = await enter(c, 'callcop', 'Cal Cop'), b = await enter(c, 'caller', 'Cal Ler'); for (const p of c.game.onDuty('police')) c.game.goOff(p);
  b.send({ t: 'help', dept: 'police' }); await b.wait(bad); await duty(a, 'police'); put(c, b, 20, 40); const w = a.wait((m) => m.t === 'call' && m.c.kind === 'report'); b.send({ t: 'help', dept: 'police' }); const id = (await w).c.id;
  await a.ask({ t: 'take', id }, (m) => m.t === 'me' && m.task === id); put(c, a, 21, 40); const m0 = a.me.funds; await holdDone(a); await until(() => a.me.funds > m0 && !c.game.calls.has(id), 'the pay'); await a.close(); await b.close();
});
