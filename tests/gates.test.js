// The gateways of the districts and the green strips of the boulevards: every district has one, one can drive and walk through, and what one sees is solid.
import test from 'node:test'; import assert from 'node:assert/strict';
import { P, STOPS, SHOPFRONTS, roadside, blockPlan } from '../shared/city.js';
import { ROADS, DISTRICT_NAMES, along, surface, lane, laneOf } from '../shared/world.js';
import { gates } from '../shared/gates.js'; import { lanesOf, MEDIAN } from '../shared/lanes.js';

test('every district has its gateway, with two solid feet on the pavement', () => {
  assert.deepEqual(gates().map((g) => g.name).sort(), [...DISTRICT_NAMES].sort()); const S = {};
  for (const g of gates()) for (const f of g.feet) { surface(f.x, f.z, f.y + 1, S); assert.equal(S.kind, 'pave', g.name); const s = blockPlan(Math.round(f.x / P), Math.round(f.z / P)).solid; assert.ok(s.some((b) => Math.hypot(b.x - f.x, b.z - f.z) < 0.01 && b.y1 > f.y + 6), `${g.name}: a foot is not solid`); }
});
test('a gateway stands in front of no bus stop and no shop door', () => { for (const g of gates()) for (const f of g.feet) { for (const s of STOPS) assert.ok(Math.hypot(s.shelter.x - f.x, s.shelter.z - f.z) > 3.4 && Math.hypot(s.wait.x - f.x, s.wait.z - f.z) > 1.6, `${g.name} ${s.name}`); for (const s of SHOPFRONTS) assert.ok(Math.hypot(s.x - f.x, s.z - f.z) > 1.4, `${g.name}: a shop`); } });
test('nothing solid stands in the lanes, also where a green strip runs down the middle', () => {
  let n = 0; for (const r of ROADS) { const l = lanesOf(r); if (!l.median.length) continue; n++; for (const [a, b] of l.median) { assert.ok(a > (r.t0 || 0) + 10 && b < r.len - (r.t1 || 0) - 10); assert.ok(l.zebra.every((z) => z < a - 1.4 || z > b + 1.4)); for (let s = a; s < b; s += 9) for (const way of [1, -1]) for (const off of [laneOf(r), MEDIAN / 2 + 1.5]) { const p = lane(r, s, way, off); for (const q of roadside(Math.round(p.x / P), Math.round(p.z / P)).solid) assert.ok(Math.hypot(q.x - p.x, q.z - p.z) > 1.35, `${r.name} ${s}`); } } }
  assert.ok(n > 60, `${n} boulevards`);
});
