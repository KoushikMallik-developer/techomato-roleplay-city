// Every square of the city can be drawn: streets, bridges, junctions, lamps and lots, without an error and without a number that is not one.
// ALL=1 node --test tests/squares.test.js goes through all of them; normally it takes every bridge and one in six of the rest.
import test from 'node:test'; import assert from 'node:assert/strict';
import { near, hash2, BOUNDS, ROADS, HOUSES, SHOPS, AREA } from '../shared/world.js'; import { roadside } from '../shared/roadside.js'; import { shopKind, houseKind } from '../shared/city.js';
import { Kit } from '../client/src/engine/kit.js'; import { draw } from '../client/src/engine/usa.js'; import { streets } from '../client/src/engine/land.js'; import { water, sea } from '../client/src/engine/water.js'; import { furniture } from '../client/src/engine/roadside.js'; import { whole } from '../client/src/engine/jobs.js';
globalThis.document ||= { createElement: () => { const g = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'measureText' ? (t) => ({ width: t.length * 30 }) : () => {}), set: (o, k, v) => ((o[k] = v), true) }); return { width: 0, height: 0, getContext: () => g }; } };
const all = []; for (let i = Math.ceil(BOUNDS.x0 / AREA); i * AREA < BOUNDS.x1; i++) for (let j = Math.ceil(BOUNDS.z0 / AREA); j * AREA < BOUNDS.z1; j++) if (near(i, j).segs.length || near(i, j).shops.length) all.push([i, j]);
const decks = new Set(ROADS.flatMap((r) => (r.air ? [[0, r.len]] : r.decks).flatMap(([a, b]) => { const o = []; for (let v = 0; v + 1 < r.p.length; v++) if (r.L[v] < b && r.L[v + 1] > a) o.push(`${Math.round((r.p[v][0] + r.p[v + 1][0]) / 2 / AREA)},${Math.round((r.p[v][1] + r.p[v + 1][1]) / 2 / AREA)}`); return o; })));
const some = all.filter(([i, j]) => process.env.ALL || decks.has(`${i},${j}`) || hash2(i, j, 77) < 0.17);
test('the squares of the city can be drawn', () => {
  assert.ok(some.length > 300, `${some.length} squares`); const bad = [];
  for (const [i, j] of some) for (const lite of hash2(i, j, 78) < 0.5 ? [true] : [false]) try { const k = Object.assign(new Kit(), { lite }); whole(streets(k, i, j, lite)); whole(furniture(k, roadside(i, j))); for (const m of [water(i, j, lite), sea(i, j, lite)]) if (m) assert.ok([...m.attributes.position.array, ...m.attributes.deep.array].every(Number.isFinite), `water in ${i},${j}`); const at = near(i, j); for (const p of [...at.shops, ...at.houses].slice(0, process.env.ALL ? 99 : 2)) draw(k, p, p.t === 'shop' ? shopKind(p) : houseKind(p)); for (const [m, p] of k.parts) for (let n = 0; n < p.nv * 3; n++) if (!Number.isFinite(p.pos[n])) { bad.push(`${i},${j} ${m} has no place`); break; } } catch (e) { bad.push(`${i},${j} ${e.message}`); }
  assert.deepEqual(bad.slice(0, 5), [], `${bad.length} of ${some.length}`);
});
