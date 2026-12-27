// What is indoors in a house somebody built. A room is a stretch of the floor plan that is closed all round by walls, windows and doors and has something over its head.
// An arch, a railing or a missing wall leaves it open, so a terrace, a carport, a roof garden or a yard belongs to the street. The house stands in the city for
// everybody; what is indoors lies in a dimension of its own, at the very same place.
import { PLOT } from './city.js';
import { ITEM } from './catalog.js';
import { box } from './build.js';

const W = PLOT.w / 2, D = PLOT.d / 2, N = W * D, OPEN = new Set(['rail', 'half', 'arch']); // cells across and deep
const cell = (x, z) => { const u = Math.floor((x + PLOT.w / 2) / 2), v = Math.floor((z + PLOT.d / 2) / 2); return u >= 0 && v >= 0 && u < W && v < D ? v * W + u : -1; };
export const levelOf = (y) => Math.max(0, Math.min(PLOT.levels - 1, Math.floor((y - PLOT.base + 0.6) / PLOT.levelH)));
export function roomsIn(pieces) {
  const inn = Array.from({ length: PLOT.levels }, () => new Uint8Array(N)), used = new Set(pieces.map((p) => p.l));
  for (const l of used) {
    // walls between cells: right[c] closes c from its neighbour to the right, down[c] from the one below. A second row outside stands for the edge of the plot
    const right = new Uint8Array(N), down = new Uint8Array(N), left = new Uint8Array(N), up = new Uint8Array(N), over = new Uint8Array(N);
    for (const p of pieces) {
      const i = ITEM[p.t]; if (i.kind === 'wall' && p.l === l && !OPEN.has(i.open)) { const [a, b, f, g] = p.r % 2 ? [cell(p.x - 1, p.z), cell(p.x + 1, p.z), right, left] : [cell(p.x, p.z - 1), cell(p.x, p.z + 1), down, up]; if (a >= 0) f[a] = 1; if (b >= 0) g[b] = 1; }
      if ((i.kind === 'floor' && p.l === l + 1) || (i.kind === 'roof' && p.l === l) || (i.kind === 'stairs' && p.l === l)) { const [x0, z0, x1, z1] = box(p); for (let x = x0 + 1; x < x1; x += 2) for (let z = z0 + 1; z < z1; z += 2) { const c = cell(x, z); if (c >= 0) over[c] = 1; } }
    }
    const seen = new Uint8Array(N); for (let s = 0; s < N; s++) {
      if (seen[s]) continue; const room = [s]; let open = false, dry = 0; seen[s] = 1;
      for (let k = 0; k < room.length; k++) { const c = room[k], u = c % W, v = (c - u) / W; dry += over[c]; for (const [shut, edge, n] of [[right[c], u === W - 1, c + 1], [left[c], u === 0, c - 1], [down[c], v === D - 1, c + W], [up[c], v === 0, c - W]]) { if (shut) continue; if (edge) open = true; else if (!seen[n]) { seen[n] = 1; room.push(n); } } }
      if (!open && dry >= room.length * 0.75) for (const c of room) inn[l][c] = 1;
    }
  }
  const at = (x, z, l) => { const c = cell(x, z); return c >= 0 && inn[l][c] === 1; };
  return {
    any: inn.some((l) => l.includes(1)), at,
    // someone at a door is neither quite in nor quite out, so nothing flips to and fro: true, false, or null for "as before"
    who(x, z, y) { const l = levelOf(y), e = 0.24, n = at(x - e, z - e, l) + at(x + e, z - e, l) + at(x - e, z + e, l) + at(x + e, z + e, l); return n === 4 ? true : n === 0 ? false : null; },
    // may only be known to whoever is inside: furniture, stairs and the walls between two rooms. Lamps stay, so the windows are lit at night
    hidden(p) { const i = ITEM[p.t]; if (i.kind === 'wall') return p.r % 2 ? at(p.x - 1, p.z, p.l) && at(p.x + 1, p.z, p.l) : at(p.x, p.z - 1, p.l) && at(p.x, p.z + 1, p.l); if (i.kind === 'floor' || i.kind === 'roof' || (i.light && i.hang)) return false; return at(p.x, p.z, p.l); },
  };
}
