// The city's places are laid out by hand, so this walks them: nothing solid may stand on a spot the game uses, and every door and desk must be reachable on foot.
import { test } from 'node:test'; import assert from 'node:assert';
import { PRISON } from '../shared/prison.js';
import * as C from '../shared/city.js'; import { SPOTS } from '../shared/life.js'; import { isFree, sizeOf } from '../shared/fittings.js';
const { P, LAND } = C, rooms = C.GROUNDS.flatMap((g) => g.plan.buildings.filter((b) => b.inside).map((b) => ({ g, S: g.site, b })));
const hit = (x, z, r, y = C.landY(x, z)) => C.solidsNear(x, z, r).filter((s) => !s.carOnly && !s.loose && s.y0 < y + 1.2 && s.y1 > y + 0.5 && C.inBox(s, x, z, r));
// everywhere a person can walk to from a starting point, on a grid that lies along a place
function flood(S, u0, v0, w, d, step, from, high) { const N = Math.ceil(w / step), M = Math.ceil(d / step), g = new Uint8Array(N * M), free = (a, c) => { const [x, z] = C.toWorld(S, u0 + a * step, v0 + c * step), y = high ?? C.standY(x, z, S.y + 2); return !hit(x, z, 0.28, y).length; }, a0 = Math.round((from[0] - u0) / step), c0 = Math.round((from[1] - v0) / step), q = [[a0, c0]]; g[c0 * N + a0] = 1; while (q.length) { const [a, c] = q.pop(); for (const [u, v] of [[a + 1, c], [a - 1, c], [a, c + 1], [a, c - 1]]) if (u >= 0 && v >= 0 && u < N && v < M && !g[v * N + u] && free(u, v)) { g[v * N + u] = 1; q.push([u, v]); } } return (x, z, r) => { const a = Math.round((x - u0) / step), c = Math.round((z - v0) / step), e = Math.ceil(r / step); for (let u = -e; u <= e; u++) for (let v = -e; v <= e; v++) if (g[(c + v) * N + a + u]) return true; return false; }; }

test('nothing stands where the game puts people, cars and events', () => {
  for (const [n, o] of Object.entries(C.PLACES)) for (const [k, v] of Object.entries(o)) for (const q of Array.isArray(v) ? v : [v]) { if (typeof q?.x !== 'number' || C.roomAt(q.x, q.z)) continue; assert.equal(hit(q.x, q.z, k === 'garage' ? 1.6 : k === 'rank' ? 1.4 : 0.4).length, 0, `${n} ${k}`); }
  for (const [n, q] of Object.entries(SPOTS)) if (q.x !== undefined) assert.equal(hit(q.x, q.z, 2).length, 0, `event at ${n}`);
  assert.equal(hit(C.SPAWN.x, C.SPAWN.z, 0.5).length, 0);
  for (const q of [C.PLACES.hospitalBed, ...C.PLACES.hospitalBed.more]) { assert.equal(C.roomAt(q.x, q.z)?.b?.room ?? C.roomAt(q.x, q.z)?.room, 'hospital', 'people wake up inside the hospital'); assert.equal(hit(q.x, q.z, 0.45, q.y).length, 0, 'nothing stands where people wake up'); }
});
test('every public building can be reached from the street', () => {
  for (const { S, b, g } of rooms) { if (b.inside.shut || PRISON.inner.includes(b.room)) continue; const o = C.roadNear(S.x, S.z, Math.max(500, S.d), (r) => !r.air && (r.kind !== 'dirt' || g.type === 'borderpost')), at = flood(S, -S.w / 2, -S.d / 2, S.w, S.d + 0.5, 0.5, [0, S.d / 2 - 0.5]); assert.ok(o, g.id); assert.ok(at(b.x + b.inside.door.x, b.z + b.d / 2 - 2, 1.5), `${g.id} ${b.room} ${b.shop ?? ''}`); }
});
test('every desk, bed and counter can be reached from the door', () => {
  assert.ok(rooms.length >= 18); for (const { S, b } of rooms) { const r = b.inside, y = S.y + LAND + (r.base || 0), at = flood(S, b.x - b.w / 2, b.z - b.d / 2, b.w, b.d, 0.25, [b.x + r.door.x, b.z + b.d / 2 - 1.4], y); for (const [k, v] of Object.entries(r.spots)) if (k !== 'cells' && k !== 'prisoner' && k !== 'targets' && !(r.gates && ['bars', 'vaultDoor', 'vaultIn', 'loot', 'control', 'office', 'back'].includes(k))) for (const s of Array.isArray(v[0]) ? v : [v]) assert.ok(at(b.x + s[0], b.z + s[1], /bed|exam/.test(k) ? 1.6 : 0.3), `${b.room} ${k} ${s}`); }
});
test('furniture stands inside the walls and not inside other furniture', () => {
  const seen = new Set(), size = (q) => { const [w, d] = sizeOf(q.t); return q.r % 2 ? [d, w] : [w, d]; };
  for (const { b } of rooms) { const r = b.inside; if (seen.has(b.room)) continue; seen.add(b.room); const I = r.items.filter((q) => !isFree(q.t)); I.forEach((A, i) => { const [w, d] = size(A); assert.ok(Math.abs(A.x) + w / 2 < b.w / 2 - 0.2 && Math.abs(A.z) + d / 2 < b.d / 2 - 0.2, `${b.room}: ${A.t} at ${A.x}, ${A.z} goes through a wall`); for (const B of I.slice(i + 1)) { const [u, v] = size(B); assert.ok(!(Math.abs(A.x - B.x) < (w + u) / 2 - 0.03 && Math.abs(A.z - B.z) < (d + v) / 2 - 0.03), `${b.room}: ${A.t} and ${B.t} at ${A.x}, ${A.z}`); } }); }
  assert.ok(seen.size >= 17, `${seen.size}`);
});
test('plots stay clear of everything the street brings', () => {
  for (let n = 0; n < C.PLOTS_MAX; n += n < 300 ? 1 : 23) { const p = C.plotInfo(n); for (let i = p.i - 1; i <= p.i + 1; i++) for (let j = p.j - 1; j <= p.j + 1; j++) for (const t of C.blockPlan(i, j).props) { const [u, v] = C.toLocal(p, t.x, t.z); assert.ok(Math.abs(u) > C.PLOT.w / 2 || Math.abs(v) > C.PLOT.d / 2, `${t.t} on plot ${n}`); } const g = C.plotGate(n); assert.equal(hit(g.x, g.z, 0.4).length, 0, `gate of plot ${n}`); }
});
