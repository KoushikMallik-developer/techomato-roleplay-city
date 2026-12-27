// Tyre marks, smoke and sparks. Fixed numbers of each, in one draw call per kind, so a drift costs the same as standing still.
import * as THREE from 'three';

const MARKS = 1100, PUFFS = 260, BITS = 90;
const DUST = { dirt: [0.62, 0.49, 0.35], sand: [0.8, 0.7, 0.52], gravel: [0.66, 0.63, 0.58], grass: [0.5, 0.45, 0.33] };
const mix = (a, b, f) => a + (b - a) * f;
export class Effects {
  constructor(scene) {
    this.root = new THREE.Group(); scene.add(this.root); this.last = new Map(); this.n = 0; this.p = 0; this.b = 0;
    // marks on the road: one strip of quads that is written over from the start when it is full
    const g = (this.g = new THREE.BufferGeometry()), idx = new Uint16Array(MARKS * 6); for (let i = 0; i < MARKS; i++) idx.set([0, 1, 2, 2, 1, 3].map((k) => i * 4 + k), i * 6);
    this.mp = new THREE.BufferAttribute(new Float32Array(MARKS * 12), 3).setUsage(THREE.DynamicDrawUsage); this.ma = new THREE.BufferAttribute(new Float32Array(MARKS * 4), 1).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.mp); g.setAttribute('dark', this.ma); g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.marks = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: 'attribute float dark; varying float d; void main(){ d = dark; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float d; void main(){ gl_FragColor = vec4(.02, .02, .022, d); }' })); this.marks.frustumCulled = false; this.root.add(this.marks);
    // smoke and dust, and small bits that fly off
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(0.5, 'rgba(255,255,255,.4)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64); const map = new THREE.CanvasTexture(c);
    const cloud = (n, vs, fs, blending) => { const q = new THREE.BufferGeometry(), a = {}; for (const [k, s] of [['position', 3], ['size', 1], ['tint', 4]]) { a[k] = new THREE.BufferAttribute(new Float32Array(n * s), s).setUsage(THREE.DynamicDrawUsage); q.setAttribute(k, a[k]); } const o = new THREE.Points(q, new THREE.ShaderMaterial({ uniforms: { map: { value: map } }, transparent: true, depthWrite: false, blending, vertexShader: vs, fragmentShader: fs })); o.frustumCulled = false; o.visible = false; this.root.add(o); return { o, a, live: Array.from({ length: n }, () => ({ s: 9, len: 1 })) }; };
    const V = 'attribute float size; attribute vec4 tint; varying vec4 t; void main(){ t = tint; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = size * 700. / max(1., -p.z); }';
    this.smoke = cloud(PUFFS, V, 'uniform sampler2D map; varying vec4 t; void main(){ gl_FragColor = vec4(t.rgb, t.a * texture2D(map, gl_PointCoord).a);\n#include <colorspace_fragment>\n}', THREE.NormalBlending); this.bits = cloud(BITS, V, 'varying vec4 t; void main(){ vec2 q = abs(gl_PointCoord - .5); if (q.x + q.y > .5) discard; gl_FragColor = t;\n#include <colorspace_fragment>\n}', THREE.NormalBlending);
  }
  // id: any name for this wheel. Called every frame while it slides; strong 0..1. Without it the mark ends
  mark(id, x, y, z, h, wide, strong) {
    const l = this.last.get(id); if (!(strong > 0.12)) { if (l) this.last.delete(id); return; } const cx = (Math.cos(h) * wide) / 2, cz = (-Math.sin(h) * wide) / 2, a = Math.min(0.62, strong * 0.7), q = { x, y: y + 0.018, z, cx, cz, a }; if (!l) { this.last.set(id, q); return; }
    const d = Math.hypot(x - l.x, z - l.z); if (d < 0.28) return; if (d > 5) { this.last.set(id, q); return; }
    const dx = (x - l.x) / d, dz = (z - l.z) / d, w = Math.max(wide, Math.abs(dx * cx * 2 + dz * cz * 2)) / 2; q.cx = dz * w; q.cz = -dx * w; if (!l.on) { l.cx = q.cx; l.cz = q.cz; l.a = 0.05; } q.on = true;
    const i = this.n++ % MARKS; this.mp.array.set([l.x - l.cx, l.y, l.z - l.cz, l.x + l.cx, l.y, l.z + l.cz, q.x - q.cx, q.y, q.z - q.cz, q.x + q.cx, q.y, q.z + q.cz], i * 12); this.ma.array.set([l.a, l.a, a, a], i * 4); this.mp.addUpdateRange(i * 12, 12); this.ma.addUpdateRange(i * 4, 4); this.mp.needsUpdate = this.ma.needsUpdate = true; this.last.set(id, q);
  }
  // what a wheel throws up on open ground. v: speed, kind: the ground
  dust(kind, x, y, z, vx, vz, v, k = 1) { const c = DUST[kind]; if (!c) return; const s = Math.min(1, v / 22); this.puff(x, y + 0.12, z, vx * 0.22, vz * 0.22, (0.35 + s * 0.75) * k, c, (kind === 'grass' ? 0.09 : 0.2) + s * 0.16, 0.9 + s * 1.3); if (Math.random() < s * 0.45) { const o = this.bits.live[this.b++ % BITS]; Object.assign(o, { x, y: y + 0.08, z, vx: -vx * 0.12 + (Math.random() - 0.5) * 2.4, vy: 1.2 + Math.random() * 2.2 * (0.4 + s), vz: -vz * 0.12 + (Math.random() - 0.5) * 2.4, size: 0.02 + Math.random() * 0.05, c: c.map((q) => q * 0.55), a: 1, s: 0, len: 0.8 + Math.random() * 0.5, floor: y }); } }
  puff(x, y, z, vx, vz, size, c, a, len = 1.1) { const o = this.smoke.live[this.p++ % PUFFS]; Object.assign(o, { x, y, z, vx: vx + (Math.random() - 0.5) * 0.8, vy: 0.5 + Math.random() * 0.5, vz: vz + (Math.random() - 0.5) * 0.8, size, c, a, s: 0, len }); }
  // glass, paint and sparks at a crash. How many depends on how hard it was
  crash(x, y, z, nx, nz, dv) { const n = Math.min(22, Math.round(dv * 1.6)); for (let i = 0; i < n; i++) { const o = this.bits.live[this.b++ % BITS], k = 1 + Math.random() * dv * 0.28; Object.assign(o, { x, y: y + Math.random() * 0.4, z, vx: nx * k + (Math.random() - 0.5) * k * 1.6, vy: 1 + Math.random() * 2.4, vz: nz * k + (Math.random() - 0.5) * k * 1.6, size: 0.025 + Math.random() * 0.045, c: i % 3 ? (i % 2 ? [0.75, 0.8, 0.84] : [0.12, 0.12, 0.13]) : [1.6, 0.9, 0.3], a: 1, s: 0, len: 0.7 + Math.random() * 0.9, floor: y - 0.45 }); } if (dv > 5) for (let i = 0; i < 4; i++) this.puff(x, y, z, nx, nz, 0.9, [0.55, 0.53, 0.5], 0.3, 0.9); }
  update(dt) {
    for (const [k, gravity] of [[this.smoke, 0], [this.bits, 9.8]]) {
      let any = false; const { position: P, size: S, tint: T } = k.a;
      k.live.forEach((o, i) => { if (o.s >= o.len) { if (S.array[i]) { S.array[i] = 0; any = true; } return; } any = true; o.s += dt; const u = Math.min(1, o.s / o.len); if (gravity) { o.vy -= gravity * dt; if (o.y < o.floor && o.vy < 0) { o.y = o.floor; o.vy *= -0.3; o.vx *= 0.6; o.vz *= 0.6; } } else { const f = Math.exp(-2.2 * dt); o.vx *= f; o.vz *= f; } o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; P.array[i * 3] = o.x; P.array[i * 3 + 1] = o.y; P.array[i * 3 + 2] = o.z; S.array[i] = u >= 1 ? 0 : gravity ? o.size : o.size * mix(0.5, 2.6, Math.sqrt(u)); T.array.set([o.c[0], o.c[1], o.c[2], gravity ? 1 : o.a * (1 - u) * Math.min(1, u * 8)], i * 4); });
      k.o.visible = any; if (any) P.needsUpdate = S.needsUpdate = T.needsUpdate = true;
    }
  }
}
