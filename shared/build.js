// Home building rules. The browser uses them to colour the ghost green or red; the server uses them to say yes or no.
import { PLOT } from './city.js';
import { ITEM, MAX_PIECES, PAINTS } from './catalog.js';

const HW = PLOT.w / 2, HD = PLOT.d / 2;
const LOW = new Set(['rail', 'half']); // too low to carry anything
export const levelY = (l) => PLOT.base + l * PLOT.levelH;
export const footprint = (p) => { const s = ITEM[p.t].size; return p.r % 2 ? [s[1], s[0]] : [s[0], s[1]]; };
const isInt = Number.isInteger;
const half = (v) => isInt(v * 2); // half-metre grid
const quarter = (v) => isInt(v * 4);
const cellU = (x) => isInt((x + HW - 1) / 2), cellV = (z) => isInt((z + HD - 1) / 2); // on a cell centre
const lineU = (x) => isInt((x + HW) / 2), lineV = (z) => isInt((z + HD) / 2); // on a cell edge

// Clean a piece that came from the network into exactly the fields we store, or return null
export function cleanPiece(q) {
  if (!q || typeof q !== 'object' || !Object.hasOwn(ITEM, q.t)) return null;
  const i = ITEM[q.t], p = { t: q.t, x: +q.x, z: +q.z, l: +q.l || 0, r: +q.r || 0, c: +q.c || 0, w: 0, d: 0 };
  if (![p.x, p.z].every(Number.isFinite) || Math.abs(p.x) > HW || Math.abs(p.z) > HD) return null;
  if (!isInt(p.l) || p.l < 0 || p.l >= PLOT.levels || !isInt(p.r) || p.r < 0 || p.r > 3) return null;
  if (!i.paint || !isInt(p.c) || p.c < 0 || p.c >= PAINTS.length) p.c = 0;
  if (i.kind === 'roof') { p.w = +q.w; p.d = +q.d; if (!isInt(p.w) || !isInt(p.d) || p.w < 1 || p.d < 1 || p.w > 12 || p.d > 17) return null; }
  return p;
}
export const box = (p) => {
  const i = ITEM[p.t];
  if (i.kind === 'roof') return [p.x - p.w, p.z - p.d, p.x + p.w, p.z + p.d];
  if (i.kind === 'floor') return [p.x - 1, p.z - 1, p.x + 1, p.z + 1];
  if (i.kind === 'wall') return p.r % 2 ? [p.x, p.z - 1, p.x, p.z + 1] : [p.x - 1, p.z, p.x + 1, p.z];
  const [w, d] = footprint(p);
  return [p.x - w / 2, p.z - d / 2, p.x + w / 2, p.z + d / 2];
};
const hit = (a, b, e = 0.06) => a[0] < b[2] - e && b[0] < a[2] - e && a[1] < b[3] - e && b[1] < a[3] - e;

// The surface a small thing would stand on, or null
export function surfaceUnder(pieces, p) {
  let best = null;
  for (const q of pieces) { const i = ITEM[q.t]; if (q.l !== p.l || !i.top || q.id === p.id) continue; const b = box(q); if (p.x > b[0] && p.x < b[2] && p.z > b[1] && p.z < b[3] && (!best || i.top > ITEM[best.t].top)) best = q; }
  return best;
}
export const hasFloor = (pieces, x, z, l) => pieces.some((q) => q.l === l && ITEM[q.t].kind === 'floor' && Math.abs(q.x - x) <= 1.001 && Math.abs(q.z - z) <= 1.001);

// null when the piece may stand there, otherwise the reason. A wall on top of a wall replaces it: see replaces().
export function problem(pieces, p) {
  const i = ITEM[p.t];
  if (pieces.length >= MAX_PIECES && !replaces(pieces, p)) return `A plot holds ${MAX_PIECES} pieces at most`;
  const b = box(p);
  if (b[0] < -HW - 0.01 || b[2] > HW + 0.01 || b[1] < -HD - 0.01 || b[3] > HD + 0.01) return 'That goes over the edge of your plot';
  if (i.kind === 'floor') {
    if (!cellU(p.x) || !cellV(p.z) || p.r) return 'Not on the grid';
    if (i.ground && p.l) return 'Paving goes on the ground';
    if (p.l) {
      if (!pieces.some((q) => q.l === p.l - 1 && ITEM[q.t].kind === 'wall' && !LOW.has(ITEM[q.t].open) && Math.abs(q.x - p.x) <= 5 && Math.abs(q.z - p.z) <= 5)) return 'Upper floors need walls below them';
      if (pieces.some((q) => ITEM[q.t].kind === 'stairs' && q.l === p.l - 1 && hit(b, box(q)))) return 'The staircase needs that opening';
    }
    return null;
  }
  if (i.kind === 'wall') {
    if (p.r > 1) return 'Not on the grid';
    if (p.r ? !(lineU(p.x) && cellV(p.z)) : !(cellU(p.x) && lineV(p.z))) return 'Not on the grid';
    if (p.l && !hasFloor(pieces, p.x, p.z, p.l) && !pieces.some((q) => q.l === p.l - 1 && ITEM[q.t].kind === 'wall' && q.x === p.x && q.z === p.z && q.r === p.r)) return 'Upper walls need a floor or a wall below';
    return null;
  }
  if (i.kind === 'roof') {
    if (!lineU(b[0]) || !lineV(b[1]) || p.r > 1) return 'Not on the grid';
    if (pieces.some((q) => ITEM[q.t].kind === 'roof' && q.l === p.l && q.id !== p.id && hit(b, box(q)))) return 'There is a roof there already';
    if (!pieces.some((q) => q.l === p.l && ITEM[q.t].kind === 'wall' && !LOW.has(ITEM[q.t].open) && q.x >= b[0] - 0.1 && q.x <= b[2] + 0.1 && q.z >= b[1] - 0.1 && q.z <= b[3] + 0.1)) return 'A roof needs walls to rest on';
    return null;
  }
  if (i.kind === 'stairs') {
    if (!lineU(b[0]) || !lineV(b[1])) return 'Not on the grid';
    if (p.l >= PLOT.levels - 1) return 'There is no floor above this one';
    if (p.l && !hasFloor(pieces, p.x, p.z, p.l)) return 'It needs a floor to stand on';
    if (pieces.some((q) => q.l === p.l + 1 && ITEM[q.t].kind === 'floor' && hit(b, box(q)))) return 'Remove the floor above first';
  } else if (!quarter(p.x) || !quarter(p.z)) return 'Not on the grid';
  if (p.l && !hasFloor(pieces, p.x, p.z, p.l)) return 'It needs a floor to stand on';
  if (i.small || i.flat || i.hang || i.wall) return null;
  for (const q of pieces) {
    const k = ITEM[q.t];
    if (q.l !== p.l || q.id === p.id || (k.kind !== 'prop' && k.kind !== 'stairs') || k.small || k.flat || k.hang || k.wall) continue;
    if (hit(b, box(q))) return `The ${k.name.toLowerCase()} is in the way`;
  }
  return null;
}
// The piece this one takes the place of: same wall edge, or same floor cell
export function replaces(pieces, p) {
  const k = ITEM[p.t].kind;
  if (k !== 'wall' && k !== 'floor') return null;
  return pieces.find((q) => ITEM[q.t].kind === k && q.l === p.l && q.x === p.x && q.z === p.z && (k === 'floor' || q.r === p.r)) || null;
}
// How high a piece stands above the ground
export function pieceY(pieces, p) {
  const i = ITEM[p.t];
  const y = p.l || hasFloor(pieces, p.x, p.z, 0) ? levelY(p.l) : 0;
  if (i.kind === 'roof') return levelY(p.l + 1);
  if (i.kind === 'wall' || i.kind === 'floor') return levelY(p.l);
  if (i.wall) return y + i.wall;
  if (i.hang) return y + PLOT.levelH - i.size[2];
  if (i.small) { const s = surfaceUnder(pieces, p); return y + (s ? ITEM[s.t].top : 0); }
  return y;
}
// What a person bumps into and stands on, in plot-local metres
export function homeShape(pieces, locked = false) {
  const solid = [], floors = [], ramps = [];
  for (const p of pieces) {
    const i = ITEM[p.t], b = box(p), y = levelY(p.l);
    if (i.kind === 'floor') floors.push({ b, y: y });
    else if (i.kind === 'stairs') ramps.push({ b, y, r: p.r });
    else if (i.kind === 'roof') { if (i.shape === 'flat') floors.push({ b, y: levelY(p.l + 1) + 0.3 }); } else if (i.kind === 'wall') {
      const top = i.open === 'rail' || i.open === 'half' ? 1.05 : 3, t = 0.12, W = (a, c) => solid.push(p.r % 2 ? { x0: p.x - t, x1: p.x + t, z0: p.z + a, z1: p.z + c, y0: y, y1: y + top } : { z0: p.z - t, z1: p.z + t, x0: p.x + a, x1: p.x + c, y0: y, y1: y + top });
      if ((i.open === 'door' && !locked) || i.open === 'arch') { W(-1, -0.55); W(0.55, 1); } else W(-1, 1);
    } else if (!i.small && !i.flat && !i.hang && !i.wall) {
      const y0 = pieceY(pieces, p), s = i.tree !== undefined ? 0.35 : 1, cx = p.x, cz = p.z, [w, d] = footprint(p);
      solid.push({ x0: cx - (w / 2) * s, x1: cx + (w / 2) * s, z0: cz - (d / 2) * s, z1: cz + (d / 2) * s, y0, y1: y0 + (p.t === 'pool' ? 0.1 : i.size[2]) });
    }
  }
  return { solid, floors, ramps };
}
// Height on a staircase: r = 0 climbs towards -z, 1 towards -x, 2 towards +z, 3 towards +x
export function rampY(q, x, z) {
  const [x0, z0, x1, z1] = q.b;
  const f = q.r === 0 ? (z1 - z) / (z1 - z0) : q.r === 2 ? (z - z0) / (z1 - z0) : q.r === 1 ? (x1 - x) / (x1 - x0) : (x - x0) / (x1 - x0);
  return q.y + Math.max(0, Math.min(1, f)) * PLOT.levelH;
}
