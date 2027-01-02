// What a page is told: only what the person at it may know.
import test from 'node:test';
import assert from 'node:assert/strict';
import { city, enter, put, until, atPlot, caught, join } from './helpers.js';
import { PLACES, plotInfo } from '../shared/city.js';
const all = (k) => { const l = []; k.ws.on('message', (d) => l.push(JSON.parse(d))); return l; };
test('who needs help and where is told to the service and to that person, a fire to everyone', async () => {
  const c = await city(), a = await enter(c, 'needy', 'Nina Need'), cop = await enter(c, 'copy', 'Cora Cop'), x = await enter(c, 'nosy', 'Nils Nosy'), [la, lc, lx] = [a, cop, x].map(all); await join(c, cop, 'police'); put(c, cop, PLACES.police.duty.x, PLACES.police.duty.z); const list = cop.wait('calls'); await cop.ask({ t: 'duty', dept: 'police' }, (m) => m.t === 'me' && m.dept === 'police'); await list;
  const mine = [], seen = (l) => l.filter((m) => m.t === 'call' && mine.includes(m.c.id)).map((m) => m.c.kind), call = c.game.addCall('report', { x: 5, z: 5, who: a.id, hidden: true, note: 'Nina asks for an officer' }); const fire = c.game.addCall('blaze', { x: 60, z: 5, note: 'Smoke' }); mine.push(call.id, fire.id); await caught(a, cop, x); // the city may start a fire of its own meanwhile
  assert.deepEqual([la, lc, lx].map(seen), [['report', 'blaze'], ['report', 'blaze'], ['blaze']]); assert.ok(!JSON.stringify(lx).includes('Nina asks'));
  const again = cop.wait('calls'); cop.send({ t: 'duty' }); assert.deepEqual((await again).list.filter((k) => mine.includes(k.id)).map((k) => k.kind), ['blaze'], 'off duty the list is empty of people'); assert.ok(call); await c.app.close();
});
test('what stands in a home is told to those who are near it, and changes only to those who have seen it', async () => {
  const c = await city(), a = await enter(c, 'homey', 'Hema Home'), n = await enter(c, 'near', 'Nora Near'), f = await enter(c, 'farr', 'Fay Faraway'), pa = atPlot(c, a), i = plotInfo(pa.plot); put(c, n, i.x + 20, i.z); const pf = c.game.players.get(f.id); Object.assign(pf, { x: i.x + 3000, z: i.z }); const [ln, lf] = [n, f].map(all);
  await n.ask({ t: 'plots', ids: [pa.plot] }, 'plot'); f.send({ t: 'plots', ids: [pa.plot] }); await caught(n, f); assert.ok(!lf.some((m) => m.t === 'plot')); await a.ask({ t: 'blueprint', id: 'cottage' }, 'pieces'); await caught(n, f); assert.ok(ln.some((m) => m.t === 'pieces')); assert.ok(!lf.some((m) => m.t === 'pieces')); await c.app.close();
});
test('nobody hears of the money, the bag, the offences or the messages of others', async () => {
  const c = await city(), a = await enter(c, 'rich', 'Rita Rich'), x = await enter(c, 'spy', 'Spy Sam'), lx = all(x), p = c.game.players.get(a.id); await c.game.pay(p, 'fire', 100, 'A fire'); await a.ask({ t: 'pay', to: x.id, amount: 13 }, 'me'); p.wanted.push({ what: 'Speeding', fine: 77, jail: 0, at: Date.now() }); c.game.me(p); c.game.all({ t: 'who', who: c.game.card(p) }); await a.ask({ t: 'save', amount: 5 }, (m) => m.t === 'toast' || m.t === 'me'); await caught(a, x);
  for (const m of lx) { if (m.t === 'me' || m.t === 'toast' || m.t === 'paid' || m.t === 'ledger') continue; const s = JSON.stringify(m); for (const w of ['money', 'savings', 'wanted":[', 'Speeding', 'username', 'email', '"pass', 'bag"']) assert.ok(!s.includes(w) || m.t === 'hello', `${w} in ${s.slice(0, 200)}`); } const card = Object.keys(c.game.card(p)); assert.deepEqual(card.filter((k) => ['money', 'savings', 'x', 'z', 'email', 'username', 'bag', 'jail', 'loan'].includes(k)), []); await c.app.close();
});
test('asking for homes that do not exist costs the city nothing', async () => {
  const c = await city(), a = await enter(c, 'junk', 'Junk Asker'), t = Date.now(), n = c.game.plots.size; for (const ids of [[1e9], [2 ** 31], [9e15, 1e308], [-1, -5, 1.5, NaN, null, '1', {}, [3]], 'x', { length: 5 }]) await c.game.act(c.game.players.get(a.id), { t: 'plots', ids }); assert.ok(Date.now() - t < 500); assert.equal(c.game.plots.size, n); await c.app.close();
});
