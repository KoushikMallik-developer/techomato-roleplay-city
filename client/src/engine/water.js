// Rivers, the lake and the sea: waves, clear shallows, foam at the edge, and the city standing on its head in calm water.
import * as THREE from 'three';
import { AREA, near, waterAt, waterLevel, riverAt, lakeAt, toSea, netY } from '../../../shared/world.js';

let lakeY = null; const LAKEY = () => (lakeY ??= waterAt(-1700, 560) ?? 7);
const EDGE = 6; // the sea begins here, the rivers end
// the water of one square, or null. Each point knows how deep it is there; below zero it lies under the land, and is hidden by it
export function water(i, j, lite = false) {
  if (!near(i, j)) return null; const g = lite ? 8 : 6, n = AREA / g, x0 = (i - 0.5) * AREA, z0 = (j - 0.5) * AREA, pos = [], deep = [], idx = [], at = new Map(), lev = (x, z) => { const l = lakeAt(x, z), r = riverAt(x, z), s = toSea(x, z); if (s < EDGE) return null; if (l < 14) return waterAt(x, z) ?? LAKEY(); return r && r.d < 14 ? r.y : null; };
  const v = (a, b) => { const k = b * (n + 1) + a; if (at.has(k)) return at.get(k); const x = x0 + a * g, z = z0 + b * g, y = lev(x, z); let id = -1; if (y !== null) { id = pos.length / 3; pos.push(x, y, z); deep.push(y - netY(x, z) || 1e-3); } at.set(k, id); return id; };
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const p = v(a, b), q = v(a + 1, b), r = v(a, b + 1), s = v(a + 1, b + 1); if (p < 0 || q < 0 || r < 0 || s < 0) { const t = [p, r, q, s].filter((e) => e >= 0); if (t.length === 3) { if (p < 0) idx.push(q, r, s); else if (q < 0) idx.push(p, r, s); else if (r < 0) idx.push(p, s, q); else idx.push(p, r, q); } continue; } idx.push(p, r, q, q, r, s); }
  return idx.length ? shape(pos, deep, idx) : null;
}
const shape = (pos, deep, idx) => { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('deep', new THREE.Float32BufferAttribute(deep, 1)); G.setIndex(idx); G.computeVertexNormals(); return G; };
// the sea in one square, or null
export function sea(i, j, lite = false) {
  if (toSea(i * AREA, j * AREA) > 150) return null; const n = lite ? 8 : 16, g = AREA / n, pos = [], deep = [], idx = []; for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) { const x = (i - 0.5) * AREA + a * g, z = (j - 0.5) * AREA + b * g; pos.push(x, 0, z); deep.push(-netY(x, z) || 1e-3); }
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const k = b * (n + 1) + a; if (Math.max(deep[k], deep[k + 1], deep[k + n + 1], deep[k + n + 2]) < -0.4) continue; idx.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); } return idx.length ? shape(pos, deep, idx) : null;
}
// one material for all of it. clock: { value: seconds }. lite: without foam and without looking through, for weak devices
export function waterMaterial(clock, lite = false) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.13, metalness: 0, envMapIntensity: 1.2, transparent: !lite }); m.mirror = { tMirror: { value: null }, uMirror: { value: new THREE.Matrix4() }, uLevel: { value: 0 }, uOn: { value: 0 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.mirror); s.uniforms.uT = clock; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float deep; varying vec3 vSea; varying float vDeep;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSea = (modelMatrix * vec4(position, 1.0)).xyz; vDeep = deep;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vSea; varying float vDeep; uniform float uT, uLevel, uOn; uniform sampler2D tMirror; uniform mat4 uMirror; float seaH(vec2 p) { p = mod(p, 289.0); return fract(sin(dot(p, vec2(12.9898, 78.233))) * 4375.8545); }
      float seaN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(seaH(i), seaH(i + vec2(1.0, 0.0)), f.x), mix(seaH(i + vec2(0.0, 1.0)), seaH(i + vec2(1.0, 1.0)), f.x), f.y); }
      vec2 tiltless(vec2 p) { return vec2(seaN(p * 0.7), seaN(p * 0.7 + 31.0)) - 0.5; }
      float swell(vec2 p) { return sin(p.x * 0.16 + p.y * 0.09 + uT * 0.8) * 0.3 + sin(p.x * -0.11 + p.y * 0.21 + uT) * 0.25 + seaN(p * 0.55 + vec2(uT * 0.5, uT * 0.3)) * 0.8 + seaN(p * 1.7 - vec2(uT * 0.7, uT * 0.4)) * 0.3 + seaN(p * 4.6 + vec2(uT * 0.9, -uT * 1.1)) * 0.09; }`)
      .replace('#include <map_fragment>', `float wDeep = max(vDeep, 0.0), foam = 0.0; diffuseColor.rgb = mix(vec3(0.045, 0.21, 0.2), vec3(0.012, 0.062, 0.085), smoothstep(0.0, 3.2, wDeep));
      ${lite ? '' : `{ bool salt = vSea.y < 0.2; vec2 p = vSea.xz + tiltless(vSea.xz) * 0.5; float n1 = 1.0 - abs(seaN(p * 1.3 + uT * 0.1) * 2.0 - 1.0), n2 = 1.0 - abs(seaN(p * 3.4 - uT * 0.16) * 2.0 - 1.0), n3 = seaN(p * 11.0), big = seaN(vSea.xz * 0.21 + uT * 0.05), lace = smoothstep(0.74, 0.97, n1 * 0.62 + n2 * 0.42) * (0.55 + 0.45 * n3);
        float tide = salt ? 0.14 + 0.1 * sin(uT * 0.6 + (vSea.x - vSea.z) * 0.03 + big * 3.0) : 0.05, lip = smoothstep(0.05, 0.0, abs(wDeep - tide * 0.55)) * (salt ? 0.85 : 0.3) * (0.5 + 0.5 * n3), trail = lace * smoothstep(tide + (salt ? 0.75 : 0.16), tide * 0.4, wDeep) * smoothstep(0.25, 0.65, big) * (salt ? 0.9 : 0.5);
        float crest = salt ? smoothstep(0.93, 1.0, sin(wDeep * 4.4 + uT * 0.75 + big * 4.0)) * smoothstep(1.9, 0.9, wDeep) * smoothstep(0.25, 0.6, wDeep) * smoothstep(0.35, 0.7, seaN(vSea.xz * 0.35)) * (0.35 + 0.65 * n3) : 0.0; foam = clamp(max(lip, trail) + crest * 0.8, 0.0, 1.0); }
      diffuseColor.a = clamp(0.22 + wDeep * 0.95, 0.0, 0.97); diffuseColor.a = max(diffuseColor.a, foam * 0.92); diffuseColor.a *= smoothstep(-0.02, 0.05, vDeep); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.8, 0.8), foam);`}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.8, foam);')
      .replace('#include <normal_fragment_maps>', 'vec2 tilt; { float far = length(vSea - cameraPosition), q = 0.18 + far * 0.01, a = (vSea.y > 0.4 ? 0.13 : 0.3) / (1.0 + far * 0.012); vec2 p = vSea.xz; float h0 = swell(p), hx = swell(p + vec2(q, 0.0)), hz = swell(p + vec2(0.0, q)); tilt = -vec2(hx - h0, hz - h0) / q * a; normal = normalize((viewMatrix * vec4(normalize(vec3(tilt.x, 1.0, tilt.y)), 0.0)).xyz); }')
      .replace('#include <opaque_fragment>', `float look = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 5.0); ${lite ? '' : 'diffuseColor.a = max(diffuseColor.a, look * step(0.0, vDeep));'}
#include <opaque_fragment>`)
      // the mirror has been through the film curve already, so it is laid on after it
      .replace('#include <tonemapping_fragment>', `#include <tonemapping_fragment>
      ${lite ? '' : 'if (uOn > 0.0) { vec4 at = uMirror * vec4(vSea.x, uLevel, vSea.z, 1.0); vec2 uvM = at.xy / at.w + tilt * vec2(0.22, 0.3); float ok = uOn * (1.0 - smoothstep(0.35, 0.9, abs(vSea.y - uLevel))) * (1.0 - foam); vec3 img = pow(texture2D(tMirror, clamp(uvM, 0.002, 0.998)).rgb, vec3(2.2)); gl_FragColor.rgb = mix(gl_FragColor.rgb, img, ok * (0.04 + 0.96 * look)); }'}`);
  }; m.customProgramCacheKey = () => `water3${lite ? 'l' : ''}`; return m;
}

/* The mirror: the city once more, seen from below the water, in a small picture. Only on the best setting and only while water is near */
const N = new THREE.Vector3(0, 1, 0), P = new THREE.Plane(), Q4 = new THREE.Vector4(), Q = new THREE.Vector4(), HALF = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
export class Mirror {
  constructor(renderer, material, size = 0.4) { this.r = renderer; this.u = material.mirror; this.size = size; this.cam = new THREE.PerspectiveCamera(); this.rt = new THREE.WebGLRenderTarget(4, 4, { generateMipmaps: false }); this.rt.isXRRenderTarget = true; this.rt.texture.colorSpace = THREE.SRGBColorSpace; this.rt.texture.internalFormat = 'RGBA8'; /* as in lens.js: the same programs as for the screen */ this.u.tMirror.value = this.rt.texture; this.wh = new THREE.Vector2(); this.f = new THREE.Vector3(); this.on = 0; }
  // the height of the nearest water in front of the camera, or null
  level(cam) { const d = cam.getWorldDirection(this.f), a = Math.atan2(d.x, d.z); for (const r of [6, 16, 30, 50, 80, 120]) for (const t of [0, -0.45, 0.45]) { const y = waterLevel(cam.position.x + Math.sin(a + t) * r, cam.position.z + Math.cos(a + t) * r); if (y !== null && y < cam.position.y - 0.3) return y; } return null; }
  // paint(camera) draws the city as that camera sees it
  update(cam, dt, paint, may = true) {
    if (!may) { this.on = this.u.uOn.value = 0; return false; } if ((this.n = (this.n || 0) + 1) % 12 === 1) this.y = this.level(cam); const want = this.y === null || this.y === undefined ? 0 : 1; this.on += Math.max(-dt * 2, Math.min(dt * 2, want - this.on)); this.u.uOn.value = this.on; if (this.on <= 0.01 || !want) return false;
    const r = this.r, c = this.cam, y = this.y, s = r.getDrawingBufferSize(this.wh), w = Math.round(s.x * this.size), h = Math.round(s.y * this.size); if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h); this.u.uLevel.value = y;
    cam.updateMatrixWorld(); c.fov = cam.fov; c.aspect = cam.aspect; c.near = cam.near; c.far = 420; c.projectionMatrix.copy(cam.projectionMatrix); // below the water, looking up the way the camera looks down
    c.position.set(cam.position.x, 2 * y - cam.position.y, cam.position.z); const f = cam.getWorldDirection(this.f); c.up.set(0, 1, 0).applyQuaternion(cam.quaternion); c.up.y *= -1; c.lookAt(c.position.x + f.x, c.position.y - f.y, c.position.z + f.z); c.updateProjectionMatrix(); c.updateMatrixWorld(); this.u.uMirror.value.copy(HALF).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // nothing below the water gets into the picture: its near plane is the water itself
    P.setFromNormalAndCoplanarPoint(N, Q4.set(0, y + 0.02, 0)).applyMatrix4(c.matrixWorldInverse); Q4.set(P.normal.x, P.normal.y, P.normal.z, P.constant); const e = c.projectionMatrix.elements; Q.set((Math.sign(Q4.x) + e[8]) / e[0], (Math.sign(Q4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); Q4.multiplyScalar(2 / Q4.dot(Q)); e[2] = Q4.x; e[6] = Q4.y; e[10] = Q4.z + 1; e[14] = Q4.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const was = r.getRenderTarget(), au = r.shadowMap.autoUpdate, nu = r.shadowMap.needsUpdate; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; this.u.uOn.value = 0; r.setRenderTarget(this.rt); paint(c); r.setRenderTarget(was); this.u.uOn.value = this.on; r.shadowMap.autoUpdate = au; r.shadowMap.needsUpdate = nu; return true;
  }
  dispose() { this.rt.dispose(); }
}
