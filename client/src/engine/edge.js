// What you see where the city ends: the last road's far side, a seafront with a pier, a beach, stone walls,
// and behind them hills with forests and the open sea. shared/edge.js says where everything stands.
import * as THREE from 'three';
import { P, ROAD_HALF, WALK, INNER, LAND, hash2 } from '../../../shared/city.js';
import { edgeOf, SHORE, SIDES, sandY } from '../../../shared/edge.js';
import { Kit } from './kit.js';
import { paintRoad } from './cityview.js';
import { M4 } from './facade.js';
import { hazy } from './nature.js';

const H = P / 2, E = INNER + WALK, KERB = '#c4c2bc', PAVE = '#d6d1c8', STONE = '#ddd6c6', RAIL = '#2f3c42', S = SHORE;
const flat = (k, m, x0, z0, x1, z1, y, c) => k.quad(m, [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], c);
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// a rail along local x from a to b at z
function rail(k, a, b, z, y = LAND) { const n = Math.max(1, Math.round((b - a) / 2.4)); for (let i = 0; i <= n; i++) { const x = a + ((b - a) * i) / n; k.box('metal', x, y, z, 0.07, 1.06, 0.07, RAIL, 'b'); if (!k.lite) k.box('metal', x, y + 1.06, z, 0.11, 0.05, 0.11, RAIL); } for (const [h, t] of k.lite ? [[1.02, 0.06], [0.5, 0.04]] : [[1.02, 0.07], [0.74, 0.035], [0.46, 0.035], [0.18, 0.035]]) k.box('metal', (a + b) / 2, y + h, z, b - a, t, t, RAIL, 'ew'); }
function railZ(k, a, b, x, y = LAND) { const n = Math.max(1, Math.round((b - a) / 2.4)); for (let i = 0; i <= n; i++) k.box('metal', x, y, a + ((b - a) * i) / n, 0.07, 1.06, 0.07, RAIL, 'b'); for (const [h, t] of [[1.02, 0.07], [0.74, 0.035], [0.46, 0.035], [0.18, 0.035]]) k.box('metal', x, y + h, (a + b) / 2, t, t, b - a, RAIL, 'ns'); }
function stoneWall(k, x0, x1, z0, z1, s) { // with a coping and piers
  const w = x1 - x0, d = z1 - z0, long = w > d, x = (x0 + x1) / 2, z = (z0 + z1) / 2; k.box('wall_stone', x, LAND, z, w, 1.05, d, '#c9c0ae', 'b'); k.box('wall_stone', x, LAND + 1.05, z, w + (long ? 0 : 0.16), 0.12, d + (long ? 0.16 : 0), '#e4dccb', 'b');
  const l = long ? w : d, n = Math.round(l / 12); for (let i = 0; i < n; i++) { const t = -l / 2 + (l * (i + 0.5)) / n; k.box('wall_stone', x + (long ? t : 0), LAND, z + (long ? 0 : t), long ? 0.8 : d + 0.24, 1.32, long ? d + 0.24 : 0.8, '#d6cdbb', 'b'); k.box('wall_stone', x + (long ? t : 0), LAND + 1.32, z + (long ? 0 : t), long ? 0.94 : d + 0.38, 0.12, long ? d + 0.38 : 0.94, '#e9e2d2'); }
}
// one stretch, as long as a block: road, kerb, pavement, and the promenade or the wall
export function drawEdge(k, plan, R) {
  const e = edgeOf(R);
  if (plan.corner) {
    const [sx, sz] = plan.corner, wx = sx > 0 ? S.quay : S.wall, wz = sz > 0 ? S.quay : S.wall, X = (d) => sx * (e + d), Z = (d) => sz * (e + d), Q = (m, a, b, c, d, y, col) => flat(k, m, Math.min(X(a), X(c)), Math.min(Z(b), Z(d)), Math.max(X(a), X(c)), Math.max(Z(b), Z(d)), y, col), r = ROAD_HALF;
    k.at(0, 0, 0); Q('road', 0, 0, r, r, 0, '#a9aab0'); Q('pave_bond', r, 0, r + WALK, r + WALK, LAND, PAVE); Q('pave_bond', 0, r, r, r + WALK, LAND, PAVE); Q(sx > 0 ? 'pave_slab' : 'pave_bond', r + WALK, 0, wx, wz, LAND, sx > 0 ? '#cfcbc4' : PAVE); Q(sz > 0 ? 'pave_slab' : 'pave_bond', 0, r + WALK, r + WALK, wz, LAND, sz > 0 ? '#cfcbc4' : PAVE);
    const f = (a, b, c, d) => { k.box('wall_concrete', (X(a) + X(c)) / 2, 0, (Z(b) + Z(d)) / 2, Math.abs(X(a) - X(c)), LAND + 0.004, Math.abs(Z(b) - Z(d)), KERB, 'b'); }; f(r, 0, r + 0.22, r + 0.22); f(0, r, r, r + 0.22);
    const lim = (v) => [Math.min(v(0), v(1)), Math.max(v(0), v(1))];
    if (sx > 0) { const [a, b] = lim((t) => Z(t * wz)); railZ(k, a, b, X(19.95)); } else stoneWall(k, X(S.wall + 0.7), X(S.wall), Math.min(Z(0), Z(wz)), Math.max(Z(0), Z(wz)));
    if (sz > 0) { const [a, b] = lim((t) => X(t * wx)); rail(k, a, b, Z(19.95)); } else stoneWall(k, Math.min(X(0), X(wx)), Math.max(X(0), X(wx)), Z(S.wall + 0.7), Z(S.wall));
    if (sx > 0) seaWall(k, 0, 0, 0, Math.min(Z(0), Z(wz)), Math.max(Z(0), Z(wz)), X(S.quay), true); if (sz > 0) seaWall(k, 0, 0, 0, Math.min(X(0), X(wx)), Math.max(X(0), X(wx)), Z(S.quay), false);
    return;
  }
  if (!plan.side) return;
  const { turn, sea, beach } = SIDES[plan.side], ry = (turn * Math.PI) / 2, c = Math.cos(ry), s = Math.sin(ry), out = [plan.x - s * H, plan.z - c * H]; // the block's side on the last road
  paintRoad(k, plan.x, plan.z, ry + Math.PI, 'edge');
  k.at(out[0], 0, out[1], ry); // from here on: x along the side, z metres out from the road's centre
  flat(k, 'road', -H, 0, H, ROAD_HALF, 0, '#a9aab0'); k.quad('wall_concrete', [H, 0, ROAD_HALF], [-H, 0, ROAD_HALF], [-H, LAND, ROAD_HALF], [H, LAND, ROAD_HALF], KERB); flat(k, 'wall_concrete', -H, ROAD_HALF, H, ROAD_HALF + 0.22, LAND + 0.004, KERB);
  flat(k, 'pave_bond', -H, ROAD_HALF + 0.22, H, ROAD_HALF + WALK, LAND, PAVE);
  if (!sea) { flat(k, 'pave_bond', -H, ROAD_HALF + WALK, H, S.wall, LAND, PAVE); stoneWall(k, -H, H, S.wall, S.wall + 0.7); return; }
  flat(k, 'pave_sett', -H, ROAD_HALF + WALK, H, ROAD_HALF + WALK + 0.5, LAND + 0.003, '#ffffff'); flat(k, 'pave_slab', -H, ROAD_HALF + WALK, H, S.quay, LAND, '#cfcbc4');
  for (const d of [12.2, 16.8]) flat(k, 'pave_sett', -H, d, H, d + 0.35, LAND + 0.003, '#e8e2d6'); if (!k.lite) for (let a = -H + 8; a < H; a += 16) flat(k, 'pave_sett', a - 0.18, 12.55, a + 0.18, 16.8, LAND + 0.003, '#e8e2d6');
  const g = plan.gap; if (g) { rail(k, -H, -g, 19.95); rail(k, g, H, 19.95); } else rail(k, -H, H, 19.95);
  k.box('wall_stone', 0, LAND, S.quay - 0.05, P, 0.02, 0.5, '#efe8d8', 'b');
  if (beach) {
    k.quad('wall_stone', [-H, -1.2, S.quay + 0.2], [H, -1.2, S.quay + 0.2], [H, LAND, S.quay + 0.2], [-H, LAND, S.quay + 0.2], STONE);
    const D = k.lite ? [S.quay + 0.1, 30, 40, 43, 46, 54, 66] : [S.quay + 0.1, 24, 28, 32, 36, 38.5, 40, 41.2, 42.4, 43.6, 46, 54, 66], N = k.lite ? 6 : 12, c0 = new THREE.Color('#ecdab0'), c1 = new THREE.Color('#b89a68'); for (let q = 0; q + 1 < D.length; q++) for (let n = 0; n < N; n++) { const a = -H + (P * n) / N, b = a + P / N, bump = (u, d) => sandY(d) + (d > 21 && d < 42 ? (hash2(Math.round((plan.z - u) / 8), Math.round(d), 5) - 0.5) * 0.14 : 0), c = c0.clone().lerp(c1, sm(37, 43, (D[q] + D[q + 1]) / 2)).multiplyScalar(0.97 + hash2(n, q, plan.j) * 0.05); k.quad('sand', [a, bump(a, D[q + 1]), D[q + 1]], [b, bump(b, D[q + 1]), D[q + 1]], [b, bump(b, D[q]), D[q]], [a, bump(a, D[q]), D[q]], `#${c.getHexString()}`); }
    for (let i = 0; i < 3; i++) k.box('wall_stone', 0, LAND - 0.17 * (i + 1) - 0.4, S.quay + 0.35 + i * 0.34, 6, 0.4, 0.36, '#e4dccb', 'b');
  } else {
    seaWall(k, out[0], out[1], ry, -H, H, S.quay, null);
    if (plan.gap) pier(k, e); else for (const a of [-30, 26]) if (hash2(plan.i + a, plan.j, 21) < 0.6) boat(k, a, S.quay + 4.6, hash2(plan.i, a, 22) < 0.4 ? 1 : 0, plan.i * 7 + a);
  }
  k.at(0, 0, 0);
}
// the wall down to the water, with a line of rocks at its foot. dir: true along z, false along x, null in local coordinates of a stretch
function seaWall(k, ox, oz, ry, a, b, at, dir) {
  if (dir === null) k.at(ox, 0, oz, ry); const q = dir === true ? [[at, -3, b], [at, -3, a], [at, LAND, a], [at, LAND, b]] : [[a, -3, at], [b, -3, at], [b, LAND, at], [a, LAND, at]]; k.quad('wall_stone', ...q, '#b9b09e');
  const n = Math.round((b - a) / (k.lite ? 5 : 2.4)); for (let i = 0; i < n; i++) { const u = a + ((b - a) * (i + 0.5)) / n, h1 = hash2(i, Math.round(at + a), 31), h2 = hash2(i, Math.round(at + a), 32), r = 0.8 + h1 * 1.1, d = at + 0.7 + h2 * 2; k.geo('wall_stone', rock, ['#8f897d', '#a39c8e', '#7d786e'][i % 3], new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(h1 * 6, h2 * 6, i)).scale(new THREE.Vector3(r, r * 0.75, r * 0.9)).setPosition(dir === true ? d : u, S.water - 0.1 + h1 * 0.35, dir === true ? u : d)); }
}
const rock = (() => { const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 0.78 + 0.36 * hash2(Math.round(x * 50), Math.round(y * 50), Math.round(z * 50)); p.setXYZ(i, x * n, y * n, z * n); } g.computeVertexNormals(); return g; })();
// the pier: planks on posts, lamps, and a round pavilion at its head. Local coordinates of the middle stretch
function pier(k) {
  const { half: w, from, neck, to, head } = S.pier, T = '#c3a077'; flat(k, 'timber_planks', -w, from, w, neck, LAND - 0.01, T); flat(k, 'timber_planks', -head, neck, head, to, LAND - 0.01, T);
  const side = (x0, z0, x1, z1) => { k.quad('timber_planks', [x0, LAND - 0.45, z0], [x1, LAND - 0.45, z1], [x1, LAND, z1], [x0, LAND, z0], '#8d6f4e'); }; side(-w, from, -w, neck); side(w, neck, w, from); side(-head, neck, -head, to); side(-head, to, head, to); side(head, to, head, neck); side(-w, neck, -head, neck); side(head, neck, w, neck);
  for (let z = from + 3; z < to; z += 6) for (const x of z > neck ? [-head + 0.5, 0, head - 0.5] : [-w + 0.3, w - 0.3]) k.cyl('timber_planks', x, -4, z, 0.2, 0.18, 4, '#6d5a45', 8);
  railZ(k, from, neck, -w + 0.05); railZ(k, from, neck, w - 0.05); railZ(k, neck, to, -head + 0.05); railZ(k, neck, to, head - 0.05); rail(k, -head, head, to - 0.05); rail(k, -head, -w, neck + 0.05); rail(k, w, head, neck + 0.05);
  for (let z = from + 6; z < neck; z += 12) for (const x of [-w + 0.25, w - 0.25]) { k.cyl('metal', x, LAND, z, 0.05, 0.04, 3, RAIL, 8); k.geo('glow', new THREE.SphereGeometry(0.17, 10, 7), '#fff3dc', M4(x, 3.25, z)); }
  const cz = (neck + to) / 2 + 1, r = 4.2; for (let i = 0; i < 8; i++) { const a = (i + 0.5) * 0.7854; k.cyl('paint', Math.cos(a) * r, LAND, cz + Math.sin(a) * r, 0.11, 0.09, 3, '#f4f0e6', 10); } k.geo('gloss', new THREE.CylinderGeometry(r + 0.7, r + 0.7, 0.22, 8), '#f4f0e6', M4(0, 3.2, cz)); k.geo('gloss', new THREE.CylinderGeometry(0.5, r + 0.6, 1.5, 8), '#1f7f8c', M4(0, 4.05, cz)); k.geo('gloss', new THREE.CylinderGeometry(0.5, 0.6, 0.7, 8), '#f4f0e6', M4(0, 5.1, cz)); k.geo('gloss', new THREE.ConeGeometry(0.75, 0.7, 8), '#1f7f8c', M4(0, 5.8, cz)); k.box('glow', 0, 3.02, cz, 1.4, 0.06, 1.4, '#fff3dc');
}
function boat(k, x, z, sail, seed) {
  const C = ['#f3f1ec', '#1f4f78', '#a3271f', '#23484a'][Math.abs(seed) % 4], y = S.water - 0.25, m = M4(x, y, z), hull = new THREE.CylinderGeometry(1.15, 0.72, 1.2, 20, 1).scale(1, 1, 1), p = hull.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / 1.15; p.setX(i, u * (sail ? 4.4 : 3.6) - (1 - Math.abs(p.getZ(i))) * 0); p.setZ(i, p.getZ(i) * (u > 0 ? 1 - 0.55 * u * u : 1)); p.setY(i, p.getY(i) + 0.6 + (u > 0 ? 0.3 * u * u : 0)); } hull.computeVertexNormals();
  k.geo('gloss', hull, C, m); k.box('timber_planks', x - 0.3, y + 1.21, z, sail ? 5.6 : 4.4, 0.03, 1.3, '#c9a77c', 'b'); k.soft('gloss', x + 0.4, y + 1.2, z, 2.2, 0.75, 1.2, 0.15, '#f3f1ec'); k.box('glassy', x + 0.4, y + 1.48, z, 2.24, 0.26, 1.22, '#1b242c', 'tb');
  if (sail) { k.cyl('metal', x + 0.2, y + 1.2, z, 0.06, 0.04, 8.2, '#d5d8da', 8); k.box('metal', x - 1.5, y + 2.5, z, 3.4, 0.08, 0.08, '#d5d8da'); k.geo('fabric_cloth', new THREE.CapsuleGeometry(0.13, 3, 3, 8).rotateZ(1.5708), '#f1ede2', M4(x - 1.5, y + 2.68, z)); }
}

/* ---------- the land and the sea around the city ---------- */
const nz = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), h = (a, b) => hash2(i + a, j + b, 77); return (h(0, 0) * (1 - u) + h(1, 0) * u) * (1 - v) + (h(0, 1) * (1 - u) + h(1, 1) * u) * v; };
const fbm = (x, z) => nz(x, z) * 0.55 + nz(x * 2.1 + 9, z * 2.1 + 3) * 0.28 + nz(x * 4.3 + 1, z * 4.3 + 7) * 0.17;
// height of the land outside the city, and how far a point is out at sea (negative on land)
export function landAt(x, z, e) {
  const hill = Math.max(-x - e, -z - e), sea = Math.max(x - e, z - e), out = sea - S.quay - 0.75 * Math.max(0, hill - S.wall) + (fbm(x / 60, z / 60) - 0.5) * 46 * sm(S.wall, 90, hill);
  const t = hill - S.wall - 0.6; if (t < 0 && out < 0) return [-2, out]; if (out > 0) return [S.water - 0.3 - Math.min(6, out * 0.12), out];
  const n = fbm(x / 210 + 5, z / 210), rise = 1.05 + 7 * sm(0, 45, t) + 30 * sm(20, 170, t) * (0.45 + n) + 95 * sm(130, 520, t) * (0.25 + n * 1.25) + (fbm(x / 34, z / 34) - 0.5) * 9 * sm(8, 70, t);
  const shore = sm(0, 85, -out); return [S.water - 0.3 + (rise - S.water + 0.3) * (0.12 + 0.88 * shore) * sm(0, 7, -out + 1), out];
}
export class Outlands {
  constructor(mats, trees, R, lite) {
    const e = (this.e = edgeOf(R)), root = (this.root = new THREE.Group()); this.own = [];
    // the ground under blocks that are too far away to be built
    const lo = -e - S.wall - 1, hi = e + S.quay - 0.3, base = new THREE.Mesh(new THREE.PlaneGeometry(hi - lo, hi - lo).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x75805a, roughness: 1 })); base.position.set((lo + hi) / 2, -0.25, (lo + hi) / 2); root.add(base);
    this.hills(mats, lite); this.sea(); this.woods(trees, lite); this.landmarks(mats, lite);
  }
  hills(mats, lite) {
    const e = this.e, o = S.wall + 0.55, D = [0, 5, 12, 21, 32, 46, 64, 88, 118, 155, 200, 255, 320, 400, 500, 620, 780], step = lite ? 48 : 24, xs = [...D.map((d) => -e - o - d).reverse()]; for (let x = -e - o + step; x < e + 1; x += step) xs.push(x); xs.push(e + 6, e + 20, ...[34, 50, 70, 95, 125, 160, 200, 250, 310, 380, 470, 580].map((d) => e + d));
    const n = xs.length, pos = [], col = [], uv = [], idx = [], c = new THREE.Color(), at = new Map(), G = ['#c2c783', '#a3b56c', '#8ba75a'].map((h) => new THREE.Color(h)), wood = new THREE.Color('#5f7a45'), stone = new THREE.Color('#8c877b'), sand = new THREE.Color('#d8c596'), dark = new THREE.Color('#4c5a4d');
    const vertex = (i, j) => { const k = i * n + j; if (at.has(k)) return at.get(k); const x = xs[i], z = xs[j], [h, out] = landAt(x, z, e), q = 4, sx = landAt(x + q, z, e)[0] - landAt(x - q, z, e)[0], sz = landAt(x, z + q, e)[0] - landAt(x, z - q, e)[0], steep = Math.hypot(sx, sz) / (2 * q), t = Math.max(-x - e, -z - e), v = fbm(x / 40, z / 40); c.copy(G[Math.floor(v * 2.99)]).lerp(wood, sm(30, 150, t) * (0.55 + v * 0.6)); c.lerp(stone, sm(0.55, 0.95, steep) * 0.8); if (out > -16) c.lerp(sand, sm(-16, -4, out) * (h < 3 ? 1 : 0.25)); if (h < S.water) c.lerp(dark, 0.7); pos.push(x, h, z); col.push(c.r, c.g, c.b); uv.push(x, -z); const id = pos.length / 3 - 1; at.set(k, id); return id; };
    for (let i = 0; i + 1 < n; i++) for (let j = 0; j + 1 < n; j++) { const x = (xs[i] + xs[i + 1]) / 2, z = (xs[j] + xs[j + 1]) / 2; if (Math.max(-x - e, -z - e) < o - 0.1) continue; if ([[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]].every(([a, b]) => landAt(xs[a], xs[b], e)[1] > 25)) continue; const a = vertex(i, j), b = vertex(i + 1, j), d = vertex(i, j + 1), f = vertex(i + 1, j + 1); idx.push(a, d, b, b, d, f); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, hazy(mats.get('grass').clone())); m.receiveShadow = true; m.name = 'hills'; this.root.add(m); this.own.push(g);
  }
  sea() {
    const e = this.e, g = new THREE.PlaneGeometry(3000, 3000, 1, 1).rotateX(-Math.PI / 2), m = (this.water = new THREE.MeshStandardMaterial({ color: 0x1d5468, roughness: 0.2, metalness: 0, envMapIntensity: 1.15 })); this.clock = { value: 0 };
    m.onBeforeCompile = (s) => {
      s.uniforms.uT = this.clock; s.uniforms.uE = { value: e }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSea;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSea = (modelMatrix * vec4(position, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vSea; uniform float uT, uE; float seaH(vec2 p) { p = mod(p, 289.0); return fract(sin(dot(p, vec2(12.9898, 78.233))) * 4375.8545); }
        float seaN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(seaH(i), seaH(i + vec2(1.0, 0.0)), f.x), mix(seaH(i + vec2(0.0, 1.0)), seaH(i + vec2(1.0, 1.0)), f.x), f.y); }
        float swell(vec2 p) { return sin(p.x * 0.16 + p.y * 0.09 + uT * 0.8) * 0.35 + sin(p.x * -0.11 + p.y * 0.21 + uT * 1.0) * 0.3 + seaN(p * 0.55 + vec2(uT * 0.5, uT * 0.3)) * 0.8 + seaN(p * 1.7 - vec2(uT * 0.7, uT * 0.4)) * 0.3; }`)
        .replace('#include <normal_fragment_maps>', `{ float far = length(vSea - cameraPosition), q = 0.35 + far * 0.01, a = 0.42 / (1.0 + far * 0.012); vec2 p = vSea.xz; float h0 = swell(p), hx = swell(p + vec2(q, 0.0)), hz = swell(p + vec2(0.0, q)); vec3 w = normalize(vec3(-(hx - h0) / q * a, 1.0, -(hz - h0) / q * a)); normal = normalize((viewMatrix * vec4(w, 0.0)).xyz); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        { float foam = 0.0, edge = vSea.x - uE; if (abs(vSea.z) < uE + 12.0 && edge > 20.0 && edge < 75.0) { float s = edge - 45.0 - seaN(vSea.zz * 0.12 + uT * 0.05) * 3.0; float side = 1.0 - smoothstep(uE - 34.0, uE + 6.0, abs(vSea.z)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.42, 0.42), (1.0 - smoothstep(0.0, 26.0, s)) * side); for (float i = 0.0; i < 3.0; i++) { float r = fract(uT * 0.045 + i / 3.0); foam += smoothstep(0.9, 0.0, abs(s - (1.0 - r) * 15.0 + 1.0 + seaN(vec2(vSea.z * 0.3, i * 9.0)) * 1.6)) * smoothstep(0.0, 0.35, r) * (1.0 - smoothstep(0.75, 1.0, r)); } foam *= side * (0.55 + 0.45 * seaN(vSea.xz * 2.4)); }
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.9, 0.9), clamp(foam, 0.0, 0.85)); }`);
    }; m.customProgramCacheKey = () => 'sea';
    const w = new THREE.Mesh(g, m); w.position.y = S.water; w.name = 'sea'; w.receiveShadow = false; this.root.add(w); this.own.push(g, m);
  }
  // trees on the slopes, in groups so that only the ones in view are drawn: whole trees near the wall, bushes between them, forests of simple crowns behind
  woods(trees, lite) {
    const e = this.e, L = 2 * e + 800, near = new Map(), far = new Map(), put = (m, size, o) => { const key = `${Math.floor(o.x / size)},${Math.floor(o.z / size)}`; if (!m.has(key)) m.set(key, []); m.get(key).push(o); };
    const place = (i, from, to, pow, seed) => { const side = i % 2, a = -e - 420 + hash2(i, seed, 41) * L, t = S.wall + from + hash2(i, seed, 42) ** pow * (to - from), x = side ? -e - t : a, z = side ? a : -e - t, [h, out] = landAt(x, z, e); return out > -14 || Math.max(-x - e, -z - e) < S.wall + from - 1 ? null : { x, z, y: h, wood: fbm(x / 95 + 20, z / 95), t: Math.max(-x - e, -z - e) }; };
    for (let i = 0; i < (lite ? 260 : 900); i++) { const p = place(i, 4, 75, 1.2, 1); if (p && p.wood > 0.47 - p.t * 0.0012) put(near, 200, { x: p.x, z: p.z, y: p.y - 0.25, s: 0.95 + hash2(i, 1, 43) * 0.95, k: hash2(i, 2, 44) < 0.55 ? 0 : 1 }); }
    for (let i = 0; i < (lite ? 200 : 900); i++) { const p = place(i, 2.2, 70, 1.6, 3); if (!p) continue; const s = 0.24 + hash2(i, 3, 47) * 0.3; put(far, 260, { x: p.x, z: p.z, y: p.y - 2.05 * s, s, k: 0, h: 0.8, c: 0.8 + hash2(i, 4, 48) * 0.4 }); }
    for (let i = 0; i < (lite ? 1300 : 5200); i++) { const p = place(i, 60, 560, 1.25, 2); if (p && p.wood > 0.62 - Math.min(0.24, p.t * 0.0011)) put(far, 260, { x: p.x, z: p.z, y: p.y - 1.6, s: 1.5 + hash2(i, 5, 45) * 1.1, k: hash2(i, 6, 46) < 0.6 ? 0 : 1, c: 0.72 + hash2(i, 7, 49) * 0.4 }); }
    for (const l of near.values()) { const g = trees.plant(l, true, true); g.traverse((o) => { o.castShadow = false; }); this.root.add(g); this.own.push(...g.children); } for (const l of far.values()) { const g = trees.crowns(l); this.root.add(g); this.own.push(...g.children); }
  }
  landmarks(mats, lite) {
    const e = this.e, k = Object.assign(new Kit(), { lite }); // a breakwater from the corner of the seafront, with the lighthouse at its end
    const from = e + S.quay, n = lite ? 22 : 44, len = 78; for (let i = 0; i < n; i++) { const t = (i / n) * len, h1 = hash2(i, 5, 51), h2 = hash2(i, 6, 52), r = 2.2 + h1 * 1.8; k.geo('wall_stone', rock, ['#8f897d', '#a39c8e', '#7d786e'][i % 3], new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(h1 * 6, h2 * 6, i)).scale(new THREE.Vector3(r, r * 0.7, r)).setPosition(from + t * 0.707 + (h2 - 0.5) * 4.5, S.water + 0.1 + h1 * 0.3, from + t * 0.707 + (h1 - 0.5) * 4.5)); }
    for (let i = 0; i < (lite ? 40 : 130); i++) { const side = i % 2, a = -e - 60 + hash2(i, 8, 61) * (2 * e + 60), t = S.wall + 3 + hash2(i, 8, 62) ** 1.5 * 60, x = side ? -e - t : a, z = side ? a : -e - t, [h, out] = landAt(x, z, e), r = 0.4 + hash2(i, 8, 63) ** 2 * 1.7; if (out < -4) k.geo('wall_stone', rock, ['#a39c8e', '#8f897d', '#b5ad9d'][i % 3], new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(i, i * 1.7, i * 0.6)).scale(new THREE.Vector3(r, r * 0.7, r * 0.9)).setPosition(x, h, z)); }
    const lx = from + len * 0.707 + 3, lz = lx; this.light = [lx, 21.6, lz]; k.cyl('wall_stone', lx, -4, lz, 8.5, 7, 5.6, '#b9b09e', 22); k.cyl('wall_stone', lx, 1.6, lz, 5, 4.6, 0.7, '#d6cdbb', 22); for (let i = 0; i < 5; i++) k.cyl('gloss', lx, 2.3 + i * 3.4, lz, 2.7 - i * 0.24, 2.46 - i * 0.24, 3.4, i % 2 ? '#c2301b' : '#f5f2ea', 26);
    k.cyl('metal', lx, 19.3, lz, 2.5, 2.5, 0.22, RAIL, 22); for (let i = 0; i < 14; i++) { const a = i * 0.4488; k.box('metal', lx + Math.cos(a) * 2.35, 19.5, lz + Math.sin(a) * 2.35, 0.05, 1, 0.05, RAIL); } k.geo('metal', new THREE.TorusGeometry(2.35, 0.04, 6, 26).rotateX(1.5708), RAIL, M4(lx, 20.5, lz)); k.cyl('glow', lx, 19.6, lz, 0.75, 0.75, 2.1, '#fff3dc', 14); k.cyl('pane', lx, 19.5, lz, 1.35, 1.35, 2.4, '#ffffff', 14); k.cyl('gloss', lx, 21.9, lz, 1.75, 0.25, 1.4, '#c2301b', 18);
    for (const [i, [x, z]] of [[e + 60, e * 0.35], [e + 130, -e * 0.3], [e * -0.4, e + 90], [e * 0.45, e + 150]].entries()) { const c = i % 2 ? '#c2301b' : '#2f7a43'; k.cyl('gloss', x, S.water - 0.3, z, 0.9, 0.9, 0.7, c, 14); k.cyl('gloss', x, S.water + 0.4, z, 0.5, 0.2, 1.7, c, 12); k.geo('glow', new THREE.SphereGeometry(0.16, 8, 6), '#fff3dc', M4(x, S.water + 2.25, z)); }
    for (let i = 0; i < (lite ? 4 : 8); i++) { const south = i % 2, a = (hash2(i, 9, 55) - 0.5) * 1.6 * e, d = e + 110 + hash2(i, 9, 56) * 150; k.at(south ? a : d, 0, south ? d : a, hash2(i, 9, 57) * 6.28); boat(k, 0, 0, 1, i); if (i % 3) { const y = S.water; k.quad('fabric_cloth', [-3.2, y + 2.5, 0.03], [0.1, y + 2.5, 0.03], [0.1, y + 9.2, 0.03], [0.05, y + 9.2, 0.03], '#f6f2e8'); k.quad('fabric_cloth', [0.1, y + 2.5, -0.03], [-3.2, y + 2.5, -0.03], [0.05, y + 9.2, -0.03], [0.1, y + 9.2, -0.03], '#e6e1d4'); } }
    k.at(0, 0, 0); const g = k.build(mats, { cast: false }); this.root.add(g); g.children.forEach((m) => this.own.push(m.geometry));
  }
  animate(t) { this.clock.value = t % 3600; }
  dispose() { this.root.removeFromParent(); for (const o of this.own) o.dispose?.(); }
}
