// Things people hold. Built in the frame of a closed hand: y runs along the grip towards the thumb, z the way the fingers point, the middle of the palm is 0. One mesh each.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const C = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
let mats; const materials = () => (mats ||= [new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.05 }), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.75 })]);
const prep = (g, color, at = [0, 0, 0], rot = [0, 0, 0], sc = [1, 1, 1]) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); g.applyMatrix4(M.compose(V.set(...at), Q.setFromEuler(E.set(...rot)), S.set(...sc))); C.set(color); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = C.r; a[i * 3 + 1] = C.g; a[i * 3 + 2] = C.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const rod = (r0, r1, y0, y1, c, n = 12) => prep(new THREE.CylinderGeometry(r1, r0, y1 - y0, n), c, [0, (y0 + y1) / 2, 0]), box = (w, h, d, c, at, rot) => prep(new THREE.BoxGeometry(w, h, d), c, at, rot), ball = (r, c, at, sc) => prep(new THREE.SphereGeometry(r, 14, 10), c, at, [0, 0, 0], sc), pipe = (r, len, c, at, rot, n = 12) => prep(new THREE.CylinderGeometry(r, r, len, n), c, at, rot), H = Math.PI / 2;
const slab = (w, h, d, r, c, at, rot) => { const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r; s.absarc(a, b, r, 0, H); s.absarc(-a, b, r, H, 2 * H); s.absarc(-a, -b, r, 2 * H, 3 * H); s.absarc(a, -b, r, 3 * H, 4 * H); return prep(new THREE.ExtrudeGeometry(s, { depth: d - 0.004, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 1, curveSegments: 5 }).translate(0, 0, -d / 2 + 0.002), c, at, rot); };
const wood = '#8a5a30', dark = '#1c1e22', steel = '#a9afb6', red = '#b4261e', white = '#eceef0';
const heart = (s, c, at, rot) => { const h = new THREE.Shape(); h.moveTo(0, -0.9); h.bezierCurveTo(-1.6, 0.2, -0.8, 1.2, 0, 0.5); h.bezierCurveTo(0.8, 1.2, 1.6, 0.2, 0, -0.9); return prep(new THREE.ExtrudeGeometry(h, { depth: 0.1, bevelEnabled: false, curveSegments: 8 }), c, at, rot, [s, s, s * 0.4]); };
// each answers with [soft pieces, metal pieces, which hand]
const MAKE = {
  rod: () => [[rod(0.012, 0.011, -0.16, 0.14, '#20242a'), rod(0.006, 0.0015, 0.14, 2.0, '#2d4b63', 8), pipe(0.028, 0.03, dark, [0, 0.09, 0.035], [0, 0, H])], [pipe(0.004, 0.05, steel, [0.02, 0.09, 0.05], [0, 0, H])]],
  pickaxe: () => [[rod(0.017, 0.016, -0.22, 0.62, wood)], [prep(new THREE.TorusGeometry(0.42, 0.018, 6, 16, 1.1), steel, [0, 0.22, 0], [0, H, 0], [1, 1, 1]).rotateY(0), box(0.045, 0.06, 0.05, steel, [0, 0.61, 0])]],
  axe: () => [[rod(0.017, 0.015, -0.2, 0.52, wood)], [prep(new THREE.CylinderGeometry(0.02, 0.085, 0.15, 4, 1), steel, [0, 0.47, 0.075], [-H, 0, 0], [0.16, 1, 1])]],
  hammer: () => [[rod(0.014, 0.012, -0.09, 0.2, wood)], [pipe(0.02, 0.11, steel, [0, 0.21, 0.01], [H, 0, 0])]],
  wrench: () => [[], [rod(0.010, 0.010, -0.08, 0.12, steel, 8), prep(new THREE.TorusGeometry(0.02, 0.008, 6, 12, 4.6), steel, [0, 0.14, 0], [0, H, 0.9])]],
  shovel: () => [[rod(0.016, 0.015, -0.55, 0.35, wood), pipe(0.013, 0.12, dark, [0, 0.36, 0], [H, 0, 0])], [prep(new THREE.SphereGeometry(0.12, 12, 8), steel, [0, -0.66, 0.01], [0.15, 0, 0], [0.9, 1.25, 0.16])]],
  broom: () => [[rod(0.013, 0.012, -0.75, 0.55, '#c49a5a'), box(0.09, 0.05, 0.32, '#7a4a2a', [0, -0.78, 0]), box(0.08, 0.12, 0.31, '#d8b45a', [0, -0.86, 0])], []],
  can: () => [[pipe(0.085, 0.17, '#2f6f4a', [0, -0.13, 0.02], [0, 0, 0], 18), prep(new THREE.CylinderGeometry(0.011, 0.016, 0.26, 10), '#2f6f4a', [0, -0.09, 0.2], [0.85, 0, 0]), prep(new THREE.CylinderGeometry(0.035, 0.012, 0.05, 12), '#2f6f4a', [0, 0.0, 0.31], [0.85, 0, 0]), prep(new THREE.TorusGeometry(0.06, 0.009, 6, 14, Math.PI), '#255a3c', [0, -0.05, 0.02], [0, H, 0])], []],
  bat: () => [[rod(0.013, 0.014, -0.10, 0.16, dark), rod(0.014, 0.033, 0.16, 0.68, '#c89b62', 16), ball(0.033, '#c89b62', [0, 0.68, 0], [1, 0.4, 1])], []],
  baton: () => [[rod(0.014, 0.014, -0.08, 0.42, dark), ball(0.015, dark, [0, 0.42, 0])], []],
  torch: () => [[], [rod(0.014, 0.014, -0.08, 0.10, dark), rod(0.014, 0.022, 0.10, 0.13, dark), prep(new THREE.CircleGeometry(0.02, 14), '#fff6d8', [0, 0.131, 0], [-H, 0, 0])]],
  pistol: () => [[box(0.026, 0.10, 0.044, dark, [0, -0.008, 0], [0.22, 0, 0])], [box(0.027, 0.034, 0.18, '#2b2e33', [0, 0.062, 0.055]), pipe(0.0055, 0.01, '#0b0c0e', [0, 0.066, 0.146], [H, 0, 0]), prep(new THREE.TorusGeometry(0.018, 0.0035, 6, 12), '#2b2e33', [0, 0.03, 0.045], [0, H, 0]), box(0.004, 0.008, 0.008, '#2b2e33', [0, 0.083, 0.135]), box(0.016, 0.008, 0.008, '#2b2e33', [0, 0.083, -0.028])]],
  rifle: () => [[box(0.034, 0.10, 0.05, dark, [0, -0.01, 0], [0.3, 0, 0]), box(0.036, 0.095, 0.2, dark, [0, 0.045, -0.24], [0.06, 0, 0]), box(0.042, 0.05, 0.22, dark, [0, 0.07, 0.29]), box(0.026, 0.15, 0.055, dark, [0, -0.02, 0.12], [-0.22, 0, 0])], [box(0.042, 0.062, 0.30, '#33363b', [0, 0.075, 0.04]), pipe(0.0085, 0.26, '#22252a', [0, 0.082, 0.52], [H, 0, 0]), box(0.02, 0.03, 0.14, '#22252a', [0, 0.122, 0.03]), box(0.006, 0.035, 0.01, '#22252a', [0, 0.115, 0.4])]],
  hose: () => [[pipe(0.024, 0.5, '#c9a23a', [0, 0, -0.28], [H, 0, 0]), rod(0.013, 0.013, -0.07, 0.0, dark)], [prep(new THREE.CylinderGeometry(0.014, 0.024, 0.2, 14), '#c0322a', [0, 0.02, 0.06], [H, 0, 0]), pipe(0.02, 0.05, steel, [0, 0.02, 0.18], [H, 0, 0])]],
  phone: () => [[slab(0.074, 0.152, 0.009, 0.009, dark, [-0.012, 0.03, 0.03], [0, 0, 0]), slab(0.068, 0.144, 0.004, 0.007, '#4a78b8', [-0.012, 0.03, 0.026], [0, 0, 0])], []],
  tablet: () => [[slab(0.26, 0.185, 0.010, 0.012, dark, [0, 0, 0]), slab(0.24, 0.165, 0.004, 0.006, '#5d93c9', [0, 0, 0.0055])], [], 'l'],
  clipboard: () => [[slab(0.23, 0.32, 0.006, 0.008, '#7a5230', [0, 0, 0]), slab(0.205, 0.285, 0.002, 0.002, white, [0, -0.01, 0.005])], [box(0.07, 0.025, 0.012, steel, [0, 0.145, 0.008])], 'l'],
  medikit: () => [[slab(0.30, 0.21, 0.11, 0.025, red, [0, -0.13, 0], [0, H, 0]), prep(new THREE.TorusGeometry(0.035, 0.008, 6, 12, Math.PI), dark, [0, -0.025, 0], [0, H, 0]), heart(0.045, white, [0.058, -0.13, 0], [0, H, 0]), heart(0.045, white, [-0.058, -0.13, 0], [0, -H, 0])], []],
  medbag: () => [[slab(0.46, 0.27, 0.2, 0.04, '#d9502a', [0, -0.18, 0], [0, H, 0]), box(0.205, 0.03, 0.465, '#e8e6dc', [0, -0.2, 0]), prep(new THREE.TorusGeometry(0.06, 0.012, 6, 14, Math.PI), dark, [0, -0.05, 0], [0, H, 0]), heart(0.05, white, [0.102, -0.13, 0], [0, H, 0]), heart(0.05, white, [-0.102, -0.13, 0], [0, -H, 0])], []],
  bag: () => [[prep(new THREE.CapsuleGeometry(0.13, 0.3, 5, 14), '#2c3036', [0.02, -0.34, 0], [H, 0, 0], [0.85, 1, 1]), box(0.03, 0.34, 0.05, '#1d2024', [0.02, -0.12, 0])], []],
  box: () => [[box(0.4, 0.3, 0.32, '#b98a52', [0, 0, 0]), box(0.06, 0.302, 0.322, '#cfae7c', [0, 0, 0])], [], 'chest'],
  board: () => [[slab(0.34, 0.2, 0.008, 0.008, '#15171a', [0, 0, 0]), box(0.2, 0.05, 0.002, white, [0, 0.03, 0.006]), box(0.26, 0.018, 0.002, white, [0, -0.04, 0.006])], [], 'chest'],
  cup: () => [[prep(new THREE.CylinderGeometry(0.036, 0.029, 0.1, 18), white, [0, 0.01, 0]), pipe(0.038, 0.01, '#6b3f22', [0, 0.062, 0])], []],
  food: () => [[prep(new THREE.CylinderGeometry(0.045, 0.045, 0.022, 18), '#c98a3e', [0, 0.035, 0.02], [0.3, 0, 0]), prep(new THREE.CylinderGeometry(0.047, 0.047, 0.008, 18), '#5d8a3a', [0, 0.048, 0.024], [0.3, 0, 0]), prep(new THREE.SphereGeometry(0.046, 16, 8, 0, 6.3, 0, 1.6), '#d9a05a', [0, 0.05, 0.026], [0.3, 0, 0], [1, 0.7, 1])], []],
  guitar: () => [[prep(new THREE.SphereGeometry(0.19, 18, 10), '#b5702c', [0, -0.05, -0.12], [0, 0, 0], [0.3, 1.15, 1]), box(0.03, 0.05, 0.5, '#3a2618', [0, 0.02, 0.32])], []],
};
const built = new Map();
export function item(name) {
  if (!MAKE[name]) return null; let b = built.get(name); if (!b) { const [soft, metal, hand = 'r'] = MAKE[name](); b = { g: [soft, metal].map((l) => (l.length ? mergeGeometries(l) : null)), hand }; built.set(name, b); }
  const o = new THREE.Group(), inner = new THREE.Group(); o.add(inner); b.g.forEach((g, i) => { if (!g) return; const m = new THREE.Mesh(g, materials()[i]); m.castShadow = true; inner.add(m); }); o.userData = { bone: b.hand === 'chest' ? 'spine_03' : `hand_${b.hand}`, hand: b.hand, inner, name }; return o;
}
// lays the thing into the hand of these bones: R, J: the bones at rest
const X = new THREE.Vector3(), Y = new THREE.Vector3(0, 0, 1), Z = new THREE.Vector3(), O = new THREE.Vector3();
export function fitItem(o, R, J, names) {
  const { inner, hand, name, bone } = o.userData, j = names.indexOf(bone), q = new THREE.Quaternion(R[j * 4], R[j * 4 + 1], R[j * 4 + 2], R[j * 4 + 3]).invert();
  if (hand === 'chest') { O.set(0, name === 'board' ? 0.0 : -0.14, name === 'board' ? 0.30 : 0.38); inner.position.copy(O.applyQuaternion(q)); inner.quaternion.copy(q); return; }
  const g = hand === 'l' ? 1 : -1; Z.set(g, 0, 0); X.crossVectors(Y, Z); inner.quaternion.copy(q).multiply(new THREE.Quaternion().setFromRotationMatrix(M.makeBasis(X, Y, Z))); O.set(g * 0.085, -0.028, 0.012); if (name === 'tablet' || name === 'clipboard') { O.set(0.13, -0.035, 0.03); inner.quaternion.copy(q).multiply(Q.setFromEuler(E.set(H, 0, -H * 1, 'XYZ'))); } inner.position.copy(O.applyQuaternion(q));
}
export const ITEMS = Object.keys(MAKE);
