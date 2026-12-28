// Is that step possible? What a browser says about walking and driving is checked against the same city plan it plays on: walls, floors, jumps, speed.
// It never punishes. A step through a wall is put back, somebody in the air without a reason stands on the ground, and only what cannot come from a bad connection is written down.
import * as city from '../../shared/city.js';
import { homeShape, rampY } from '../../shared/build.js';
import { heightAt } from '../../shared/ground.js';

const { LAND, PLOT, plotAt, plotInfo, toLocal, solidsNear, groundAt, standY } = city;
export const RUN = 6.4; // how fast a person runs, m/s, as in client/src/drive/walker.js
const TALL = 1.6, KNEE = 0.5, JUMP = 1.5; // nobody jumps over what is TALL
// Whoever really walks stays 0.3 m away from every wall, and a car more than that. So each box counts as this much bigger on every side: where two pieces of a wall
// only touch each other, or leave a crack, there is no way through. Entering, leaving and passing use the same size, or a thin wall could be crossed in two steps
const GROW = 0.12;
// solid things between two points, high enough to stop a person (or a car) at both ends of the step. Every box is turned by its own angle
function between(g, a, b, r, clear, head, light = false) {
  const cx = (a.x + b.x) / 2, cz = (a.z + b.z) / 2, dx = Math.abs(a.x - b.x) / 2 + r, dz = Math.abs(a.z - b.z) / 2 + r, lo = Math.max(a.y, b.y) + clear, hi = Math.min(a.y, b.y) + head, out = [];
  for (const s of solidsNear(cx, cz, Math.max(dx, dz), [])) if ((light || !s.loose) && !s.carOnly && Math.abs(s.x - cx) < s.ex + dx && Math.abs(s.z - cz) < s.ez + dz && s.y1 > lo && s.y0 < hi) out.push(s);
  return out;
}
const own = (s, x, z) => { const a = x - s.x, b = z - s.z; return [a * s.c - b * s.s, a * s.s + b * s.c]; }; // a point as the box sees it: across, along
const within = (s, x, z, e) => { const [u, v] = own(s, x, z); return Math.abs(u) < s.W / 2 - e && Math.abs(v) < s.L / 2 - e; };
// does the straight line from a to b pass through a box?
function through(s, ax, az, bx, bz) {
  const e = -GROW, [au, av] = own(s, ax, az), [bu, bv] = own(s, bx, bz); let t0 = 0, t1 = 1;
  for (const [o, d, k] of [[au, bu - au, s.W / 2 - e], [av, bv - av, s.L / 2 - e]]) { if (Math.abs(d) < 1e-9) { if (Math.abs(o) >= k) return false; continue; } const u = (-k - o) / d, v = (k - o) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); if (t0 >= t1) return false; }
  return true;
}
const corners = (s) => { const w = s.W / 2 + GROW + 0.03, l = s.L / 2 + GROW + 0.03; return [[-w, -l], [w, -l], [w, l], [-w, l]].map(([u, v]) => [s.x + u * s.c + v * s.s, s.z - u * s.s + v * s.c]); };
// true when the way from a to b is free, or when someone could have walked round the corner within reach metres. A few messages may be missing in between
export function freeWay(l, a, b, reach) {
  const open = (ax, az, bx, bz) => !l.some((s) => through(s, ax, az, bx, bz)); if (open(a.x, a.z, b.x, b.z)) return true; const pts = [];
  for (const s of l) if (through(s, a.x, a.z, b.x, b.z)) for (const [x, z] of corners(s)) if (Math.hypot(x - a.x, z - a.z) + Math.hypot(b.x - x, b.z - z) <= reach && !l.some((q) => within(q, x, z, -GROW))) pts.push([x, z]);
  for (const [x, z] of pts) if (open(a.x, a.z, x, z) && open(x, z, b.x, b.z)) return true;
  for (const [x, z] of pts) for (const [u, v] of pts) if ((x !== u || z !== v) && Math.hypot(x - a.x, z - a.z) + Math.hypot(u - x, v - z) + Math.hypot(b.x - u, b.z - v) <= reach && open(a.x, a.z, x, z) && open(x, z, u, v) && open(u, v, b.x, b.z)) return true;
  return false;
}
// may this person or car get from where it is to (m.x, m.z)? y is the height that was agreed on already. Whatever somebody stands in already does not hold them.
// How high somebody gets over things counts from where they last stood (p.base), so a jump is not added to a jump
export function mayStep(g, p, m, y, reach, car = false) {
  const a = { x: p.x, z: p.z, y: p.y }, b = { x: m.x, z: m.z, y }, top = Math.max(p.y, y), clear = car ? 0.8 : Math.max(0.15, (p.base ?? top) + TALL - top), l = between(g, a, b, reach > 6 ? 6 : reach, clear, car ? 1.2 : 1.3).filter((s) => !within(s, a.x, a.z, -GROW)); if (!l.length) return true;
  return !l.some((s) => within(s, b.x, b.z, -GROW)) && freeWay(l, a, b, reach);
}
// the highest thing somebody can stand on here that is not above lim. Infinity: a home nobody has looked at yet, so nothing is known
export function footing(g, x, z, lim) {
  const R = 0.45; let y = Math.max(groundAt(x, z), standY(x, z, lim - 0.6)); const up = (t) => { if (t <= lim && t > y) y = t; };
  for (const [a, b] of [[R, 0], [-R, 0], [0, R], [0, -R]]) up(standY(x + a, z + b, lim - 0.6)); // the edge of a step or of a bridge
  const l = between(g, { x, z, y: 0 }, { x, z, y: 0 }, R, -1e5, 1e5, true); // also a bench or a crate that a car could push away
  // not on a sill or a ledge with the wall going on right above it: nobody climbs a house from window to window
  for (const s of l) if (s.y1 > y && s.y1 <= lim) { const [u, v] = own(s, x, z), a = Math.max(0.05 - s.W / 2, Math.min(s.W / 2 - 0.05, u)), b = Math.max(0.05 - s.L / 2, Math.min(s.L / 2 - 0.05, v)), px = s.x + a * s.c + b * s.s, pz = s.z - a * s.s + b * s.c; if (!l.some((q) => q !== s && !q.loose && q.y0 < s.y1 + 0.5 && q.y1 > s.y1 + 0.9 && within(q, px, pz, 0))) up(s.y1); }
  const idx = plotAt(x, z); if (idx < 0) return y; const d = g.plots.get(idx); if (!d || typeof d.then === 'function') return g.owned.has(idx) ? Infinity : y; if (!d.pieces?.length) return y;
  const base = plotInfo(idx).y + LAND; if (d.stepsOf !== d.pieces) { d.stepsOf = d.pieces; d.steps = homeShape(d.pieces); } const [u, v] = toLocal(plotInfo(idx), x, z), on = (b) => u > b[0] - R && u < b[2] + R && v > b[1] - R && v < b[3] + R;
  for (const f of d.steps.floors) if (on(f.b)) up(f.y + base); for (const r of d.steps.ramps) if (on(r.b)) up(Math.min(rampY(r, u, v) + 0.5, r.y + PLOT.levelH) + base); for (const s of d.steps.solid) if (on([s.x0, s.z0, s.x1, s.z1])) up(s.y1 + base);
  return y;
}
// is there something solid where somebody would stand? Also the walls of homes
export function walled(g, x, z, y) {
  if (between(g, { x, z, y }, { x, z, y }, 0.2, KNEE, TALL, true).some((s) => within(s, x, z, -0.2))) return true; const idx = plotAt(x, z), d = idx >= 0 && g.plots.get(idx); if (!d?.pieces?.length) return false; if (d.stepsOf !== d.pieces) { d.stepsOf = d.pieces; d.steps = homeShape(d.pieces); }
  const base = plotInfo(idx).y + LAND, [u, v] = toLocal(plotInfo(idx), x, z); return d.steps.solid.some((s) => u > s.x0 - 0.2 && u < s.x1 + 0.2 && v > s.z0 - 0.2 && v < s.z1 + 0.2 && s.y1 + base > y + KNEE && s.y0 + base < y + TALL);
}
// where somebody ends up who walks straight from p to m, up every slope and onto every kerb on the way. For when a few messages are missing on a steep bank
function uphill(p, m, y) { const d = Math.hypot(m.x - p.x, m.z - p.z), n = Math.min(20, Math.ceil(d / 0.25)); for (let k = 1; k <= n; k++) y = standY(p.x + ((m.x - p.x) * k) / n, p.z + ((m.z - p.z) * k) / n, y); return y; }
// how high somebody on foot can be. Jumps and falls are fine, staying in the air is not. Whoever says something else stands on the ground
export function heightFor(g, p, m, now) {
  const want = Number.isFinite(m.y) ? Math.max(groundAt(m.x, m.z) - 0.6, Math.min(2000, m.y)) : p.y; let base = p.base ?? p.y;
  // up again after a fall: that was a landing and the next jump, if there was something to land on
  if (p.air && want > p.air.y + 0.01 && p.air.down) { const h = Math.max(...[0, 0.5, 1].map((k) => footing(g, p.x + (m.x - p.x) * k, p.z + (m.z - p.z) * k, base + JUMP + KNEE))); if (p.air.y <= h + 0.9) { p.base = base = h; p.air = null; } }
  let f = footing(g, m.x, m.z, base + JUMP + KNEE); if (want > f + 0.3) f = Math.max(f, uphill(p, m, base));
  if (want <= f + 0.3) { p.air = null; p.base = want; return want; }
  // counted in messages as well, ten a second: after a pause a whole fall arrives in one moment
  const a = (p.air ||= { at: now, n: 0, y: want }); a.down = want < a.y; a.y = want; const t = Math.max(0, Math.min((now - a.at) / 1000, ++a.n * 0.2) - 1.5); if (want <= Math.max(f, base - 6.75 * t * t) + JUMP) return want;
  g.odd(p, 'air'); p.air = null; p.base = f; return f;
}
// how high a car can be. It climbs no faster than a steep road does, and what is in the air comes down again
export function carHeight(p, m, now) {
  const d = Math.hypot(m.x - p.x, m.z - p.z), y = Number.isFinite(m.y) ? Math.min(m.y, p.y + 1.5 + d * 1.1) : p.y, f = heightAt(m.x, m.z, y); let up = f; if (y > f + 1.5) for (let k = 0; k < 24; k++) { const R = k < 8 ? 1.2 : k < 16 ? 2.4 : 3.3; up = Math.max(up, heightAt(m.x + Math.sin(k * 0.785) * R, m.z + Math.cos(k * 0.785) * R, y + 0.8)); } // two wheels on the edge of a bridge hold it as well
  if (y <= up + 1.5) { p.fly = null; return Math.max(f - 6, y); }
  const a = (p.fly ||= { at: now, n: 0, y: p.y + 3 }), t = Math.max(0, Math.min((now - a.at) / 1000, ++a.n * 0.2) - 1.5); const most = Math.max(f + 1.5, a.y - 4 * t * t); if (y <= most) return y; return Math.min(y, most);
}
