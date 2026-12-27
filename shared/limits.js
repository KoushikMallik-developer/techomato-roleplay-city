// How fast one may drive: what the mayor sets counts for streets, wide roads outside the crowd allow more.
import { roadNear } from './world.js';
const MORE = { highway: 1.9, avenue: 1.45, deck: 1.45, ramp: 1.45, road: 1.15 };
export function limitAt(x, z, set = 70) { const o = roadNear(x, z, 14, () => true), k = o && o.d < 14 ? MORE[o.r.kind] || 1 : 1; return Math.round((set * k) / 10) * 10; }
