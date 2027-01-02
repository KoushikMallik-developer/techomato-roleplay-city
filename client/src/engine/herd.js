// Everything that stands in the city many times: trees, bushes, grass, benches, fences, bins. One shape is kept once, and one drawing puts all
// copies of it that are near and in sight on the screen. The squares of cityview.js hand in where things stand; nothing here is ever solid,
// that is in shared/. A copy is eight numbers: x, y, z, turn, size, height (times size), colour (0xrrggbb), and one free number for its shader.
import * as THREE from 'three';

export const N = 8;
const HEAD = `
  attribute vec4 aSpot, aKind; uniform float uTime; varying vec3 vTint; varying float vOwn;
  vec3 turned(vec3 v) { float c = cos(aSpot.w), s = sin(aSpot.w); return vec3(v.x * c + v.z * s, v.y, v.z * c - v.x * s); }
  vec3 tintOf(float n) { float r = floor(n / 65536.0), g = floor((n - r * 65536.0) / 256.0); vec3 k = vec3(r, g, n - r * 65536.0 - g * 256.0) / 255.0; return k * k * (0.305306011 * k + 0.682171111) + 0.012522878 * k; }
  vec3 placed(vec3 p) { return turned(p * vec3(aKind.x, aKind.x * aKind.y, aKind.x)) + aSpot.xyz; }
  // wind: slow waves that run over the land, and a quick shiver. flex: how far this point gives way
  vec3 blown(vec3 p, float flex) { float a = uTime * 1.1 + p.x * 0.11 + p.z * 0.07, g = 0.55 + 0.45 * sin(uTime * 0.23 + p.x * 0.013); vec2 w = vec2(sin(a) + 0.5 * sin(a * 2.3 + 1.0), cos(a * 0.8 + 2.0) * 0.5) * 0.12 + vec2(sin(uTime * 5.1 + p.x * 3.0 + p.y * 2.0), cos(uTime * 4.3 + p.z * 3.0)) * 0.022; return p + vec3(w.x, -abs(w.x) * 0.25, w.y) * flex * g; }`;
// teaches a material of three.js where the copies stand. flex: the shader's word for how much a point moves in the wind
export function spread(m, time, { flex = '0.0', vars = '', main = '', key = 'herd' } = {}) {
  const was = m.onBeforeCompile; m.onBeforeCompile = (s, r) => {
    was?.(s, r); s.uniforms.uTime = time; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}\n${vars}`).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = turned(objectNormal);').replace('#include <begin_vertex>', `vec3 transformed = blown(placed(position), ${flex}); vTint = tintOf(aKind.z); vOwn = aKind.w;\n${main}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint; varying float vOwn;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vTint;');
  }; const k = m.customProgramCacheKey?.bind(m); m.customProgramCacheKey = () => `${key}${flex}${k?.() || ''}`; return m;
}
// a mesh with room for so many copies
export function copies(geo, mat, depth, room, data = null) {
  const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a); const b = new THREE.InstancedInterleavedBuffer(data || new Float32Array(room * N), N, 1); if (!data) b.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aSpot', new THREE.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('aKind', new THREE.InterleavedBufferAttribute(b, 4, 4)); g.instanceCount = data ? room : 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity); g.dispose = () => { g.index = null; for (const k of Object.keys(g.attributes)) if (k !== 'aSpot' && k !== 'aKind') delete g.attributes[k]; THREE.BufferGeometry.prototype.dispose.call(g); }; // the shape itself belongs to all
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.userData.buffer = b; if (depth) m.customDepthMaterial = depth; return m;
}
export const rgb = (c) => (typeof c === 'number' ? c : parseInt(c.slice(1), 16));

const F = new THREE.Frustum(), MX = new THREE.Matrix4(), DIR = new THREE.Vector3();
export class Herd {
  // reach: how far things are seen, 1 for a good computer
  constructor({ root, reach = 1 }) { Object.assign(this, { root, reach, kinds: new Map(), blocks: new Map(), dark: new Set(), at: new THREE.Vector3(1e9, 0, 0), look: new THREE.Vector3(), moved: true, drawn: 0 }); }
  // steps: [{ geo, mat, depth, to }], the finest first; `to`: up to this many metres. more: further shapes that always go with the first ones (a trunk)
  // r: how large one copy is. cast: throws a shadow, up to `cast` metres when that is a number
  define(name, steps, { r = 2, cast = false, band = 0.78 } = {}) { this.kinds.set(name, { name, r, band, cast: !!cast, steps: steps.map((s) => ({ ...s, to: s.to * this.reach, own: s.cast ?? !!cast, parts: s.parts || [s], n: 0, room: 0, meshes: [] })), end: (steps.at(-1)?.to ?? 0) * this.reach }); }
  // what stands in one square: { name: [x, y, z, turn, size, height, colour, own, x, y, ...] }
  put(key, lists) {
    const o = { sets: [] }; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [name, l] of Object.entries(lists)) { if (!l.length) continue; const K = this.kinds.get(name); if (!K) { console.warn('nothing called', name); continue; } if (!K.steps.length) continue; /* left out on slow computers */ const a = l instanceof Float32Array ? l : Float32Array.from(l), n = a.length / N; for (let i = 0; i < a.length; i += N) { if (a[i] < x0) x0 = a[i]; if (a[i] > x1) x1 = a[i]; if (a[i + 1] < y0) y0 = a[i + 1]; if (a[i + 1] > y1) y1 = a[i + 1]; if (a[i + 2] < z0) z0 = a[i + 2]; if (a[i + 2] > z1) z1 = a[i + 2]; } o.sets.push(n > 60 ? this.sorted(K, a, n) : { K, a, cells: null, n }); }
    if (!o.sets.length) { if (this.blocks.delete(key)) this.moved = true; return; } o.c = new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); o.r = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + 6; this.blocks.set(key, o); this.moved = true;
  }
  // many small things, like grass, are put in order by patches of 12 metres, so that whole patches can be skipped
  sorted(K, a, n) { const m = new Map(); for (let i = 0; i < n; i++) { const k = Math.floor(a[i * N] / 12) * 65536 + Math.floor(a[i * N + 2] / 12); let l = m.get(k); if (!l) m.set(k, (l = [])); l.push(i); } const b = new Float32Array(a.length), cells = []; let q = 0; for (const l of m.values()) { const from = q; let x = 0, y = 0, z = 0; for (const i of l) { b.set(a.subarray(i * N, i * N + N), q * N); x += a[i * N]; y += a[i * N + 1]; z += a[i * N + 2]; q++; } cells.push(from, q, x / l.length, y / l.length, z / l.length); } return { K, a: b, cells, n }; }
  drop(key) { if (this.blocks.delete(key)) this.moved = true; }
  // the lamps of a square without power are dark
  setDark(keys) { this.dark = keys; this.moved = true; }
  // picks what is near and in sight. Only when the camera has moved a little, because the picture is picked a little larger than the screen
  update(cam) {
    cam.updateMatrixWorld(); const p = cam.position; cam.getWorldDirection(DIR); if (!this.moved && this.at.distanceToSquared(p) < 1.4 && this.look.dot(DIR) > 0.9985 && this.fov === cam.fov && this.wide === cam.aspect) return; this.moved = false; this.at.copy(p); this.look.copy(DIR); this.fov = cam.fov; this.wide = cam.aspect;
    F.setFromProjectionMatrix(MX.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const P = F.planes.slice(0, 4).map((q) => [q.normal.x, q.normal.y, q.normal.z, q.constant]);
    for (const K of this.kinds.values()) for (const s of K.steps) s.n = 0; const px = p.x, py = p.y, pz = p.z;
    const seen = (x, y, z, r) => { for (let i = 0; i < 4; i++) { const q = P[i]; if (q[0] * x + q[1] * y + q[2] * z + q[3] < -r) return false; } return true; };
    for (const [key, b] of this.blocks) { const bd = Math.hypot(b.c.x - px, b.c.z - pz); if (!seen(b.c.x, b.c.y, b.c.z, b.r + 14 + bd * 0.06)) continue; const out = this.dark.has(key);
      for (const s of b.sets) { const K = s.K; if (bd - b.r > K.end) continue; const more = K.r + (K.cast ? 11 : 1.5);
        if (s.cells) for (let c = 0; c < s.cells.length; c += 5) { const x = s.cells[c + 2], y = s.cells[c + 3], z = s.cells[c + 4], d = Math.hypot(x - px, z - pz); if (d - 9 > K.end || !seen(x, y, z, 9 + more + d * 0.06)) continue; this.pick(K, s.a, s.cells[c], s.cells[c + 1], px, pz, out, d < 30 ? null : seen, more); }
        else this.pick(K, s.a, 0, s.n, px, pz, out, seen, more); } }
    this.drawn = 0; for (const K of this.kinds.values()) for (const s of K.steps) { for (const m of s.meshes) { m.geometry.instanceCount = s.n; m.visible = s.n > 0; } if (s.n) { s.buf.clearUpdateRanges(); s.buf.addUpdateRange(0, s.n * N); s.buf.needsUpdate = true; this.drawn += s.n; } }
  }
  pick(K, a, from, to, px, pz, out, seen, more) {
    const S = K.steps, end = K.end, e0 = end * K.band; for (let i = from * N, e = to * N; i < e; i += N) {
      const dx = a[i] - px, dz = a[i + 2] - pz, d2 = dx * dx + dz * dz; if (d2 > end * end) continue; const d = Math.sqrt(d2), size = a[i + 4]; if (seen && !seen(a[i], a[i + 1] + size, a[i + 2], more * Math.max(1, size) + d * 0.06)) continue;
      let k = 0; while (S[k].to < d) k++; const s = S[k]; if (s.n === s.room) this.grow(K, s); const o = s.buf.array, j = s.n++ * N; o[j] = a[i]; o[j + 1] = a[i + 1]; o[j + 2] = a[i + 2]; o[j + 3] = a[i + 3]; o[j + 4] = d > e0 ? size * Math.max(0.02, (end - d) / (end - e0)) : size; o[j + 5] = a[i + 5]; o[j + 6] = a[i + 6]; o[j + 7] = out ? -1 : a[i + 7]; }
  }
  // another shape for a kind that is already known
  shape(name, i, geo) { const s = this.kinds.get(name).steps[i]; s.geo = s.parts[0].geo = geo; for (const m of s.meshes) { m.removeFromParent(); m.geometry.dispose(); } s.meshes = []; s.room = 0; s.buf = null; s.n = 0; this.moved = true; }
  // room for twice as many
  grow(K, s) {
    const old = s.buf?.array; s.room = Math.max(32, s.room * 2); s.buf = new THREE.InstancedInterleavedBuffer(new Float32Array(s.room * N), N, 1); s.buf.setUsage(THREE.DynamicDrawUsage); if (old) s.buf.array.set(old);
    if (!s.meshes.length) s.meshes = s.parts.map((q) => { const m = copies(q.geo, q.mat, q.depth, 1); m.castShadow = s.own; m.receiveShadow = true; m.name = `herd ${K.name}`; this.root.add(m); return m; });
    const a = new THREE.InterleavedBufferAttribute(s.buf, 4, 0), b = new THREE.InterleavedBufferAttribute(s.buf, 4, 4); for (const m of s.meshes) { m.geometry.setAttribute('aSpot', a); m.geometry.setAttribute('aKind', b); m.geometry.instanceCount = s.n; }
  }
  // every shape once on the screen, so that its program is ready before anybody plays
  ready() { for (const K of this.kinds.values()) for (const s of K.steps) if (!s.room) this.grow(K, s); }
}
