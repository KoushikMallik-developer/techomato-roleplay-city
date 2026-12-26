// What is under a wheel or a foot. One function for the browser and the server, so both agree on every hill, bridge and river.
// surface(x, z, y, out): the highest ground or bridge that is not more than STEP_UP above y. y = Infinity gives the top.
//   out.y height, (out.nx, out.ny, out.nz) which way the ground faces, out.kind 'road' | 'pave' | 'grass' | 'dirt' | 'sand' | 'gravel' | 'deck',
//   out.water height of the water there, or null
import * as city from './city.js';

export const STEP_UP = 0.6;
export const GRIP = { road: 1, deck: 1, pave: 0.96, gravel: 0.72, dirt: 0.74, grass: 0.7, sand: 0.55 }; // how well a tyre holds
export const HEAVY = { road: 0, deck: 0, pave: 0.35, gravel: 0.9, dirt: 0.7, grass: 1, sand: 2 }; // how much the ground holds a car back
// the city's own landscape when it has one, and the flat streets until then
const plain = city['surface'] || ((x, z, y, out) => { const { landY, P, INNER, blockType } = city; const g = landY(x, z), i = Math.round(x / P), j = Math.round(z / P); out.y = g; out.nx = out.nz = 0; out.ny = 1; out.water = null; out.kind = g === 0 ? 'road' : Math.max(Math.abs(x - i * P), Math.abs(z - j * P)) < INNER && ['homes', 'park', 'garden', 'sports'].includes(blockType(i, j)) ? 'grass' : 'pave'; return out; });
let now = plain;
export const surface = (x, z, y = Infinity, out = {}) => now(x, z, y, out);
export const setSurface = (f) => { now = f || plain; }; // another landscape, for tests
const T = {}; export const heightAt = (x, z, y) => surface(x, z, y, T).y;
// a free place in the left lane, to bring a car back to that lies in water or under the map
export function nearestRoad(x, z) { if (city['nearestRoad']) return city['nearestRoad'](x, z); const { nodePos, nearNode, LANE } = city; const nx = nodePos(nearNode(x)), nz = nodePos(nearNode(z)), s = Math.abs(x - nx) < Math.abs(z - nz) ? { x: nx + LANE, z, h: 0 } : { x, z: nz + LANE, h: -Math.PI / 2 }; s.y = heightAt(s.x, s.z); return s; }
// solid things around a point, without the light ones that a car knocks over. y: only what stands in the way of a car at that height
export function solidsNear(x, z, r, y = 0, out = []) {
  if (city['solidsNear']) return city['solidsNear'](x, z, r, out).filter((s) => !s.loose && s.y1 > y + 0.35 && s.y0 < y + 1.6); const { P, blockPlan } = city;
  for (let i = Math.round((x - r) / P); i <= Math.round((x + r) / P); i++) for (let j = Math.round((z - r) / P); j <= Math.round((z + r) / P); j++) for (const s of blockPlan(i, j).solid) if (!s.loose && s.x1 > x - r && s.x0 < x + r && s.z1 > z - r && s.z0 < z + r && s.y1 > y + 0.35 && s.y0 < y + 1.6) out.push(s);
  return out;
}
