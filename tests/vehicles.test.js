// Every vehicle is built in all levels of detail (0 near, 3 near but light, 1 and 2 further away) and compared with the numbers the server uses for it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARS, CAR_SPEC, CAR_SIZE, SEATS, BRANDS, CAR_COLORS } from '../shared/catalog.js';
import { handling } from '../shared/vehicles.js';
import { BUILD } from '../client/src/vehicles/models.js';
import { make } from '../client/src/vehicles/make.js';

const LIMIT = [96000, 13500, 4400, 29500], BIG = [96000, 18500, 4400, 29500];
test('vehicles: every type has a size, seats and handling, and every car for sale a maker, a price and its own picture', async () => {
  const { existsSync } = await import('node:fs'); for (const t of Object.keys(CAR_SPEC)) { assert.ok(CAR_SIZE[t], t); assert.ok(SEATS[t], t); assert.ok(handling(t).m > 100, t); }
  for (const [t, c] of Object.entries(CARS)) { assert.ok(BRANDS[c.brand], t); assert.ok(c.name.startsWith(BRANDS[c.brand]), t); assert.ok(BUILD[c.style], t); assert.ok(existsSync(new URL(`../public/assets/ui/thumbs/car_${t}.webp`, import.meta.url)), `no picture of ${t}`); for (const n of CAR_COLORS.keys()) assert.ok(existsSync(new URL(`../public/assets/ui/thumbs/car_${t}_${n}.webp`, import.meta.url)), `no picture of ${t} in colour ${n}: node thumbs.js carcolors ${t}`); } assert.equal(new Set(Object.values(CARS).map((c) => c.name)).size, Object.keys(CARS).length);
});
test('vehicles: the model has the size and the wheels that the physics uses', () => {
  for (const [t, c] of Object.entries(CAR_SPEC)) { const b = BUILD[c.style]; assert.ok(b, t); const [W, L] = CAR_SIZE[t], h = handling(t); assert.ok(Math.abs(b.W - W) < 0.06 && Math.abs(b.L - L) < 0.08, `${t} ${b.W.toFixed(2)} ${b.L.toFixed(2)}`); if (!b.at) { assert.ok(Math.abs(b.axle[0] - h.front) < 0.04 && Math.abs(b.axle[1] - h.rear) < 0.04 && Math.abs(b.track - h.track) < 0.05, `${t} axles ${b.axle.map((x) => x.toFixed(2))} track ${b.track.toFixed(2)}`); } }
});
for (const t of Object.keys(BUILD)) test(`vehicles: ${t} is whole and light enough at every distance`, () => {
  for (const q of [0, 1, 2, 3]) {
    const d = make(t, q), b = BUILD[t]; let n = 0; for (const [name, p] of Object.entries(d.parts)) for (const l of Object.values(p)) { const up = name === 'crank' ? b.crank[0] : 0; /* the pedals are drawn around their own axle */ n += l.shown / 3; assert.ok(l.idx.length <= l.shown * 1.35 + 900, `${t} ${q}: what an open car shows on top`); assert.ok(l.pos.every(Number.isFinite), `${t} ${q}: broken shape`); assert.ok(l.idx.every((i) => i < l.n)); for (let i = 0; i < l.pos.length; i += 3) assert.ok(Math.abs(l.pos[i]) < b.W / 2 + 0.45 && l.pos[i + 1] + up > -0.05 && l.pos[i + 1] < b.H + 0.6 && Math.abs(l.pos[i + 2]) < b.L / 2 + 0.6, `${t} ${q}: a point far outside, ${[...l.pos.slice(i, i + 3)].map((x) => x.toFixed(2))}`); }
    assert.ok(n > 0 || b.base, `${t} ${q}: empty`); assert.ok(n < (b.W > 2.05 ? BIG : LIMIT)[q], `${t} ${q}: ${n} triangles`); if (q !== 2 && !b.base && b.plated !== false) assert.ok(d.plates.length >= 1, `${t}: no number plate`);
  }
});
