import test, { after, before, describe } from 'node:test';
import assert from 'node:assert/strict';
import { city, Client, enter, put, atPlot, bad, URL_ } from './helpers.js';
import { plotInfo, plotAt, PLACES } from '../shared/city.js';
import * as bank from '../server/bank.js';

for (const kind of URL_ ? ['embedded', 'postgres'] : ['embedded']) describe(kind, () => {
  let c; const money = async (id) => (await c.db.q('SELECT money FROM citizens WHERE id = $1', [id]))[0].money;
  before(async () => { c = await city({ db: kind === 'postgres' ? { url: URL_ } : {} }); });
  after(() => c.app.close());

  test('60 people registering at the same moment get the numbers 1 to 60, each with 5000 and no plot yet', async () => {
    const rs = await Promise.all(Array.from({ length: 60 }, (_, k) => c.signUp(`rush_${k}`)));
    assert.ok(rs.every((r) => r.status === 200), JSON.stringify(rs.find((r) => r.status !== 200)?.body));
    assert.deepEqual(rs.map((r) => r.body.id).sort((a, b) => a - b), Array.from({ length: 60 }, (_, k) => k + 1));
    const rows = await c.db.q('SELECT id, money, home FROM citizens ORDER BY id');
    assert.equal(rows.length, 60); assert.ok(rows.every((r) => r.money === 5000 && r.home === null)); const got = await Promise.all(rows.map((r) => c.game.givePlot(r.id))); assert.equal(new Set(got).size, 60, 'plots handed out at the same moment are never the same');
  });
  test('a refused registration uses up no number, and the same name cannot race itself', async () => {
    assert.equal((await c.signUp('RUSH_1')).status, 400);
    const rs = await Promise.all(Array.from({ length: 8 }, () => c.signUp('same_name')));
    assert.equal(rs.filter((r) => r.status === 200).length, 1);
    assert.equal((await c.signUp('after_that')).body.id, 62);
  });
  test('bad details are refused; other sites cannot post; the session cookie is hidden from scripts', async () => {
    for (const b of [{ username: 'a' }, { password: 'short' }, { name: '<b>x</b>' }, { look: 'dragon' }]) assert.equal((await c.post('/api/register', { username: 'fine_name', password: 'long enough', name: 'Fine Name', look: 'citizen_f1', agree: true, ...b })).status, 400);
    assert.equal((await c.post('/api/login', { username: 'rush_1', password: 'correct horse' }, { Origin: 'https://evil.example' })).status, 403);
    assert.equal((await c.post('/api/login', { username: 'rush_1', password: 'wrong horse' })).status, 400);
    const ok = await c.post('/api/login', { username: 'Rush_1', password: 'correct horse' });
    assert.equal(ok.status, 200); assert.match(ok.raw, /HttpOnly; SameSite=Lax/);
    const [row] = await c.db.q('SELECT pass FROM citizens WHERE username = $1', ['rush_1']); assert.ok(!row.pass.includes('horse'));
  });
  test('the live connection needs a session and the right site', async () => {
    await assert.rejects(new Client(c.base, 'tc_session=nope').open, /401/);
    const r = await c.post('/api/login', { username: 'rush_2', password: 'correct horse' });
    await assert.rejects(new Client(c.base, r.cookie, 'https://evil.example').open, /403/);
  });
  test('money: no overdraft, nothing negative, 40 payments at once add up, ledger agrees', async () => {
    const a = await enter(c, 'payer', 'Pay Er'), b = await enter(c, 'payee', 'Pay Ee');
    for (const amount of [-50, 0, 1.5, '100', null, 5001, 1e308]) await a.ask({ t: 'pay', to: b.id, amount }, bad);
    await a.ask({ t: 'pay', to: a.id, amount: 5 }, bad); await a.ask({ t: 'pay', to: 99999, amount: 5 }, bad);
    assert.equal(await money(a.id), 5000);
    // straight at the bank, many at once and crossing each other
    const rs = await Promise.allSettled(Array.from({ length: 40 }, (_, k) => (k % 4 ? bank.send(c.db, a.id, b.id, 300) : bank.send(c.db, b.id, a.id, 100))));
    const x = await money(a.id), y = await money(b.id); assert.equal(x + y, 10000); assert.ok(x >= 0 && y >= 0); assert.ok(rs.some((r) => r.status === 'rejected'));
    for (const id of [a.id, b.id]) { const [l] = await c.db.q('SELECT sum(delta)::bigint AS s FROM ledger WHERE citizen_id = $1', [id]); assert.equal(Number(l.s), await money(id)); }
    a.send({ t: 'me', money: 999999 }); a.send({ t: '__proto__' }); a.send({ t: 'constructor' }); a.ws.send('not json'); await a.ask({ t: 'ledger' }, 'ledger'); assert.equal(await money(a.id), x);
    await a.close(); await b.close();
  });
  test('building: own plot only, priced by the server, refunds 70%, rules enforced', async () => {
    const a = await enter(c, 'builder', 'Buil Der'), b = await enter(c, 'other', 'Oth Er');
    const wall = { t: 'wall_brick', x: 1, z: 1, l: 0, r: 0 };
    await a.ask({ t: 'place', list: [wall] }, bad); // still in the city square
    atPlot(c, a);
    const got = await a.ask({ t: 'place', list: [{ ...wall, price: 0, paid: 999999 }] }, 'pieces'); assert.equal(got.added.length, 1); assert.equal(got.added[0].paid, 32);
    assert.equal(await money(a.id), 5000 - 32);
    for (const q of [{ t: 'nothing' }, { ...wall, x: 1.3 }, { ...wall, x: 13 }, { ...wall, l: 2 }, { ...wall, l: 7 }, { t: 'roof_flat', x: 0, z: 0, l: 0, r: 0, w: 99, d: 99 }, { t: 'toString', x: 1, z: 1 }]) await a.ask({ t: 'place', list: [q] }, bad);
    assert.equal(await money(a.id), 5000 - 32);
    // b cannot touch a's piece, even standing beside it
    const id = got.added[0].id; put(c, b, plotInfo(c.game.players.get(a.id).plot).x, plotInfo(c.game.players.get(a.id).plot).z);
    await b.ask({ t: 'sell', id }, bad); atPlot(c, b); await b.ask({ t: 'sell', id }, bad); await b.ask({ t: 'shift', id, p: wall }, bad); assert.equal(await money(b.id), 5000);
    // swapping a wall for a window refunds the wall
    const sw = await a.ask({ t: 'place', list: [{ ...wall, t: 'wall_window_brick' }] }, 'pieces'); assert.deepEqual(sw.gone, [id]); assert.equal(await money(a.id), 5000 - 32 + 22 - 78);
    await a.ask({ t: 'sell', id: sw.added[0].id }, 'pieces'); assert.equal(await money(a.id), 5000 - 32 + 22 - 78 + 54);
    // a ready home, then everything still there after coming back
    await a.ask({ t: 'blueprint', id: 'family' }, bad); const house = await a.ask({ t: 'blueprint', id: 'cottage' }, 'pieces'); assert.ok(house.added.length > 40); await a.ask({ t: 'blueprint', id: 'cottage' }, bad);
    const left = await money(a.id); await a.close(); await b.close(); c.game.plots.clear();
    const r = await c.post('/api/login', { username: 'builder', password: 'correct horse' }), a2 = new Client(c.base, r.cookie); const h = a2.wait('hello'); await a2.open; await h;
    const pl = await a2.ask({ t: 'plots', ids: [c.game.players.get(a.id).plot] }, 'plot'); assert.equal(pl.d.pieces.length, house.added.length); assert.equal(pl.d.owner, a.id); assert.equal(await money(a.id), left);
    // two quick clicks on the last money cannot overspend
    await c.db.q('UPDATE citizens SET money = 50 WHERE id = $1', [a.id]); atPlot(c, a);
    a2.send({ t: 'place', list: [{ t: 'floor_marble', x: 11, z: 16, l: 0 }] }); await a2.ask({ t: 'place', list: [{ t: 'floor_marble', x: 9, z: 16, l: 0 }] }, bad); assert.equal(await money(a.id), 10);
    await a2.close();
  });
  test('moving: no teleporting, no driving other people’s cars', async () => {
    const a = await enter(c, 'runner', 'Run Ner'), b = await enter(c, 'seer', 'See Er'), p = c.game.players.get(a.id); const x0 = p.x;
    const fix = await a.ask({ t: 'mv', x: x0 + 300, y: 0, z: p.z, h: 0, a: 'run', sp: 6 }, 'fix'); assert.ok(Math.abs(fix.x - x0) < 0.01);
    await a.ask({ t: 'mv', x: NaN, z: 1e9, h: 0 }, 's'); assert.equal(p.x, x0);
    for (let k = 0; k < 10; k++) { a.send({ t: 'mv', x: x0 + k * 0.6, y: 0, z: p.z, h: 1.57, a: 'run', sp: 6 }); await new Promise((r) => setTimeout(r, 100)); }
    await b.wait('s'); const seen = b.snap.p.find((q) => q[0] === a.id); assert.ok(seen && seen[1] > x0 + 3, 'the other player sees the walk');
    // a thousand tiny messages cannot beat the clock either
    const t0 = Date.now(), from = p.x; for (let k = 0; k < 60; k++) a.send({ t: 'mv', x: p.x + 5 * k, y: 0, z: p.z, h: 0, sp: 0 }); await b.wait('s'); await b.wait('s'); assert.ok(p.x - from < 7.2 * 1.1 * ((Date.now() - t0) / 1000) + 16);
    const v = c.game.addCar({ type: 'sedan', x: p.x + 1, z: p.z, h: 0, owner: b.id }); await a.ask({ t: 'enter', v: v.id }, bad); assert.equal(v.seats[0], null);
    await a.close(); await b.close();
  });
  test('cars: bought at the dealer, called to the kerb, passengers welcome', async () => {
    const a = await enter(c, 'driver', 'Dri Ver'), b = await enter(c, 'rider', 'Ri Der');
    await a.ask({ t: 'buyCar', type: 'hatch', color: 1 }, bad); const d = PLACES.dealer.duty; put(c, a, d.x, d.z); await a.ask({ t: 'buyCar', type: 'police', color: 1 }, bad); await a.ask({ t: 'buyCar', type: 'coupe', color: 1 }, bad);
    await a.ask({ t: 'buyCar', type: 'hatch', color: 1 }, (m) => m.t === 'me' && m.cars.length === 1); assert.equal(await money(a.id), 3500);
    const v = [...c.game.cars.values()].find((q) => q.owner === a.id); put(c, a, v.x + 1, v.z); put(c, b, v.x - 1, v.z);
    await a.ask({ t: 'enter', v: v.id }, 'in'); await b.ask({ t: 'enter', v: v.id }, (m) => m.t === 'in' && m.seat === 1); v.used = 0;
    await new Promise((r) => setTimeout(r, 300)); await a.ask({ t: 'mv', v: 1, x: v.x, z: v.z + 5, h: 0, sp: 10 }, 's'); await new Promise((r) => setTimeout(r, 150)); assert.ok(Math.abs(v.z - c.game.players.get(a.id).z) < 0.01);
    await b.ask({ t: 'exit' }, 'out'); await a.ask({ t: 'callCar', id: a.me.cars[0].id }, bad); await a.ask({ t: 'exit' }, 'out'); await a.ask({ t: 'callCar', id: a.me.cars[0].id }, (m) => m.t === 'toast' && m.kind === 'good');
    await a.close(); assert.ok(![...c.game.cars.values()].some((q) => q.owner === a.id)); await b.close();
  });
});
test('every plot is found again from its middle, for the first 2000 citizens', () => { for (let k = 0; k < 2000; k++) { const p = plotInfo(k); assert.equal(plotAt(p.x, p.z), k); } });
test('sign-in slows down guessing', async () => { const c = await city({ limits: { tries: 3 } }); await c.signUp('target'); const s = []; for (let k = 0; k < 5; k++) s.push((await c.post('/api/login', { username: 'target', password: `guess ${k}` })).status); assert.deepEqual(s, [400, 400, 400, 429, 429]); await c.app.close(); });
