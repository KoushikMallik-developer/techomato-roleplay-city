// The prison: whoever is inside can walk to everything there and to nothing else.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { still } from './helpers.js';
import { walled, mayStep, heightFor } from '../server/systems/steps.js';
import { PLACES, SITES, toLocal, standY } from '../shared/city.js';
import { PRISON } from '../shared/prison.js';

test('nobody walks out of the prison, and everything in it can be reached', async () => {
  const c = await still(); after(() => c.app.close()); const g = c.game, P = PLACES.prison, S = 0.3, key = (i, j) => `${i},${j}`, site = SITES.prison, F = PRISON.fence;
  const flood = (q, far) => { const seen = new Map(), k = [Math.round(q.x / S), Math.round(q.z / S)]; let edge = [k], n = 0; seen.set(key(...k), 1); while (edge.length && n < far) { const next = []; for (const [i, j] of edge) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const m = key(i + a, j + b); if (seen.has(m)) continue; seen.set(m, 0); const x = (i + a) * S, z = (j + b) * S, y = standY(x, z); if (Math.abs(y - standY(i * S, j * S)) < 0.6 && !walled(g, x, z, y)) { seen.set(m, 1); next.push([i + a, j + b]); n++; } } edge = next; } return seen; };
  const inside = flood(P.pass.in, 400000); let n = 0; for (const [k, v] of inside) if (v) { n++; const [i, j] = k.split(',').map(Number), [u, w] = toLocal(site, i * S, j * S); assert.ok(Math.abs(u) < F.x && w > F.back && w < F.front, `out at ${u.toFixed(1)}, ${w.toFixed(1)}`); } assert.ok(n > 20000, `${n}`);
  const near = (set, q, r = 1.5) => { const m = Math.ceil(r / S), a = Math.round(q.x / S), b = Math.round(q.z / S); for (let i = -m; i <= m; i++) for (let j = -m; j <= m; j++) if (Math.hypot(i, j) * S <= r && set.get(key(a + i, b + j))) return true; return false; };
  const walk = (o, name) => { if (Array.isArray(o)) o.forEach((q, i) => walk(q, `${name}.${i}`)); else if (Number.isFinite(o?.x) && Number.isFinite(o.z)) assert.ok(near(inside, o), `${name} cannot be reached`); else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) walk(v, `${name}.${k}`); };
  for (const k of PRISON.closed) if (!['prisoner', 'visit', 'pass'].includes(k)) walk(P[k], k); assert.equal(P.cells.length, 24);
  // the side of the glass where prisoners sit has no way out at all
  for (const q of P.prisoner) { const s = flood(q, 60000), l = [...s.values()].filter(Boolean).length; assert.ok(l < 3000, `${l}`); assert.ok(!near(s, P.reception) && !near(s, P.duty)); }
  // and nobody steps through the fence or the wall, however it is asked
  for (let u = -60; u <= 60; u += 0.9) for (const [a, b] of [[F.front - 0.6, F.front + 0.6], [PRISON.wall.front - 0.6, PRISON.wall.front + 0.6], [F.back + 0.6, F.back - 0.6]]) { const { spotOf } = await import('../shared/city.js'), p = spotOf('prison', u, a), q = spotOf('prison', u, b); if ((a > 26 && Math.abs(u - 30) < 9) || (u > -52 && u < 0 && a > 26)) continue; assert.ok(!mayStep(g, { x: p.x, z: p.z, y: standY(p.x, p.z) }, q, standY(q.x, q.z), 4), `through at ${u}, ${a}`); }
});
test('a cheat who hovers as high as the city allows and climbs on everything stays in as well', () => {
  const g = { plots: new Map(), owned: new Set(), odd() {} }, F = PRISON.fence, S = 0.75, q0 = PLACES.prison.pass.in, y0 = standY(q0.x, q0.z), seen = new Set(), list = [{ x: q0.x, z: q0.z, y: y0, base: y0 }]; let n = 0;
  for (let i = 0; i < list.length; i++) { const s = list[i]; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const x = (Math.round(s.x / S) + a) * S, z = (Math.round(s.z / S) + b) * S, d = Math.hypot(x - s.x, z - s.z); for (const want of [standY(x, z, s.y + 0.5), s.base + 1.45]) {
    const p = { ...s, air: null }, y = heightFor(g, p, { x, z, y: want }, 0); n++; if (!mayStep(g, { x: s.x, z: s.z, y: s.y, base: p.base }, { x, z }, y, d * 1.2 + 0.9)) continue; const base = p.base ?? y, k = `${Math.round(x / S)},${Math.round(z / S)},${Math.round(y)},${Math.round(base)}`; if (seen.has(k)) continue; seen.add(k); const [u, w] = toLocal(SITES.prison, x, z); assert.ok(Math.abs(u) < F.x + 0.5 && w > F.back - 0.5 && w < F.front + 0.5, `out at ${u.toFixed(1)}, ${w.toFixed(1)}, ${(y - y0).toFixed(1)} m up`); list.push({ x, z, y, base }); } } }
  assert.ok(list.length > 10000, `${list.length} places, ${n} steps`);
});
