// The city behind several doors: players come in through different programs and still share one city.
import test from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { city, Client, until, settle } from './helpers.js';
import { openDoor } from '../server/door.js';
import { show, CROWD, seeFrom, VIEW } from '../server/crowd.js';

const secret = 'only for this test, thirty letters';
async function withDoors(n, o = {}) {
  const c = await city({ link: secret, ...o }), doors = []; for (let i = 0; i < n; i++) doors.push(await openDoor({ city: c.base, secret, port: 0, host: '127.0.0.1', log: () => {} }));
  await until(() => doors.every((d) => d.ready()), 'the doors');
  const via = async (d, u, name) => { const base = `http://127.0.0.1:${d.port}`, r = await fetch(`${base}/api/register`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base }, body: JSON.stringify({ username: u, password: 'correct horse', name, look: 'citizen_m1', agree: true }) }); assert.equal(r.status, 200); const id = (await r.json()).id, cookie = r.headers.getSetCookie()[0].split(';')[0]; const k = Object.assign(await open(base, cookie), { id, cookie, base }); return settle(c, k); };
  const open = async (base, cookie) => { const k = new Client(base, cookie), h = k.wait('hello'), m = k.wait('calls'); await k.open; await h; await m; return k; };
  return { c, doors, via, open, async close() { for (const d of doors) await d.close(); await c.app.close(); } };
}

test('people who came in through different doors meet, talk and leave', async () => {
  const w = await withDoors(2), a = await w.via(w.doors[0], 'dora', 'Dora Door'), b = await w.via(w.doors[1], 'hugo', 'Hugo Hall'), x = await w.via(w.doors[0], 'third', 'Tara Third');
  assert.deepEqual([a.id, b.id, x.id], [1, 2, 3]); assert.equal(w.doors[0].inside.size, 2); assert.equal(w.doors[1].inside.size, 1);
  await until(() => a.snap?.p.some((q) => q[0] === b.id) && b.snap?.p.some((q) => q[0] === a.id), 'seeing each other'); assert.ok(!a.snap.p.some((q) => q[0] === a.id), 'you are not in your own list');
  const at = w.c.game.players.get(b.id), step = { t: 'mv', x: at.x + 0.4, z: at.z, h: 1, y: 0.12, a: 'walk', sp: 4 }; b.send(step); await until(() => { const q = a.snap.p.find((o) => o[0] === b.id); return Math.abs(q[1] - step.x) < 0.02; }, 'the step');
  const heard = a.wait((m) => m.t === 'chat' && /hello from/.test(m.text)); b.send({ t: 'chat', text: 'hello from the other door' }); await heard;
  assert.equal(a.log.filter((m) => m.t === 'join' && m.who.id === a.id).length, 0, 'nobody is told of their own arrival'); assert.equal(a.log.filter((m) => m.t === 'join' && m.who.id === x.id).length, 1);
  const pong = b.wait('pong'); b.send({ t: 'ping', c: 7 }); const p = await pong; assert.equal(p.c, 7); assert.ok(Math.abs(p.now - Date.now()) < 200);
  const gone = a.wait((m) => m.t === 'left' && m.id === b.id); await b.close(); await gone; await until(() => !w.c.game.players.has(b.id), 'leaving'); assert.equal(w.doors[1].inside.size, 0);
  await a.close(); await x.close(); await w.close();
});
test('signing in through another door ends the first visit', async () => {
  const w = await withDoors(2), a = await w.via(w.doors[0], 'twice', 'Tom Twice'), again = await w.open(`http://127.0.0.1:${w.doors[1].port}`, a.cookie); assert.equal(await a.closed, 4001); assert.equal(w.c.game.players.size, 1); await again.close(); await w.close();
});
test('a door passes on sign-in rules, addresses and refusals', async () => {
  const w = await withDoors(1, { limits: { signUps: 2 } }), d = w.doors[0], base = `http://127.0.0.1:${d.port}`;
  const k = new Client(base, ''); await assert.rejects(k.open, /401/); const other = new Client(base, '', 'http://elsewhere.example'); await assert.rejects(other.open, /403/);
  assert.equal((await fetch(`${base}/api/login`, { method: 'POST', headers: { Origin: 'http://elsewhere.example' }, body: '{}' })).status, 403);
  const reg = (u, h) => fetch(`${base}/api/register`, { method: 'POST', headers: { Origin: base, ...h }, body: JSON.stringify({ username: u, password: 'correct horse', name: 'Lim Limit', look: 'citizen_m1', agree: true }) }).then((r) => r.status);
  assert.equal(await reg('lima'), 200); assert.equal(await reg('limb', { 'X-Forwarded-For': '9.9.9.9' }), 200); assert.equal(await reg('limc', { 'X-Forwarded-For': '8.8.8.8', 'X-Door': 'a guess' }), 429, 'a made-up address does not get around the limit');
  assert.equal((await fetch(`${base}/health`)).status, 200); assert.equal((await fetch(`${base}/assets/../server/app.js`)).status, 404); await w.close();
});
test('only a real door may connect to the city', async () => {
  const c = await city({ link: secret }), tryIt = (h) => new Promise((ok) => { const s = new WebSocket(`${c.base.replace('http', 'ws')}/link`, { headers: h }); s.on('unexpected-response', (_, r) => ok(r.statusCode)); s.on('open', () => ok('open')); s.on('error', () => {}); });
  assert.equal(await tryIt({}), 401); assert.equal(await tryIt({ 'x-door': 'wrong words' }), 401); await c.app.close();
  await assert.rejects(city({ link: 'short' }), /too short/);
  const plain = await city(), s = new WebSocket(`${plain.base.replace('http', 'ws')}/link`, { headers: { 'x-door': 'undefined' } }), shut = await new Promise((ok) => { s.on('open', () => ok(false)); s.on('error', () => ok(true)); }); assert.ok(shut, 'a city without doors has no such address'); await plain.app.close();
});
test('a door that stops takes only its own players along, and saves them', async () => {
  const w = await withDoors(2), a = await w.via(w.doors[0], 'stay', 'Sam Stays'), b = await w.via(w.doors[1], 'fall', 'Fay Falls'), told = a.wait((m) => m.t === 'left' && m.id === b.id);
  await w.doors[1].close(); await told; assert.deepEqual([...w.c.game.players.keys()], [a.id]); const [row] = await w.c.db.q('SELECT x FROM citizens WHERE id = $1', [b.id]); assert.notEqual(row.x, null);
  const back = await w.open(a.base, b.cookie); assert.equal(back.hello.you.id, b.id); await w.close();
});
test('in a big crowd you see the closest people, and faraway ones never', () => {
  const p = []; for (let i = 1; i <= 400; i++) p.push([i, (i % 20) * 3, 0, Math.floor(i / 20) * 3, 0, 'idle', 0, 0]); p.push([999, VIEW + 200, 0, 0, 0, 'idle', 0, 0]);
  const out = new Map(), s = { id: 1 }, phone = { id: 210, see: seeFrom({ n: 15 }) }, frame = { now: 5, p, v: [], n: [], m: [], g: { 1: [4, 5] } }, see = () => show(frame, [s, phone, { id: 555 }], (q, t) => out.set(q.id, JSON.parse(t))); see();
  const one = out.get(1), far = (o, me) => Math.hypot(o[1] - me[1], o[3] - me[3]), me = p[0]; assert.equal(one.p.length, CROWD.people); assert.deepEqual(one.g, [4, 5]); assert.ok(!out.has(555)); assert.equal(out.get(210).p.length, 15); assert.equal(out.get(210).g, undefined);
  const worst = Math.max(...one.p.map((o) => far(o, me))), missed = p.filter((o) => o[0] !== 1 && !one.p.some((q) => q[0] === o[0])); assert.ok(missed.every((o) => far(o, me) >= worst - 0.01)); 
  const first = new Set(one.p.map((o) => o[0])); for (const o of p) if (o[0] > 1) o[1] += Math.sin(o[0]) * 0.3; see(); const kept = out.get(1).p.filter((o) => first.has(o[0])).length; assert.ok(kept >= CROWD.people - 4, `small steps do not make people flicker: ${kept} stayed`);
  assert.equal(seeFrom({ n: 1e9 }), CROWD.people); assert.equal(seeFrom({ n: -4 }), CROWD.least); assert.equal(seeFrom({ n: 'x' }), CROWD.people);
});
