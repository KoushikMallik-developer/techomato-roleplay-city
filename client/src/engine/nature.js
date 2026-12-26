// Trees: a tapered trunk with branches, and leaf clusters lit as one crown.
import * as THREE from 'three';
import { Kit } from './kit.js';

const rnd = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function tube(k, a, b, r0, r1) { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r1, r0, d.length(), 7, 1, true); g.translate(0, d.length() / 2, 0); const m = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).setPosition(a); k.geo('bark', g, '#ffffff', m); }
export function treeGeometry(kind, lite, tiny) {
  const r = rnd(kind * 91 + 7), wood = new Kit(), V = (x, y, z) => new THREE.Vector3(x, y, z), round = kind === 0;
  const H = round ? 2.5 : 3.1, top = V(0.15, H, -0.1); tube(wood, V(0, -0.1, 0), top, round ? 0.27 : 0.17, round ? 0.17 : 0.11);
  const blobs = [], n = round ? 7 : 5; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + r(), l = round ? 1.5 + r() * 0.7 : 0.75 + r() * 0.35, e = V(top.x + Math.cos(a) * l, H + (round ? 0.7 + r() * 1.4 : 0.4 + i * 0.62), top.z + Math.sin(a) * l); tube(wood, i % 2 ? top : top.clone().multiplyScalar(0.82), e, 0.09, 0.035); blobs.push([e, round ? 1.25 + r() * 0.35 : 0.95 + r() * 0.25]); }
  blobs.push([V(top.x, H + (round ? 2.5 : 3.4), top.z), round ? 1.5 : 0.95]); if (!round) blobs.push([V(top.x, H + 2.2, top.z), 1.15]);
  const mid = V(0, H + 1.4, 0), pos = [], nor = [], uv = [], col = [], idx = [];
  // leafy twigs that grow out of the end of every branch. Each one is a card folded along its middle, so it never looks like a flat sheet
  const cards = tiny ? 3 : Math.round((round ? 13 : 12) * (lite ? 0.62 : 1)), size = tiny ? 1.75 : lite ? 1.22 : 1, low = [[-1, 0], [1, 0], [-1, 1], [1, 1]], fold = [[-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]; let ang = 0;
  for (const [c, s] of blobs) for (let i = 0; i < cards; i++) {
    ang += 2.39996; const v = 1 - (2 * (i + 0.5)) / cards, h = Math.sqrt(1 - v * v), out = V(Math.cos(ang) * h, v * 0.85 + 0.12, Math.sin(ang) * h).add(V(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.5)).normalize(), from = c.clone().addScaledVector(out, s * (0.05 + r() * 0.3)), side = V(r() - 0.5, r() - 0.5, r() - 0.5).cross(out).normalize(), face = out.clone().cross(side), L = s * size * (1.15 + r() * 0.35), W = L * 0.5, cell = Math.floor(r() * 4), u0 = (cell % 2) * 0.5, v0 = cell > 1 ? 0 : 0.5, b = pos.length / 3, tone = 0.86 + r() * 0.2, bend = (r() - 0.3) * 0.35;
    for (const [x, y] of lite ? low : fold) {
      const p = from.clone().addScaledVector(out, y * L).addScaledVector(side, x * W).addScaledVector(face, (Math.abs(x) * 0.42 - y * bend) * W); p.y -= y * L * 0.12; pos.push(p.x, p.y, p.z);
      const m = p.clone().sub(mid).normalize().lerp(p.clone().sub(c).normalize(), 0.45).normalize(); nor.push(m.x, m.y * 0.85 + 0.25, m.z); uv.push(u0 + (x + 1) * 0.247 + 0.003, v0 + y * 0.494 + 0.003);
      const deep = THREE.MathUtils.clamp(p.distanceTo(mid) / (round ? 3 : 2.6), 0, 1), sh = tone * (0.42 + 0.4 * deep + 0.24 * THREE.MathUtils.clamp((p.y - H + 0.4) / 3.6, 0, 1)); col.push(sh * (1 + 0.05 * deep), sh, sh * (1 - 0.06 * deep)); // dark inside and below, light on top
    }
    if (lite) idx.push(b, b + 1, b + 3, b, b + 3, b + 2); else idx.push(b, b + 1, b + 4, b, b + 4, b + 3, b + 1, b + 2, b + 5, b + 1, b + 5, b + 4);
  }
  const leaf = new THREE.BufferGeometry(); leaf.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); leaf.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); leaf.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); leaf.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); leaf.setIndex(idx);
  return { leaf, wood };
}
// hills and forests stay visible as blue shapes behind the city instead of vanishing into the fog
export function hazy(m) { const was = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { was?.(s, r); s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', `#ifdef USE_FOG
  { float ff = smoothstep( fogNear * 0.8, fogFar * 1.1, vFogDepth ); gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor * vec3( 0.74, 0.83, 0.9 ), ff * 0.9 ); }
#endif`); }; m.customProgramCacheKey = () => `hazy${m.alphaTest}`; return m; }
export class Trees {
  constructor(mats, lite) {
    this.kinds = [0, 1].map((k) => { const { leaf, wood } = treeGeometry(k, lite), far = lite ? leaf : treeGeometry(k, true).leaf, tiny = treeGeometry(k, true, true).leaf, w = wood.build(mats).children[0].geometry, t = mats.loader.load(`${mats.base}/assets/tex/leaf_${k ? 'b' : 'a'}.webp`); t.colorSpace = THREE.SRGBColorSpace; return { leaf, far, tiny, wood: w, mat: new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.12, alphaTest: 0.4, side: THREE.DoubleSide, vertexColors: true, roughness: 0.85 }) }; });
    // both sides of a leaf card use the crown's normal, so there are no dark cards; a card seen from its edge would look like a spike, so it fades out
    this.kinds.forEach((k) => { k.mat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal; float faceDirection = 1.0;').replace('#include <alphatest_fragment>', '{ vec3 flatN = normalize( cross( dFdx( vViewPosition ), dFdy( vViewPosition ) ) ); diffuseColor.a *= smoothstep( 0.14, 0.42, abs( dot( flatN, normalize( vViewPosition ) ) ) ); }\n#include <alphatest_fragment>'); }; });
    for (const k of this.kinds) { k.haze = k.mat.clone(); k.haze.onBeforeCompile = k.mat.onBeforeCompile; hazy(k.haze); }
    this.bark = mats.get('bark');
  }
  // a little light passes through leaves by day
  setNight(n) { for (const k of this.kinds) for (const m of [k.mat, k.haze]) { m.emissiveIntensity = 0.12 - n * 0.11; m.color.setScalar(1 - n * 0.45); } }
  // list: [{x, y, z, s, k}] -> two meshes per kind
  // far: with the simpler crowns, until detail() says someone is close
  plant(list, far, haze) {
    const g = new THREE.Group(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    for (const kind of [0, 1]) { const l = list.filter((t) => (t.k || 0) === kind); if (!l.length) continue; const K = this.kinds[kind], a = new THREE.InstancedMesh(far ? K.far : K.leaf, haze ? K.haze : K.mat, l.length), b = new THREE.InstancedMesh(K.wood, this.bark, l.length); a.userData.kind = kind; l.forEach((t, i) => { m.compose(new THREE.Vector3(t.x, t.y, t.z), q.setFromAxisAngle(up, (t.x * 7.3 + t.z * 3.1) % 6.28), new THREE.Vector3(t.s, t.s, t.s)); a.setMatrixAt(i, m); b.setMatrixAt(i, m); }); for (const o of [a, b]) { o.castShadow = true; o.receiveShadow = o === b; o.computeBoundingSphere(); g.add(o); } }
    return g;
  }
  // forests and bushes far away: a few big leaf cards for a crown, no trunk
  crowns(list) {
    const g = new THREE.Group(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
    for (const kind of [0, 1]) { const l = list.filter((t) => (t.k || 0) === kind); if (!l.length) continue; const o = new THREE.InstancedMesh(this.kinds[kind].tiny, this.kinds[kind].haze, l.length); l.forEach((t, i) => { o.setMatrixAt(i, m.compose(new THREE.Vector3(t.x, t.y, t.z), q.setFromEuler(e.set(0, (t.x * 7.3 + t.z * 3.1) % 6.28, 0)), new THREE.Vector3(t.s, t.s * (t.h || 1), t.s))); o.setColorAt(i, c.setScalar(t.c ?? 1)); }); o.computeBoundingSphere(); g.add(o); }
    return g;
  }
  detail(g, near) { for (const o of g.children) if (o.userData.kind !== undefined) o.geometry = this.kinds[o.userData.kind][near ? 'leaf' : 'far']; }
}
