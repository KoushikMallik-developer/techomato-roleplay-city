// Tyre marks, smoke and sparks. Fixed numbers of each, in one draw call per kind, so a drift costs the same as standing still.
import * as THREE from 'three';

const MARKS = 1100, PUFFS = 260, BITS = 360;
const DUST = { dirt: [0.34, 0.215, 0.13], sand: [0.6, 0.47, 0.3], gravel: [0.4, 0.37, 0.33], grass: [0.25, 0.2, 0.12] }; // in linear light, like everything the shaders mix
const SIZE = new THREE.Vector2();
// a puff with lumps and holes in it, lit from above: r how light, a how thick
function cloudlet() {
  const N = 64, d = new Uint8Array(N * N * 4), B = Array.from({ length: 15 }, (_, i) => { const a = i * 2.4, r = 0.3 * Math.sqrt(i / 15); return [0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r, 0.13 + 0.08 * ((i * 0.618) % 1)]; });
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i + 0.5) / N, y = (j + 0.5) / N, e = Math.max(0, 1 - 2 * Math.hypot(x - 0.5, y - 0.5)); let a = 0, l = 0; for (const [bx, by, r] of B) { const q = Math.exp(-(((x - bx) ** 2 + (y - by) ** 2) / (r * r)) * 1.6); a += q * 0.42; l += q * (0.5 + (by - y) * 3); } const k = (j * N + i) * 4; d[k] = 255 * Math.min(1, Math.max(0, l / Math.max(0.2, a / 0.42))); d[k + 3] = 255 * Math.min(1, a) * Math.min(1, e * 2.2); }
  const t = new THREE.DataTexture(d, N, N); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
const mix = (a, b, f) => a + (b - a) * f;
export class Effects {
  constructor(scene) {
    this.root = new THREE.Group(); scene.add(this.root); this.last = new Map(); this.n = 0; this.p = 0; this.b = 0;
    // marks on the road: one strip of quads that is written over from the start when it is full
    const g = (this.g = new THREE.BufferGeometry()), idx = new Uint16Array(MARKS * 6); for (let i = 0; i < MARKS; i++) idx.set([0, 1, 2, 2, 1, 3].map((k) => i * 4 + k), i * 6);
    this.mp = new THREE.BufferAttribute(new Float32Array(MARKS * 12), 3).setUsage(THREE.DynamicDrawUsage); this.ma = new THREE.BufferAttribute(new Float32Array(MARKS * 4), 1).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.mp); g.setAttribute('dark', this.ma); g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.marks = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: 'attribute float dark; varying float d; void main(){ d = dark; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float d; void main(){ gl_FragColor = vec4(.02, .02, .022, d); }' })); this.marks.frustumCulled = false; this.root.add(this.marks);
    // smoke and dust, and small bits that fly off
    const map = cloudlet(), px = { value: 700 }; this.light = { value: 1 };
    const cloud = (n, vs, fs, blending) => { const q = new THREE.BufferGeometry(), a = {}; for (const [k, s] of [['position', 3], ['size', 1], ['tint', 4]]) { a[k] = new THREE.BufferAttribute(new Float32Array(n * s), s).setUsage(THREE.DynamicDrawUsage); q.setAttribute(k, a[k]); } const o = new THREE.Points(q, new THREE.ShaderMaterial({ uniforms: { map: { value: map }, px, light: this.light }, transparent: true, depthWrite: false, blending, vertexShader: vs, fragmentShader: fs })); o.frustumCulled = false; o.visible = false; o.renderOrder = 2; o.onBeforeRender = (r, sc, cam) => { const T = r.getRenderTarget(); px.value = ((T ? T.height : r.getDrawingBufferSize(SIZE).y) * cam.projectionMatrix.elements[5]) / 2; }; this.root.add(o); return { o, a, live: Array.from({ length: n }, () => ({ s: 9, len: 1 })) }; };
    // the depth is that of the front of the cloud, not of its middle: or the ground would cut it off along a straight line
    const V = 'attribute float size; attribute vec4 tint; uniform float px; varying vec4 t; varying float s; void main(){ t = tint; s = fract(position.x * 7.31 + position.z * 3.17) ; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; vec4 n = projectionMatrix * vec4(p.xy, min(p.z + size * .7, -.3), 1.); gl_Position.z = n.z / n.w * gl_Position.w; gl_PointSize = min(size * px / max(.6, -p.z), px * .7); }';
    this.smoke = cloud(PUFFS, V, 'uniform sampler2D map; uniform float light; varying vec4 t; void main(){ vec4 m = texture2D(map, gl_PointCoord); gl_FragColor = vec4(t.rgb * light * (.72 + .4 * m.r), t.a * m.a);\n#include <colorspace_fragment>\n}', THREE.NormalBlending); this.bits = cloud(BITS, V, 'uniform float light; varying vec4 t; varying float s; void main(){ vec2 q = gl_PointCoord - .5; float a = atan(q.y, q.x); if (length(q) > .4 + .06 * sin(a * 2. + s * 40.) + .035 * sin(a * 3. + s * 90.)) discard; gl_FragColor = vec4(t.rgb * (max(t.r, 0.) > 1. ? 1. : light) * (1.1 - gl_PointCoord.y * .6), 1.);\n#include <colorspace_fragment>\n}', THREE.NormalBlending);
  }
  // id: any name for this wheel. Called every frame while it slides; strong 0..1. Without it the mark ends
  mark(id, x, y, z, h, wide, strong) {
    const l = this.last.get(id); if (!(strong > 0.12)) { if (l) this.last.delete(id); return; } const cx = (Math.cos(h) * wide) / 2, cz = (-Math.sin(h) * wide) / 2, a = Math.min(0.62, strong * 0.7), q = { x, y: y + 0.018, z, cx, cz, a }; if (!l) { this.last.set(id, q); return; }
    const d = Math.hypot(x - l.x, z - l.z); if (d < 0.28) return; if (d > 5) { this.last.set(id, q); return; }
    const dx = (x - l.x) / d, dz = (z - l.z) / d, w = Math.max(wide, Math.abs(dx * cx * 2 + dz * cz * 2)) / 2; q.cx = dz * w; q.cz = -dx * w; if (!l.on) { l.cx = q.cx; l.cz = q.cz; l.a = 0.05; } q.on = true;
    const i = this.n++ % MARKS; this.mp.array.set([l.x - l.cx, l.y, l.z - l.cz, l.x + l.cx, l.y, l.z + l.cz, q.x - q.cx, q.y, q.z - q.cz, q.x + q.cx, q.y, q.z + q.cz], i * 12); this.ma.array.set([l.a, l.a, a, a], i * 4); this.mp.addUpdateRange(i * 12, 12); this.ma.addUpdateRange(i * 4, 4); this.mp.needsUpdate = this.ma.needsUpdate = true; this.last.set(id, q);
  }
  // what a wheel throws up on open ground. v: speed, kind: the ground
  dust(kind, x, y, z, vx, vz, v, k = 1) { const c = DUST[kind]; if (!c) return; const s = Math.min(1, v / 22); this.puff(x, y + 0.15, z, vx * 0.3, vz * 0.3, (0.5 + s * 0.85) * k, c, (kind === 'grass' ? 0.12 : 0.34) + s * (kind === 'grass' ? 0.14 : 0.3), 1 + s * 1.7); if (Math.random() < s * 0.45) { const o = this.bits.live[this.b++ % BITS]; Object.assign(o, { x, y: y + 0.08, z, vx: -vx * 0.12 + (Math.random() - 0.5) * 2.4, vy: 1.2 + Math.random() * 2.2 * (0.4 + s), vz: -vz * 0.12 + (Math.random() - 0.5) * 2.4, size: 0.03 + Math.random() * 0.06, c: c.map((q) => q * 0.4), a: 1, s: 0, len: 0.8 + Math.random() * 0.5, floor: y }); } }
  // a wheel through a wet rut: lumps of mud and dirty water, up and to both sides. It falls back, nothing hangs in the air
  splash(x, y, z, vx, vz, v, wet) { const s = Math.min(1, v / 18), l = Math.hypot(vx, vz) || 1, sx = vz / l, sz = -vx / l; for (let i = 0; i < 7 + s * 9; i++) { const o = this.bits.live[this.b++ % BITS], q = (Math.random() < 0.5 ? -1 : 1) * (0.4 + Math.random()) * (0.6 + s * 1.6), w = Math.random() < 0.45; Object.assign(o, { x: x + sx * q * 0.08, y: y + 0.05, z: z + sz * q * 0.08, vx: vx * 0.3 * Math.random() + sx * q, vy: 1 + Math.random() * (1.2 + s * 2.6), vz: vz * 0.3 * Math.random() + sz * q, size: 0.025 + Math.random() * (w ? 0.045 : 0.1), c: w ? [0.2, 0.15, 0.11] : [0.085, 0.052, 0.032], a: 1, s: 0, len: 0.5 + Math.random() * 0.5, floor: y }); } this.puff(x, y + 0.1, z, vx * 0.25, vz * 0.25, 0.4 + s * 0.5, [0.12, 0.08, 0.052], (0.3 + 0.35 * s) * wet, 0.35 + s * 0.2); }
  // drops of clear water thrown up by a hull or a rotor
  drops(x, y, z, vx, vz, up, n) { for (let i = 0; i < n; i++) { const o = this.bits.live[this.b++ % BITS], k = 0.55 + Math.random() * 0.75, w = 0.75 + Math.random() * 0.2; Object.assign(o, { x: x + (Math.random() - 0.5) * 0.25, y: y + 0.04, z: z + (Math.random() - 0.5) * 0.25, vx: vx * k + (Math.random() - 0.5) * 0.7, vy: up * (0.5 + Math.random() * 0.8), vz: vz * k + (Math.random() - 0.5) * 0.7, size: 0.018 + Math.random() * Math.random() * 0.06, c: [w, w + 0.04, w + 0.05], a: 1, s: 0, len: 0.4 + up * 0.16 + Math.random() * 0.2, floor: y - 0.3 }); } }
  puff(x, y, z, vx, vz, size, c, a, len = 1.1) { const o = this.smoke.live[this.p++ % PUFFS]; Object.assign(o, { x, y, z, vx: vx + (Math.random() - 0.5) * 0.8, vy: 0.5 + Math.random() * 0.5, vz: vz + (Math.random() - 0.5) * 0.8, size, c, a, s: 0, len }); }
  // glass, paint and sparks at a crash. How many depends on how hard it was
  crash(x, y, z, nx, nz, dv) { const n = Math.min(22, Math.round(dv * 1.6)); for (let i = 0; i < n; i++) { const o = this.bits.live[this.b++ % BITS], k = 1 + Math.random() * dv * 0.28; Object.assign(o, { x, y: y + Math.random() * 0.4, z, vx: nx * k + (Math.random() - 0.5) * k * 1.6, vy: 1 + Math.random() * 2.4, vz: nz * k + (Math.random() - 0.5) * k * 1.6, size: 0.025 + Math.random() * 0.045, c: i % 3 ? (i % 2 ? [0.75, 0.8, 0.84] : [0.12, 0.12, 0.13]) : [1.6, 0.9, 0.3], a: 1, s: 0, len: 0.7 + Math.random() * 0.9, floor: y - 0.45 }); } if (dv > 5) for (let i = 0; i < 4; i++) this.puff(x, y, z, nx, nz, 0.9, [0.55, 0.53, 0.5], 0.3, 0.9); }
  update(dt) {
    for (const [k, gravity] of [[this.smoke, 0], [this.bits, 9.8]]) {
      let any = false; const { position: P, size: S, tint: T } = k.a;
      k.live.forEach((o, i) => { if (o.s >= o.len) { if (S.array[i]) { S.array[i] = 0; any = true; } return; } any = true; o.s += dt; const u = Math.min(1, o.s / o.len); if (gravity) { o.vy -= gravity * dt; if (o.y < o.floor && o.vy < 0) { o.y = o.floor; o.vy *= -0.3; o.vx *= 0.6; o.vz *= 0.6; } } else { const f = Math.exp(-2.2 * dt); o.vx *= f; o.vz *= f; } o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; P.array[i * 3] = o.x; P.array[i * 3 + 1] = o.y; P.array[i * 3 + 2] = o.z; S.array[i] = u >= 1 ? 0 : gravity ? o.size : o.size * mix(0.5, 3, Math.sqrt(u)); T.array.set([o.c[0], o.c[1], o.c[2], gravity ? 1 : o.a * (1 - u) * Math.min(1, u * 8)], i * 4); });
      k.o.visible = any; if (any) P.needsUpdate = S.needsUpdate = T.needsUpdate = true;
    }
  }
}
