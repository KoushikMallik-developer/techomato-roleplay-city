import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { city, enter, put, bad } from './helpers.js';
import { PLACES, plotGate, nodePos } from '../shared/city.js';
import { BLUEPRINTS } from '../shared/blueprints.js';

let c; before(async () => { c = await city(); }); after(() => c.app.close());
const cash = async (k) => (await c.db.q('SELECT money FROM citizens WHERE id = $1', [k.id]))[0].money;
const duty = async (k, d) => { put(c, k, PLACES[d].duty.x, PLACES[d].duty.z); await k.ask({ t: 'duty', dept: d }, (m) => m.t === 'me' && m.dept === d); };
const workCar = async (k) => { await k.ask({ t: 'workCar' }, 'mark'); return [...c.game.cars.values()].find((v) => v.work === k.id); };
const call = (kind, o) => c.game.addCall(kind, o);
const take = (k, id) => k.ask({ t: 'take', id }, (m) => m.t === 'me' && m.task === id);
const holdDone = (k) => k.ask({ t: 'hold', on: true }, (m) => m.t === 'hold' && m.on === false, 9000);

test('paramedic: treat, drive, hand over, get paid; nothing works from far away or off duty', async () => {
  const a = await enter(c, 'medic', 'Me Dic'), b = await enter(c, 'nobody', 'No Body'); const id = call('patient', { x: 100, z: 100, home: { x: 100, z: 100 }, look: 'citizen_m1' }).id;
  await a.ask({ t: 'duty', dept: 'medical' }, bad); await duty(a, 'medical'); await b.ask({ t: 'take', id }, bad); await take(a, id);
  await a.ask({ t: 'hold', on: true }, bad); put(c, a, 101, 100); await a.ask({ t: 'hold', on: true }, bad); // no ambulance here
  put(c, a, PLACES.medical.duty.x, PLACES.medical.duty.z); const v = await workCar(a); v.x = 110; v.z = 100; put(c, a, 101, 100);
  const started = a.wait((m) => m.t === 'hold' && m.on); a.send({ t: 'hold', on: true }); await started; put(c, a, 130, 100); await a.wait((m) => m.t === 'hold' && !m.on); assert.equal(c.game.calls.get(id).step, 0, 'walking off cancels it');
  put(c, a, 101, 100); await holdDone(a); assert.equal(c.game.calls.get(id).step, 1); assert.equal(await cash(a), 5000);
  put(c, a, PLACES.medical.drop.x, PLACES.medical.drop.z); const paid = a.wait('paid', 9000); await holdDone(a); const w = await paid;
  assert.ok(w.net > 150 && w.tax > 0); assert.equal(await cash(a), 5000 + w.net); assert.ok(!c.game.calls.has(id)); assert.equal(a.me.done.medical, 1);
  await a.close(); await b.close();
});
test('a hurt player: a real medic revives them, or the city ambulance takes them for a fee', async () => {
  const a = await enter(c, 'medic2', 'Me Dictwo'), b = await enter(c, 'victim', 'Vic Tim'); await duty(a, 'medical'); const p = put(c, b, 40, 40);
  const cl = a.wait((m) => m.t === 'call' && m.c.kind === 'downed'); c.game.hurt(p, 200); const id = (await cl).c.id; assert.ok(p.downed);
  await b.ask({ t: 'taxi', to: 'home' }, bad); await b.ask({ t: 'taxiHospital' }, bad); await take(a, id); put(c, a, 41, 40); await holdDone(a); assert.equal(p.downed, 0); assert.equal(p.hp >= 60, true);
  await a.close(); c.game.hurt(p, 200); p.downed = Date.now() - 11000; await b.ask({ t: 'taxiHospital' }, 'fix'); assert.equal(await cash(b), 4850); assert.equal(p.downed, 0); await b.close();
});
test('police: arrest, reckless driver, and fines only for recorded offences', async () => {
  const a = await enter(c, 'cop', 'Co Pper'), b = await enter(c, 'speeder', 'Spee Der'); await duty(a, 'police');
  const t = call('thief', { x: 60, z: 41.5, home: { x: 60, z: 41.5 }, look: 'citizen_m2' }); await take(a, t.id); put(c, a, 80, 41.5); await new Promise((r) => setTimeout(r, 600)); assert.ok(Math.hypot(t.x - 60, t.z - 41.5) > 1.5, 'the thief runs');
  put(c, a, t.x + 1, t.z); await holdDone(a); assert.equal(c.game.calls.get(t.id).step, 1); put(c, a, PLACES.police.drop.x, PLACES.police.drop.z); await holdDone(a); assert.ok(!c.game.calls.has(t.id));
  const car = c.game.traffic.cars.find((q) => !q.flag); car.flag = 1; const r = call('reckless', { x: car.x, z: car.z, target: car.id, progress: 0 }); await take(a, r.id); put(c, a, PLACES.police.duty.x, PLACES.police.duty.z); const v = await workCar(a); put(c, a, v.x, v.z + 1); await a.ask({ t: 'enter', v: v.id }, 'in'); a.send({ t: 'siren', on: true });
  const tail = setInterval(() => { v.x = car.x + 8; v.z = car.z; put(c, a, v.x, v.z); }, 50); await a.wait((m) => m.t === 'call' && m.c.id === r.id && m.c.step === 1, 8000).finally(() => clearInterval(tail)); await a.ask({ t: "exit" }, "out"); while (car.v > 0) await new Promise((r) => setTimeout(r, 50)); put(c, a, car.x + 2, car.z); await holdDone(a); assert.ok(!c.game.calls.has(r.id)); assert.equal(car.flag, 0);
  const p = put(c, b, 10, 45); put(c, a, 12, 45); await a.ask({ t: 'fine', id: b.id }, bad); c.game.offence(p, 'Speeding', 120); await b.ask({ t: 'fine', id: a.id }, bad); await b.ask({ t: 'chat', text: 'x' }, 'chat'); const m = b.wait((q) => q.t === 'me' && q.money === 4880); a.send({ t: 'fine', id: b.id }); await m; await a.ask({ t: 'fine', id: b.id }, bad); assert.equal(await cash(b), 4880);
  await a.close(); await b.close();
});
