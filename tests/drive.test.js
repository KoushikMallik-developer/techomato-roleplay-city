import test from 'node:test';
import assert from 'node:assert/strict';
import { Vehicle, touch, slide, strike, partOf } from '../shared/physics.js';
import { handling } from '../shared/vehicles.js';
import { CAR_SPEC, CAR_SIZE } from '../shared/catalog.js';
import { landY, surface, solidsNear, blockPlan, PLACES, SITES, ROADS, someStreet, laneAt, lane, groundOf, toWorld, tooDeep, setOpened, nearestRoad } from '../shared/city.js';
import { setSurface } from '../shared/ground.js';
import { Driver } from '../client/src/drive/driver.js';
import { Walker } from '../client/src/drive/walker.js';
import { around } from '../client/src/engine/body.js';
import { city, enter, put, until, bad } from './helpers.js';

setOpened(20); const A = { x: SITES.airport.x, z: SITES.airport.z }; // a wide, flat, empty place
const flat = (x, z, y, o) => Object.assign(o, { y: 0, nx: 0, ny: 1, nz: 0, kind: 'road', water: null });
const TYPES = Object.keys(CAR_SPEC), FLAT = () => ({ surface: flat, solids: [], others: [] }), car = (type, at = {}) => { const d = new Vehicle(type, { x: 0, z: 0, h: 0, ...at }, CAR_SPEC[type]); if (at.v) { d.vx = Math.sin(d.h) * at.v; d.vz = Math.cos(d.h) * at.v; } return d; };
const go = (d, s, gas, turn = 0, hand = false, w = FLAT(), fps = 60, hit) => { for (let i = 0; i < s * fps; i++) d.step(1 / fps, gas, turn, hand, w, hit); return d; };

test('every vehicle reaches its top speed, stops, and holds a straight line and a bend', () => {
  for (const t of TYPES) { const s = CAR_SPEC[t], a = go(car(t), 70, 1); assert.ok(a.v > s.vmax * 0.94 && a.v < s.vmax * 1.03, `${t} top ${a.v}`); assert.ok(Math.abs(a.x) < 0.5, `${t} drifts`); const b = car(t, { v: 16 }); go(b, 2, -1); assert.ok(b.v < 5, `${t} stops from 58 km/h, ${b.v}`); assert.ok(b.z < 24, `${t} within ${b.z} m`); const c = go(car(t, { v: 9 }), 3, 0.2, 1); assert.ok(c.h > 0.9 && Math.abs(c.roll) < 0.9 && Number.isFinite(c.y), `${t} turns`); go(c, 4, 0, 0); assert.ok(Math.abs(c.w) < 0.05, `${t} straightens`); }
  assert.ok(handling('firetruck').m > 5 * handling('hatch').m);
});
test('a car drives the same at 30, 60 and 144 pictures a second', () => {
  const end = [30, 60, 144].map((fps) => { const d = car('sedan'); go(d, 4, 1, 0, false, FLAT(), fps); go(d, 1.5, 0.3, 0.7, false, FLAT(), fps); go(d, 2, -1, 0, false, FLAT(), fps); return d; }); for (const e of end) assert.ok(Math.hypot(e.x - end[1].x, e.z - end[1].z) < 0.8 && Math.abs(e.h - end[1].h) < 0.04, `${e.x} ${e.z} ${e.h}`);
});
test('the handbrake swings the back round, and nothing spins for ever', () => { const d = go(car('sedan', { v: 15 }), 1.3, 0, 1, true); assert.ok(d.h > 1.1, `${d.h}`); assert.ok(d.skid >= 0); go(d, 9, 0); assert.equal(d.speed, 0); });
test('crashes: a wall stops a car, a glancing blow does not, and heavy cars push light ones', () => {
  const wall = { x0: -20, x1: 20, z0: 30, z1: 34, y0: 0, y1: 3 }, hits = [], a = car('sedan', { v: 20 }); go(a, 3, 1, 0, false, { ...FLAT(), solids: [wall] }, 60, (k, dv) => hits.push(dv)); assert.ok(a.z + a.L / 2 < 30.05, `${a.z}`); assert.ok(Math.max(...hits) > 15);
  const side = { x0: 2, x1: 4, z0: -10, z1: 300, y0: 0, y1: 3 }, b = go(car('sedan', { v: 20, h: 0.12 }), 3, 0.6, 0, false, { ...FLAT(), solids: [side] }); assert.ok(b.v > 14, `slides along, ${b.v}`); assert.ok(b.x + b.W / 2 < 2.3);
  const crash = (one, two) => { const u = handling(two), o = { x: 0, z: 9, h: 0, vx: 0, vz: 0, w: 0, m: u.m, I: u.I, W: u.W, L: u.L, free: true }, d = car(one, { v: 15, z: -6 }); go(d, 1.4, 0, 0, false, { ...FLAT(), others: [o] }); return [d.v, o.vz, touch(d, o)]; }; const [v1, u1, t1] = crash('firetruck', 'hatch'), [v2, u2] = crash('hatch', 'firetruck'); assert.ok(u1 > 12 && v1 > 8, `${v1} ${u1}`); assert.ok(u2 < 4 && v2 < 3, `${v2} ${u2}`); assert.ok(!t1 || t1.depth < 0.1);
  assert.deepEqual([partOf({ x: 0, z: 0, h: 0, W: 2, L: 4 }, 0, 2), partOf({ x: 0, z: 0, h: 0, W: 2, L: 4 }, 1, 0), partOf({ x: 0, z: 0, h: 0, W: 2, L: 4 }, 0, -2)], [0, 2, 4]);
});
test('a push gives no more than it takes: weight times speed stays the same', () => { const A = { x: 0, z: 0, h: 0, vx: 0, vz: 12, w: 0, m: 1200, I: 2500, W: 1.9, L: 4.6 }, B = { x: 0.6, z: 4.5, h: 0.3, vx: 1, vz: -3, w: 0, m: 2000, I: 4000, W: 2, L: 5 }, was = A.m * A.vz + B.m * B.vz, wx = B.m * B.vx; const k = touch(A, B); assert.ok(k); strike(A, B, k); assert.ok(Math.abs(A.m * A.vz + B.m * B.vz - was) < 1 && Math.abs(A.m * A.vx + B.m * B.vx - wx) < 1); const o = { ...B, vx: 5, vz: 0 }; let n = 0; while (slide(o, 0.1, [])) n++; assert.ok(n < 20 && o.x > B.x + 1); });
test('wild driving through the whole city: never inside a building, never stuck for good, never lost', () => {
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let r = 0; r < 24; r++) {
    const t = TYPES[r % TYPES.length], o = laneAt(someStreet(Object.values(SITES)[r % Object.keys(SITES).length], 700, rnd)), d = new Driver({ type: t, ...o }, CAR_SPEC[t], CAR_SIZE[t]); let gas = 1, turn = 0, hand = false, stay = 0, way = 0;
    for (let i = 0; i < 2400; i++) { if (i % 45 === 0) { gas = stay > 1 ? ((i / 45) % 8 < 4 ? -1 : 1) : rnd() < 0.75 ? 1 : -1; turn = (rnd() * 2 - 1) * (stay > 1 ? 0.3 : 1); hand = rnd() < 0.1; } d.step(1 / 60, gas, turn, hand, [], null); way += d.speed / 60; if (i % 120 === 119) { stay = way < 0.5 ? stay + 1 : 0; way = 0; assert.ok(stay < 6 || d.wet > 0.5, `${t} is stuck at ${d.x.toFixed(1)}, ${d.z.toFixed(1)}`); } }
    assert.ok([d.x, d.z, d.h, d.y, d.pitch, d.roll].every(Number.isFinite)); if (d.wet > 0.5) continue; const under = landY(d.x, d.z, d.y + 1); assert.ok(d.y - under > -0.5 && d.y - under < 3, `${t} at ${d.y}, ground ${under}`); for (const q of solidsNear(d.x, d.z, 6)) if (!q.loose && q.W && q.y1 > d.y + 0.7 && q.y0 < d.y + 1.4) { const k = touch(d, q); assert.ok(!k || k.depth < 0.35, `${t} is ${k?.depth} m inside something at ${d.x.toFixed(1)}, ${d.z.toFixed(1)}`); }
  }
});
// a made-up landscape: a hill along z, and a bridge at 6 m over a river
const hills = (rise) => (x, z, y, o = {}) => { const k = z < 40 ? 0 : z < 140 ? 1 : 0; o.y = z < 40 ? 0 : z < 140 ? (z - 40) * rise : 100 * rise; const n = Math.hypot(1, k * rise); o.nx = 0; o.ny = 1 / n; o.nz = (-k * rise) / n; o.kind = 'road'; o.water = null; return o; };
const bridge = (x, z, y, o = {}) => { const up = Math.abs(x) < 4 && y + 0.6 >= 6; Object.assign(o, { y: up ? 6 : -3, nx: 0, ny: 1, nz: 0, kind: up ? 'deck' : 'sand', water: up ? null : -1 }); return o; };
test('hills: slower up, faster down, the nose follows the slope, the brake holds and without it the car rolls back', () => {
  const w = (rise) => ({ ...FLAT(), surface: hills(rise) }); for (const [t, rise] of [['hatch', 0.3], ['suv', 0.3], ['taxi', 0.3], ['bus', 0.18], ['firetruck', 0.18], ['ambulance', 0.25]]) { const d = go(car(t), 45, 1, 0, false, w(rise)); assert.ok(d.z > 145, `${t} climbs ${rise * 100}%, at ${d.z.toFixed(0)}`); assert.ok(Math.abs(d.y - 100 * rise) < 0.3); }
  const time = (surface) => { const d = car('hatch', { z: 45 }); d.y = 0.75; let s = 0; while (d.z < 130 && s < 60) { d.step(1 / 60, 1, 0, false, { ...FLAT(), surface }); s += 1 / 60; } return s; }; assert.ok(time(hills(0.15)) > time(hills(0)) * 1.03);
  const d = car('sedan', { z: 90 }); d.y = 50 * 0.15; go(d, 1, 0, 0, true, w(0.15)); assert.ok(Math.abs(d.z - 90) < 0.15, `held, ${d.z}`); assert.ok(Math.abs(d.pitch - 0.15) < 0.03, `${d.pitch}`); go(d, 3, 0, 0, false, w(0.15)); assert.ok(d.z < 87.5 && d.v < -1, `rolls back, ${d.z} ${d.v}`); const down = car('hatch', { z: 120, h: Math.PI }); down.y = 12; go(down, 5, 0, 0, false, w(0.15)); assert.ok(down.v > 3, `${down.v}`);
});
test('the steepest road of the city: every vehicle starts on it, up and down, stands on its handbrake and never falls through a steep bridge', () => {
  let best = [0], deck = [0]; for (const r of ROADS) for (let s = 20; s < r.len - 60; s += 10) { const a = lane(r, s, 1), b = lane(r, s + 8, 1), g = (b.y - a.y) / Math.hypot(a.x - b.x, a.z - b.z); if (r.kind === 'road' && g > best[0]) best = [g, a]; if (r.decks?.some((d) => s > d[0] + 12 && s < d[1] - 40) && g > deck[0]) deck = [g, a]; } assert.ok(best[0] > 0.12 && deck[0] > 0.12, `${best[0]} ${deck[0]}`);
  for (const t of TYPES) if (!CAR_SPEC[t].for) for (const [, at] of [best, deck]) { const mk = (turn = 0) => new Driver({ type: t, ...at, h: at.h + turn }, CAR_SPEC[t], CAR_SIZE[t]), far = (d) => Math.hypot(d.x - at.x, d.z - at.z), run = (d, s, gas, hand) => { for (let i = 0; i < s * 60; i++) { d.step(1 / 60, gas, 0, hand, [], null); assert.ok(d.y > landY(d.x, d.z, d.y + 1.5) - 0.6 && d.y > at.y - 12, `${t} fell through at ${d.y}`); } return far(d); };
    assert.ok(run(mk(), 5, 0, true) < 0.4, `${t} on the handbrake`); assert.ok(run(mk(), 4, 1, false) > 6, `${t} gets away uphill: ${run(mk(), 4, 1, false)}`); }
});
test('over a crest at speed the wheels leave the ground, and the car lands on them', () => { const crest = (x, z, y, o) => { const s = z < 0 ? 0.25 : -0.25; Object.assign(o, { y: z < 0 ? z * 0.25 : -z * 0.25, nx: 0, ny: 0.97, nz: -s * 0.97, kind: 'road', water: null }); return o; }, d = car('hatch', { z: -40, v: 26 }); d.y = -10; d.pitch = 0.25; let air = 0; for (let i = 0; i < 360; i++) { d.step(1 / 60, 0.5, 0, false, { ...FLAT(), surface: crest }); if (d.air) air++; } assert.ok(air > 15, `${air} frames`); assert.ok(!d.air && Math.abs(d.y + d.z * 0.25) < 0.4 && Math.abs(d.pitch + 0.25) < 0.1, `${d.y} ${d.z} ${d.pitch}`); });
test('a bridge has an above and a below, and a car that goes over the side ends up in the water', () => {
  const w = { ...FLAT(), surface: bridge }, a = car('sedan', { v: 10 }); a.y = 6; go(a, 3, 0.3, 0, false, w); assert.ok(Math.abs(a.y - 6) < 0.1); const u = car('sedan', { v: 10 }); u.y = -3; const dry = { ...FLAT(), surface: (x, z, y, o) => { bridge(x, z, y, o); o.water = null; return o; } }; go(u, 3, 0.3, 0, false, dry); assert.ok(Math.abs(u.y + 3) < 0.1, `below, ${u.y}`);
  const f = car('sedan', { v: 14, h: Math.PI / 2 }); f.y = 6; let blow = 0; go(f, 5, 1, 0, false, w, 60, (k, dv) => { blow = Math.max(blow, dv); }); assert.ok(f.x > 4 && f.wet > 1.5 && f.speed < 6, `${f.x} ${f.wet} ${f.speed}`); assert.ok(f.y < -1.2 && f.y > -3.4, `${f.y}`);
  const o = { x: 0, z: 0, h: 0, vx: 8, vz: 0, w: 0, m: 1200, I: 2500, W: 1.9, L: 4.6, y: 6 }; for (let i = 0; i < 60; i++) slide(o, 0.1, [], false, bridge); assert.ok(o.x > 4 && Math.abs(o.y + 3) < 0.05, `${o.x} ${o.y}`);
});
test('on foot: the same at any frame rate, no walking through cars, jumps that land', () => {
  const ends = [30, 60, 144].map((fps) => { const w = new Walker(A.x, A.z); for (let i = 0; i < 3 * fps; i++) w.step(1 / fps, { x: 0, z: 1 }, true, i === fps, null); return w; }); for (const w of ends) assert.ok(Math.abs(w.z - ends[1].z) < 0.25 && w.y === ends[1].y, `${w.z}`);
  const w = new Walker(A.x, A.z), cars = [{ x: A.x + 0.2, z: A.z + 6, y: landY(A.x, A.z), h: 0.4, W: 1.9, L: 4.6, H: 1.5 }]; for (let i = 0; i < 240; i++) { w.step(1 / 60, { x: 0, z: 1 }, true, false, null, cars); const s = Math.sin(0.4), c = Math.cos(0.4), dx = w.x - A.x - 0.2, dz = w.z - A.z - 6; assert.ok(!(Math.abs(dx * s + dz * c) < 2.3 && Math.abs(dx * c - dz * s) < 0.95), 'inside the car'); } assert.ok(w.z > A.z + 9, `goes round it, ${w.z}`);
  const j = new Walker(A.x, A.z); let top = 0; const y0 = j.y; for (let i = 0; i < 90; i++) { j.step(1 / 60, { x: 0, z: 0 }, false, i === 5, null); top = Math.max(top, j.y - y0); } assert.ok(top > 0.85 && top < 1.05, `${top}`); assert.equal(j.air, false); const b = PLACES.gov.door, q = new Walker(b.x, b.z); for (let i = 0; i < 200; i++) q.step(1 / 60, { x: 1, z: 0 }, true, false, null, [{ x: q.x, z: q.z, y: q.y, h: 0, W: 2, L: 5, H: 2 }]); assert.ok(Number.isFinite(q.x) && Math.abs(q.y - b.y) < 1.2);
});
test('light things are marked in the plan, and are not walls for a car', () => { let n = 0; for (const id of ['market', 'roads', 'sports', 'cityhall']) { const q = SITES[id]; n += solidsNear(q.x, q.z, 60).filter((s) => s.loose).length; } assert.ok(n >= 10, `${n}`); });

/* ---------- the server ---------- */
const drive = async (c, k, type, x, z, h) => { put(c, k, x, z); const v = c.game.addCar({ type, x, z, h, owner: k.id, cond: 100 }); await k.ask({ t: 'enter', v: v.id }, 'in'); return v; };
test('the server: crashes are checked against real speed, parked cars get pushed and roll out, dents go away with a repair', { timeout: 30000 }, async (t) => {
  const c = await city(); t.after(() => c.app.close()); const g = c.game, a = await enter(c, 'ann', 'Ann Axle'), b = await enter(c, 'ben', 'Ben Brake'); const road = A.x, Z = A.z, v = await drive(c, a, 'sedan', road, Z + 10, 0), u = g.addCar({ type: 'hatch', x: road, z: Z + 17, h: 0, owner: 99, cond: 100 });
  // a made-up crash while standing still does nothing
  a.send({ t: 'ram', v: u.id, jx: 0, jz: 90000, x: road, z: Z + 14.9 }); a.send({ t: 'bump', f: 40, p: 0 }); await a.ask({ t: 'ledger' }, 'ledger'); assert.ok(u.z < Z + 18.5 && !(u.free && Math.abs(u.free.vz) > 3), 'hardly moves'); assert.ok(v.cond > 98, `${v.cond}`); await until(() => !u.free); u.z = Z + 17; u.cond = 100; u.dents = 0;
  v.top = { v: 14, at: Date.now() }; v.bumpAt = 0; g.pairs.clear(); const slowed = () => { v.moves = [14, 6].map((uz, k) => ({ ux: 0, uz, dx: 0, dz: uz, at: Date.now() - 90 + k * 90 })); }; slowed(); a.send({ t: 'ram', v: u.id, jx: 0, jz: 8000, x: road, z: Z + 14.9 }); a.send({ t: 'bump', f: 7, p: 0 }); await until(() => u.z > Z + 20 && !u.free, 'the parked car to roll out'); assert.ok(u.cond < 98.5 && u.cond > 94 && u.dents > 0 && v.dents > 0, `${u.cond} ${u.dents} ${v.dents}`); assert.ok(u.z < Z + 40);
  v.cond = 40; await until(() => v.wore === 40); v.cond = 100; await until(() => v.dents === 0, 'a repair to take the dents out');
  // another driver feels the push once, although both report the crash
  const w = await drive(c, b, 'hatch', road, Z + 60, 0); w.top = v.top = { v: 12, at: Date.now() }; v.x = road; v.z = Z + 55.6; g.pairs.clear(); const felt = b.wait('push'); a.send({ t: 'ram', v: w.id, jx: 0, jz: 7000, x: road, z: Z + 57.9 }); const m = await felt; assert.equal(m.by, v.id); assert.ok(m.jz > 5000 && m.jz <= 7000); const n = a.log.length; b.send({ t: 'ram', v: v.id, jx: 0, jz: -7000, x: road, z: Z + 57.9 }); await b.ask({ t: 'ledger' }, 'ledger'); assert.ok(!a.log.slice(n).some((q) => q.t === 'push'));
});
const dryRoad = (v) => { const o = nearestRoad(A.x + 70, A.z); return Math.hypot(v.x - o.x, v.z - o.z) < 1 && Math.abs(v.y - o.y) < 0.5; };
test('the server: no driving into buildings or away faster than the car can, and a car left at speed rolls on', { timeout: 30000 }, async (t) => {
  const c = await city(); t.after(() => c.app.close()); const g = c.game, a = await enter(c, 'cat', 'Cat Clutch'), p = g.players.get(a.id), road = A.x, Z = A.z, v = await drive(c, a, 'sedan', road, Z, 0); let z = Z, sp = 0; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 25; i++) { sp = Math.min(12, sp + 0.5); z += sp * 0.1; a.send({ t: 'mv', v: 1, x: road, z: +z.toFixed(2), h: 0, sp, st: 0 }); await wait(100); } assert.equal(p.fixes || 0, 0, 'honest driving is never pulled back'); assert.ok(Math.abs(v.z - z) < 0.1); assert.ok(v.real > 7);
  const got = a.wait('out'); a.send({ t: 'exit' }); await got; const at = v.z; await until(() => v.z > at + 4, 'it to roll on'); await until(() => !v.free && v.v === 0); assert.ok(v.z < at + 45);
  // a car in the river: back on the road, and it has suffered. Dry, the same message does nothing
  setSurface((x, z, y, o) => Object.assign(o, { y: x > A.x + 60 ? -4 : 0, nx: 0, ny: 1, nz: 0, kind: 'road', water: x > A.x + 60 ? -1 : null })); t.after(() => setSurface(null)); put(c, a, v.x, v.z); await a.ask({ t: 'enter', v: v.id }, 'in'); a.send({ t: 'wet' }); await a.ask({ t: 'ledger' }, 'ledger'); assert.ok(v.cond > 90); p.x = v.x = A.x + 70; p.z = v.z = Z; p.y = v.y = -3; const back = a.wait('fix'); a.send({ t: 'wet' }); await back; assert.ok(dryRoad(v) && v.cond < 75, `${v.x} ${v.y} ${v.cond}`); const off = a.wait('out'); a.send({ t: 'exit' }); await off; setSurface(null);
  put(c, a, v.x, v.z); await a.ask({ t: 'enter', v: v.id }, 'in'); v.real = 0; v.lim = undefined; for (let i = 1; i < 9; i++) { a.send({ t: 'mv', v: 1, x: road, z: v.z + 4.2 * i, h: 0, sp: 38, st: 0 }); await wait(100); } assert.ok((p.fixes || 0) > 0, 'from nothing to 150 km/h at once'); const S = SITES.cityhall, o = groundOf('cityhall').plan.buildings.find((q) => q.inside), [ox, oz] = toWorld(S, o.x - o.w / 2 - 1.6, o.z), [ix, iz] = toWorld(S, o.x - o.w / 2 + 1, o.z); p.x = v.x = ox; p.z = v.z = oz; p.y = v.y = landY(ox, oz); const no = a.wait('fix'); a.send({ t: 'mv', v: 1, x: ix, z: iz, h: 0, sp: 1, st: 0 }); await no; assert.ok(Math.hypot(v.x - ox, v.z - oz) < 0.5);
});
test('getting in: the car stands still, whatever its number, and a rolling car rolls on', () => {
  const at = { v: 240, type: 'sedan', x: A.x, z: A.z + 40, h: Math.PI }, d = new Driver(at, CAR_SPEC.sedan, CAR_SIZE.sedan); for (let i = 0; i < 60; i++) d.step(1 / 60, 0, 0, false); assert.ok(d.speed < 0.05 && Math.abs(d.z - A.z - 40) < 0.05, `${d.speed} ${d.z}`);
  assert.ok(Math.abs(new Driver({ ...at, go: 5 }, CAR_SPEC.sedan, CAR_SIZE.sedan).speed - 5) < 0.1 || new Driver({ ...at, go: 5 }, CAR_SPEC.sedan, CAR_SIZE.sedan).vz < -4.9);
});
test('down a steep hill a cycle gets faster than its rider can pedal, and nobody is pulled back for it', async () => {
  const c = await city({ game: { run: false } }), g = c.game, real = Date.now; let ahead = 0; Date.now = () => 1.8e12 + ahead;
  try {
    const { id } = (await c.signUp('freewheel', 'Free Wheel')).body, box = { readyState: 1, bufferedAmount: 0, send() {}, close() {}, terminate() {}, on() {} }; await g.join(id, box); const p = g.players.get(id); g.leaveRoom(p); setOpened(200);
    let fast = 0, runs = 0, fixes = 0; const spec = CAR_SPEC.cycle, size = CAR_SIZE.cycle;
    for (const [x, z, h] of [[1311.09, -3710.58, 0.93], [-3461.85, 638.03, 0.05], [834.33, -3749.29, 1.87], [-3132.5, -3909.8, 0.9], [-3342.09, -3702.24, 3.77], [-3898.23, -1526.22, 4.78], [1322.65, -3170.86, 1.01], [-3946.92, -3765.84, 2.62]]) {
      const d = new Driver({ type: 'cycle', x, z, y: landY(x, z), h }, spec, size), v = g.addCar({ type: 'cycle', x, y: d.y, z, h, owner: id, cond: 100 }); g.place(p, x, z, h, d.y); ahead += 3000; v.seats[0] = id; p.car = v.id; p.seat = 0; p.fresh = true; p.budget = 8; let last = ahead; const before = p.fixes || 0;
      for (let i = 0; i < 60 * 25 && !(d.wet > 0.2); i++) { d.step(1 / 60, 1, 0, false, []); ahead += 1000 / 60; if (ahead - last < 100) continue; last = ahead; g.move(p, { t: 'mv', v: 1, x: d.x, y: d.y, z: d.z, h: d.h, sp: d.v, st: 0 }); if ((p.fixes || 0) > before) break; if (Math.abs(d.v) > spec.vmax * 1.2) fast++; }
      runs++; fixes += (p.fixes || 0) - before; g.getOut(p); g.cars.delete(v.id);
    }
    assert.ok(fast > 60, `hardly ever fast: ${fast}`); assert.equal(fixes, 0, `${fixes} of ${runs}`);
  } finally { Date.now = real; await c.close?.(); }
});
test('hopping up and down on the spot does not make a vehicle faster', async () => {
  const c = await city({ game: { run: false } }), g = c.game, real = Date.now; let ahead = 0; Date.now = () => 1.8e12 + ahead;
  try {
    const { id } = (await c.signUp('hopperx', 'Hop Per')).body, box = { readyState: 1, bufferedAmount: 0, send() {}, close() {}, terminate() {}, on() {} }; await g.join(id, box); const p = g.players.get(id); g.leaveRoom(p);
    const v = g.addCar({ type: 'cycle', x: A.x, y: landY(A.x, A.z), z: A.z, h: 0, owner: id, cond: 100 }); g.place(p, A.x, A.z, 0, v.y); v.seats[0] = id; p.car = v.id; p.seat = 0; p.fresh = true; let most = 0;
    for (let i = 0; i < 300; i++) { ahead += 50; g.move(p, { t: 'mv', v: 1, x: v.x, y: landY(A.x, A.z) + (i % 2 ? 1.2 : 0), z: v.z + 0.02, h: 0, sp: 1, st: 0 }); most = Math.max(most, v.downhill || 0); }
    assert.ok(most < 3, `gained ${most} m`);
  } finally { Date.now = real; await c.close?.(); }
});
