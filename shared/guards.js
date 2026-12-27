// Guard rails: wherever the land falls away beside a road in the hills, so that nobody drives over the edge. Worked out from the map, solid for cars and people.
import { near, along, netY, roadNear, padAt } from './world.js';
const GAP = 4, O = {}, cells = new Map();
// the pieces whose middle lies in one square. Only worked out when somebody comes near
export function guardsIn(i, j) {
  const key = i * 4096 + j; let l = cells.get(key); if (l) return l; if (cells.size > 900) cells.clear(); l = []; cells.set(key, l);
  for (const { r, i: v } of near(i, j).segs) {
    if (r.air || !['dirt', 'road', 'highway'].includes(r.kind)) continue; const w = r.half + r.walk + 0.25, n = Math.max(1, Math.round(r.len / GAP)), g = r.len / n, own = (q) => q !== r;
    const deck = (s) => r.decks.some((d) => s >= d[0] - 0.01 && s <= d[1] + 0.01) && s > (r.t0 || 0) + 0.05 && s < r.len - (r.t1 || 0) - 0.05;
    for (let k = Math.max(0, Math.ceil(r.L[v] / g - 0.5)); k < n && (k + 0.5) * g < r.L[v + 1]; k++) for (const e of [1, -1]) {
      const s = (k + 0.5) * g; if (deck(s)) continue; along(r, s, O); const { x, z, y, dx, dz } = O, at = (o) => [x + dz * o * e, z - dx * o * e];
      const drop = Math.max(...[1.6, 3.2, 5].map((o) => { const [a, b] = at(w + o); return y - netY(a, b); })); if (drop < 2.2) continue; const [X, Z] = at(w), q = roadNear(X, Z, 14, own); if (q && q.d < q.r.half + q.r.walk + 0.6 && Math.abs(along(q.r, q.s, {}).y - y) < 3) continue; const [a, b] = at(w + 4); if (padAt(X, Z) || padAt(a, b)) continue;
      const A = along(r, k * g, {}), B = along(r, (k + 1) * g, {}), p0 = [A.x + A.dz * w * e, A.z - A.dx * w * e], p1 = [B.x + B.dz * w * e, B.z - B.dx * w * e]; if ([p0, p1].some(([a, b]) => { const q = roadNear(a, b, 14, own); return q && q.d < q.r.half + q.r.walk + 0.4 && Math.abs(along(q.r, q.s, {}).y - y) < 3; })) continue; const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); if (L < 1) continue;
      l.push({ x: (p0[0] + p1[0]) / 2, z: (p0[1] + p1[1]) / 2, h: Math.atan2(-(p1[1] - p0[1]), p1[0] - p0[0]), w: L, y0: A.y, y1: B.y, wood: r.kind === 'dirt', face: e });
    }
  }
  return l;
}
export const guardSolid = (i, j) => guardsIn(i, j).map((o) => ({ x: o.x, z: o.z, h: o.h, W: o.w + 0.3, L: 0.2, y0: Math.min(o.y0, o.y1) - 1.5, y1: Math.max(o.y0, o.y1) + 0.85, low: true }));
