import test from 'node:test';
import assert from 'node:assert/strict';
import { Walker, Driver, floorY, pushOut, around } from '../client/src/engine/body.js';
import { homeShape } from '../shared/build.js';
import { BLUEPRINTS } from '../shared/blueprints.js';
import { plotInfo, toWorld, toLocal, LAND, PLACES, roomAt } from '../shared/city.js';
import { CARS, CAR_SIZE } from '../shared/catalog.js';

const walk = (w, tx, tz, homes, s = 20) => { for (let i = 0; i < s * 60; i++) { const dx = tx - w.x, dz = tz - w.z, l = Math.hypot(dx, dz); if (l < 0.25) return true; w.step(1 / 60, { x: dx / l, z: dz / l }, false, false, homes); } return false; };
const home = (id, idx, locked) => new Map([[idx, { shape: homeShape(BLUEPRINTS.find((b) => b.id === id).pieces, locked) }]]);
test('City Hall: up the steps, through the door, stopped by the wall beside it', () => { const w = new Walker(0, 20); assert.ok(walk(w, 0, 2)); assert.ok(w.y > LAND + 0.7, `on top of the steps, y ${w.y}`); assert.ok(walk(w, 0, -6, null, 8), `inside, z ${w.z}`); assert.ok(Math.abs(w.y - LAND - 0.8) < 0.05); const v = new Walker(8, 20); walk(v, 8, 2); assert.ok(!walk(v, 8, -6, null, 5)); assert.ok(v.z > -0.75); });
// every desk, bed and counter can be reached on foot from the street, with the same rules that move a player
test('every spot in every public building can be walked to from the street', () => {
  const spots = []; for (const [d, p] of Object.entries(PLACES)) if (p.door) for (const [k, v] of Object.entries(p)) if (!['garage', 'drop', 'yard', 'door', 'cells'].includes(k)) (Array.isArray(v) ? v : [v]).filter((q) => typeof q?.x === 'number').forEach((q, n) => spots.push({ d, n: `${d}.${k}.${n}`, q }));
  assert.ok(spots.length > 30); { const y = PLACES.courier.yard; assert.ok(!pushOut({ ...y }, 1.2, 0.5, 1.7, around(y.x, y.z, null, 4)), 'a van fits in the yard'); } const S = 0.4, seen = new Map();
  for (const { d, n, q } of spots) {
    if (!seen.has(d)) { const a = PLACES[d].door, set = new Set(), todo = [[Math.round(a.x / S), Math.round(a.z / S)]], free = (i, j) => { const p = { x: i * S, z: j * S }; const y = LAND + (roomAt(p.x, p.z)?.inside.base || 0); return !pushOut(p, 0.3, y + 0.45, y + 1.7, around(p.x, p.z, null, 2).filter((s) => !s.carOnly)); }; set.add(todo[0].join()); while (todo.length) { const [i, j] = todo.pop(); for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${i + u},${j + v}`; if (set.has(k) || Math.hypot((i + u) * S - a.x, (j + v) * S - a.z) > 48 || !free(i + u, j + v)) continue; set.add(k); todo.push([i + u, j + v]); } } seen.set(d, set); }
    let best = 9; for (const k of seen.get(d)) { const [i, j] = k.split(',').map(Number); best = Math.min(best, Math.hypot(i * S - q.x, j * S - q.z)); } assert.ok(best < 1.7, `${n} is ${best.toFixed(1)} m from anywhere you can stand`);
  }
});
test('a citizen walks through their gate and front door, upstairs, and not through walls; a locked door holds', () => {
  for (const idx of [2, 3]) { const h = home('family', idx), p = plotInfo(idx), at = (x, z) => toWorld(p, x, z), w = new Walker(...at(0, 19)); assert.ok(walk(w, ...at(0, 16), h), 'gate'); assert.ok(walk(w, ...at(1, 8), h)); assert.ok(walk(w, ...at(1, 3.5), h), 'door'); assert.ok(Math.abs(w.y - LAND - 0.15) < 0.06); assert.ok(walk(w, ...at(-2, -1), h)); assert.ok(walk(w, ...at(-3, -4.4), h) , 'to the stairs'); assert.ok(walk(w, ...at(-5, -4.6), h), 'foot of the stairs'); assert.ok(walk(w, ...at(-5, 0), h), 'up'); assert.ok(w.y > 3.1, `upstairs, y ${w.y}`); assert.ok(!walk(w, ...at(-9, 0), h, 4), 'outer wall holds'); }
  const h = home('family', 2, true), p = plotInfo(2), w = new Walker(...toWorld(p, 1, 9)); assert.ok(!walk(w, ...toWorld(p, 1, 3), h, 6)); assert.ok(toLocal(p, w.x, w.z)[1] > 5);
});
test('jumping clears a garden wall, walking does not', () => { const p = plotInfo(0), a = toWorld(p, 6, 19), b = toWorld(p, 6, 14), w = new Walker(...a); assert.ok(!walk(w, ...b, null, 4)); for (let i = 0; i < 90; i++) w.step(1 / 60, { x: 0, z: Math.sign(b[1] - a[1]) }, true, i === 20, null); assert.ok(toLocal(p, w.x, w.z)[1] < 15.5, `z ${w.z}`); });
test('driving: reaches speed on the road, stops at a building, never ends up inside', () => { const d = new Driver({ x: 45.5, z: 40, h: Math.PI }, CARS.sedan, CAR_SIZE.sedan); for (let i = 0; i < 240; i++) d.step(1 / 60, 1, 0, false, [], null); assert.ok(d.v > 14 && d.v < CARS.sedan.vmax, `${d.v}`); const e = new Driver({ x: 0, z: 30, h: Math.PI }, CARS.sedan, CAR_SIZE.sedan); for (let i = 0; i < 600; i++) e.step(1 / 60, 1, 0, false, [], null); assert.ok(e.z > 3, `z ${e.z}`); });
test('nothing to stand on is ever missing', () => { for (let i = 0; i < 500; i++) assert.ok(Number.isFinite(floorY(Math.random() * 600 - 300, Math.random() * 600 - 300, 0, null))); });
