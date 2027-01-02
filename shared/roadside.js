// What stands along the streets: trees, lamps, traffic lights, stop signs, power poles, hydrants, benches, letter boxes.
// Worked out from the map, so the server and every browser know the same solid things.
import { AREA, SITES, LAND, PLOTS, near, along, surface, hash2, toWorld, padAt, districtAt, groundAt, landUse, roadNear, riverAt } from './world.js';
import { noise } from './terrain.js';
import { lanesOf } from './lanes.js';
import { FUEL } from './lots.js';
import { feetIn, clearOf } from './gates.js';
import { parkIn, parkAt } from './parks.js';
import { shoreIn, built } from './shore.js';

const WATCH = Object.values(SITES).filter((s) => s.id.startsWith('post_')); // the army keeps the view around its posts free
const S = {}, on = (x, z, kind) => { surface(x, z, Infinity, S); return S.kind === kind && !S.deck ? S.y : null; };
// green for the two arms that lie across from each other, one pair after the other. Seconds
export const PHASE = { green: 14, amber: 3, clear: 2 }; const TURN = PHASE.green + PHASE.amber + PHASE.clear;
export const hasLights = (n) => n.arms.length >= 3 && n.arms.length < 6 && n.arms.some((a) => a.r.kind === 'avenue') && n.arms.filter((a) => a.r.kind !== 'lane').length >= 3;
// the group of an arm: arms that point the same way or opposite ways have green together
export function phaseOf(n, arm) { if (!n.groups) { const a0 = n.arms.reduce((p, q) => (q.r.half > p.r.half ? q : p)).a; n.groups = n.arms.map((a) => (Math.abs(Math.cos(a.a - a0)) > 0.72 ? 0 : 1)); } return n.groups[n.arms.indexOf(arm)]; }
// 'g', 'a' or 'r' for cars that come along this arm. t: seconds since any fixed moment, the same for everybody
export function lightAt(n, arm, t) { const g = phaseOf(n, arm), c = (t + n.id * 5.3) % (TURN * 2), u = c - g * TURN; return u >= 0 && u < PHASE.green ? 'g' : u >= PHASE.green && u < PHASE.green + PHASE.amber ? 'a' : 'r'; }

const done = new Map();
// { trees: [{ x, y, z, s, k }], lamps, poles, signs, signals, things, solid } of one square
export function roadside(i, j) {
  const key = i * 4096 + j; let o = done.get(key); if (o) return o; if (done.size > 900) done.clear(); o = { trees: [], lamps: [], poles: [], signs: [], signals: [], things: [], solid: [] }; done.set(key, o); const at = near(i, j), post = (x, z, y, r, h, low) => o.solid.push({ x, z, h: 0, W: r * 2, L: r * 2, y0: y - 0.5, y1: y + h, low });
  // trees stand where two lots meet, close to the kerb, so gates and drives stay free
  for (const p of [...at.plots, ...at.houses, ...at.shops]) {
    if (FUEL.has(p.id) && p.t === 'shop') continue; const shop = p.t === 'shop', r = hash2(Math.round(p.x), Math.round(p.z), 401); if (shop ? r > 0.72 : r > 0.8) continue; const xs = shop && p.w > 27 ? [-p.w / 2 + 0.4, 0.4 + p.w * 0.02 + 5.2] : [-p.w / 2 + 0.4];
    for (const u of xs) for (const reach of [3.1, 2.25, 1.85, 1.5]) { const [x, z] = toWorld(p, u, p.d / 2 + reach), y = on(x, z, 'pave'); if (y === null) continue; const [fx, fz] = toWorld(p, u, p.d / 2 + reach + 1.15); if (on(fx, fz, 'road') === null && reach > 1.6) continue; const q = hash2(Math.round(x * 3), Math.round(z * 3), 402); o.trees.push({ x, y, z, s: shop ? 0.85 + q * 0.35 : 1 + q * 0.6, k: q < (shop ? 0.35 : 0.7) ? 0 : 1, pit: shop, road: p.road }); post(x, z, y, 0.2, 4); break; }
    const g2 = hash2(Math.round(p.x), Math.round(p.z), 407) * 0.6; if (!shop && g2 < 0.5 && p.t === 'house') { const r = g2, u = r < 0.25 ? 1 : -1, [x, z] = toWorld(p, u * (p.w / 2 - 2.4), -p.d / 2 + 3 + r * 6); o.trees.push({ x, y: p.y + LAND, z, s: 1.1 + r * 1.2, k: r < 0.3 ? 0 : 1 }); post(x, z, p.y, 0.25, 4); }
  }
  const seen = new Set(); for (const { r } of at.segs) { if (seen.has(r) || r.air || r.kind === 'dirt' || r.kind === 'road') continue; seen.add(r); const big = r.kind === 'avenue' || r.kind === 'highway', gap = big ? 34 : 38, a = (r.t0 || 0) + 5, b = r.len - (r.t1 || 0) - 5; if (b - a < 6) continue; const n = Math.max(1, Math.floor((b - a) / gap)), home = !big && hash2(r.id, 2, 403) < 0.6;
    for (let q = 0; q <= n; q++) { const s = a + ((b - a) * (q + 0.5)) / (n + 1), p = along(r, s); if (Math.round(p.x / AREA) !== i || Math.round(p.z / AREA) !== j) continue; const f = q % 2 ? 1 : -1; for (const w of big ? [1, -1] : [f]) { const off = (r.half + Math.min(0.55, r.walk * 0.4)) * w, x = p.x + p.dz * off, z = p.z - p.dx * off, h = Math.atan2(-p.dz * w, p.dx * w); if (r.kind !== 'highway' && nearGate(x, z)) continue; o.lamps.push({ x, z, y: p.y + LAND, h, big }); post(x, z, p.y, 0.14, 7); }
      if (home && !big) { const x = p.x + p.dz * (r.half + r.walk - 0.35), z = p.z - p.dx * (r.half + r.walk - 0.35); if (on(x, z, 'pave') !== null) { o.poles.push({ x, z, y: S.y, h: Math.atan2(p.dx, p.dz), r: r.id, q }); post(x, z, S.y, 0.2, 9); } }
      const g = hash2(r.id, q, 404); if (g < 0.5) { const w = g < 0.25 ? 1 : -1, s2 = Math.min(b, s + 7), e = along(r, s2), off = (r.half + 0.6) * w, x = e.x + e.dz * off, z = e.z - e.dx * off; if (Math.round(x / AREA) === i && Math.round(z / AREA) === j && on(x, z, 'pave') !== null && !nearGate(x, z)) { const t = g < 0.14 ? 'hydrant' : g < 0.24 && big ? 'postbox' : g < 0.36 ? 'bin' : big ? 'seat' : 'hydrant'; o.things.push({ t, x, z, y: S.y, h: Math.atan2(-e.dz * w, e.dx * w) }); post(x, z, S.y, 0.3, 1, true); } } } }
  // green between the lots of the suburbs: rows of trees behind the pavement where nobody lives, and loose groups on the meadows between the houses
  let homes = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) homes += near(i + a, j + b).houses.length + near(i + a, j + b).plots.length; if (homes > 7) {
    const grass = (x, z, R) => { for (let n = 0; n < 5; n++) { const X = x + (n ? Math.cos(n * 1.571) * R : 0), Z = z + (n ? Math.sin(n * 1.571) * R : 0); if (padAt(X, Z) || surface(X, Z, Infinity, S).kind !== 'grass' || S.road >= 0 || S.water !== null || S.deck || S.ny < 0.85) return false; } return !parkAt(x, z) && !built(x, z, 1.5) && !(riverAt(x, z)?.d < 5); }, mine = (x, z) => Math.round(x / AREA) === i && Math.round(z / AREA) === j, free = (x, z, R) => !nearGate(x, z) && o.trees.every((t) => (t.x - x) ** 2 + (t.z - z) ** 2 > R * R) && [o.lamps, o.poles].every((l) => l.every((t) => (t.x - x) ** 2 + (t.z - z) ** 2 > 9));
    const grow = (x, z, s, k, road) => { surface(x, z, Infinity, S); o.trees.push({ x, y: S.y - 0.05, z, s, k, road, town: true }); post(x, z, S.y, 0.22, 4); };
    for (const r of seen) { if (r.kind === 'highway') continue; const gap = 13 + hash2(r.id, 3, 408) * 4, a = (r.t0 || 0) + 9, b = r.len - (r.t1 || 0) - 9; for (let s = a, q = 0; s < b; s += gap, q++) { const p = along(r, s); for (const w of [1, -1]) { const g = hash2(r.id * 2 + (w > 0 ? 1 : 0), q, 409); if (g > 0.82) continue; const off = (r.half + r.walk + 1.7 + g) * w, x = p.x + p.dz * off, z = p.z - p.dx * off; if (mine(x, z) && free(x, z, 7) && grass(x, z, 1.1)) grow(x, z, 1.05 + g * 0.6, g < 0.5 ? 0 : 1, r.id); } } }
    for (let a = 0; a < 10; a++) for (let b = 0; b < 10; b++) { const X = i * 10 + a, Z = j * 10 + b, x = (i - 0.5) * AREA + (a + 0.1 + 0.8 * hash2(X, Z, 431)) * 9.6, z = (j - 0.5) * AREA + (b + 0.1 + 0.8 * hash2(X, Z, 432)) * 9.6, n = noise(x / 34, z / 34, 433), q = hash2(X, Z, 434); if (q > 0.16 + 0.55 * Math.max(0, n) || padAt(x, z) || !free(x, z, 5) || !grass(x, z, 1.6)) continue; const e = roadNear(x, z, 12, () => true); if (e && e.d < e.r.half + e.r.walk + 2.5) continue; grow(x, z, 0.95 + hash2(X, Z, 435) * 0.8, hash2(X, Z, 436) < 0.5 ? 0 : 1, undefined); } }
  // the trees on the green strips of the boulevards
  for (const r of seen) { const l = lanesOf(r); for (const [a, b] of l.median) { const n = Math.max(1, Math.round((b - a) / 17)); for (let q = 0; q < n; q++) { const p = along(r, a + ((b - a) * (q + 0.5)) / n); if (Math.round(p.x / AREA) !== i || Math.round(p.z / AREA) !== j) continue; const g = hash2(r.id, q + Math.round(a), 405); o.trees.push({ x: p.x, y: p.y + 0.1, z: p.z, s: 1.15 + g * 0.3, k: 0, road: r.id, grows: l.tree, strip: true }); post(p.x, p.z, p.y, 0.2, 4); o.solid.at(-1).strip = true; } } }
  for (const n of at.junctions) { if (n.arms.length < 3) continue; const lights = hasLights(n), top = Math.max(...n.arms.map((a) => a.r.half)); for (const arm of n.arms) { const r = arm.r; if (r.kind === 'dirt' || r.kind === 'highway' || (!lights && r.half >= top && r.kind !== 'lane')) continue; const s = arm.out > 0 ? arm.T + 1 : r.len - arm.T - 1, p = along(r, s), dx = p.dx * arm.out, dz = p.dz * arm.out, off = r.half + 0.5; // cars that come in keep to their left: seen from the middle of the junction, on the right hand of the arm
      const x = p.x - dz * off, z = p.z + dx * off; if (on(x, z, 'pave') === null) continue; const h = Math.atan2(dx, dz); if (lights) { o.signals.push({ n, arm, x, z, y: S.y, h, reach: Math.max(3, r.half * 0.62) }); post(x, z, S.y, 0.16, 6.5); } else { o.signs.push({ x, z, y: S.y, h, t: 'stop' }); post(x, z, S.y, 0.08, 2.4, true); } } }
  // the open squares between the towers: trees in grates and in raised beds, benches and small lamps, in line with the street
  const X0 = (i - 0.5) * AREA, Z0 = (j - 0.5) * AREA; if (landUse(i * AREA, j * AREA) === 'city' || landUse(X0, Z0) === 'city' || landUse(X0 + AREA, Z0 + AREA) === 'city' || landUse(X0 + AREA, Z0) === 'city' || landUse(X0, Z0 + AREA) === 'city') for (let a = 0; a < 15; a++) for (let b = 0; b < 15; b++) {
    const g = 6.4, u = i * 15 + a, v = j * 15 + b, x = X0 + (a + 0.5 + (hash2(u, v, 421) - 0.5) * 0.3) * g, z = Z0 + (b + 0.5 + (hash2(u, v, 422) - 0.5) * 0.3) * g, q = hash2(u, v, 423), t = q < 0.26 ? 'bed' : q < 0.5 ? 'tree' : q < 0.64 ? 'seat' : q < 0.72 ? 'globe' : q < 0.76 ? 'bin' : null; if (!t || landUse(x, z) !== 'city') continue;
    const open = (R) => { for (let n = 0; n < 9; n++) { const X = x + (n < 8 ? Math.cos(n * 0.785) * R : 0), Z = z + (n < 8 ? Math.sin(n * 0.785) * R : 0); surface(X, Z, Infinity, S); if (S.kind !== 'pave' || S.road >= 0 || S.water !== null || S.ny < 0.97 || padAt(X, Z)) return false; } return true; }; if (!open(t === 'bed' ? 3 : 1.9)) continue; surface(x, z, Infinity, S); const y = S.y, r = roadNear(x, z, 90), p = r ? along(r.r, r.s) : null, h = p ? Math.atan2(-p.dz, p.dx) + (q * 50 % 1 < 0.5 ? 0 : Math.PI) : 0;
    if (t === 'tree') { o.trees.push({ x, y, z, s: 0.95 + hash2(u, v, 424) * 0.5, k: 0, pit: true, road: r?.r.id ?? 0 }); post(x, z, y, 0.2, 4); }
    else if (t === 'bed') { o.things.push({ t, x, z, y, h, w: 4.6, d: 2.6, r: 0 }); o.solid.push({ x, z, h, W: 4.6, L: 2.6, y0: y - 0.5, y1: y + 0.42, low: true }); if (q < 0.12) o.trees.push({ x, y: y + 0.3, z, s: 0.8 + q * 2, k: 0, road: r?.r.id ?? 0, inBed: true }); }
    else { o.things.push({ t, x, z, y, h }); post(x, z, y, t === 'seat' ? 0.45 : 0.2, t === 'globe' ? 3.4 : 0.9, t !== 'globe'); } }
  // the trees and lamps of the parks
  const park = parkIn(i, j), shore = shoreIn(i, j); for (const l of ['trees', 'lamps', 'solid']) o[l].push(...park[l], ...shore[l]);
  // the gateways of the districts, and nothing right beside their feet
  // no hydrant, bin or bench in the trunk of a tree or against a pole
  const shut = new Set(o.things.filter((p) => [o.trees, o.lamps, o.poles].some((l) => l.some((q) => !q.inBed && Math.hypot(q.x - p.x, q.z - p.z) < 1.4))).map((p) => `${p.x} ${p.z}`)); if (shut.size) for (const l of ['things', 'solid']) o[l] = o[l].filter((p) => !shut.has(`${p.x} ${p.z}`));
  const clear = clearOf(i, j); for (const l of ['trees', 'lamps', 'poles', 'things', 'solid']) o[l] = o[l].filter((p) => clear(p)); o.feet = feetIn(i, j); for (const f of o.feet) o.solid.push({ x: f.x, z: f.z, h: f.h, W: 1, L: 1, y0: f.y - 0.5, y1: f.y + 8 });
  return o;
}
// no two trees of a wood stand closer than R metres (Poisson scatter): of two that do, only the one with the higher number grows. It needs no order, so squares fit together without a seam
const seed = (X, Z) => [(X + 0.15 + 0.7 * hash2(X, Z, 412)) * 8 - AREA / 2, (Z + 0.15 + 0.7 * hash2(X, Z, 413)) * 8 - AREA / 2];
const alone = (X, Z, x, z, R) => { const own = hash2(X, Z, 417); for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { if (!u && !v) continue; const [a, b] = seed(X + u, Z + v); if ((a - x) * (a - x) + (b - z) * (b - z) < R * R && hash2(X + u, Z + v, 417) > own) return false; } return true; };
// trees that grow by themselves: forests in the hills, groups in the meadows, rows at the edge of fields
export function wild(i, j) {
  const o = [], g = 8; for (let a = 0; a < 12; a++) for (let b = 0; b < 12; b++) { const X = i * 12 + a, Z = j * 12 + b, q = hash2(X, Z, 411), x = (i - 0.5) * AREA + (a + 0.15 + 0.7 * hash2(X, Z, 412)) * g, z = (j - 0.5) * AREA + (b + 0.15 + 0.7 * hash2(X, Z, 413)) * g, use = landUse(x, z), n = noise(x / 46, z / 46, 414);
    if (use === 'city' || parkAt(x, z) || q > (use === 'forest' ? 0.5 + 0.32 * n : use === 'meadow' ? 0.02 + 0.2 * Math.max(0, n - 0.1) : 0.012) || !alone(X, Z, x, z, 4.6)) continue; surface(x, z, Infinity, S); if (S.kind !== 'grass' && S.kind !== 'dirt') continue; if (S.road >= 0 || S.ny < 0.8 || S.y > 330 || S.water !== null || padAt(x, z)) continue; const near2 = roadNear(x, z, 20, () => true); if (near2 && near2.d < (near2.r.name === 'Border Track' ? 19 : near2.r.half + near2.r.walk + 3)) continue; if (WATCH.some((p) => Math.abs(p.x - x) < 27 && Math.abs(p.z - z) < 27)) continue; if (riverAt(x, z)?.d < 6 || built(x, z, 1.2)) continue; const y = S.y; if (S.y > 260 && q > 0.2) continue; o.push({ x, y: y - 0.1, z, s: 0.9 + hash2(X, Z, 415) * 0.9, k: hash2(X, Z, 416) < 0.45 ? 0 : 1 }); }
  return o;
}
// is this in front of somebody's gate, door or drive?
function nearGate(x, z) { for (const d of [[0, 0]]) { const p = around(x, z); if (p) { const c = Math.cos(p.h), s = Math.sin(p.h), u = (x - p.x) * c - (z - p.z) * s; if (p.t === 'plot' ? Math.abs(u) < 2.2 : p.t === 'house' ? Math.abs(u) < p.w / 2 - 1.2 : Math.abs(u) < 1.8) return true; } } return false; }
function around(x, z) { for (let a = 0; a < 8; a++) { const p = padAt(x + Math.cos(a * 0.785) * 3.6, z + Math.sin(a * 0.785) * 3.6); if (p) return p; } return null; }
