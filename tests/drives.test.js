// the drive of every home: a car stands in it, gets onto the street and back, and nothing is in its way
import test from 'node:test';
import assert from 'node:assert/strict';
import { DRIVE, plotInfo, plotDrive, toWorld, solidsNear, PLACES, surface } from '../shared/city.js';
import { PLOTS, setOpened } from '../shared/world.js';
import { BLUEPRINTS } from '../shared/blueprints.js';
import { homeShape } from '../shared/build.js';
import { PLOT } from '../shared/world.js';

test('every drive runs smoothly from the plot to the street and is free', () => {
  setOpened(PLOTS.length); let rough = 0, shut = 0, n = 0; const o = {};
  for (let i = 0; i < PLOTS.length; i += 11, n++) {
    const p = plotInfo(i); let last = null, most = 0; for (let v = -6.5; v < 8; v += 0.15) { const [x, z] = toWorld(p, DRIVE.u, p.d / 2 + v), y = surface(x, z, last ?? p.y + 1, o).y; if (last !== null) most = Math.max(most, Math.abs(y - last)); last = y; } if (most > 0.2) rough++;
    if ([-3, -1, 0.5, 2].some((v) => { const [x, z] = toWorld(p, DRIVE.u, p.d / 2 + v); return solidsNear(x, z, 3, []).some((s) => { const c = Math.cos(s.h || 0), q = Math.sin(s.h || 0), a = (x - s.x) * c - (z - s.z) * q, b = (x - s.x) * q + (z - s.z) * c; return Math.abs(a) < s.W / 2 + 0.9 && Math.abs(b) < s.L / 2 + 0.9; }); })) shut++;
  }
  setOpened(0); assert.ok(rough <= n * 0.004, `${rough} of ${n} drives have a step`); assert.ok(shut <= n * 0.006, `${shut} of ${n} drives are blocked`);
});
test('no ready home stands in its own drive', () => {
  for (const b of BLUEPRINTS) { const shut = homeShape(b.pieces).solid.filter((s) => s.x1 > DRIVE.u - 1.35 && s.x0 < DRIVE.u + 1.35 && s.z1 > PLOT.d / 2 - 6.6 && s.y1 > 0.35 && s.y0 < 2.1); assert.deepEqual(shut, [], b.id || b.name); }
  const d = plotDrive(0), p = plotInfo(0); assert.ok(Math.abs(d.h - p.h) < 1e-9 && Math.abs(d.y - p.y) < 1.5);
});
test('the yard of the flats tower has room for twelve cars', () => {
  const s = PLACES.flats.garage.spots; assert.equal(s.length, 12); for (const a of s) { assert.ok(s.every((b) => a === b || Math.hypot(a.x - b.x, a.z - b.z) > 2.6)); const hit = solidsNear(a.x, a.z, 4, []).filter((q) => { const c = Math.cos(q.h || 0), n = Math.sin(q.h || 0), u = (a.x - q.x) * c - (a.z - q.z) * n, v = (a.x - q.x) * n + (a.z - q.z) * c; return Math.abs(u) < q.W / 2 + 0.8 && Math.abs(v) < q.L / 2 + 0.8; }); assert.deepEqual(hit, []); }
});
