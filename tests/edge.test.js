// Where the city ends, and how it grows.
import test from 'node:test';
import assert from 'node:assert/strict';
import { P, INNER, MIN_RINGS, SPARE_RINGS, busyRings, ringsFor, plotInfo, plotAt, blockPlan, landY, placeName } from '../shared/city.js';
import { edgeOf, hold, planAt, setEdge, spotAt, SHORE, SIDES } from '../shared/edge.js';
import { still, enter, put, until } from './helpers.js';
import { Walker, Driver } from '../client/src/engine/body.js';

const inside = (q, x, z, r) => x > q.x0 - r && x < q.x1 + r && z > q.z0 - r && z < q.z1 + r;
test('a bigger city keeps every plot where it is, and has spare streets around the lived-in part', () => {
  assert.equal(ringsFor(1), MIN_RINGS + SPARE_RINGS); assert.equal(busyRings(1), MIN_RINGS);
  // where the first plots of version 1.0 were
  assert.deepEqual([0, 1, 40, 131].map((n) => { const p = plotInfo(n); return [p.x, p.z, p.rot]; }), [[-26.5, -169, 0], [0, -169, 0], [-192, -119, 2], [-69.5, 265, 2]]);
  for (const n of [1, 60, 131, 400, 1200]) { const R = ringsFor(n), p = plotInfo(n - 1); assert.ok(Math.max(Math.abs(p.x), Math.abs(p.z)) < edgeOf(R) - SPARE_RINGS * P + 1, `plot ${n} is well inside`); }
});
test('nobody can leave the city, on foot or by car, and nobody is held inside a wall', () => {
  for (const R of [3, 5, 6]) { const e = edgeOf(R); setEdge(R);
    for (let a = -e - 900; a < e + 900; a += 37.3) for (const [x, z] of [[a, e + 500], [a, -e - 500], [e + 500, a], [-e - 500, a]]) for (const car of [false, true]) {
      const [u, v] = hold(x, z, R, car), again = hold(u, v, R, car); assert.ok(Math.hypot(again[0] - u, again[1] - v) < 1e-9, 'the limit is stable'); assert.ok(Math.max(Math.abs(u), Math.abs(v)) <= e + (car ? SHORE.drive : SHORE.pier.to));
      const land = landY(u, v); assert.ok(Number.isFinite(land) && land > -1.6 && land < 1); assert.equal(plotAt(u, v), -1);
    }
    // a walker who keeps running at the edge from the last road stops at the wall, the rail or the water, and never sinks
    for (const side of Object.keys(SIDES)) for (const a of [-90, -30, 0, 2, 47]) { const [x, z] = spotAt(side, R, a, 1), [tx, tz] = spotAt(side, R, a, 300), w = new Walker(x, z), h = Math.atan2(tx - x, tz - z); for (let t = 0; t < 700; t++) w.step(0.05, { x: Math.sin(h), z: Math.cos(h) }, true, t % 40 === 0, new Map()); const [lx, lz] = hold(w.x, w.z, R); assert.ok(Math.hypot(lx - w.x, lz - w.z) < 1e-6); assert.ok(w.y > -1.6, `${side} ${a}: ${w.y}`); const d = side === 's' ? w.z - e : side === 'n' ? -e - w.z : side === 'e' ? w.x - e : -e - w.x; assert.ok(d > (SIDES[side].sea ? 9 : 7), `${side} ${a} gets to the rail or the wall, not only ${d}`); if (side === 's' && a === 0) assert.ok(d > SHORE.pier.neck, 'and out on the pier'); if (side === 'e' && a === 0) assert.ok(d > 40, 'and into the water at the beach'); }
  }
  setEdge(0);
});
test('street furniture at the edge leaves the pavement and the crossings free, and the edge looks the same for everyone', () => {
  const R = 5, e = edgeOf(R); for (let i = -R - 1; i <= R + 1; i++) for (let j = -R - 1; j <= R + 1; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== R + 1) continue; const plan = planAt(i, j, R); assert.equal(plan.type, 'edge'); assert.equal(planAt(i, j, R), plan);
    for (const q of plan.solid) assert.ok(Math.max(Math.min(Math.abs(q.x0), Math.abs(q.x1)), Math.min(Math.abs(q.z0), Math.abs(q.z1))) > e + 5.3, 'nothing stands on the road'); }
  assert.equal(planAt(2, 2, R), blockPlan(2, 2)); assert.equal(planAt(R + 1, 0, R + 1).type, blockPlan(R + 1, 0).type); setEdge(R); assert.equal(placeName(0, e + 60), 'City Pier'); assert.equal(placeName(e + 30, 0), 'City Beach'); setEdge(0);
});
test('citizens saved on the old grass come back on a pavement, jobs stay near the homes, and the city grows by a ring', async (t) => {
  const c = await still(); t.after(() => c.app.close()); const a = await enter(c, 'edge_one', 'Edge One'), g = c.game; assert.equal(g.rings, MIN_RINGS + SPARE_RINGS); assert.equal(a.hello.city?.rings ?? g.rings, g.rings);
  for (let n = 0; n < 60; n++) for (const q of [g.pavement(), g.lanePoint()]) assert.ok(Math.max(Math.abs(q.x), Math.abs(q.z)) < (g.busy + 0.5) * P + 6);
  const p = put(c, a, 4 * P, 0); let b; for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) b ||= blockPlan(i, j).buildings.find((q) => !q.inside && q.h > 5); p.x = b.x; p.z = b.z; g.unstick(p); assert.ok(!blockPlan(Math.round(p.x / P), Math.round(p.z / P)).solid.some((q) => q.y1 > 1 && !q.low && inside(q, p.x, p.z, 0.1)), 'out of the building'); assert.ok(Math.max(Math.abs(p.x - Math.round(p.x / P) * P), Math.abs(p.z - Math.round(p.z / P) * P)) > INNER);
  p.x = 5000; p.z = -5000; g.unstick(p); assert.ok(Math.abs(p.x) < edgeOf(g.rings) + SHORE.sand && Math.abs(p.z) < edgeOf(g.rings) + SHORE.sand);
  // enough citizens for one more ring: everyone hears of it, and whoever stood at the old edge is not inside a new building
  const plot = p.plot, was = g.rings; let last = 0; while (ringsFor(last + 1) === was) last++; put(c, a, 2 * P + 20, -edgeOf(was) - 9); await c.db.q('UPDATE city SET next_plot = $1 WHERE id = 1', [last + 1]); const grown = a.wait('city'); await g.countCity(); assert.equal((await grown).rings, was + 1); assert.equal(p.plot, plot); assert.ok(!blockPlan(2, -was - 1).solid.some((q) => q.y1 > 1 && !q.low && inside(q, p.x, p.z, 0.1)));
  // the server refuses a place outside
  put(c, a, 0, -edgeOf(g.rings) - 5); await new Promise((r) => setTimeout(r, 30)); const fix = a.wait('fix'); a.send({ t: 'mv', v: 0, x: 0, z: -edgeOf(g.rings) - 13, h: 0, y: 0, a: 'run' }); assert.ok(await fix);
  await a.close();
});
