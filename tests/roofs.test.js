// The landing places on the roofs: the team on duty goes up with the lift, walks to the pad over the steps, cannot fall off by accident, and comes down again
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { PLACES, LAND, SITES, toLocal, groundOf } from '../shared/city.js';
import { PARK } from '../shared/parking.js';
import { Walker } from '../client/src/drive/walker.js';
import { city, enter } from './helpers.js';
const TEAMS = [['medical', 'hospital'], ['police', 'police'], ['fbi', 'fbi']];
const walk = (w, t, s = 14) => { for (let i = 0; i < s * 60; i++) { const dx = t.x - w.x, dz = t.z - w.z, l = Math.hypot(dx, dz); if (l < 0.3) return true; w.step(1 / 60, { x: dx / l, z: dz / l }, false, false, null); } return false; };
test('from the door on the roof to the middle of the pad and back, and the parapet holds', () => {
  for (const [org, id] of TEAMS) {
    const { top, pad } = PLACES[org].roof, w = new Walker(top.x, top.z); w.y = top.y; assert.ok(walk(w, pad), `${org}: to the pad, at ${toLocal(SITES[id], w.x, w.z)}`); assert.ok(Math.abs(w.y - pad.y) < 0.06, `${org}: on the pad, ${w.y} ${pad.y}`); assert.ok(walk(w, top), `${org}: back`); assert.ok(Math.abs(w.y - top.y) < 0.06);
    const b = groundOf(id).plan.buildings.find((q) => q.roof); for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2, v = new Walker(top.x, top.z); v.y = top.y; walk(v, { x: top.x + Math.sin(a) * 60, z: top.z + Math.cos(a) * 60 }, 14); const [x, z] = toLocal(SITES[id], v.x, v.z); assert.ok(Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2 && v.y > top.y - 0.1, `${org}: still on the roof`); }
    assert.equal(PARK[`${org}-pad`].for, 'air'); assert.equal(PARK[`${org}-pad`].kind, org);
  }
});
test('the lift takes the team on duty up and everybody down', async () => {
  const c = await city(); after(() => c.app.close()); const a = await enter(c, 'roof', 'Roof Er'), g = c.game, p = g.players.get(a.id), { up, top } = PLACES.police.roof, go = () => { a.send({ t: 'roof' }); return new Promise((r) => setTimeout(r, 60)); };
  g.put(p, up.x, up.z, 0, up.y); await go(); assert.ok(Math.abs(p.y - up.y) < 0.2, 'not without a badge'); p.dept = 'police'; await go(); assert.ok(Math.abs(p.y - top.y) < 0.2 && Math.hypot(p.x - top.x, p.z - top.z) < 1); p.dept = null; await go(); assert.ok(p.y < up.y + 1 && Math.hypot(p.x - PLACES.police.door.x, p.z - PLACES.police.door.z) < 1);
});
test('a helicopter stands on the landing places', async () => {
  const { floorAt } = await import('../shared/craft.js'), { PLACES, solidsNear } = await import('../shared/city.js'); assert.equal(PLACES.pads.length, 4);
  for (const p of PLACES.pads) { const near = solidsNear(p.x, p.z, 7, []); assert.ok(Math.abs(floorAt(p.x, p.z, p.y + 0.4, near, {}).y - p.y) < 0.03, p.id); assert.equal(near.filter((s) => s.y1 > p.y + 0.3 && s.y0 < p.y + 5 && Math.hypot(s.x - p.x, s.z - p.z) < 6.5).length, 0, `${p.id} is free`); }
});
