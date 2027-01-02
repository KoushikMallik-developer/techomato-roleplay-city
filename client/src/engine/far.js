// The city and the mountains far away, where the squares of cityview.js end. One coarse shape of the whole land with a picture of it from above, a plain
// box for every building, simple trees, bridges and the lights of the streets. It is drawn first, in a scene of its own, and everything near goes on top.
// tools/world/far.mjs works out what is in public/assets/map/far.*; the squares that are there for real are left out here, by the numbers in `mask`.
import * as THREE from 'three';
import { P } from '../../../shared/city.js'; import { ROADS, along, hash2, landY } from '../../../shared/world.js'; import { FAR } from './farplan.js';
import { grab } from './grab.js'; import { Pictures } from './load.js';

const SIDE = 128, CHUNK = 24, HEAD = `
  uniform sampler2D uMask; uniform vec3 uSunDir, uSun, uSky, uLow; uniform float uNight;
  bool here(vec2 p){ return texture2D(uMask, (floor(p / ${P}.0 + 0.5) + ${SIDE / 2}.5) / ${SIDE}.0).r > 0.5; }
  float gShade = 1.0;
  vec3 lit(vec3 a, vec3 n){ return a * (uSun * gShade * max(dot(n, uSunDir), 0.0) + mix(uLow, uSky, n.y * 0.5 + 0.5)); }`;
const END = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>`;
export class Far {
  // small: for phones and slow computers
  constructor({ base = '', scene, small = false, load = null }) {
    this.scene = new THREE.Scene(); this.scene.fog = scene.fog; this.small = small; this.cam = new THREE.PerspectiveCamera(60, 1, 8, 14000); this.data = new Uint8Array(SIDE * SIDE); this.mask = new THREE.DataTexture(this.data, SIDE, SIDE, THREE.RedFormat); this.mask.needsUpdate = true;
    this.own = { uMask: { value: this.mask }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSun: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uNight: { value: 0 }, uOpen: { value: 0 }, uPx: { value: 1 } };
    this.root = new THREE.Group(); this.scene.add(this.root); this.ready = this.fetch(base, load).catch((e) => console.warn('far view', e));
  }
  async fetch(base, load) {
    const f = `${base}/assets/map/far`, pic = `${f}${this.small ? '_s' : ''}.jpg`, wood = `${base}/assets/map/trees.bin`, [buf, tex, trees] = load ? await load(`${f}.bin`, pic, wood) : await Promise.all([grab(`${f}.bin`), new Pictures().loadAsync(pic), grab(wood).catch(() => null)]);
    if (this.gone) return; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = this.small ? 2 : 8; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; this.pic = tex; this.steps = this.build(buf, tex, trees ? new Int16Array(trees) : new Int16Array(0));
  }
  // a bit of work for the first frames. true: everything is there
  work(ms = 2) { if (!this.steps) return false; const t = performance.now(); while (performance.now() - t < ms) if (this.steps.next().done) { this.steps = null; this.done = true; return true; } return false; }
  mat(o, extra = {}) { if (!this.small && o.fragmentShader.includes('lit(') && o.fragmentShader.includes('fog_pars_fragment')) o.fragmentShader = o.fragmentShader.replace(/void main\(\)\s*\{/, 'void main(){ gShade = cloudShade();'); return new THREE.ShaderMaterial({ fog: true, ...o, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...this.own, ...extra } }); }
  *build(buf, tex, T) {
    const [tag, nx, nz, nb] = new Int32Array(buf, 0, 5); if (tag !== 0x46415233 || nx !== FAR.nx || nz !== FAR.nz) throw new Error('far.bin does not fit this version'); let at = 20; const Y = new Int16Array(buf, at, nx * nz); at += (nx * nz + ((nx * nz) % 2)) * 2; const B = new Int16Array(buf, at, nb * 12);
    /* the land, in pieces, so that what lies behind the camera is not drawn */
    const st = this.small ? 2 : 1, S = FAR.step, wide = (nx - 1) * S, deep = (nz - 1) * S, h = (a, b) => Y[Math.max(0, Math.min(nz - 1, b)) * nx + Math.max(0, Math.min(nx - 1, a))] / 20;
    const land = this.mat({ vertexShader: `varying vec3 vP, vN; #include <fog_pars_vertex>
      void main(){ vP = position; vN = normal; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`.replace('; #', ';\n#'), fragmentShader: `${HEAD} varying vec3 vP, vN; uniform sampler2D uPic;
      #include <fog_pars_fragment>
      void main(){ vec2 e = vec2(3.0, -3.0); if (here(vP.xz + e.xx) && here(vP.xz + e.yy) && here(vP.xz + e.xy) && here(vP.xz + e.yx)) discard;
        vec3 a = texture2D(uPic, vec2((vP.x - ${FAR.x0.toFixed(1)}) / ${wide}.0, 1.0 - (vP.z - ${FAR.z0.toFixed(1)}) / ${deep}.0)).rgb; gl_FragColor = vec4(lit(a * 1.25, normalize(vN)), 1.0); ${END}
      }` }, { uPic: { value: tex } });
    const LOT = this.small ? CHUNK * 2 : CHUNK; for (let j = 0; j < nz - 1; j += LOT) { for (let i = 0; i < nx - 1; i += LOT) {
      const w = Math.min(LOT, nx - 1 - i) / st, d = Math.min(LOT, nz - 1 - j) / st, pos = new Float32Array((w + 1) * (d + 1) * 3), nor = new Float32Array(pos.length), idx = new Uint16Array(w * d * 6); let k = 0, q = 0, top = -99;
      for (let b = 0; b <= d; b++) for (let a = 0; a <= w; a++, k += 3) { const A = i + a * st, D = j + b * st, y = h(A, D), gx = (h(A + 1, D) - h(A - 1, D)) / (2 * S), gz = (h(A, D + 1) - h(A, D - 1)) / (2 * S), l = 1 / Math.hypot(gx, gz, 1); pos[k] = FAR.x0 + A * S; pos[k + 1] = y; pos[k + 2] = FAR.z0 + D * S; nor[k] = -gx * l; nor[k + 1] = l; nor[k + 2] = -gz * l; if (y > top) top = y; }
      if (top < -4) continue; for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) { const v = b * (w + 1) + a; idx.set([v, v + w + 1, v + 1, v + 1, v + w + 1, v + w + 2], q); q += 6; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere(); this.root.add(new THREE.Mesh(g, land)); yield; } }
    /* buildings: a box with a roof, one shape for all, in groups by place */
    const box = this.mat({ side: THREE.DoubleSide, vertexShader: `${HEAD} attribute vec4 iA, iB; attribute vec4 iC; attribute vec2 iD; uniform float uOpen; varying vec3 vN, vC, vL; varying vec4 vS;
      #include <fog_pars_vertex>
      vec3 col(float v){ float q = v < 0.0 ? v + 65536.0 : v; vec3 c = vec3(floor(q / 2048.0) / 31.0, mod(floor(q / 32.0), 64.0) / 63.0, mod(q, 32.0) / 31.0); return pow(c, vec3(2.2)); }
      void main(){ vec3 s = vec3(iB.x, iB.z, iB.y) / 20.0; float r = iB.w / 20.0, up = position.y; vec3 p = vec3(position.x * s.x, min(up, 1.0) * s.y + max(up - 1.0, 0.0) * r, position.z * s.z);
        vec3 n = normal; if (up > 1.5 || n.y > 0.1) n = r > 0.05 ? normalize(vec3(0.0, s.z * 0.5, sign(n.z) * r)) : vec3(0.0, 1.0, 0.0); if (abs(normal.x) > 0.5) n = normal;
        float c = cos(iA.w / 10000.0), q = sin(iA.w / 10000.0); vec3 w = vec3(p.x * c + p.z * q, p.y, -p.x * q + p.z * c) + vec3(iA.x / 4.0, iA.z / 20.0, iA.y / 4.0); vN = vec3(n.x * c + n.z * q, n.y, -n.x * q + n.z * c);
        vC = (normal.y > 0.1 ? col(iC.y) : col(iC.x)) * 1.3 + 0.012; vL = vec3(abs(normal.x) > 0.5 ? p.z : p.x, p.y, normal.y > 0.1 || up > 1.5 ? 1.0 : 0.0); vS = vec4(iC.w, fract(iA.x * 0.137 + iA.y * 0.071), s.y, iD.x);
        if (here(iA.xy / 4.0) || (iC.z > 0.5 && iC.z <= uOpen)) w = vec3(0.0, -900.0, 0.0);
        vec4 mvPosition = viewMatrix * vec4(w, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`, fragmentShader: `${HEAD} varying vec3 vN, vC, vL; varying vec4 vS;
      #include <fog_pars_fragment>
      float h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + vS.y * 40.0) * 43758.5453); }
      void main(){ vec3 a = vC, glow = vec3(0.0); if (vS.x < 2.5 && vL.z < 0.5 && vL.y < vS.z - 0.4) { vec2 g = vS.x > 1.5 ? vec2(1.7, 3.5) : vS.x > 0.5 ? vec2(2.9, 3.5) : vec2(3.6, 3.0), u = vec2(vL.x, vL.y - 0.4) / g, f = fract(u), w = fwidth(u); float part = vS.x > 1.5 ? 0.72 : vS.x > 0.5 ? 0.27 : 0.16, thin = smoothstep(0.25, 0.7, max(w.x, w.y));
          float in1 = vS.x > 1.5 ? step(0.05, f.x) * step(0.2, f.y) : step(0.27, f.x) * step(f.x, 0.73) * step(0.25, f.y) * step(f.y, 0.78); in1 = mix(in1, part, thin); float some = vS.x > 1.5 ? 0.24 : 0.4, on = mix(step(h2(floor(vS.x > 1.5 ? u * vec2(0.4, 1.0) : u)), some), some * 0.55, vS.x > 1.5 ? smoothstep(0.35, 1.0, max(w.x * 0.4, w.y)) : thin);
          a = mix(a, vS.x > 1.5 ? vec3(0.07, 0.1, 0.13) : vec3(0.045, 0.05, 0.055), in1 * 0.85); glow = vec3(1.0, 0.72, 0.4) * in1 * on * uNight * 0.6; }
        gl_FragColor = vec4(lit(a, normalize(vN)) + glow, 1.0); ${END}
      }` });
    this.towns = []; const shape = houseShape(), groups = new Map(), CELL = 1600; for (let n = 0; n < nb; n++) { const o = n * 12; const key = `${Math.floor(B[o] / 4 / CELL)},${Math.floor(B[o + 1] / 4 / CELL)}`; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(o); if (n % 4000 === 3999) yield; }
    for (const l of groups.values()) { const big = (o) => Math.max(B[o + 3], B[o + 4]) * (B[o + 5] + B[o + 6]); l.sort((p, q) => big(q) - big(p)); const n = l.length, A = new Float32Array(n * 4), S2 = new Float32Array(n * 4), K = new Float32Array(n * 4), D = new Float32Array(n * 2), b = new THREE.Box3(), v = new THREE.Vector3(); l.forEach((o, i) => { A.set([B[o], B[o + 1], B[o + 2], B[o + 7]], i * 4); S2.set([B[o + 3], B[o + 4], B[o + 5], B[o + 6]], i * 4); K.set([B[o + 8], B[o + 9], B[o + 10], B[o + 11]], i * 4); b.expandByPoint(v.set(B[o] / 4, B[o + 2] / 20, B[o + 1] / 4)); });
      const g = new THREE.InstancedBufferGeometry(); g.instanceCount = n; for (const k of ['position', 'normal']) g.setAttribute(k, shape.attributes[k]); g.setIndex(shape.index); for (const [k, a, s] of [['iA', A, 4], ['iB', S2, 4], ['iC', K, 4], ['iD', D, 2]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(a, s)); g.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 60; this.root.add(new THREE.Mesh(g, box)); this.towns.push({ g, n, b }); yield; }
    /* trees */
    const wood = this.mat({ vertexShader: `${HEAD} attribute vec4 iA, aOut; attribute vec3 aFir; uniform float uPx; varying vec3 vN, vC, vW;
      #include <fog_pars_vertex>
      const vec3 LEAF[8] = vec3[8](vec3(0.105, 0.155, 0.042), vec3(0.125, 0.17, 0.045), vec3(0.085, 0.135, 0.04), vec3(0.04, 0.07, 0.034), vec3(0.11, 0.155, 0.045), vec3(0.52, 0.27, 0.33), vec3(0.36, 0.13, 0.03), vec3(0.5, 0.13, 0.045));
      const vec3 BIG[8] = vec3[8](vec3(4.7, 9.0, 4.7), vec3(3.8, 10.0, 3.8), vec3(5.0, 9.4, 5.0), vec3(3.7, 11.0, 3.7), vec3(3.4, 9.0, 3.4), vec3(3.0, 6.6, 3.0), vec3(3.8, 10.0, 3.8), vec3(3.0, 6.6, 3.0));
      void main(){ int kind = int(iA.w / 1000.0); bool fir = kind == 3; float s = (iA.w - float(kind) * 1000.0) / 100.0 * uPx, k = fract(iA.x * 0.31 + iA.y * 0.17), q = k * 6.28; vec3 p = fir ? aFir : position; if (kind == 4) { if (aOut.w > 0.01) { p.y = 0.8 + (p.y - 0.55) * 0.34 - dot(p.xz, p.xz) * 0.13; } else p.y *= 1.6; } p *= BIG[kind]; p.xz = mat2(cos(q), sin(q), -sin(q), cos(q)) * p.xz;
        vec3 w = p * s + vec3(iA.x / 4.0, iA.z / 20.0, iA.y / 4.0); vN = normalize(aOut.xyz); vN.xz = mat2(cos(q), sin(q), -sin(q), cos(q)) * vN.xz; vW = w; vC = aOut.w < 0.01 ? vec3(0.07, 0.05, 0.036) : LEAF[kind] * (0.85 + 0.3 * k) * (0.5 + 0.9 * (fir ? aFir.y : aOut.w));
        vec4 mvPosition = viewMatrix * vec4(w, 1.0); if (here(iA.xy / 4.0) || -(viewMatrix * vec4(iA.x / 4.0, iA.z / 20.0, iA.y / 4.0, 1.0)).z > 3600.0) mvPosition = vec4(0.0, 0.0, 9.0, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`, fragmentShader: `${HEAD} varying vec3 vN, vC, vW;
      #include <fog_pars_fragment>
      void main(){ vec3 a = vW * 1.9; float n = sin(a.x + sin(a.y * 1.3) * 1.7) * sin(a.y * 1.1 + sin(a.z) * 1.6) * sin(a.z * 0.9 + sin(a.x * 0.8) * 1.9), f = 1.0 - smoothstep(150.0, 700.0, distance(vW, cameraPosition)); gl_FragColor = vec4(lit(vC * (1.0 + n * 0.85 * f), normalize(vN + vec3(n, 0.0, -n) * 0.5 * f)), 1.0); ${END}
      }` }); if (this.small) this.own.uPx = wood.uniforms.uPx = { value: 1.25 };
    const nt = T.length / 4, tree = treeShape(), woods = new Map(), WOOD = this.small ? 800 : 480; /* weak phones: fewer, larger pieces, as every piece costs them a drawing */ for (let n = 0; n < nt; n++) { const key = `${Math.floor(T[n * 4] / 4 / WOOD)},${Math.floor(T[n * 4 + 1] / 4 / WOOD)}`; if (!woods.has(key)) woods.set(key, []); woods.get(key).push(n * 4); if (n % 6000 === 5999) yield; }
    this.woods = []; let done = 0; for (const l of woods.values()) { const A = new Float32Array(l.length * 4), b = new THREE.Box3(), v = new THREE.Vector3(); l.forEach((o, i) => { A.set([T[o], T[o + 1], T[o + 2], T[o + 3]], i * 4); b.expandByPoint(v.set(T[o] / 4, T[o + 2] / 20, T[o + 1] / 4)); }); const g = new THREE.InstancedBufferGeometry(); g.instanceCount = l.length; for (const a of ['position', 'aFir', 'aOut']) g.setAttribute(a, tree.attributes[a]); g.setIndex(tree.index); if (!this.trees) this.trees = [tree.index, tree.top]; g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 20; const m = new THREE.Mesh(g, wood); this.root.add(m); this.woods.push({ m, g, n: l.length, b }); if (++done % 6 === 0) yield; }
    /* the sea */
    const sea = this.mat({ vertexShader: `varying vec3 vP;\n#include <fog_pars_vertex>\nvoid main(){ vec4 q = modelMatrix * vec4(position, 1.0); vP = q.xyz; vec4 mvPosition = viewMatrix * q; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}`, fragmentShader: `${HEAD} varying vec3 vP; uniform vec3 uTop, uHaze;\n#include <fog_pars_fragment>
      void main(){ if (here(vP.xz)) discard; vec3 v = normalize(cameraPosition - vP), n = normalize(vec3(sin(vP.x * 0.021 + vP.z * 0.013) * 0.02, 1.0, sin(vP.z * 0.027 - vP.x * 0.009) * 0.02)); float f = 0.03 + 0.97 * pow(1.0 - max(dot(v, n), 0.14), 5.0); vec3 r = reflect(-v, n);
        vec3 c = mix(lit(vec3(0.018, 0.062, 0.085), n), mix(uHaze, uTop, pow(max(r.y, 0.0), 0.48)) * 0.62, f) + uSun * pow(max(dot(r, uSunDir), 0.0), 260.0) * 1.5; gl_FragColor = vec4(c, 1.0); ${END}
      }` }, { uTop: (this.top = { value: new THREE.Color() }), uHaze: (this.haze = { value: new THREE.Color() }) }); const wet = new THREE.Mesh(new THREE.PlaneGeometry(30000, 30000).rotateX(-Math.PI / 2), sea); wet.renderOrder = 1; this.root.add(wet);
    /* bridges and flyovers, and the lamps along all streets */
    const pos = [], nor = [], lamps = [], a = {}, b = {}; const strip = (p, q, u, v, n) => { pos.push(...p, ...q, ...u, ...u, ...q, ...v); for (let i = 0; i < 6; i++) nor.push(...n); };
    for (const r of ROADS) {
      if (r.kind !== 'dirt' && r.walk !== undefined && !(this.small && hash2(r.id, 1, 9) < 0.5)) for (let s = 20; s < r.len; s += r.kind === 'avenue' || r.kind === 'highway' ? 45 : 60) { along(r, s, a); const f = Math.round(s / 45) % 2 ? 1 : -1; lamps.push(a.x + a.dz * r.half * f, a.y + 6.3, a.z - a.dx * r.half * f); }
      for (const [s0, s1] of r.air ? [[0, r.len]] : r.decks) { const n = Math.max(1, Math.ceil((s1 - s0) / 24)), w = r.half + r.walk; for (let i = 0; i < n; i++) { along(r, s0 + ((s1 - s0) * i) / n, a); along(r, s0 + ((s1 - s0) * (i + 1)) / n, b); const P0 = (o, f, y) => [o.x + o.dz * f, o.y + y, o.z - o.dx * f]; strip(P0(a, -w, 0), P0(b, -w, 0), P0(a, w, 0), P0(b, w, 0), [0, 1, 0]); for (const f of [-1, 1]) strip(P0(a, w * f, 1), P0(b, w * f, 1), P0(a, w * f, -1.2), P0(b, w * f, -1.2), [a.dz * f, 0, -a.dx * f]); } } }
    yield; const deck = this.mat({ side: THREE.DoubleSide, vertexShader: `varying vec3 vP, vN;\n#include <fog_pars_vertex>\nvoid main(){ vP = position; vN = normal; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}`, fragmentShader: `${HEAD} varying vec3 vP, vN;\n#include <fog_pars_fragment>\nvoid main(){ if (here(vP.xz)) discard; gl_FragColor = vec4(lit(vN.y > 0.5 ? vec3(0.13) : vec3(0.42, 0.4, 0.36), vN), 1.0); ${END}\n}` });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.computeBoundingSphere(); this.root.add(new THREE.Mesh(g, deck)); yield;
    const dots = this.mat({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `${HEAD} uniform float uPx;\n#include <fog_pars_vertex>\nvoid main(){ vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); if (here(position.xz)) mvPosition = vec4(0.0, 0.0, 9.0, 1.0); gl_Position = projectionMatrix * mvPosition; gl_PointSize = clamp(2400.0 / -mvPosition.z, 2.4, 7.0);\n#include <fog_vertex>\n}`, fragmentShader: `uniform float uNight;\n#include <fog_pars_fragment>\nvoid main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float k = (1.0 - smoothstep(0.2, 1.1, d)) * uNight * (1.0 - 0.8 * smoothstep(fogNear, fogFar, vFogDepth)); gl_FragColor = vec4(vec3(1.0, 0.68, 0.33) * k, 1.0);\n}` });
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lamps, 3)); lg.computeBoundingSphere(); this.lamps = new THREE.Points(lg, dots); this.lamps.visible = false; this.root.add(this.lamps);
  }
  // a square of the real city came or went
  square(i, j, on) { const a = i + SIDE / 2, b = j + SIDE / 2; if (a < 0 || b < 0 || a >= SIDE || b >= SIDE) return; const v = on ? 255 : 0, k = b * SIDE + a; if (this.data[k] !== v) { this.data[k] = v; this.mask.needsUpdate = true; } }
  // the sky goes behind the far land
  sky(sky) { this.scene.add(sky.dome); }
  // the light of this moment. sky: engine/sky.js
  light(sky) { const o = this.own, I = sky.scene.environmentIntensity; o.uSunDir.value.copy(sky.u.sunDir.value); o.uSun.value.copy(sky.sun.color).multiplyScalar(sky.sun.intensity / Math.PI); o.uSky.value.copy(sky.fill.color).multiplyScalar(sky.fill.intensity / Math.PI + I * 0.52); o.uLow.value.copy(sky.fill.groundColor).multiplyScalar(sky.fill.intensity / Math.PI + I * 0.3); o.uNight.value = sky.night; if (this.top) { this.top.value.copy(sky.zenith || sky.u.top.value); this.haze.value.copy(sky.horizon || sky.u.low.value); } if (this.lamps) this.lamps.visible = sky.night > 0.05; }
  // the farther a wood is, the fewer of its trees are drawn, and from 380 m on only the upper half of each. They stand in the list in a mixed order, so it grows thin evenly.
  // Of a town more than 1.5 km away the smallest houses go first: they would be two or three points high, and the picture on the ground shows their place
  thin(p) { if (this.seen && this.seen.distanceToSquared(p) < 400) return; (this.seen ||= new THREE.Vector3()).copy(p); for (const w of this.woods) { const d = w.b.distanceToPoint(p); w.m.visible = d < (this.small ? 2600 : 3200); w.g.instanceCount = Math.ceil(w.n * Math.min(this.small ? 0.55 : 1, ((this.small ? 115 : 460) / Math.max(d, 1)) ** 0.9)); const i = this.trees[d > 380 ? 1 : 0]; if (w.g.index !== i) w.g.setIndex(i); }
    const from = this.small ? 250 : 1500; for (const t of this.towns) t.g.instanceCount = Math.ceil(t.n * Math.max(this.small ? 0.14 : 0.3, Math.min(1, 1 - (t.b.distanceToPoint(p) - from) / (from * 2)))); }
  // the whole picture: first what is far, then the scene on top of it. away: inside a room outside the city, where only the sky is needed
  paint(renderer, scene, cam, away = false) {
    // high above the ground everything is far away: the nearer edge of the picture moves out, so that thin things on the ground (paving, lines) don't flicker through each other
    const up = away ? 0 : cam.position.y - landY(cam.position.x, cam.position.z), near = this.eye ??= cam.near, want = up > 12 ? Math.min(0.5, near + (up - 12) / 60) : near; if (Math.abs(want - cam.near) > cam.near * 0.08 || (want === near && cam.near !== near)) { cam.near = want; cam.updateProjectionMatrix(); }
    const c = this.cam; if (c.fov !== cam.fov || c.aspect !== cam.aspect) { c.fov = cam.fov; c.aspect = cam.aspect; c.updateProjectionMatrix(); } cam.updateMatrixWorld(); cam.matrixWorld.decompose(c.position, c.quaternion, c.scale); this.root.visible = !away; if (this.woods && !away) this.thin(c.position); const was = renderer.autoClear;
    renderer.render(this.scene, c); renderer.autoClear = false; renderer.clearDepth(); renderer.render(scene, cam); renderer.autoClear = was;
  }
  dispose() { this.gone = true; this.root.traverse((m) => { m.geometry?.dispose(); m.material?.dispose(); }); this.pic?.dispose(); this.mask.dispose(); }
}
// walls from 0 to 1, and a roof whose ridge runs along x at height 2
function houseShape() {
  const p = [], n = [], idx = [], quad = (a, b, c, d, N) => { const k = p.length / 3; for (const v of [a, b, c, d]) { p.push(...v); n.push(...N); } idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }, h = 0.5;
  quad([-h, 0, h], [h, 0, h], [h, 1, h], [-h, 1, h], [0, 0, 1]); quad([h, 0, -h], [-h, 0, -h], [-h, 1, -h], [h, 1, -h], [0, 0, -1]); quad([h, 0, h], [h, 0, -h], [h, 1, -h], [h, 1, h], [1, 0, 0]); quad([-h, 0, -h], [-h, 0, h], [-h, 1, h], [-h, 1, -h], [-1, 0, 0]);
  quad([-h, 1, h], [h, 1, h], [h, 2, 0], [-h, 2, 0], [0, 0.7, 0.7]); quad([h, 1, -h], [-h, 1, -h], [-h, 2, 0], [h, 2, 0], [0, 0.7, -0.7]); for (const s of [-1, 1]) { const k = p.length / 3; p.push(s * h, 1, h, s * h, 1, -h, s * h, 2, 0); for (let i = 0; i < 3; i++) n.push(s, 0, 0); idx.push(k, k + 1, k + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(idx); return g;
}
// three clumps of leaves on a stem. The same points make the three tiers of a fir (aFir). aOut: which way the leaves look, and how high in the crown, 0 for the stem
function treeShape() {
  const p = [], f = [], o = [], idx = [], top = [], K = 5; for (const [n, [x, y, z, r, h]] of [[-0.36, 0.5, 0.14, 0.68, 0.27], [0.38, 0.55, -0.22, 0.64, 0.27], [-0.02, 0.74, 0.1, 0.6, 0.26]].entries()) {
    const b = p.length / 3, F = [0.16, 0.42, 0.68][n], W = [1, 0.74, 0.46][n]; for (let i = 0; i < K; i++) { const t = ((i + n * 0.4) / K) * 6.2832, l = 1 + Math.sin(i * 2.4 + n * 1.9) * 0.16, u = Math.cos(t) * l, v = Math.sin(t) * l; p.push(x + u * r, y + Math.sin(i * 3.1 + n) * 0.06, z + v * r); f.push(u * W, F, v * W); o.push(u, 0.5, v, y); }
    p.push(x, y + h, z, x, y - h * 0.8, z); f.push(0, F + 0.34, 0, 0, F - 0.02, 0); o.push(0, 1, 0, y + h, 0, -0.6, 0, y - h); for (let i = 0; i < K; i++) { const c = b + i, d = b + ((i + 1) % K); idx.push(c, b + K, d, d, b + K + 1, c); top.push(c, b + K, d); }
  }
  const b = p.length / 3; p.push(-0.05, 0, 0, 0.05, 0, 0, 0, 0.5, 0, 0, 0, 0.05); f.push(-0.07, 0, 0, 0.07, 0, 0, 0, 0.3, 0, 0, 0, 0.07); for (let i = 0; i < 4; i++) o.push(0, 1, 0, 0); idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 3, b, b + 2); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aFir', new THREE.Float32BufferAttribute(f, 3)); g.setAttribute('aOut', new THREE.Float32BufferAttribute(o, 4)); g.setIndex(idx); g.top = new THREE.Uint16BufferAttribute(top, 1); return g;
}
