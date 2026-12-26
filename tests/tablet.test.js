// The tablet of the services: who may open what, files that are written down, case files, reports, number plates.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { city, enter, put, until } from './helpers.js';
import { PLACES } from '../shared/city.js';
import { appsOf, mayApp, plateOf, carOfPlate, APPS } from '../shared/tablet.js';
const c = await city(); after(() => c.app.close()); const G = (k) => c.game.players.get(k.id), bad = (m) => m.t === 'toast' && m.kind === 'bad', on = async (k, d, rank = 0) => { put(c, k, PLACES[d].duty.x, PLACES[d].duty.z); await k.ask({ t: 'duty', dept: d }, (m) => m.t === 'me' && m.dept === d); if (rank) { await c.game.setRank(k.id, d, rank); } }, tab = (k, m, app = m.app) => k.ask(m, (x) => x.t === 'tab' && x.app === app).then((x) => x.data);
test('number plates read back to the same car, and nonsense to none', () => { for (const id of [1, 42, 9999, 10000, 123456, 5289471]) assert.equal(carOfPlate(plateOf(id)), id); assert.equal(plateOf(1), 'TC 01 AA 0001'); assert.equal(carOfPlate('tc01aa0001'), 1); for (const s of ['', null, 'TC 00 AA 0001', 'TC 01 AI 0001', 'TC 01 AA 0000', 'XX 01 AA 0001', {}]) assert.equal(carOfPlate(s), null); });
test('each service and rank gets its own apps', () => {
  assert.ok(!mayApp('cases', 'police', 0, false)); assert.ok(mayApp('cases', 'police', 1, false)); assert.ok(!mayApp('people', 'medical', 4, true)); assert.ok(!mayApp('lookups', 'police', 4, false)); assert.ok(mayApp('lookups', 'police', 4, true)); assert.ok(!mayApp('constructor', 'police', 4, true)); assert.ok(!mayApp('calls', null, 4, true));
  for (const d of ['medical', 'police', 'fire', 'gov', 'roads', 'utility', 'transport', 'school', 'courier']) for (const k of ['calls', 'team', 'radio', 'reports', 'org']) assert.ok(appsOf(d, 0, false).includes(k), `${d} ${k}`); assert.ok(Object.values(APPS).every((a) => a.name && a.icon));
});
test('off duty the tablet stays dark, and files show only what the rank may see', async () => {
  const a = await enter(c, 'cadet', 'Cadet One'), b = await enter(c, 'someone', 'Some O\'Neil'); await a.ask({ t: 'tab', app: 'team' }, bad); await a.ask({ t: 'tabFind', q: 'Some' }, bad); await on(a, 'police'); await c.game.record(b.id, 'Speeding', 'fined', a.id);
  const l = await tab(a, { t: 'tabFind', q: 'some o' }, 'found'); assert.deepEqual(l.list.map((q) => q.id), [b.id]); await new Promise((r) => setTimeout(r, 450)); const none = await tab(a, { t: 'tabFind', q: '%%' }, 'found'); assert.equal(none.list.length, 0, 'signs of the search itself are only text');
  const f = await tab(a, { t: 'tabFile', id: b.id }, 'file'); assert.equal(f.list, undefined); assert.equal(f.homes, undefined); assert.match(f.licence, /No driving licence/); for (const k of ['money', 'email', 'pass', 'hp', 'username']) assert.ok(!(k in f), k); assert.ok(!JSON.stringify(f).includes('5000'));
  await a.ask({ t: 'tab', app: 'cases' }, bad); await a.ask({ t: 'tab', app: 'lookups' }, bad); await a.ask({ t: 'tab', app: 'patients' }, bad); await a.ask({ t: 'tab', app: '__proto__' }, bad); await a.ask({ t: 'tabFile', id: 'x' }, bad); await a.ask({ t: 'tabFile', id: 999999 }, bad);
  await c.game.setRank(a.id, 'police', 2); const f2 = await tab(a, { t: 'tabFile', id: b.id }, 'file'); assert.equal(f2.list.length, 1); assert.equal(f2.homes.length, 1);
  await c.game.setLead('police', a.id, 'test'); const log = await tab(a, { t: 'tab', app: 'lookups' }); assert.equal(log.list.length, 2, 'every file that was opened is in the log'); assert.equal(log.list[0].aboutId, b.id);
  for (let i = 0; i < 18; i++) await tab(a, { t: 'tabFile', id: b.id }, 'file'); assert.match((await a.ask({ t: 'tabFile', id: b.id }, bad)).text, /lot of files/); await c.game.setLead('police', null, 'test'); await a.close(); await b.close();
});
test('an officer writes someone up nearby, a sergeant strikes it out, a robbery stays', async () => {
  const a = await enter(c, 'sarge', 'Sar Gent'), b = await enter(c, 'driver', 'Dri Ver'); await on(a, 'police'); put(c, b, G(a).x + 3, G(a).z); await a.ask({ t: 'tabCharge', id: b.id, k: 'noise' }, bad); await c.game.setRank(a.id, 'police', 1);
  const f = await tab(a, { t: 'tabCharge', id: b.id, k: 'noise' }, 'file'); assert.equal(f.wanted[0].what, 'Disturbed the peace'); await a.ask({ t: 'tabCharge', id: b.id, k: 'parking' }, bad); await a.ask({ t: 'tabStrike', id: b.id, at: f.wanted[0].at }, bad); await c.game.setRank(a.id, 'police', 2);
  c.game.offence(G(b), 'Robbed a shop', 0, 240); const w = await tab(a, { t: 'tab', app: 'wanted' }); assert.equal(w.list.find((q) => q.id === b.id).wanted.length, 2); await tab(a, { t: 'tabStrike', id: b.id, at: f.wanted[0].at }, 'file'); await a.ask({ t: 'tabStrike', id: b.id, at: G(b).wanted[0].at }, bad); assert.equal(G(b).wanted.length, 1);
  c.game.charged.clear(); put(c, b, G(a).x + 60, G(a).z); await a.ask({ t: 'tabCharge', id: b.id, k: 'noise' }, bad); await a.ask({ t: 'tabCharge', id: b.id, k: 'toString' }, bad); await a.close(); await b.close();
});
test('case files belong to one service: notes, people, closing', async () => {
  const a = await enter(c, 'dete', 'Det Ective'), m = await enter(c, 'nurse', 'Nur Se'), b = await enter(c, 'susp', 'Sus Pect'); await on(a, 'police', 1); await on(m, 'medical', 4); let k = await tab(a, { t: 'caseNew', title: 'Till at Market Row' }, 'case'); await tab(a, { t: 'caseNote', id: k.id, body: 'Two witnesses.\nRed jacket.' }, 'case'); k = await tab(a, { t: 'casePerson', id: k.id, who: b.id, on: true }, 'case'); assert.equal(k.notes[0].body, 'Two witnesses.\nRed jacket.'); assert.equal(k.people[0].id, b.id);
  await m.ask({ t: 'tabCase', id: k.id }, bad); await m.ask({ t: 'caseNote', id: k.id, body: 'hello' }, bad); await a.ask({ t: 'caseClose', id: k.id, result: 'Nothing found' }, bad); await c.game.setRank(a.id, 'police', 2); k = await tab(a, { t: 'caseClose', id: k.id, result: 'Nothing found' }, 'case'); assert.equal(k.state, 'closed'); await a.ask({ t: 'caseNote', id: k.id, body: 'more' }, bad); assert.equal((await tab(a, { t: 'tabFile', id: b.id }, 'file')).cases.length, 1);
  await tab(m, { t: 'tabReport', body: 'Quiet morning at the ward.' }, 'reports'); assert.equal((await tab(m, { t: 'tab', app: 'reports' })).list.length, 1); assert.equal((await tab(a, { t: 'tab', app: 'reports' })).list.length, 0, 'the police do not read the hospital\'s reports');
  await c.game.treated(b.id, m.id, 'Broken arm: cast'); assert.equal((await tab(m, { t: 'tabFile', id: b.id }, 'file')).list[0].by, 'Nur Se'); for (const k2 of [a, m, b]) await k2.close();
});
test('plates lead to owners, colleagues are on the map, and a call for help reaches them', async () => {
  const a = await enter(c, 'traffic', 'Traf Fic'), b = await enter(c, 'mate', 'Ma Te'), o = await enter(c, 'owner', 'Ow Ner'); put(c, o, PLACES.dealer.duty.x, PLACES.dealer.duty.z); await o.ask({ t: 'buyCar', type: 'hatch', color: 2 }, (m) => m.t === 'me' && m.cars.length); await on(a, 'police'); await on(b, 'police');
  const car = await tab(a, { t: 'tabCar', plate: plateOf(o.me.cars[0].id) }, 'car'); assert.equal(car.owner.id, o.id); await a.ask({ t: 'tabCar', plate: 'hello' }, bad); const l = await tab(a, { t: 'tab', app: 'team' }); assert.ok(l.list.some((q) => q.id === b.id && Number.isFinite(q.x)));
  const w = b.wait((m) => m.t === 'mark' && /needs help/.test(m.text)); a.send({ t: 'tabHelp' }); await w; await a.ask({ t: 'tabHelp' }, bad); await a.ask({ t: 'tabHold', on: true }, (m) => m.t === 'held' && m.id === a.id && m.h === 'tablet'); await a.ask({ t: 'duty', dept: null }, (m) => m.t === 'held' && m.h === null); await until(() => !G(a).held); for (const k of [a, b, o]) await k.close();
});
test('finished jobs are listed for the team', async () => {
  const a = await enter(c, 'fixer', 'Fi Xer'); await on(a, 'roads'); const p = G(a), k = c.game.makeCall('roads'); await a.ask({ t: 'take', id: k.id }, (m) => m.t === 'me' && m.task === k.id); await c.game.finish(p, c.game.calls.get(k.id)); assert.equal((await tab(a, { t: 'tab', app: 'reports' })).jobs.length, 1); await a.close();
});
