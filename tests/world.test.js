// The world is drawn by a program and kept as data. This checks the whole of it: plots, streets, water, bridges, and that one can get everywhere.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import * as C from '../shared/city.js'; import * as W from '../shared/world.js'; import { hold, BORDER } from '../shared/edge.js'; import { PARKINGS, PARK, bayAt } from '../shared/parking.js';
const all = [...Array(C.PLOTS_MAX).keys()].map((n) => C.plotInfo(n)), some = (l, n) => l.filter((_, i) => i % n === 0);

test('10,000 plots, each found from its middle, level, dry, and off the road', () => {
  assert.equal(all.length, 10000); const S = {};
  for (const p of all) { assert.equal(C.plotAt(p.x, p.z), p.idx); assert.ok(p.address && p.district); }
  for (const p of some(all, 7)) for (const [u, v] of [[0, 0], [-11.5, -16.5], [11.5, -16.5], [11.5, 16.5], [-11.5, 16.5]]) { const [x, z] = C.toWorld(p, u, v), o = C.surface(x, z, Infinity, S); assert.ok(Math.abs(o.y - p.y - C.LAND) < 0.02, `plot ${p.idx} is not level: ${o.y - p.y}`); assert.equal(o.water, null); assert.ok(o.kind !== 'road' && o.kind !== 'deck', `plot ${p.idx} lies on a road`); }
});
test('no two plots overlap, and none lies on a public place', () => {
  const cut = (a, b) => { for (const o of [a, b]) for (const [ax, az] of [[Math.cos(o.h), -Math.sin(o.h)], [Math.sin(o.h), Math.cos(o.h)]]) { const span = (q) => (Math.abs(Math.cos(q.h) * ax - Math.sin(q.h) * az) * q.w + Math.abs(Math.sin(q.h) * ax + Math.cos(q.h) * az) * q.d) / 2; if (Math.abs((a.x - b.x) * ax + (a.z - b.z) * az) > span(a) + span(b) - 0.05) return false; } return true; };
  const grid = new Map(); for (const p of all) { const k = `${Math.floor(p.x / 50)},${Math.floor(p.z / 50)}`; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(p); }
  for (const p of all) { const a = Math.floor(p.x / 50), b = Math.floor(p.z / 50); for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) for (const q of grid.get(`${i},${j}`) || []) if (q.idx > p.idx) assert.ok(!cut(p, q), `plots ${p.idx} and ${q.idx}`); }
  for (const s of Object.values(C.SITES)) for (const p of all) if (Math.hypot(p.x - s.x, p.z - s.z) < Math.hypot(s.w, s.d) / 2 + 22) assert.ok(!cut(p, s), `plot ${p.idx} on ${s.id}`);
});
test('every plot opens onto a street, and every street leads to every other', () => {
  for (const p of all) { const g = C.plotGate(p.idx), o = C.roadNear(g.x, g.z, 60); assert.ok(o && o.d < o.r.half + 9, `plot ${p.idx}: the street is ${o?.d} m away`); assert.ok(Math.abs(g.y - C.landY(g.x, g.z, g.y + 1)) < 1.2, `gate ${p.idx}: ${g.y - C.landY(g.x, g.z, g.y + 1)}`); }
  const seen = new Set([C.JUNCTIONS[0]]), todo = [C.JUNCTIONS[0]]; while (todo.length) { const n = todo.pop(); for (const r of n.e) for (const m of [r.a, r.b]) if (m && !seen.has(m)) { seen.add(m); todo.push(m); } } const lost = C.JUNCTIONS.filter((n) => !seen.has(n) && n.e.some((r) => r.kind !== 'dirt')); assert.equal(lost.length, 0, `${lost.length} junctions nobody can drive to`);
});
test('streets have no steps in them, slopes a bus can climb, and flyovers leave room below', () => {
  const air = C.ROADS.filter((r) => r.air), above = (o) => air.some((a) => { for (let s = 0; s < a.len; s += 4) { const q = C.along(a, s); if (Math.abs(q.x - o.x) < 16 && Math.abs(q.z - o.z) < 16) return true; } return false; }); let steps = [];
  for (const r of C.ROADS) { let was = null; for (let s = 2; s < r.len - 2; s += 3) { const o = C.along(r, s); if (r.kind !== 'dirt' && !r.air) { const y = C.surface(o.x, o.z, o.y + 0.3, {}).y; if (Math.abs(y - o.y) > 0.35 && !above(o)) steps.push(`${r.id} ${r.name} at ${s | 0} of ${r.len | 0}: ${(y - o.y).toFixed(2)}`); } if (was !== null) assert.ok(Math.abs(o.y - was) / 3 < (/road|dirt/.test(r.kind) ? 0.25 : 0.16), `${r.name} at ${s | 0} climbs ${((Math.abs(o.y - was) / 3) * 100) | 0}%`); was = o.y; } }
  assert.deepEqual(steps.slice(0, 5), []);
});
test('no lane of any street is blocked, and nothing stands in front of a gate', () => {
  const inWay = (x, z, y, pad) => C.solidsNear(x, z, 1).filter((o) => !o.loose && o.y0 < y + 1.6 && o.y1 > y + 0.5 && C.inBox(o, x, z, pad));
  for (const r of C.ROADS) for (const way of [1, -1]) for (let s = 6; s < r.len - 6; s += 2) { const q = C.lane(r, s, way), l = inWay(q.x, q.z, q.y, 0.95); assert.equal(l.length, 0, `${r.id} ${r.name} at ${s} of ${r.len | 0}, ${q.x | 0}, ${q.z | 0}: ${JSON.stringify(l[0])}`); }
  for (const p of all) { const g = C.plotGate(p.idx); assert.equal(inWay(g.x, g.z, g.y, 0.5).length, 0, `gate of plot ${p.idx}`); }
});
test('from every stop, car park and public door one can drive to City Hall', () => {
  const H = C.PLACES.gov.door; for (const q of [...C.STOPS, ...some(C.PLACES.parkings, 6), ...Object.values(C.PLACES).map((p) => p?.door).filter(Boolean)]) { const r = C.routeTo(q, H); assert.ok(r.length >= 1, `${q.x}, ${q.z}`); const e = r.at(-1); assert.ok(Math.hypot(e.x - H.x, e.z - H.z) < 140); }
  for (const s of C.STOPS) assert.ok(s.name && s.wait, `stop ${s.id}`);
});
test('the world ends without a hole: nobody gets past the border, wherever they walk', () => {
  const B = C.BOUNDS; for (let k = 0; k < 720; k++) { const a = (k / 720) * Math.PI * 2, x = Math.cos(a) * 9000, z = Math.sin(a) * 9000, [u, v] = hold(x, z); if (C.inCell(x, z)) continue; assert.ok(u >= B.x0 - 1 && u <= B.x1 + 1 && v >= B.z0 - 1 && v <= B.z1 + 1, `${u}, ${v}`); const [p, q] = hold(u, v); assert.ok(Math.hypot(p - u, q - v) < 0.5, 'and stays where it is put'); }
  for (const p of some(all, 11)) { const [x, z] = hold(p.x, p.z); assert.ok(x === p.x && z === p.z, `plot ${p.idx} lies outside`); } for (const s of Object.values(C.SITES)) { const [x, z] = hold(s.x, s.z); assert.ok(x === s.x && z === s.z, s.id); } assert.ok(BORDER);
});
test('car parks: enough of them, with room, apart from each other and from walls', () => {
  assert.ok(PARKINGS.length >= 250); for (const p of PARKINGS) { const all = p.bays; assert.ok(all.length > (p.for === 'air' ? 0 : p.for === 'boat' ? 1 : 2) && p.name && PARK[p.id] === p); assert.equal(bayAt(all.at(-1)).k, p); all.forEach((a, i) => all.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 2.75)));
    for (const b of p.bays) { assert.ok(b.wid >= 2.8 && b.len >= 5.5); for (const [u, v] of [[0, 0], [-1.4, -2.7], [1.4, -2.7], [1.4, 2.7], [-1.4, 2.7]]) { const [x, z] = C.toWorld({ x: b.x, z: b.z, h: b.h }, u, v), o = C.roadNear(x, z, 40); assert.ok(!o || o.d > o.r.half + o.r.walk, `${p.name} bay ${b.n} lies on ${o?.r.name}`); } const hit = C.solidsNear(b.x, b.z, 1).filter((o) => !o.loose && o.W && !(p.for === 'air' && o.y1 < b.y + 0.3) && C.inBox(o, b.x, b.z, 0.9)); assert.equal(hit.length, 0, `${p.name} bay ${b.n}`); assert.ok(p.for === 'boat' || Math.abs((p.for === 'air' ? C.standY(b.x, b.z, b.y + 0.3) : C.landY(b.x, b.z)) - b.y) < 0.05, `${p.name} bay ${b.n} lies on the ground`); }
    // from the lot straight out to the street nothing is in the way
    if (p.site) continue; // on the ground of a public place, whose own test drives out
    for (let u = p.d / 2 - 4; u < p.d / 2 + 3; u += 0.5) for (const w of [-1.6, 1.6]) { const x = p.x + Math.sin(p.h) * u + Math.cos(p.h) * w, z = p.z + Math.cos(p.h) * u - Math.sin(p.h) * w; assert.equal(C.solidsNear(x, z, 1).filter((o) => !o.loose && o.W && C.inBox(o, x, z, 0.8)).length, 0, `way out of ${p.name}`); } }
});
test('no road ends in the open: a dead end has a place to turn, meets a flyover, leads into a public place, or leaves the city, and no two streets lie side by side', () => {
  const air = W.ROADS.filter((r) => r.air), loose = [], twice = [];
  for (const n of W.JUNCTIONS) { if (n.e.length !== 1) continue; const r = n.e[0], near = W.roadNear(n.x, n.z, 30, (q) => q !== r && !q.air); if (near && near.d < r.half + near.r.half + 3) loose.push(`${r.name} ${n.x | 0} ${n.z | 0} stops ${near.d.toFixed(0)} m short of ${near.r.name}`); else if (!n.bulb && !['dirt', 'highway'].includes(r.kind) && !Object.values(W.SITES).some((q) => { const [u, v] = W.toLocal(q, n.x, n.z); return Math.abs(u) < q.w / 2 + 6 && Math.abs(v) < q.d / 2 + 6; }) && !air.some((q) => [q.p[0], q.p.at(-1)].some((e) => Math.hypot(e[0] - n.x, e[1] - n.z) < 3))) loose.push(`${r.name} ${n.x | 0} ${n.z | 0}`); }
  for (const r of W.ROADS) { if (r.air) continue; let run = 0; for (let s = 4; s < r.len - 4 && run < 36; s += 4) { const a = W.along(r, s, {}), o = W.roadNear(a.x, a.z, 30, (q) => q !== r && !q.air), b = o && W.along(o.r, o.s, {}); run = o && o.d < r.half + o.r.half - 1.2 && Math.abs(a.dx * b.dx + a.dz * b.dz) > 0.6 && ![r.a, r.b].some((j) => Math.hypot(j.x - a.x, j.z - a.z) < Math.max(22, (r.half + o.r.half) * 1.9)) ? run + 4 : 0; } if (run >= 36) twice.push(`${r.name} beside another`); }
  assert.deepEqual(loose, []); assert.deepEqual(twice, []);
});
test('cash machines in every district, and a counter with room for the receptionist and the visitor in every office', () => {
  const m = C.PLACES.atms, blocked = (x, z, y) => C.solidsNear(x, z, 0.3).some((s) => !s.low && C.inBox(s, x, z, 0.12) && s.y1 > y + 0.6 && s.y0 < y + 1.5); assert.ok(m.length >= 25); assert.equal(new Set(m.map((a) => a.id)).size, m.length);
  assert.ok(new Set(m.map((a) => C.districtAt(a.x, a.z))).size >= 22, 'in most districts'); for (const a of m) { assert.ok(Number.isFinite(a.y + a.h) && a.name, a.id); assert.ok(!blocked(a.x, a.z, a.y), `somebody can stand at ${a.name}`); assert.ok(!C.onRoad(a.x, a.z), `${a.name} is on the road`); const x = a.x + Math.sin(a.h) * 1.1, z = a.z + Math.cos(a.h) * 1.1; if (a.box) assert.ok(blocked(x, z, a.y), `the machine of ${a.name} is in front`); }
  for (const k of ['gov', 'medical', 'police', 'fire', 'roads', 'courier', 'dealer', 'bank', 'school', 'sports', 'utility', 'transport', 'hotel', 'agency', 'fbi']) { const r = C.PLACES[k].reception, near = (d) => C.solidsNear(r.x + Math.sin(r.h) * d, r.z + Math.cos(r.h) * d, 0.3).some((s) => C.inBox(s, r.x + Math.sin(r.h) * d, r.z + Math.cos(r.h) * d, 0.05) && s.y1 > r.y + 0.6 && s.y0 < r.y + 1.5); assert.ok(!near(0), `${k}: nobody can stand behind the counter`); assert.ok(near(1.05) || near(1.3), `${k}: no counter in front`); assert.ok([1.8, 2.2, 2.5].some((d) => !near(d)), `${k}: no room for a visitor`); }
  for (const k of ['gov', 'medical', 'police', 'fire', 'roads', 'courier', 'school', 'utility', 'transport', 'fbi']) for (const s of ['door', 'reception', 'duty', 'lockers', 'office', 'meeting', 'storage', 'garage']) assert.ok(C.PLACES[k][s], `${k}.${s}`);
});
test('the pillars of a flyover stand beside the lanes, also of a bridge below it', () => { let n = 0; for (const r of W.ROADS) for (const d of r.decks) { const gap = W.pillarGap(r); for (let s = d[0] + gap / 2; s < d[1]; s += gap) for (const p of W.pillarsOf(r, s)) { n++; const o = W.surface(p.x, p.z, p.y - 1.2, {}); assert.ok(!((o.kind === 'road' || o.kind === 'deck') && o.y < p.y - 2), `${r.name}: a pillar at ${p.x | 0}, ${p.z | 0} stands on ${W.ROADS[o.road]?.name}`); } } assert.ok(n > 400); });
test('a track has ruts and humps, the same for wheels as for the eye, and runs out level where it meets a street', () => {
  let deep = 0, n = 0; const S = {}; for (const r of W.ROADS) { if (r.kind !== 'dirt') continue; assert.equal(W.ruts(r, r.t0 || 0, 1.05), 0); assert.equal(W.ruts(r, r.len - (r.t1 || 0), 1.05), 0); for (let s = 12; s < r.len - 12; s += 7) for (const o of [-3.55, -1.05, 0, 1.05, 3.55]) { const u = W.ruts(r, s, o); assert.ok(Math.abs(u) < 0.36, `${r.name} ${u}`); if (Math.abs(o) > 3.5) assert.equal(u, 0); deep = Math.min(deep, u); const p = W.along(r, s, {}); W.surface(p.x + p.dz * o, p.z - p.dx * o, p.y + 1, S); if (S.kind === 'dirt' && S.road === r.id && !S.deck && Math.abs(o) < 3) { n++; assert.ok(Math.abs(S.y - p.y - u) < 0.12, `${r.name} at ${s}: ${S.y - p.y} and ${u}`); assert.ok(S.ny > 0.8); } } }
  assert.ok(deep < -0.12 && n > 5000, `${deep} ${n}`);
});
test('the big roads are wide, and none of them reaches into a home', () => {
  assert.ok(W.KINDS.highway.half >= 12 && W.KINDS.avenue.half >= 8); for (const r of W.ROADS) { if (r.air || !['highway', 'avenue'].includes(r.kind)) continue; for (let s = 0; s <= r.len; s += 5) { const p = W.along(r, s, {}); for (const e of [1, -1]) { const w = (r.half + (r.kind === 'highway' ? 0.6 : r.walk - 0.2)) * e, q = W.padAt(p.x + p.dz * w, p.z - p.dx * w); assert.ok(!q, `${r.name} ${r.id} at ${s} in ${q?.t} ${q?.idx ?? q?.id}`); } } }
});

test('trees of a wood keep a distance from each other, across the edges of squares too', async () => {
  const { wild } = await import('../shared/roadside.js'), l = []; for (let i = -34; i < -29; i++) for (let j = -10; j < -5; j++) l.push(...wild(i, j)); let least = 99;
  for (let a = 0; a < l.length; a++) for (let b = 0; b < a; b++) least = Math.min(least, Math.hypot(l[a].x - l[b].x, l[a].z - l[b].z)); assert.ok(l.length > 500, `only ${l.length} trees`); assert.ok(least > 4.59, `two trees ${least.toFixed(2)} m apart`);
});
test('no two streets leave a junction in the same direction', () => {
  for (const n of W.JUNCTIONS) if (n.arms.length > 2) for (const a of n.arms) for (const b of n.arms) if (a !== b) { const d = Math.abs(Math.atan2(Math.sin(a.a - b.a), Math.cos(a.a - b.a))); assert.ok(d > 0.17, `${a.r.name} and ${b.r.name} at ${n.x | 0}, ${n.z | 0}`); }
});
