// Is that step possible? What a browser says about walking and driving is checked against the same city plan it plays on: walls, floors, jumps, speed.
// It never punishes. A step through a wall is put back, somebody in the air without a reason stands on the ground, and only what cannot come from a bad connection is written down.
import * as city from '../../shared/city.js';
import { planAt } from '../../shared/edge.js';
import { heightAt } from '../../shared/ground.js';
import { homeShape, rampY } from '../../shared/build.js';

const { P, LAND, PLOT, plotAt, plotInfo, toLocal } = city;
export const RUN = 6.4; // how fast a person runs, m/s, as in client/src/drive/walker.js
const TALL = 1.6, KNEE = 0.5, JUMP = 1.5, EPS = 0.06; // nobody jumps over what is TALL
// solid things between two points, high enough to stop a person (or a car) at both ends of the step
function between(g, a, b, r, clear, head, light = false) {
  const out = [], x0 = Math.min(a.x, b.x) - r, x1 = Math.max(a.x, b.x) + r, z0 = Math.min(a.z, b.z) - r, z1 = Math.max(a.z, b.z) + r, lo = Math.max(a.y, b.y) + clear, hi = Math.min(a.y, b.y) + head, take = (l) => { for (const s of l) if ((light || !s.loose) && !s.carOnly && s.x1 > x0 && s.x0 < x1 && s.z1 > z0 && s.z0 < z1 && s.y1 > lo && s.y0 < hi) out.push(s); };
  if (city['solidsNear']) take(city['solidsNear']((x0 + x1) / 2, (z0 + z1) / 2, Math.max(x1 - x0, z1 - z0) / 2, [])); else for (let i = Math.round(x0 / P); i <= Math.round(x1 / P); i++) for (let j = Math.round(z0 / P); j <= Math.round(z1 / P); j++) take(planAt(i, j, g.rings).solid);
  return out;
}
const within = (s, x, z, e) => x > s.x0 + e && x < s.x1 - e && z > s.z0 + e && z < s.z1 - e;
// how deep somebody may be in the edge of a box before they count as in it. Entering and leaving use the same depth, or a thin wall could be crossed in two steps
const skin = (s) => Math.min(EPS, (s.x1 - s.x0) / 4, (s.z1 - s.z0) / 4);
// does the straight line from a to b pass through a box?
function through(s, ax, az, bx, bz) {
  const e = skin(s); let t0 = 0, t1 = 1;
  for (const [o, d, lo, hi] of [[ax, bx - ax, s.x0 + e, s.x1 - e], [az, bz - az, s.z0 + e, s.z1 - e]]) { if (Math.abs(d) < 1e-9) { if (o <= lo || o >= hi) return false; continue; } const u = (lo - o) / d, v = (hi - o) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); if (t0 >= t1) return false; }
  return true;
}
// true when the way from a to b is free, or when someone could have walked round the corner within reach metres. A few messages may be missing in between
export function freeWay(l, a, b, reach) {
  const open = (ax, az, bx, bz) => !l.some((s) => through(s, ax, az, bx, bz)); if (open(a.x, a.z, b.x, b.z)) return true; const pts = [];
  for (const s of l) if (through(s, a.x, a.z, b.x, b.z)) for (const [x, z] of [[s.x0 - EPS, s.z0 - EPS], [s.x1 + EPS, s.z0 - EPS], [s.x1 + EPS, s.z1 + EPS], [s.x0 - EPS, s.z1 + EPS]]) if (Math.hypot(x - a.x, z - a.z) + Math.hypot(b.x - x, b.z - z) <= reach && !l.some((q) => within(q, x, z, 0))) pts.push([x, z]);
  for (const [x, z] of pts) if (open(a.x, a.z, x, z) && open(x, z, b.x, b.z)) return true;
  for (const [x, z] of pts) for (const [u, v] of pts) if ((x !== u || z !== v) && Math.hypot(x - a.x, z - a.z) + Math.hypot(u - x, v - z) + Math.hypot(b.x - u, b.z - v) <= reach && open(a.x, a.z, x, z) && open(x, z, u, v) && open(u, v, b.x, b.z)) return true;
  return false;
}
// may this person or car get from where it is to (m.x, m.z)? y is the height that was agreed on already. Whatever somebody stands in already does not hold them
export function mayStep(g, p, m, y, reach, car = false) {
  const a = { x: p.x, z: p.z, y: p.y }, b = { x: m.x, z: m.z, y }, l = between(g, a, b, reach > 6 ? 6 : reach, car ? 0.8 : TALL, car ? 1.2 : 1.3).filter((s) => !within(s, a.x, a.z, skin(s))); if (!l.length) return true;
  return !l.some((s) => within(s, b.x, b.z, skin(s))) && freeWay(l, a, b, reach);
}
// the highest thing somebody can stand on here that is not above lim. Infinity: a home nobody has looked at yet, so nothing is known
export function footing(g, x, z, lim) {
  let y = heightAt(x, z, lim); const R = 0.45, plan = planAt(Math.round(x / P), Math.round(z / P), g.rings), up = (t) => { if (t <= lim && t > y) y = t; };
  for (const d of plan.decks || []) if (x > d.x0 - R && x < d.x1 + R && z > d.z0 - R && z < d.z1 + R) up(d.y);
  for (const s of between(g, { x, z, y: 0 }, { x, z, y: 0 }, R, -99, 99, true)) up(s.y1); // also a bench or a crate that a car could push away
  const idx = plotAt(x, z); if (idx < 0) return y; const d = g.plots.get(idx); if (!d || typeof d.then === 'function') return g.owned.has(idx) ? Infinity : y; if (!d.pieces?.length) return y;
  if (d.stepsOf !== d.pieces) { d.stepsOf = d.pieces; d.steps = homeShape(d.pieces); } const [u, v] = toLocal(plotInfo(idx), x, z), on = (b) => u > b[0] - R && u < b[2] + R && v > b[1] - R && v < b[3] + R;
  for (const f of d.steps.floors) if (on(f.b)) up(f.y + LAND); for (const r of d.steps.ramps) if (on(r.b)) up(Math.min(rampY(r, u, v) + 0.5, r.y + PLOT.levelH) + LAND); for (const s of d.steps.solid) if (on([s.x0, s.z0, s.x1, s.z1])) up(s.y1 + LAND);
  return y;
}
// is there something solid where somebody would stand? Also the walls of homes
export function walled(g, x, z, y) {
  if (between(g, { x, z, y }, { x, z, y }, 0.2, KNEE, TALL, true).length) return true; const idx = plotAt(x, z), d = idx >= 0 && g.plots.get(idx); if (!d?.pieces?.length) return false; if (d.stepsOf !== d.pieces) { d.stepsOf = d.pieces; d.steps = homeShape(d.pieces); }
  const [u, v] = toLocal(plotInfo(idx), x, z); return d.steps.solid.some((s) => u > s.x0 - 0.2 && u < s.x1 + 0.2 && v > s.z0 - 0.2 && v < s.z1 + 0.2 && s.y1 + LAND > y + KNEE && s.y0 + LAND < y + TALL);
}
// how high somebody on foot can be. Jumps and falls are fine, staying in the air is not. Whoever says something else stands on the ground
export function heightFor(g, p, m, now) {
  const want = Number.isFinite(m.y) ? Math.max(-60, Math.min(900, m.y)) : 0; let base = p.base ?? p.y ?? 0;
  // up again after a fall: that was a landing and the next jump, if there was something to land on
  if (p.air && want > p.air.y + 0.01 && p.air.down) { const h = Math.max(...[0, 0.5, 1].map((k) => footing(g, p.x + (m.x - p.x) * k, p.z + (m.z - p.z) * k, base + JUMP + KNEE))); if (p.air.y <= h + 0.9) { p.base = base = h; p.air = null; } }
  const f = footing(g, m.x, m.z, base + JUMP + KNEE);
  if (want <= f + 0.3) { p.air = null; p.base = want; return want; }
  // counted in messages as well, ten a second: after a pause a whole fall arrives in one moment
  const a = (p.air ||= { at: now, n: 0, y: want }); a.down = want < a.y; a.y = want; const t = Math.max(0, Math.min((now - a.at) / 1000, ++a.n * 0.2) - 1.5); if (want <= Math.max(f, base - 6.75 * t * t) + JUMP) return want;
  g.odd(p, 'air'); p.air = null; p.base = f; return f;
}
