// The parks: nothing solid on roads, plots or bays, the place for events stays free, and one can walk to every landmark and out of the maze again
import test from 'node:test'; import assert from 'node:assert/strict';
import { PARKS, roadNear } from '../shared/world.js'; import { parkIn, marks } from '../shared/parks.js';
const A = 96, around = (x, z, r) => { const o = { trees: [], lamps: [], solid: [], paths: [], discs: [] }, a = Math.round(x / A), b = Math.round(z / A), n = Math.ceil(r / A) + 1; for (let i = a - n; i <= a + n; i++) for (let j = b - n; j <= b + n; j++) { const q = parkIn(i, j); for (const k in o) o[k].push(...q[k]); } return o; };
const hits = (s, x, z, r) => { const c = Math.cos(s.h || 0), t = Math.sin(s.h || 0), dx = x - s.x, dz = z - s.z, u = Math.abs(dx * c - dz * t), v = Math.abs(dx * t + dz * c); return u < s.W / 2 + r && v < s.L / 2 + r; };
test('every park has its landmark, paths and trees, and its solid things keep off the roads', () => {
  const all = marks(); assert.equal(all.length, PARKS.length);
  for (const m of all) { const q = around(m.x, m.z, 60); assert.ok(q.paths.length > 3, `${m.t}: no paths`); for (const s of q.solid) { const n = roadNear(s.x, s.z, 14); if (n && !n.r?.air) assert.ok(n.d === undefined || n.d > (n.r?.half ?? 0), `${m.t}: something solid on a road at ${s.x | 0},${s.z | 0}`); } }
});
test('the middle of Central Park stays free for events', () => { const p = PARKS.find((q) => /central/i.test(q.name)), q = around(p.x, p.z, 40); for (const s of q.solid) assert.ok(Math.hypot(s.x - p.x, s.z - p.z) > 17, `${s.x},${s.z}`); });
test('a citizen can walk from every landmark to the edge of its park, also out of the maze', () => {
  for (const m of marks()) {
    const S = 0.4, R = 45, q = around(m.x, m.z, 70).solid.filter((s) => Math.hypot(s.x - m.x, s.z - m.z) < 75), n = Math.round(R / S), block = new Uint8Array((2 * n + 1) ** 2), at = (a, b) => (b + n) * (2 * n + 1) + a + n;
    for (const s of q) { const w = Math.hypot(s.W, s.L) / 2 + 0.5; for (let a = Math.floor((s.x - w - m.x) / S); a <= (s.x + w - m.x) / S; a++) for (let b = Math.floor((s.z - w - m.z) / S); b <= (s.z + w - m.z) / S; b++) if (Math.abs(a) <= n && Math.abs(b) <= n && hits(s, m.x + a * S, m.z + b * S, 0.38)) block[at(a, b)] = 1; }
    // walk in from the edge, then every free spot within 24 m of the landmark must have been reached, but for tiny gaps
    const todo = []; for (let a = -n; a <= n; a++) for (const [x, y] of [[a, -n], [a, n], [-n, a], [n, a]]) if (!block[at(x, y)]) { block[at(x, y)] = 2; todo.push([x, y]); }
    while (todo.length) { const [x, y] = todo.pop(); for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (Math.abs(a) <= n && Math.abs(b) <= n && !block[at(a, b)]) { block[at(a, b)] = 2; todo.push([a, b]); } }
    let shut = 0; const r = Math.round(24 / S); for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (!block[at(a, b)]) shut++; assert.ok(shut * S * S < 14, `${m.t}: ${(shut * S * S).toFixed(1)} square metres shut in`);
  }
});
