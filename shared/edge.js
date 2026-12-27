// Where the world ends: the border in the mountains, and the open sea.
import { inCell, CELLS, P, BOUNDS } from './city.js';

const IN = 60; // nobody comes closer to the end of the land than this, metres
export const BORDER = { x0: BOUNDS.x0 + IN, x1: BOUNDS.x1 - IN, z0: BOUNDS.z0 + IN, z1: BOUNDS.z1 - IN };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// the closest place to (x, z) that a player may be
export function hold(x, z) {
  if (inCell(x, z)) { const i = Math.round(x / P) * P, j = CELLS.j * P; return [clamp(x, i - 40, i + 40), clamp(z, j - 40, j + 40)]; }
  return [clamp(x, BORDER.x0, BORDER.x1), clamp(z, BORDER.z0, BORDER.z1)];
}
