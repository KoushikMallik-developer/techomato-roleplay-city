import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { isOrg } from '../shared/orgs.js';
import { city, enter, put, bad, join, teamCar } from './helpers.js';
import { PLACES, plotGate } from '../shared/city.js';
import { BLUEPRINTS } from '../shared/blueprints.js';

let c; before(async () => { c = await city(); }); after(() => c.app.close());
const cash = async (k) => (await c.db.q('SELECT money + savings AS money FROM citizens WHERE id = $1', [k.id]))[0].money;
const duty = async (k, d) => { if (isOrg(d)) await join(c, k, d, 2); put(c, k, PLACES[d].duty.x, PLACES[d].duty.z); await k.ask({ t: 'duty', dept: d }, (m) => m.t === 'me' && m.dept === d); };
const workCar = async (k) => { await k.ask({ t: 'workCar' }, 'mark'); return [...c.game.cars.values()].find((v) => v.work === k.id); };
const call = (kind, o) => c.game.addCall(kind, o);
const take = (k, id) => k.ask({ t: 'take', id }, (m) => m.t === 'me' && m.task === id);
const holdDone = (k) => k.ask({ t: 'hold', on: true }, (m) => m.t === 'hold' && m.on === false, 9000);

test('medical: refill a first-aid box, get paid; nothing works from far away or off duty', async () => {
  const a = await enter(c, 'medic', 'Me Dic'), b = await enter(c, 'nobody', 'No Body'), box = c.game.makeCall('medical', 'street'), id = box.id, stock = c.game.medicine; assert.equal(box.kind, 'aidbox'); assert.equal(c.game.makeCall('medical', 'ward'), null, 'nobody is made up for the ward');
  await a.ask({ t: 'duty', dept: 'medical' }, bad); await duty(a, 'medical'); await b.ask({ t: 'take', id }, bad); await take(a, id); await a.ask({ t: 'hold', on: true }, bad); put(c, a, box.x + 1, box.z);
  const started = a.wait((m) => m.t === 'hold' && m.on); a.send({ t: 'hold', on: true }); await started; put(c, a, box.x + 30, box.z); await a.wait((m) => m.t === 'hold' && !m.on); assert.ok(c.game.calls.has(id), 'walking off cancels it'); assert.equal(await cash(a), 5000);
  put(c, a, box.x + 1, box.z); const paid = a.wait('paid', 9000); await holdDone(a); const w = await paid; assert.ok(w.net > 100 && w.tax > 0); assert.equal(await cash(a), 5000 + w.net); assert.ok(!c.game.calls.has(id)); assert.equal(a.me.done.medical, 1); assert.equal(c.game.medicine, stock - 1);
  await a.close(); await b.close();
});
test('a hurt player: a real medic revives them, or they wake up in hospital for a fee', async () => {
  const a = await enter(c, 'medic2', 'Me Dictwo'), b = await enter(c, 'victim', 'Vic Tim'); await duty(a, 'medical'); const p = put(c, b, 40, 40);
  const cl = a.wait((m) => m.t === 'call' && m.c.kind === 'downed'); c.game.hurt(p, 200); b.send({ t: 'callMedic' }); const id = (await cl).c.id; assert.ok(p.downed);
  await b.ask({ t: 'taxi', to: 'home' }, bad); await take(a, id); put(c, a, 41, 40); await holdDone(a); assert.equal(p.downed, 0); assert.equal(Math.round(p.hp), 30); assert.ok(p.weak > Date.now());
  await a.close(); c.game.hurt(p, 200); const woke = b.wait('notice'); p.downLeft = 0.2; assert.match((await woke).title, /woke up/); assert.equal(await cash(b), 4850); assert.equal(p.downed, 0); assert.equal(p.hp, 100); await b.close();
});
test('police: a patrol round, and fines only for recorded offences', async () => {
  const a = await enter(c, 'cop', 'Co Pper'), b = await enter(c, 'speeder', 'Spee Der'); await duty(a, 'police'); const r = c.game.makeCall('police'); assert.equal(r.kind, 'patrol'); assert.ok(r.legs.length > 1); await take(a, r.id);
  put(c, a, r.legs[0].x, r.legs[0].z); assert.match((await a.ask({ t: 'hold', on: true }, bad)).text, /closer/); put(c, a, PLACES.police.duty.x, PLACES.police.duty.z); assert.match((await a.ask({ t: 'workCar' }, bad)).text, /stand at the headquarters/); const v = teamCar(c, 'police');
  for (let k = 0; k < r.legs.length; k++) { const l = r.legs[k]; assert.equal(r.leg, k); v.x = l.x + 5; v.z = l.z; put(c, a, l.x, l.z); await holdDone(a); await new Promise((z) => setTimeout(z, 60)); } assert.ok(!c.game.calls.has(r.id)); assert.equal(a.me.done.police, 1);
  const p = put(c, b, 10, 45); put(c, a, 12, 45); await a.ask({ t: 'fine', id: b.id }, bad); c.game.offence(p, 'Speeding', 120); await b.ask({ t: 'fine', id: a.id }, bad); await b.ask({ t: 'chat', text: 'x' }, 'chat'); const m = b.wait((q) => q.t === 'me' && q.money === 4880); a.send({ t: 'fine', id: b.id }); await m; await a.ask({ t: 'fine', id: b.id }, bad); assert.equal(await cash(b), 4880);
  await a.close(); await b.close();
});
