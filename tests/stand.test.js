// Vehicles that only stand there are solid from end to end, and everything stands on the paving as it is drawn, not in it
import test from 'node:test';
import assert from 'node:assert/strict';
import { GROUNDS, LAND, layer, paved, setOpened, toWorld } from '../shared/city.js';
import { surface } from '../shared/ground.js';
import { CAR_SIZE } from '../shared/catalog.js';

setOpened(200);
test('parked vehicles of the scenery: nobody can stand inside one, at no end', () => {
  let n = 0; for (const g of GROUNDS) for (const p of g.plan.props) { if (!['parked', 'wreck', 'showcar'].includes(p.t)) continue; n++; const [w, l] = CAR_SIZE[p.v], a = p.t === 'showcar' ? 0.35 : (p.r * Math.PI) / 2, s = Math.sin(a), c = Math.cos(a); for (const u of [-0.48, -0.25, 0, 0.25, 0.48]) for (const v of [-0.4, 0, 0.4]) { const x = p.x + c * v * w + s * u * l, z = p.z - s * v * w + c * u * l; assert.ok(g.plan.solid.some((q) => !q.carOnly && x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && q.y1 > 1), `${g.id}: one can stand in the ${p.v} at ${u}, ${v}`); } } assert.ok(n > 25, `${n}`);
});
test('paving: the height a vehicle is lifted by is that of the topmost layer that is drawn there', () => {
  for (const g of GROUNDS) { for (const q of g.plan.pave) { const [x, z] = toWorld(g.site, q.x, q.z), up = paved(x, z); let top = 0; g.plan.pave.forEach((o, n) => { if (Math.abs(q.x - o.x) <= o.w / 2 && Math.abs(q.z - o.z) <= o.d / 2) top = Math.max(top, layer(o, n)); }); assert.ok(Math.abs(up - top) < 1e-9, `${g.id} ${up} ${top}`); assert.ok(up > 0 && up < 0.0625, `${g.id}: ${up}, below the painted lines`); assert.ok(Math.abs(surface(x, z).y - g.site.y - LAND) < 0.01 || surface(x, z).deck !== false, g.id); } }
  const r = GROUNDS[0].site; assert.equal(paved(r.x + 900, r.z + 7000), 0);
});
