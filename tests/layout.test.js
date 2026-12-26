// The city map is made by hand, so this walks it: nothing solid may stand on a spot the game uses, and every door and desk must be reachable on foot.
import { test } from 'node:test'; import assert from 'node:assert';
import * as C from '../shared/city.js'; import { SPOTS } from '../shared/life.js'; import { isFree, sizeOf } from '../shared/fittings.js';
const { P, LAND } = C, R = [-3, -2, -1, 0, 1, 2, 3], blocks = [...R.flatMap((i) => R.map((j) => C.blockPlan(i, j))), C.blockPlan(3, -4), C.blockPlan(2, C.CELLS.j)];
const hit = (x, z, r) => C.blockPlan(Math.round(x / P), Math.round(z / P)).solid.filter((s) => !s.carOnly && s.y0 < 1.2 && s.y1 > 0.4 && x + r > s.x0 && x - r < s.x1 && z + r > s.z0 && z - r < s.z1);
// everywhere a person can walk to from a starting point, on a grid
function flood(x0, z0, w, d, step, solids, from) { const N = Math.ceil(w / step), M = Math.ceil(d / step), g = new Uint8Array(N * M), free = (a, c) => { const x = x0 + a * step, z = z0 + c * step; return !solids.some((s) => x + 0.28 > s.x0 && x - 0.28 < s.x1 && z + 0.28 > s.z0 && z - 0.28 < s.z1); }, a0 = Math.round((from[0] - x0) / step), c0 = Math.round((from[1] - z0) / step), q = [[a0, c0]]; g[c0 * N + a0] = 1; while (q.length) { const [a, c] = q.pop(); for (const [u, v] of [[a + 1, c], [a - 1, c], [a, c + 1], [a, c - 1]]) if (u >= 0 && v >= 0 && u < N && v < M && !g[v * N + u] && free(u, v)) { g[v * N + u] = 1; q.push([u, v]); } } return (x, z, r) => { const a = Math.round((x - x0) / step), c = Math.round((z - z0) / step), e = Math.ceil(r / step); for (let u = -e; u <= e; u++) for (let v = -e; v <= e; v++) if (g[(c + v) * N + a + u]) return true; return false; }; }

test('nothing stands where the game puts people, cars and events', () => {
  for (const [n, o] of Object.entries(C.PLACES)) for (const [k, v] of Object.entries(o)) for (const q of Array.isArray(v) ? v : [v]) { if (typeof q?.x !== 'number' || C.roomAt(q.x, q.z)) continue; assert.equal(hit(q.x, q.z, k === 'garage' ? 1.6 : k === 'rank' ? 1.4 : 0.4).length, 0, `${n} ${k}`); }
  for (const [n, q] of Object.entries(SPOTS)) if (q.x !== undefined) assert.equal(hit(q.x, q.z, 2).length, 0, `event at ${n}`);
  assert.equal(hit(C.SPAWN.x, C.SPAWN.z, 0.5).length, 0);
});
test('every public building can be reached from the pavement', () => {
  for (const pl of blocks) { if (!pl.buildings.some((b) => b.inside)) continue; const at = flood(pl.x - 43, pl.z - 43, 86, 86, 0.5, pl.solid.filter((s) => s.y0 < 1.2 && s.y1 > 0.45 && !s.carOnly), [pl.x - 43, pl.z - 43]); for (const b of pl.buildings) if (b.inside && !b.inside.shut) assert.ok(at(b.x + b.inside.door.x, b.z + b.d / 2 - 2, 1.5), `${pl.type} ${b.shop ?? ''}`); }
});
test('every desk, bed and counter can be reached from the door', () => {
  for (const pl of blocks) for (const b of pl.buildings) { const r = b.inside; if (!r) continue; const y = LAND + (r.base || 0), at = flood(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d, 0.25, pl.solid.filter((s) => !s.carOnly && s.y0 < y + 1.2 && s.y1 > y + 0.45), [b.x + r.door.x, b.z + b.d / 2 - 1.4]); for (const [k, v] of Object.entries(r.spots)) if (k !== 'cells') for (const s of Array.isArray(v[0]) ? v : [v]) assert.ok(at(b.x + s[0], b.z + s[1], /bed|exam/.test(k) ? 1.6 : 0.3), `${b.room} ${k} ${s}`); }
});
test('furniture stands inside the walls and not inside other furniture', () => {
  const seen = new Set(), size = (q) => { const [w, d] = sizeOf(q.t); return q.r % 2 ? [d, w] : [w, d]; };
  for (const pl of blocks) for (const b of pl.buildings) { const r = b.inside; if (!r || seen.has(b.room)) continue; seen.add(b.room); const I = r.items.filter((q) => !isFree(q.t)); I.forEach((A, i) => { const [w, d] = size(A); assert.ok(Math.abs(A.x) + w / 2 < b.w / 2 - 0.2 && Math.abs(A.z) + d / 2 < b.d / 2 - 0.2, `${b.room}: ${A.t} at ${A.x}, ${A.z} goes through a wall`); for (const B of I.slice(i + 1)) { const [u, v] = size(B); assert.ok(!(Math.abs(A.x - B.x) < (w + u) / 2 - 0.03 && Math.abs(A.z - B.z) < (d + v) / 2 - 0.03), `${b.room}: ${A.t} and ${B.t} at ${A.x}, ${A.z}`); } }); }
  assert.equal(seen.size, 19);
});
test('plots stay clear of everything the street brings', () => {
  for (let n = 0; n < 180; n++) { const p = C.plotInfo(n), pl = C.blockPlan(p.i, p.j); for (const t of [...pl.trees, ...pl.props]) assert.ok(Math.abs(t.x - p.x) > C.PLOT.w / 2 || Math.abs(t.z - p.z) > C.PLOT.d / 2, `${t.t || 'tree'} on plot ${n}`); const g = C.plotGate(n); assert.equal(hit(g.x, g.z, 0.4).length, 0, `gate of plot ${n}`); }
});
