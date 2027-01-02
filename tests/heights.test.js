// Hills, bridges and the river: whoever falls gets out again, the server and the browser always agree who is on a bridge and who is below it, a bank beside the road is no ski jump,
// and nobody floats. Also: a city from before the hills moves onto the new map once, whole, and nothing in it is lost.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { city } from './helpers.js';
import { Mute, dice } from './chaos.js';
import { openDb } from '../server/db.js';
import { Walker, Driver } from '../client/src/engine/body.js';
import { PLACES, SITES, ROADS, lane, toLocal, tooDeep, standY, landY, groundAt, plotInfo } from '../shared/city.js';
import { homeGate } from '../shared/homes.js';
import { CAR_SPEC, CAR_SIZE } from '../shared/catalog.js';
import { carHeight } from '../server/systems/steps.js';

const real = Date.now; let ahead = 0; const decks = ROADS.filter((r) => r.decks.length), r2 = (v) => +v.toFixed(2);
// a place on a bridge above deep water, and the place beside it where somebody who climbs over comes down
const overRiver = (R) => { for (;;) { const r = decks[Math.floor(R() * decks.length)], d = r.decks[Math.floor(R() * r.decks.length)], s = d[0] + 3 + R() * (d[1] - d[0] - 6), side = R() < 0.5 ? 1 : -1, on = lane(r, s, side, r.half + r.walk - 0.7), off = lane(r, s, side, r.half + r.walk + 2.5); if (d[1] - d[0] > 12 && tooDeep(off.x, off.z, -99)) return { on, off, r }; } };
test('on foot: off a bridge, into the river and out again, and never on the bridge for one and below it for the other', { timeout: 60000 }, async (t) => {
  Date.now = () => 1.8e12 + ahead; t.after(() => { Date.now = real; }); const c = await city({ game: { run: false } }), g = c.game; t.after(() => c.app.close()); const { id } = (await c.signUp('swimmer', 'Swim Ara')).body; await g.join(id, new Mute()); const p = g.players.get(id); g.leaveRoom(p); p.still = 0;
  let w = null, fixes = 0; const send = g.send; g.send = function (q, m) { if (q === p && m.t === 'fix' && w) { fixes++; w.x = m.x; w.z = m.z; w.y = m.y; w.vx = w.vy = w.vz = 0; } return send.call(this, q, m); };
  const R = dice(3); for (let n = 0; n < 24; n++) {
    const { on, off, r } = overRiver(R), y = standY(on.x, on.z, on.y + 0.2); w = null; g.place(p, on.x, on.z, 0, y); w = new Walker(on.x, on.z, 0, y); Object.assign(w, { x: off.x, z: off.z, air: true }); Object.assign(p, { x: off.x, z: off.z, y }); fixes = 0; let under = 0, last = ahead;
    for (let i = 0; i < 60 * 9; i++) { w.step(1 / 60, { x: 0, z: 0 }, false, false, null); ahead += 1000 / 60; if (tooDeep(w.x, w.z, w.y)) under++; if (ahead - last > 100) { last = ahead; if (n % 2 && R() < 0.2) continue; g.move(p, { t: 'mv', x: r2(w.x), y: r2(w.y), z: r2(w.z), h: 0, a: 'idle', sp: 0 }); } }
    assert.ok(!tooDeep(w.x, w.z, w.y) && !w.air, `${r.name}: still in the water`); assert.ok(under < 60 * 5, `${under / 60} s in the water`); assert.ok(fixes < 6, `${fixes} corrections`); assert.ok(Math.hypot(p.x - w.x, p.z - w.z) < 0.1 && Math.abs(p.y - w.y) < 0.2, `${r.name}: ${p.y} against ${w.y}`);
  }
  // a browser that says it is on the bridge while the server knows it below is told so, and the other way round they agree at once
  const { on } = (() => { for (;;) { const q = overRiver(R), low = groundAt(q.on.x, q.on.z); if (q.on.y - low > 5 && !tooDeep(q.on.x, q.on.z, low)) return q; const o = decks.map((r) => ({ r, s: r.decks[0][0] + 6 })).map(({ r, s }) => lane(r, s, 1, 0)).find((l) => l.y - groundAt(l.x, l.z) > 5 && !tooDeep(l.x, l.z, groundAt(l.x, l.z))); if (o) return { on: o }; } })();
  w = null; const low = standY(on.x, on.z, groundAt(on.x, on.z) + 0.2); g.place(p, on.x, on.z, 0, low); w = { x: on.x, z: on.z, y: on.y }; ahead += 200; g.move(p, { x: r2(on.x), y: r2(on.y), z: r2(on.z), h: 0, a: 'idle', sp: 0 }); assert.ok(p.y < low + 1.6, `not lifted onto the bridge: ${p.y}`); assert.ok(Math.abs(w.y - p.y) < 0.1, 'and both know it');
});
test('no bank, hill or cliff throws a car into the sky, and an honest car is seen where it is', { timeout: 60000 }, () => {
  const R = dice(1), types = ['sedan', 'van', 'suv', 'coupe']; let most = 0, trips = 0;
  for (let n = 0; n < 260; n++) {
    const wild = n % 2, r = wild ? decks[Math.floor(R() * decks.length)] : ROADS[Math.floor(R() * ROADS.length)], q = lane(r, R() * r.len, R() < 0.5 ? 1 : -1), type = types[n % 4], d = new Driver({ type, x: q.x, z: q.z, y: q.y + 0.1, h: q.h, go: 10 + R() * 12 }, CAR_SPEC[type], CAR_SIZE[type]), p = { x: d.x, y: d.y, z: d.z }; let now = 0, turn = 0, off = 0, g0 = q.y; const rise = []; trips++;
    for (let i = 0; i < 600 && d.wet < 0.1; i++) { if (R() < 0.02) turn = R() < 0.6 ? 0 : R() * 0.6 - 0.3; const y = d.y; d.step(1 / 60, 1, turn, false, []); now += 1000 / 60; assert.ok(d.y - y < 0.6, `${type} on ${r.name}: ${d.y - y} m up in one picture`); { const g1 = standY(d.x, d.z, d.y + 0.3); rise.push((g1 - g0) * 60); g0 = g1; if (rise.length > 15) rise.shift(); } most = Math.max(most, d.vy - Math.max(0, ...rise)); /* what is more than the hill itself climbs */ if (i % 6 === 5) { const m = { x: r2(d.x), y: r2(d.y), z: r2(d.z) }; p.y = carHeight(p, m, now); p.x = m.x; p.z = m.z; off = Math.max(off, Math.abs(p.y - m.y)); } } assert.ok(off < 1.5, `${type} on ${r.name}: seen ${off} m from where it is`);
  } assert.ok(most < 7, `${most} m/s upwards, more than the hill climbs`);
});
test('a car cannot float', () => { const r = ROADS.find((q) => q.kind === 'street' && !q.decks.length && q.len > 100), q = lane(r, 50, 1), p = { x: q.x, y: q.y, z: q.z }, f = landY(q.x, q.z); let top = 0; for (let k = 1; k < 80; k++) { p.y = carHeight(p, { x: q.x, y: q.y + 60, z: q.z }, k * 100); top = Math.max(top, p.y - f); } assert.ok(top < 6, `${top}`); assert.ok(p.y - f < 2, `after eight seconds ${p.y - f} m up`); });

test('an old city moves onto the new map once, whole, and nothing in it is lost', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-move-')), url = process.env.TEST_ALL_POSTGRES ? process.env.TEST_DATABASE_URL : '';
  const a = await city({ ...(url ? {} : { db: { url: '', dir } }), game: { run: false } }), g = a.game, ids = []; for (const [n, m] of [['mover', 'Mo Ver'], ['guest', 'Gu Est'], ['fresh', 'Fre Sha']]) ids.push((await a.signUp(n, m)).body.id);
  const idx = await g.givePlot(ids[0]); await g.db.q('UPDATE citizens SET home = $2 WHERE id = $1', [ids[0], idx]); await g.db.q("INSERT INTO pieces (plot, t, x, z, l, r, c, w, d, paid) VALUES ($1, 'floor', 2, 4, 0, 0, 1, 4, 4, 10)", [idx]); await g.db.q("INSERT INTO cars (citizen_id, type, color, place, x, z) VALUES ($1, 'hatch', 2, '100006', 5, 5), ($1, 'sedan', 1, $2, NULL, NULL)", [ids[0], `home:${idx}`]);
  // as an old server leaves it: places on the old streets, no heights, and no word about which map
  await g.db.q('UPDATE citizens SET x = 48, z = 1200, y = NULL WHERE id < $1', [ids[2]]); await g.db.q("DELETE FROM settings WHERE key = 'world'"); delete g.conf.world;
  assert.equal((await g.db.q('SELECT count(*)::int AS n FROM pieces'))[0].n, 1); const all = async () => JSON.stringify([await g.db.q('SELECT id, name, money, savings, loan, home FROM citizens ORDER BY id'), await g.db.q('SELECT idx, citizen_id FROM plots ORDER BY 1'), await g.db.q('SELECT plot, t, x, z, l, r, c FROM pieces ORDER BY id'), await g.db.q('SELECT id, citizen_id, type, color, impounded FROM cars ORDER BY id'), await g.db.q('SELECT * FROM items ORDER BY 1, 2')]), was = await all();
  // broken off in the middle: nothing has moved, and the next start does it
  const tx = g.db.tx; g.db.tx = (fn) => tx.call(g.db, async (t2) => { let n = 0; await fn({ ...t2, q: (...x) => { if (++n === 2) throw new Error('power cut'); return t2.q(...x); } }); }); await assert.rejects(g.newWorld()); g.db.tx = tx; assert.equal((await g.db.q('SELECT count(*)::int AS n FROM citizens WHERE y IS NOT NULL'))[0].n, 0); assert.equal(await all(), was);
  await g.newWorld(); assert.equal(await all(), was); const l = await g.db.q('SELECT id, x, y, z FROM citizens ORDER BY id'), gate = homeGate(idx); assert.ok(Math.hypot(l[0].x - gate.x, l[0].z - gate.z) < 0.1 && Math.abs(l[0].y - gate.y) < 0.1 && Math.abs(gate.y - plotInfo(idx).y) < 0.2, 'at their own gate'); assert.ok(l[1].y !== null && l[2].x === null, 'the others at the hotel, and who never came in stays new');
  await g.db.q('UPDATE citizens SET x = 1, z = 2 WHERE id = $1', [ids[0]]); delete g.conf.world; g.conf.world = (await g.db.q("SELECT value FROM settings WHERE key = 'world'"))[0].value; await g.newWorld(); assert.equal((await g.db.q('SELECT x FROM citizens WHERE id = $1', [ids[0]]))[0].x, 1, 'only once'); await a.app.close();
});
test('whoever leaves the hotel looks at the street, and a bus ride does not turn anybody round', async () => {
  const c = await city({ game: { run: false } }), g = c.game, { id } = (await c.signUp('leaver', 'Lea Ver')).body, ws = new Mute(); await g.join(id, ws); const p = g.players.get(id), D = PLACES.hotel.door, sent = [], send = g.send; g.send = function (q, m) { if (q === p && m.t === 'fix') sent.push(m); return send.call(this, q, m); };
  g.leaveRoom(p); assert.equal(sent.at(-1).h, D.h); const o = toLocal(SITES.hotel, D.x + Math.sin(D.h) * 5, D.z + Math.cos(D.h) * 5), d = toLocal(SITES.hotel, D.x, D.z); assert.ok(o[1] > d[1] + 4, 'away from the house'); p.h = 2; g.place(p, D.x, D.z); assert.equal(sent.at(-1).h, 2); await c.app.close();
});
