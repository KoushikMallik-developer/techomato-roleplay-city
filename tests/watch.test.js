// What cannot come from honest play is counted for the moderators, a flood ends the visit, and a fault in a page reaches the log.
import test from 'node:test';
import assert from 'node:assert/strict';
import { city, enter, put, until, bad } from './helpers.js';
import { settle } from './chaos.js';
test('odd messages are counted by the minute, read by the staff only, and never punish a few', async () => {
  const said = [], c = await city({ log: (...a) => said.push(a.join(' ')) }), o = await enter(c, 'own', 'Olga Owner'), a = await enter(c, 'odda', 'Odda One'), b = await enter(c, 'moda', 'Moda Two'), p = put(c, a, 0, 27), rows = () => c.db.q('SELECT citizen_id, kind, n, note FROM oddities ORDER BY kind'); const far = (n) => { for (let k = 0; k < n; k++) c.game.move(p, { x: p.x + 500, y: 0, z: p.z, h: 0, sp: 0 }); };
  far(20); await settle(c.game); assert.deepEqual(await rows(), [], 'a few mean nothing'); far(200); await until(async () => (await rows()).length, 'a line'); assert.deepEqual(await rows(), [{ citizen_id: a.id, kind: 'far', n: 1, note: null }]); p.odds.far.at -= 61000; far(200); await until(async () => (await rows())[0].n > 1, 'a second minute'); await settle(c.game); assert.equal((await rows())[0].n, 2, 'one more minute, not two hundred more');
  a.send({ t: 'oops', where: 'window wallet', text: 'x is not defined', at: 'at <b>wallet</b>' }); await until(() => said.some((l) => /page fault.*window wallet: x is not defined/.test(l))); for (let k = 0; k < 30; k++) a.send({ t: 'oops', where: 'w', text: `n${k}` }); await a.ask({ t: 'admOdd' }, bad); assert.equal(c.game.players.get(o.id).role, 'owner'); assert.ok(said.filter((l) => /page fault/.test(l)).length <= 6);
  await c.db.q("UPDATE citizens SET role = 'mod' WHERE id = $1", [b.id]); c.game.players.get(b.id).role = 'mod'; c.game.me(c.game.players.get(b.id)); await until(() => b.me.staff); const l = await b.ask({ t: 'admOdd' }, 'admOdd'); assert.deepEqual(l.list.map((x) => x.kind).sort(), ['far', 'page']); assert.ok(l.list.every((x) => x.name === 'Odda One' && x.text)); await c.app.close();
});
test('a flood no browser sends closes the connection, and steps have a limit of their own', async () => {
  const c = await city(), a = await enter(c, 'floo', 'Floo Der'), p = put(c, a, 0, 27); let n = 0; const t0 = Date.now(), mv = c.game.move; c.game.move = function (...x) { n++; return mv.apply(this, x); }; for (let k = 0; k < 500; k++) c.game.handle(p, { t: 'mv', x: p.x, y: 0, z: p.z, h: 0, sp: 0 }); assert.ok(n <= 152 + ((Date.now() - t0) / 1000) * 30, `${n}`); assert.ok(c.game.players.has(a.id)); for (let k = 0; k < 4000; k++) c.game.handle(p, { t: 'ledger' }); assert.equal(await a.closed, 4001); assert.ok(!c.game.players.has(a.id)); await c.app.close();
});
