// Coming back, coming twice, a city that restarts in the middle of everything, and balances that are always right.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { city, Client, enter, put, until, bad } from './helpers.js';
import { chaos, settle } from './chaos.js';
import { books, mirror } from './books.js';
import { sound } from '../server/game.js';
import { buyCar, change } from '../server/bank.js';
import { PLACES } from '../shared/city.js';
import { FLAT0 } from '../shared/homes.js';

const again = async (c, k) => { const n = new Client(c.base, k.cookie); await n.wait('calls'); n.id = k.id; n.cookie = k.cookie; return n; };
test('a second window takes over exactly where the first one is, and nothing is forgiven', async () => {
  const c = await city(), G = (k) => c.game.players.get(k.id); let a = await enter(c, 'ann', 'Ann Again');
  const p = put(c, a, 33, 44); p.hp = 41; p.food = 12; p.helpAt = p.robAt = 777; p.loot = { amount: 200, at: Date.now() }; p.wanted = [{ what: 'Robbed a shop', fine: 0, jail: 240, at: Date.now() }];
  a = await again(c, a); assert.notEqual(G(a), p); assert.deepEqual([Math.round(G(a).x), Math.round(G(a).z), G(a).hp, Math.round(G(a).food)], [33, 44, 41, 12]); assert.equal(G(a).wanted.length, 1); assert.equal(G(a).robAt, 777); assert.equal(G(a).helpAt, 777); assert.equal(G(a).loot.amount, 200);
  c.game.lockUp(G(a), 170); a = await again(c, a); assert.ok(G(a).jail > 160, 'still in the cell'); assert.ok(G(a).pen); c.game.setFree(G(a), 'x');
  c.game.lockUp(G(a), 500); a = await again(c, a); assert.ok(G(a).jail > 490, 'still in the prison'); assert.equal(G(a).term.place, 'prison'); assert.ok(Math.hypot(G(a).x - PLACES.prison.yard.x, G(a).z - PLACES.prison.yard.z) < 120, 'behind its wall');
  c.game.setFree(G(a), 'x'); c.game.knockOut(G(a), 'test'); G(a).downLeft = 99; a = await again(c, a); assert.ok(G(a).downed && G(a).downLeft > 90, 'still knocked out');
  // three windows in the same moment: one citizen is left, and it is the newest connection
  const l = [0, 1, 2].map(() => new Client(c.base, a.cookie)); await until(() => c.game.players.get(a.id)?.ws.readyState === 1 && !c.game.joining.size && l.filter((k) => k.ws.readyState === 1).length === 1, 'one window'); assert.equal(c.game.players.size, 1); await c.app.close();
});
test('whoever comes back at once finds everything as it was, also when the records are slow', async () => {
  const c = await city(), a = await enter(c, 'bob', 'Bob Back'), save = c.game.save; c.game.save = async function (p) { await new Promise((r) => setTimeout(r, 150)); return save.call(this, p); };
  const p = put(c, a, 60, 70); p.hp = 37; await a.close(); const b = await again(c, a), q = c.game.players.get(b.id); assert.deepEqual([q.x, q.z, q.hp], [60, 70, 37]); await c.app.close();
});
test('a restart in the middle of play loses nothing and lets nobody off', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'city-')), open = () => city({ db: { memory: false, dir } }); let c = await open(); const G = (k) => c.game.players.get(k.id), cop = await enter(c, 'cop', 'Cop Officer'), rob = await enter(c, 'rob', 'Rob Runner'), hurt = await enter(c, 'hurt', 'Hurt Person'), t1 = await enter(c, 'tea', 'Tea Trader'), t2 = await enter(c, 'tim', 'Tim Trader');
  G(rob).wanted = [{ what: 'Robbed a shop', fine: 0, jail: 240, at: Date.now() }]; G(rob).cuffed = cop.id; G(cop).escort = rob.id; G(cop).escortAt = Date.now(); put(c, hurt, 50, 60); c.game.knockOut(G(hurt), 'test'); G(hurt).downLeft = 120; put(c, cop, 21, 35); G(cop).hp = 66;
  c.game.handle(G(t1), { t: 'pay', to: t2.id, amount: 1234 }); const at = performance.now(); await c.app.close(); assert.ok(performance.now() - at < 5000);
  assert.equal(await cop.closed, 1012); c = await open(); const r = Object.fromEntries((await c.db.q('SELECT * FROM citizens')).map((x) => [x.username, x])); assert.equal(r.rob.jail, 240, 'handcuffs end in a cell'); assert.ok(r.hurt.down_left > 100); assert.deepEqual([r.cop.x, r.cop.z, r.cop.hp], [21, 35, 66]); assert.equal(r.tea.money + r.tim.money, 10000); assert.deepEqual((await books(c.db)).out, []);
  await c.app.close(); fs.rmSync(dir, { recursive: true, force: true });
});
test('fifty payments crossing each other: every wallet shows what the bank has', async () => {
  const c = await city({ strict: true }), l = []; for (const n of ['uma', 'vik', 'wes', 'xia', 'yan']) l.push(await enter(c, n, `${n} Payer`)); const G = (k) => c.game.players.get(k.id);
  for (let k = 0; k < 50; k++) c.game.handle(G(l[k % 5]), { t: 'pay', to: l[(k * 3 + 1) % 5].id, amount: 7 + k }); await settle(c.game); assert.deepEqual((await mirror(c.game)).out, []); assert.deepEqual((await books(c.db)).out, []);
  G(l[0]).money = 1e9; assert.ok(G(l[0]).money < 9000, 'nothing but the bank changes a balance'); await c.app.close();
});
test('messages of the wrong shape go no further than the door, and a flood is not heard', async () => {
  for (const m of [null, 3, 'x', [], {}, { t: 5 }, { t: 'duty', dept: ['police'] }, { t: 'emote', e: { a: 1 } }, { t: 'chat', text: 'x'.repeat(5000) }, { t: 'dm', to: 2 ** 40 }]) assert.equal(sound(m), false, JSON.stringify(m)?.slice(0, 40)); assert.ok(sound({ t: 'place', list: [{ t: 'x' }], n: 1 }));
  const c = await city(), a = await enter(c, 'zed', 'Zed Fast'), p = c.game.players.get(a.id); let n = 0; const act = c.game.act; c.game.act = function (q, m) { n++; return act.call(this, q, m); }; for (let k = 0; k < 400; k++) c.game.handle(p, { t: 'ledger' }); await settle(c.game); assert.ok(n <= 62, `${n} of 400`);
  await a.ask({ t: 'duty', dept: ['courier'] }, bad).catch(() => {}); assert.equal(p.dept, null); await c.app.close();
});
for (const seed of [11, 12]) test(`everyone does everything at once, and the books still add up (${seed})`, async () => { const r = await chaos({ seed, players: 18, rounds: 150 }); assert.deepEqual(r.faults, []); assert.ok(Object.keys(r.went).length > 90, `${Object.keys(r.went).length} kinds of messages did something`); });
test('limits hold when somebody asks for everything in one moment', async () => {
  const c = await city(), a = await enter(c, 'gus', 'Gus Greedy', false), p = c.game.players.get(a.id); await until(() => p.dim); c.game.leaveRoom(p); await c.db.tx((t) => change(t, a.id, 500000, 'From the city office')); await c.game.setConf('lots', 6); await c.game.openLots(); put(c, a, PLACES.agency.desk.x, PLACES.agency.desk.z); const N = c.db;
  await Promise.allSettled([...[0, 1, 2, 3].map((k) => c.game.act(p, { t: 'flatBuy', plot: FLAT0 + k })), ...[...c.game.lots.values()].map((l) => c.game.act(p, { t: 'bid', id: l.id, amount: l.start })), ...[0, 1, 2].map(() => c.game.givePlot(a.id, true))]);
  const [n] = await N.q("SELECT (SELECT count(*)::int FROM plots WHERE citizen_id = $1) + (SELECT count(*)::int FROM auctions WHERE bidder = $1 AND state = 'open') AS n", [a.id]); assert.equal(n.n, 4); await Promise.allSettled(Array.from({ length: 9 }, () => buyCar(N, a.id, 'city', 0))); assert.equal((await N.q('SELECT count(*)::int AS n FROM cars'))[0].n, 5); assert.deepEqual((await books(N)).out, []); await c.app.close();
});
test('what the staff do to somebody who is just coming in reaches them all the same', async () => {
  const c = await city(), o = await enter(c, 'boss', 'Olive Owner'), b = await enter(c, 'late', 'Lara Late'), g = c.game, p = g.players.get(o.id), real = c.db.q; await c.db.q("UPDATE citizens SET role = 'owner' WHERE id = $1", [o.id]); p.role = 'owner'; await g.act(p, { t: 'admDuty', on: true }); await b.close(); await settle(g);
  c.db.q = async (...x) => { const r = await real.apply(c.db, x); await new Promise((ok) => setTimeout(ok, Math.random() * 6)); return r; };
  try { for (let k = 0; k < 14; k++) {
    const ws = { readyState: 1, bufferedAmount: 0, send() {}, close() {} }, on = g.players.get(b.id), move = on ? g.leave(on) : g.join(b.id, ws), do_ = (what, m = {}) => g.act(p, { t: 'admDo', id: b.id, what, note: 'just a test', why: 'just a test', ...m }).catch((e) => { if (e.constructor.name !== 'Refused') throw e; }); await new Promise((ok) => setTimeout(ok, Math.random() * 45));
    await Promise.all([move, k % 3 ? do_('car', { type: 'hatch', color: 1 }) : do_(k % 2 ? 'jail' : 'unjail', { mins: 5 })]); await settle(g); await Promise.allSettled([g.joining.get(b.id), g.leaving.get(b.id)]); const q = g.players.get(b.id); if (!q) continue;
    const [r] = await real.call(c.db, 'SELECT (SELECT count(*)::int FROM cars WHERE citizen_id = $1) AS n', [b.id]); assert.equal(q.garage.length, r.n, `cars, round ${k}`); if (!(k % 3)) assert.equal(q.jail > 0, !!(k % 2), `custody, round ${k}`);
  } } finally { c.db.q = real; } const [r] = await c.db.q('SELECT count(*)::int AS n FROM cars WHERE citizen_id = $1', [b.id]); assert.ok(r.n > 4, `${r.n} cars`); await c.app.close();
});
test('what others change in the moment somebody signs in is not lost', async () => {
  const c = await city(), a = await enter(c, 'late', 'Late Comer'), g = c.game; await a.close(); await until(() => !g.players.has(a.id)); const was = g.hook;
  // everything is read, and then, before the citizen counts as here, the staff rename them, give them a car and a thing, and a leader takes them in
  g.hook = async function (n, ...r) { const o = await was.call(this, n, ...r); if (n === 'join' && r[0].id === a.id) { await c.db.q("UPDATE citizens SET name = 'Brand New' WHERE id = $1", [a.id]); await c.db.q("INSERT INTO cars (citizen_id, type, color) VALUES ($1, 'hatch', 1)", [a.id]); await c.db.q("INSERT INTO members (citizen_id, org, rank) VALUES ($1, 'army', 1)", [a.id]); await c.db.q("INSERT INTO items (citizen_id, item, qty) VALUES ($1, 'repairkit', 3) ON CONFLICT (citizen_id, item) DO UPDATE SET qty = 3", [a.id]); } return o; };
  const b = new Client(c.base, a.cookie); await b.wait('calls'); g.hook = was; const p = g.players.get(a.id); assert.equal(p.name, 'Brand New'); assert.equal(p.garage.length, 1); assert.deepEqual([p.org.id, p.org.rank], ['army', 1]); assert.equal(p.bag.repairkit, 3); await c.app.close();
});
