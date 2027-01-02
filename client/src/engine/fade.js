// Streets that come and go softly. A new square is drawn over the simple shapes of the distance point by point, until nothing of them is left;
// a square that leaves does the same the other way round. Only while that lasts its meshes wear a twin of their material that can leave points out.
import * as THREE from 'three';

export const SOFT = 0.9; // seconds
const time = { value: 0 }, twins = new WeakMap();
const VERT = `attribute vec2 aFade; uniform float uFade; varying float vFade;\nvoid main() {\n\tvFade = clamp((uFade - aFade.x) / ${SOFT.toFixed(2)}, 0.0, 1.0); if (aFade.y < 0.0) vFade = 1.0 - vFade;`;
const FRAG = `varying float vFade;\nvoid main() {\n\tif (fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) >= vFade) discard;`;
// the same material, able to dissolve. It is made once
export function twin(m) {
  let t = twins.get(m); if (!t) {
    t = m.clone(); t.onBeforeCompile = (s, r) => { m.onBeforeCompile?.call(m, s, r); s.uniforms.uFade = time; s.vertexShader = s.vertexShader.replace('void main() {', VERT); s.fragmentShader = s.fragmentShader.replace('void main() {', FRAG); };
    const key = m.customProgramCacheKey.bind(m); t.customProgramCacheKey = () => `fade ${key()}`; twins.set(m, t);
  }
  t.emissiveIntensity = m.emissiveIntensity; if (m.color) t.color.copy(m.color); return t;
}
const able = (m) => m.isMesh && !m.isInstancedMesh && m.material?.isMaterial && !m.material.isShaderMaterial && !m.userData.shared;
// what one shape needs to wear a twin: when it began, and whether it comes (1) or goes (-1)
export const mark = (g, dir = 1, at = time.value) => g.setAttribute('aFade', new THREE.InstancedBufferAttribute(new Float32Array([at, dir]), 2));
export class Fades {
  constructor() { this.live = []; this.at = null; }
  // done() is called at the end, unless it is stopped before
  start(g, dir, done) {
    const l = []; g.traverse((m) => { if (!able(m)) return; mark(m.geometry, dir); const was = m.material; m.material = twin(was); l.push([m, was, m.material]); }); this.live.push({ g, l, end: time.value + SOFT, done });
  }
  over(o) { for (const [m, was, now] of o.l) if (m.material === now) m.material = was; }
  stop(g) { const i = this.live.findIndex((o) => o.g === g); if (i >= 0) this.over(this.live.splice(i, 1)[0]); }
  update(now = performance.now()) {
    const dt = this.at === null ? 0 : Math.min(0.1, (now - this.at) / 1000); this.at = now; time.value += dt; if (time.value > 7200 && !this.live.length) time.value = 0;
    for (const o of [...this.live]) if (time.value >= o.end) { this.live.splice(this.live.indexOf(o), 1); this.over(o); o.done?.(); }
  }
  finish() { for (const o of this.live.splice(0)) { this.over(o); o.done?.(); } }
}
