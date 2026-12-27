// The city map: pins of your own, who sees whom, and a screen where no sign covers another.
import test from 'node:test';
import assert from 'node:assert/strict';
import { still as city, enter, put, bad, Client } from './helpers.js';
import { BOUNDS, PLACES, plotInfo, setOpened } from '../shared/city.js';
import { PINS } from '../server/systems/map.js';

const see = (k) => { k.game.players.get(k.id).mapAt = 0; return k.ask({ t: 'mapSee' }, 'mapSee'); };
test('pins: named, kept, limited, and only your own can be deleted', async () => {
  const c = await city(), a = await enter(c, 'pinner', 'Pia Pin'), b = await enter(c, 'thief', 'Theo Thief'), edge = BOUNDS;
  const l = await a.ask({ t: 'pinAdd', x: 10.123, z: -20, name: '  Fishing \u202e spot that has a very long name indeed ' }, 'pins'); assert.equal(l.list.length, 1); const pin = l.list[0]; assert.ok(pin.name.length <= 24 && pin.name.startsWith('Fishing') && !/\u202e/.test(pin.name)); assert.equal(pin.x, 10.1);
  for (const m of [{ x: edge.x1 + 1, z: 0, name: 'Out' }, { x: 'a', z: 0, name: 'No' }, { x: NaN, z: 0, name: 'No' }, { x: 0, name: 'No' }, { x: 0, z: 0, name: '   ' }, { x: 0, z: 0 }]) assert.ok(await a.ask({ t: 'pinAdd', ...m }, bad));
  assert.match((await b.ask({ t: 'pinDel', id: pin.id }, bad)).text, /gone/); for (const id of ['1', -1, null, { a: 1 }, 1e99]) assert.ok(await a.ask({ t: 'pinDel', id }, bad));
  for (let i = 1; i < PINS; i++) await a.ask({ t: 'pinAdd', x: i, z: i, name: `Pin ${i}` }, 'pins'); assert.match((await a.ask({ t: 'pinAdd', x: 0, z: 0, name: 'One more' }, bad)).text, /Delete one/); assert.equal((await a.ask({ t: 'pinDel', id: pin.id }, 'pins')).list.length, PINS - 1);
  await a.close(); await new Promise((r) => setTimeout(r, 60)); const again = new Client(c.base, a.cookie), h = await again.wait('hello'); assert.equal(h.pins.length, PINS - 1); assert.equal(h.pins[0].name, 'Pin 1'); assert.equal((await c.db.q('SELECT count(*)::int AS n FROM pins WHERE citizen_id = $1', [b.id]))[0].n, 0); await c.app.close();
});
test('two pins at the same moment do not break the limit', async () => {
  const c = await city(), a = await enter(c, 'quick', 'Quin Quick'), p = c.game.players.get(a.id); for (let i = 0; i < PINS - 1; i++) p.pins.set(-i - 1, { id: -i - 1, name: 'x', x: 0, z: 0 });
  const done = a.wait('pins'); for (const i of [1, 2, 3]) a.send({ t: 'pinAdd', x: i, z: i, name: `P${i}` }); await done; await new Promise((r) => setTimeout(r, 80)); assert.equal((await c.db.q('SELECT count(*)::int AS n FROM pins'))[0].n, 1); assert.equal(p.pins.size, PINS); await c.app.close();
});
test('the map shows people only when they are a friend who allows it, or a colleague on duty', async () => {
  const c = await city(), a = await enter(c, 'looker', 'Lara Look'), b = await enter(c, 'friend', 'Finn Friend'), x = await enter(c, 'nobody', 'Nora None'), P = (k) => c.game.players.get(k.id); for (const k of [a, b, x]) { k.game = c.game; c.game.leaveRoom?.(P(k)); put(c, k, 10 * k.id, 30); } const ids = async (k) => (await see(k)).people.map((q) => q[0]);
  assert.deepEqual(await ids(a), []); await b.ask({ t: 'mapShare', on: true }, (m) => m.t === 'pins' && m.share === true); await x.ask({ t: 'mapShare', on: true }, 'pins'); assert.deepEqual(await ids(a), [], 'sharing alone is not enough');
  const asks = b.wait((m) => m.t === 'me' && m.asks === 1); a.send({ t: 'friend', id: b.id }); await asks; assert.deepEqual(await ids(a), [], 'asked is not a friend'); await b.ask({ t: 'friend', id: a.id }, 'phone'); assert.deepEqual((await see(a)).people, [[b.id, 10 * b.id, 30, 0]]); assert.deepEqual(await ids(b), [], 'the other side has not allowed it');
  P(b).dim = 5; assert.deepEqual(await ids(a), [], 'nobody is seen in a home or a room'); P(b).dim = 0; await b.ask({ t: 'mapShare', on: 'yes' }, (m) => m.t === 'pins' && m.share === false); assert.deepEqual(await ids(a), []); await b.ask({ t: 'mapShare', on: true }, 'pins'); await b.ask({ t: 'block', id: a.id, on: true }, (m) => m.t === 'me' && m.blocks.length); assert.deepEqual(await ids(a), [], 'blocked');
  P(a).dept = P(x).dept = 'police'; assert.deepEqual((await see(a)).people, [[x.id, 10 * x.id, 30, 1]]); P(x).dept = 'fire'; assert.deepEqual(await ids(a), []); await c.app.close();
});
test('the map screen: names, streets, ways, and signs that never cover each other', async () => {
  const { find, spot, way } = await import('../client/src/map/atlas.js'), { fixedPlaces, lay, metres, KINDS } = await import('../client/src/map/places.js'); const all = fixedPlaces();
  assert.ok(all.length > 20); assert.equal(new Set(all.map((p) => p.key)).size, all.length); for (const p of all) { assert.ok(Number.isFinite(p.x + p.z) && p.name && p.icon && /^#/.test(p.color), p.key); assert.ok(KINDS.some(([k]) => k === p.kind), p.kind); }
  const { G } = await import('../client/src/map/signs.js'); for (const n of [...all.map((p) => p.icon), ...KINDS.map((k) => k[2]), 'home', 'car', 'flag', 'tag', 'alert', 'users', 'pin', 'target']) assert.ok(G[n], n);
  for (const k of [0.1, 0.2, 0.45, 1, 2.5, 5]) for (const only of [new Set(), new Set(['parking']), new Set(['stop', 'org'])]) { const s = lay(all, k, only, 36, 7), fits = all.filter((p) => (only.size ? only.has(p.kind) : !p.from || k >= p.from)); assert.equal(s.reduce((n, q) => n + 1 + q.more.length, 0), fits.length, 'every place is on it or counted'); const box = s.flatMap((q) => [[q, q.p.x * k, q.p.z * k, 31, 31], ...(q.named ? [[q, q.p.x * k, q.p.z * k + 28.5, q.p.name.length * 7 + 14, 22]] : [])]); for (const [i, u] of box.entries()) for (const v of box.slice(i + 1)) if (u[0] !== v[0]) assert.ok(Math.abs(u[1] - v[1]) >= (u[3] + v[3]) / 2 - 1.5 || Math.abs(u[2] - v[2]) >= (u[4] + v[4]) / 2 - 1.5, `${u[0].p.name} and ${v[0].p.name} at ${k}`); }
  const w = way(PLACES.police.door, PLACES.medical.door); assert.ok(w.len >= Math.hypot(PLACES.police.door.x - PLACES.medical.door.x, PLACES.police.door.z - PLACES.medical.door.z) - 0.01 && w.len < 3000); assert.deepEqual(way({ x: 1, z: 1 }, { x: 3, z: 1 }).len, 2);
  const l = find('lotus'); assert.ok(l.length && l.every((s) => /lotus/i.test(s.name))); assert.deepEqual(find(''), []); assert.deepEqual(find('zzz'), []); setOpened(500); const o = plotInfo(120), at = find(o.address)[0]; assert.equal(at.plot, 120); assert.equal(spot(at.x, at.z).name, o.address); assert.equal(find(plotInfo(9000).address).some((q) => q.plot === 9000), false, 'land that is not open yet has no address to find'); assert.equal(metres(4), '10 m'); assert.equal(metres(996), '1.0 km'); assert.equal(metres(1540), '1.5 km');
});
test('the sheets: every square once, never more than allowed, and nothing drawn again while it stands', async () => {
  const made = []; globalThis.document ||= { createElement: () => ({ getContext: () => ({ setTransform() {} }) }) }; const { Tiles } = await import('../client/src/map/tiles.js'), c = { save() {}, restore() {}, translate() {}, rotate() {}, drawImage() {} }, t = new Tiles((x, v) => made.push(`${v.k.toFixed(4)}:${v.x}:${v.z}`), 40), v = { x: 5, z: 5, k: 0.5 };
  let n = 0; while (!t.draw(c, v, 1600, 900)) assert.ok(++n < 60); const first = made.length; assert.ok(first > 3 && new Set(made).size === first); for (let i = 0; i < 5; i++) assert.equal(t.draw(c, v, 1600, 900), true); assert.equal(made.length, first); for (let i = 0; i < 200; i++) t.draw(c, { x: i * 300, z: 0, k: 0.5, rot: i / 9 }, 1600, 900, { busy: i % 2 }); assert.ok(t.sheets.size <= 40);
});
