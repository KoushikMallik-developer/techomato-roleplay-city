// The border: the towers can be climbed, the fence holds, a broken piece lets people through, and nobody is stuck at the quiet places.
import { test } from 'node:test'; import assert from 'node:assert';
import * as C from '../shared/city.js'; import { fenceIn } from '../shared/border.js'; import { hold } from '../shared/edge.js';
const O = {}, up = (x, z, y) => C.standY(x, z, y);
const hit = (x, z, y, r = 0.3) => C.solidsNear(x, z, r).some((s) => !s.carOnly && !s.loose && !s.gone && s.y0 < y + 1.6 && s.y1 > y + 0.55 && C.inBox(s, x, z, r));
test('from the road through the gate up to the platform of every tower', () => {
  assert.equal(C.PLACES.borderPosts.length, 11);
  for (const p of C.PLACES.borderPosts) {
    const S = C.SITES[p.site], hill = p.kind === 'hill', X = hill ? -9 : -6.4, end = hill ? 6.2 : 6.4, way = [[0, S.d / 2 - 0.4], [0, S.d / 2 - 3.6], [X, Math.min(S.d / 2 - 1.3, end + 1)], [X, hill ? -6 : -4]]; let [x, z] = C.toWorld(S, ...way[0]), y = up(x, z, S.y + 1);
    for (const [u, v] of way) { const [a, b] = C.toWorld(S, u, v), l = Math.hypot(a - x, b - z), n = Math.ceil(l / 0.15), x0 = x, z0 = z; for (let i = 1; i <= n; i++) { x = x0 + ((a - x0) * i) / n; z = z0 + ((b - z0) * i) / n; const h = up(x, z, y); assert.ok(Math.abs(h - y) < 0.45, `${p.id}: a step of ${(h - y).toFixed(2)} m at ${u}, ${v}`); y = h; assert.ok(!hit(x, z, y), `${p.id}: something in the way near ${u}, ${v} (${i} of ${n})`); } }
    assert.ok(Math.abs(y - p.tower.y) < 0.05, `${p.id}: ends at ${y.toFixed(2)} and not at ${p.tower.y.toFixed(2)}`);
  }
});
test('the fence holds until somebody breaks it', () => {
  let n = 0; for (let i = -46; i <= 46; i++) for (let j = -46; j <= 46; j++) for (const o of fenceIn(i, j)) if (n++ % 9 === 0) { assert.ok(hit(o.x, o.z, (o.y0 + o.y1) / 2), `piece ${o.n}`); } assert.ok(n > 1200, `${n} pieces`);
  const spots = C.fenceSpots(); assert.ok(spots.filter((s) => s.kind === 'fence').length >= 20 && spots.some((s) => s.kind === 'lamp')); const s = spots.find((q) => q.kind === 'fence'), x = s.x + Math.sin(s.h) * 1.6, z = s.z + Math.cos(s.h) * 1.6, y = up(x, z, s.y + 1); let told = 0; const off = C.onFence(() => told++);
  assert.ok(hit(x, z, y)); assert.ok(C.setFence(s.id, true)); assert.ok(!hit(x, z, y)); C.setFence(s.id, true); C.setFence(s.id, false); assert.ok(hit(x, z, y)); assert.equal(told, 2); off(); assert.ok(!C.setFence('nothing', true));
  for (const q of spots) assert.ok(!hit(q.x, q.z, q.y), `${q.id} stands in something`);
});
test('landings are dry, free and inside the world', () => { const l = C.landings(); assert.ok(l.length >= 12); for (const q of l) { assert.deepEqual(hold(q.x, q.z), [q.x, q.z]); assert.ok(!hit(q.x, q.z, q.y), q.name); C.surface(q.x, q.z, Infinity, O); assert.ok(O.water === null || O.water < O.y, q.name); } });
