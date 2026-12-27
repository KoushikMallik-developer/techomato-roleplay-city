// What joins the streets to the land: the soft grass edge beside every pavement, and the dirt tracks with their ruts, humps, mud and stones.
// Both are drawn with the material of the land itself, so earth and grass run into each other without a line. The shape of a track is ruts() in shared/world.js, the same that wheels and feet stand on.
import * as THREE from 'three';
import { LAND, near, along, netY, ruts, hash2, landUse } from '../../../shared/world.js';
import { noise } from '../../../shared/terrain.js';
import { landMaterial, lookOf } from './land.js';

const A = {}, C = new THREE.Color(), EARTH = [new THREE.Color('#cfc8ba'), new THREE.Color('#c2bfb6'), new THREE.Color('#d6c9b2')], o4 = [0, 0, 0, 0];
const onDeck = (r, s) => r.decks.some((d) => s >= d[0] - 0.01 && s <= d[1] + 0.01);
class Sheet { // rows of points, each row joined to the one before it
  constructor() { this.pos = []; this.col = []; this.mix = []; this.idx = []; this.n = 0; }
  point(x, y, z, c, m) { this.pos.push(x, y, z); this.col.push(c.r, c.g, c.b); this.mix.push(...m); return this.n++; }
  join(a, b, w, flip) { for (let i = 0; i + 1 < w; i++) flip ? this.idx.push(a + i, a + i + 1, b + i, b + i, a + i + 1, b + i + 1) : this.idx.push(a + i, b + i, a + i + 1, a + i + 1, b + i, b + i + 1); }
  mesh(mats) { if (!this.n) return null; const g = new THREE.BufferGeometry(), uv = new Float32Array(this.n * 2); for (let i = 0; i < this.n; i++) { uv[i * 2] = this.pos[i * 3]; uv[i * 2 + 1] = -this.pos[i * 3 + 2]; } g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setAttribute('mixes', new THREE.Float32BufferAttribute(this.mix, 4)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(this.n > 65000 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1)); g.computeVertexNormals(); g.computeBoundingSphere(); const m = new THREE.Mesh(g, landMaterial(mats)); m.receiveShadow = true; m.name = 'edges'; return m; }
}
// the grass beside a pavement: level with it at first, then gently down below the land
const VERGE = [[-0.03, -0.012], [0.45, -0.025], [1.15, -0.16], [1.7, -0.7]];
function* verge(sh, r, a, b, lite) {
  const w = r.half + r.walk, n = Math.max(1, Math.ceil((b - a) / (lite ? 24 : 10))); if (landUse(r.p[0][0], r.p[0][1]) === 'city') return;
  for (const e of [1, -1]) { let was = -1; for (let q = 0; q <= n; q++) { along(r, a + ((b - a) * q) / n, A); const first = sh.n; for (const [d, y] of VERGE) { const x = A.x + A.dz * (w + d) * e, z = A.z - A.dx * (w + d) * e; lookOf(x, z, A.y, 0, C, o4); sh.point(x, A.y + LAND + y, z, C, o4); } if (was >= 0) sh.join(was, first, VERGE.length, e > 0); was = first; } yield; }
}
// one track. Across it: grass, a worn edge, the rut, the hump with grass on it, the other rut
const ROWS = [-4.5, -3.55, -3, -2.3, -1.7, -1.32, -1.05, -0.78, -0.4, 0, 0.4, 0.78, 1.05, 1.32, 1.7, 2.3, 3, 3.55, 4.5], FEW = [-4.5, -3.4, -2, -1.05, -0.3, 0.3, 1.05, 2, 3.4, 4.5];
function* track(sh, k, r, a, b, lite) {
  const rows = lite ? FEW : ROWS, n = Math.max(1, Math.ceil((b - a) / (lite ? 5 : 1.6))), h = r.half; let was = -1;
  for (let q = 0; q <= n; q++) {
    const s = a + ((b - a) * q) / n; along(r, s, A); const first = sh.n, mud = ruts.mud(r, s);
    for (const o of rows) { const u = Math.abs(o), x = A.x + A.dz * o, z = A.z - A.dx * o, far = u > 4, y = far ? Math.min(netY(x, z), A.y) - 0.07 : A.y + ruts(r, s, o) + 0.012, g = noise(x / 1.7, z / 1.7, 821), g2 = noise(x / 6, z / 6, 822);
      let earth = far ? 0 : Math.max(0, Math.min(1, (h + 0.25 - u) / 1.1 + g * 0.35 + g2 * 0.3)); if (u < 0.5) earth *= 0.35 + 0.5 * Math.max(0, g2 + 0.3) + mud * 0.4; const rut = Math.max(0, 1 - Math.abs(u - 1.05) / 0.6), wet = mud * (0.25 + rut); // over 1 the earth is wet: dark and shiny
      lookOf(x, z, A.y, 0, C, o4); const rock = o4[2] * (1 - earth); C.lerp(EARTH[Math.floor(hash2(r.id, 1, 823) * 3)], earth); if (earth > 0.8) C.multiplyScalar(1 - 0.16 * rut); sh.point(x, y, z, C, [Math.min(2, earth + (earth > 0.6 ? wet : 0)), o4[1] * (1 - earth), rock, 0]); }
    if (was >= 0) sh.join(was, first, rows.length, false); was = first; if (q % 12 === 11) yield;
  }
  // stones: small ones pushed to the sides, a few between the ruts. A tyre rolls over them
  if (!lite) for (let q = Math.ceil(a / 0.9); q * 0.9 < b; q++) { const v = hash2(r.id, q, 824), s = q * 0.9; if (v > 0.62) continue; along(r, s, A); const o = (v < 0.08 ? (v - 0.04) * 8 : (2 + v * 2.6) * (hash2(r.id, q, 825) < 0.5 ? 1 : -1)), size = 0.05 + hash2(r.id, q, 826) ** 3 * 0.17; if (Math.abs(o) < 3.7) stone(k, A.x + A.dz * o, A.y + ruts(r, s, o) + size * 0.2, A.z - A.dx * o, size, v * 90); }
}
const ROCK = new THREE.IcosahedronGeometry(1, 0), TONE = ['#7f766a', '#6e665b', '#8b8172', '#625b52'], M = new THREE.Matrix4(), E = new THREE.Euler(), QN = new THREE.Quaternion();
function stone(k, x, y, z, s, t) { E.set(t, t * 1.7, t * 0.6); M.compose(new THREE.Vector3(x, y, z), QN.setFromEuler(E), new THREE.Vector3(s, s * 0.62, s * 0.85)); k.geo('wall_stone', ROCK.clone(), TONE[Math.floor(t) % 4], M); }
export function* edges(mats, k, i, j, lite) {
  const sh = new Sheet(); k.at(0, 0, 0);
  for (const { r, i: v } of near(i, j).segs) {
    if (r.air) continue; const a = Math.max(r.L[v], r.t0 || 0), b = Math.min(r.L[v + 1], r.len - (r.t1 || 0)); if (b - a < 0.05 || onDeck(r, (a + b) / 2)) continue;
    if (r.kind === 'dirt') yield* track(sh, k, r, a, b, lite); else if (r.kind !== 'road' && r.walk > 0.4 && !lite) yield* verge(sh, r, a, b, lite);
  }
  return sh.mesh(mats);
}
