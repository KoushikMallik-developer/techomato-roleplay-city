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
    const d = make(t, q), b = BUILD[t], K = b.craft, reach = K === 'air' ? 6.5 : K ? 1.7 : 0.45, under = K ? -1.6 : -0.05, over = K ? 2.8 : 0.6, along = K === 'air' ? 5.4 : 0.6; /* a rotor and oars reach out, a mast stands high, a hull lies below the water */ let n = 0; for (const [name, p] of Object.entries(d.parts)) for (const l of Object.values(p)) { const up = name === 'crank' ? b.crank[0] : 0; /* the pedals are drawn around their own axle */ n += l.shown / 3; assert.ok(l.idx.length <= l.shown * 1.35 + 900, `${t} ${q}: what an open car shows on top`); assert.ok(l.pos.every(Number.isFinite), `${t} ${q}: broken shape`); assert.ok(l.idx.every((i) => i < l.n)); for (let i = 0; i < l.pos.length; i += 3) assert.ok(Math.abs(l.pos[i]) < b.W / 2 + reach && l.pos[i + 1] + up > under && l.pos[i + 1] < b.H + over && Math.abs(l.pos[i + 2]) < b.L / 2 + along, `${t} ${q}: a point far outside, ${[...l.pos.slice(i, i + 3)].map((x) => x.toFixed(2))}`); }
    assert.ok(n > 0 || b.base, `${t} ${q}: empty`); assert.ok(n < (b.W > 2.05 ? BIG : LIMIT)[q], `${t} ${q}: ${n} triangles`); if (q !== 2 && !b.base && !K && b.plated !== false) assert.ok(d.plates.length >= 1, `${t}: no number plate`);
  }
});

test('one can see through the windscreen of every car: no sheet metal in front of the glass', async () => {
  const { SHAPES } = await import('../client/src/vehicles/models.js'); const hit = (d, x, y) => { let best = -1e9; const P = d.pos, I = d.idx || d.index, n = I ? I.length : P.length / 3; for (let i = 0; i < n; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => (I ? I[i + k] : i + k) * 3), X = [P[a], P[b], P[c]], Y = [P[a + 1], P[b + 1], P[c + 1]], D = (Y[1] - Y[2]) * (X[0] - X[2]) + (X[2] - X[1]) * (Y[0] - Y[2]); if (Math.abs(D) < 1e-12) continue; const u = ((Y[1] - Y[2]) * (x - X[2]) + (X[2] - X[1]) * (y - Y[2])) / D, v = ((Y[2] - Y[0]) * (x - X[2]) + (X[0] - X[2]) * (y - Y[2])) / D; if (u < 0 || v < 0 || u + v > 1) continue; best = Math.max(best, u * P[a + 2] + v * P[b + 2] + (1 - u - v) * P[c + 2]); } return best; };
  for (const [t, s] of Object.entries(SHAPES)) { const o = make(t, 0), all = Object.values(o.parts), ys = s.screen.map((p) => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys); let clear = 0, n = 0; for (const x of [-0.5, -0.3, -0.12, 0.12, 0.3, 0.5]) for (const f of [0.35, 0.5, 0.65]) { const y = y0 + (y1 - y0) * f, g = Math.max(...all.map((p) => (p.glass ? hit(p.glass, x, y) : -1e9))), m = Math.max(...all.map((p) => (p.solid ? hit(p.solid, x, y) : -1e9))); n++; if (g > m) clear++; } assert.ok(clear / n > 0.75, `${t}: ${clear} of ${n} looks go through the glass`); }
});
