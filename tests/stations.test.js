// Fuel stations and charging posts: every bay is free ground a car can drive to from the street.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../shared/city.js';

test('every bay to fill up in is free, stands off the road and has its pump beside it', () => {
  const S = C.PLACES.stations, fuel = S.filter((s) => s.kind === 'petrol' && s.for === 'car'), O = {}; assert.ok(fuel.length >= 20 && fuel.length <= 40, `${fuel.length}`); assert.equal(new Set(S.map((s) => s.id)).size, S.length);
  for (const s of S) for (const b of s.bays) {
    const l = C.solidsNear(b.x, b.z, 4, []).filter((q) => q.y1 > b.y + 0.3 && q.y0 < b.y + 1.8 && !q.loose), c = Math.cos(b.h), n = Math.sin(b.h);
    for (const u of [-0.95, 0, 0.95]) for (const v of [-2.3, -1.2, 0, 1.2, 2.3]) { const x = b.x + u * c + v * n, z = b.z - u * n + v * c; for (const q of l) assert.ok(!C.inBox(q, x, z, 0), `${s.id}: something stands in the bay`); assert.ok(s.for === 'boat' || Math.abs(C.landY(x, z) - b.y) < 0.25, `${s.id}: level, ${C.landY(x, z) - b.y}`); }
    C.surface(b.x, b.z, Infinity, O); assert.ok(!C.onRoad(b.x, b.z), `${s.id} on the road`); if (b.pump) assert.ok(Math.hypot(b.pump.x - b.x, b.pump.z - b.z) < (s.for === 'boat' ? 4 : 3.4), s.id);
  }
  for (const s of fuel) { assert.equal(s.bays.length, 4); assert.ok(C.roadNear(s.x, s.z, 30), s.id); for (const o of [...fuel]) if (o !== s) assert.ok(Math.hypot(o.x - s.x, o.z - s.z) > 500); }
});
