// What is under a wheel or a foot. One function for the browser and the server, so both agree on every hill, bridge and river.
// surface(x, z, y, out): the highest ground or bridge that is not more than STEP_UP above y. y = Infinity gives the top.
//   out.y height, (out.nx, out.ny, out.nz) which way the ground faces, out.kind 'road' | 'pave' | 'grass' | 'dirt' | 'sand' | 'gravel' | 'deck',
//   out.water height of the water there, or null
import * as city from './city.js';

export const STEP_UP = 0.6;
export const GRIP = { road: 1, deck: 1, pave: 0.96, gravel: 0.72, dirt: 0.74, grass: 0.7, sand: 0.55 }; // how well a tyre holds
// the small unevenness of open ground, metres: too fine for the shape of the land, but a wheel feels it. The same everywhere for everybody
const UNEVEN = { grass: 0.03, dirt: 0.022, gravel: 0.016, sand: 0.028 };
export const uneven = (kind, x, z) => { const a = UNEVEN[kind]; return a ? a * (Math.sin(x * 1.13 + z * 0.41) * 0.4 + Math.sin(z * 1.37 - x * 0.53 + 1.3) * 0.35 + Math.sin((x + z) * 2.9 + 0.7) * 0.16 + Math.sin((x - z) * 3.7) * 0.09) : 0; };
export const LOOSE = { dirt: 1, gravel: 1, sand: 1, grass: 0.8 }; // ground that gives way under a tyre
export const HEAVY = { road: 0, deck: 0, pave: 0.35, gravel: 0.9, dirt: 0.7, grass: 1, sand: 2 }; // how much the ground holds a car back
const plain = city.surface;
let now = plain;
export const surface = (x, z, y = Infinity, out = {}) => now(x, z, y, out);
export const setSurface = (f) => { now = f || plain; }; // another landscape, for tests
const T = {}; export const heightAt = (x, z, y) => surface(x, z, y, T).y;
// how much higher the ground is at the nose of a long car going uphill. The slab of a steep bridge there is what it drives on, not what it runs into
export const climb = (x, z, y, half) => { const ny = Math.max(0.5, surface(x, z, y, T).ny ?? 1); return (Math.sqrt(1 - ny * ny) / ny) * half + 0.12 + half * 0.08; };
// a free place in the left lane, to bring a car back to that lies in water or under the map
export const nearestRoad = city.nearestRoad;
// solid things around a point, without the light ones that a car knocks over. y: only what stands in the way of a car at that height
export function solidsNear(x, z, r, y = 0, out = []) { const l = city.solidsNear(x, z, r, out), up = climb(x, z, y, Math.min(r, 4.5)); let n = 0; for (const s of l) if (!s.loose && s.y1 > y + 0.35 + (s.roof || s.under ? up : 0) && s.y0 < y + 1.6) l[n++] = s; l.length = n; return l; }
