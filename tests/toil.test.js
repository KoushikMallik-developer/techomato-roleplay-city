// Work pays people who do it: not programs that click, not two friends going round in circles, not citizens made to be emptied.
import test from 'node:test';
import assert from 'node:assert/strict';
import { city, enter } from './helpers.js';
import { PLACES } from '../shared/city.js';
import { DESK_PAY } from '../shared/jobs.js';
import * as bank from '../server/bank.js';

const bad = (m) => m.t === 'toast' && m.kind === 'bad';
test('paper after paper without reading earns no more than reading does', async () => {
  const c = await city(), a = await enter(c, 'clerk', 'Cleo Clerk'), g = c.game, p = g.players.get(a.id); const got = [], paid = [];
  for (let k = 0; k < 6; k++) paid.push((await g.pay(p, 'gov', DESK_PAY, 'Paper decided', 12)).net); assert.ok(paid[0] >= 35, `${paid}`); assert.ok(paid.slice(1).reduce((s, n) => s + n, 0) < 12, `${paid}`);
  g.paces.set(`${p.id} Paper decided`, Date.now() - 13000); got.push((await g.pay(p, 'gov', DESK_PAY, 'Paper decided', 12)).net); assert.ok(got[0] >= 35, 'at a careful pace it is all there'); assert.ok((await g.pay(p, 'gov', DESK_PAY, 'Something else')).net >= 35, 'other work is not touched'); await c.app.close();
});
test('hours of work without any pause are shown to the moderators, honest breaks are not', async () => {
  const c = await city(), a = await enter(c, 'robot', 'Rob Ott'), g = c.game, p = g.players.get(a.id), odd = []; g.odd = (q, k) => odd.push(k); let t = Date.now(); const min = 60000;
  for (let k = 0; k < 100; k++) g.toil(p, (t += 4 * min)); assert.deepEqual(odd, ['toil']); odd.length = 0; g.toils.clear(); for (let k = 0; k < 400; k++) g.toil(p, (t += k % 20 ? 4 * min : 12 * min)); assert.deepEqual(odd, []); await c.app.close();
});
test('the money a newcomer starts with stays with them, what they earn is theirs to give', async () => {
  const c = await city(); c.game.conf.gifts = 10; const a = await enter(c, 'fresh', 'Fred Fresh'), b = await enter(c, 'main', 'Max Main'), g = c.game, p = g.players.get(a.id); assert.match((await a.ask({ t: 'pay', to: b.id, amount: 10 }, bad)).text, /first day/);
  await g.pay(p, 'gov', 1000, 'Big job'); const extra = p.funds - 5000; assert.equal(p.savings, extra, 'wages go to the bank account'); assert.match((await a.ask({ t: 'pay', to: b.id, amount: extra + 1 }, bad)).text, /first day/); await a.ask({ t: 'pay', to: b.id, amount: extra }, (m) => m.t === 'me' && m.funds === 5000);
  const q = g.players.get(b.id); q.x = p.x + 1; q.z = p.z; await b.ask({ t: 'dealAsk', id: a.id }, 'deal'); await a.ask({ t: 'dealYes' }, (m) => m.t === 'deal' && m.live); const o = await a.ask({ t: 'dealOffer', offer: { money: 4000, items: {}, cars: [] } }, (m) => m.t === 'deal' && m.mine.money === 4000); await b.ask({ t: 'dealOk', v: o.v }, (m) => m.t === 'deal' && m.ok); assert.match((await a.ask({ t: 'dealOk', v: o.v }, bad)).text, /first day/); assert.equal((await c.db.q('SELECT money + savings AS money FROM citizens WHERE id = $1', [a.id]))[0].money * 1, 5000);
  // a loan does not get round it, and after a day and ten jobs everything is theirs
  await c.db.q('UPDATE citizens SET savings = savings + 1000, loan = 1050 WHERE id = $1', [a.id]); await assert.rejects(bank.send(c.db, a.id, b.id, 900, 10), /first day/); await c.db.q("UPDATE citizens SET created = now() - interval '2 days' WHERE id = $1", [a.id]); await assert.rejects(bank.send(c.db, a.id, b.id, 900, 10), /10 jobs/); await c.db.q('UPDATE service SET done = 10 WHERE citizen_id = $1', [a.id]); assert.ok((await bank.send(c.db, a.id, b.id, 900, 10)).fromMoney >= 0); await c.app.close();
});
test('a taxi ride that goes nowhere pays nearly nothing, and the same guest over and over pays less', async () => {
  const c = await city(), a = await enter(c, 'cabbie', 'Dev Driver'), b = await enter(c, 'guest', 'Gita Guest'), g = c.game, p = g.players.get(a.id), q = g.players.get(b.id); const ride = async (m, done, far) => { const k = { id: `x${Math.random()}`, kind: 'cabcall', dept: 'transport', fare: 20, far, to: 'there', takenAt: Date.now() }; g.calls.set(k.id, k); p.task = k.id; const was = p.funds; await g.endCab(k, p, q, m, done); return p.funds - was; };
  const real = await ride(0, true, 400), out = await ride(2, false, 400), l = []; for (let k = 0; k < 4; k++) l.push(await ride(0, true, 400)); assert.ok(real > 120, `${real}`); assert.ok(out < 20, `${out}`); assert.ok(l[3] < real * 0.6, `${real}, then ${l}`); await c.app.close();
});
test('the same pupil hears the same lesson once a day for pay', async () => {
  const c = await city(), a = await enter(c, 'teach', 'Tara Teach'), b = await enter(c, 'pupil', 'Pia Pupil'), g = c.game, p = g.players.get(a.id); const give = async () => { const ask = [0, 1, 2, 3, 4].map(() => ({ right: 'x', a: ['x'] })); g.lesson = { course: 'aid', by: a.id, ask, k: 4, state: 'told', pupils: new Map([[b.id, { id: b.id, name: 'Pia', said: ask.map(() => 'x'), good: 5 }]]) }; const was = p.funds; await g.endLesson(); return p.funds - was; };
  assert.ok((await give()) > 0); assert.equal(await give(), 0); g.taught.clear(); assert.ok((await give()) > 0); await c.app.close(); assert.ok(PLACES.school);
});
