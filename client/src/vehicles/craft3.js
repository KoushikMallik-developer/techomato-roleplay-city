// Boats and helicopters in the running game: the same paint, levels of detail and lamps as cars, but with parts that turn, a rotor that becomes a disc, and a way of lying that comes from the air or the water.
import * as THREE from 'three';
import { LIGHT } from './mesh.js';
import { Vehicle3 } from './show.js';
import { craft } from '../../../shared/craft.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), damp = THREE.MathUtils.damp, EMPTY = new THREE.BufferGeometry();
// a thin round sheet: what is left of blades that turn fast. Brighter at the rim, with streaks that move
const DISC = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2); let blur = null;
const disc = () => (blur ||= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uOn: { value: 1 } }, vertexShader: 'varying vec2 v; varying vec3 n, p; void main(){ v = position.xz; vec4 m = modelViewMatrix * vec4(position, 1.); n = normalMatrix * vec3(0., 1., 0.); p = m.xyz; gl_Position = projectionMatrix * m; }', fragmentShader: 'varying vec2 v; varying vec3 n, p; uniform float uOn; void main(){ float r = length(v), a = atan(v.y, v.x); if (r < .07 || r > 1.) discard; float s = .5 + .5 * sin(a * 6.); float k = (.13 + .12 * s) * smoothstep(1., .96, r) + .12 * smoothstep(.93, .955, r) * smoothstep(1., .985, r); k = 1. - pow(1. - k, 1. / max(.2, abs(dot(normalize(n), normalize(p))))); gl_FragColor = vec4(mix(vec3(.05), vec3(.5, .42, .1), smoothstep(.9, .94, r) * .7), k);\n#include <colorspace_fragment>\n}' }));
// how high the water is at a place and a moment, metres. Only for the eye: a boat rides on it, nobody is pushed by it
export const swell = (x, z, t) => Math.sin(x * 0.16 + z * 0.09 + t * 0.8) * 0.5 + Math.sin(x * -0.11 + z * 0.21 + t) * 0.35 + Math.sin(x * 0.52 - z * 0.37 + t * 1.7) * 0.15;
export class Craft3 extends Vehicle3 {
  constructor(garage, type, color, o) {
    super(garage, type, color, o); const b = this.t.b; this.kind = b.craft; this.c = craft(type); this.spool = 0; this.turning.visible = false; this.under = this.root.children[0]; this.under.visible = b.craft === 'air' && !o?.air; this.moves = {};
    for (const [n, m] of Object.entries(b.turns)) { const g = (this.moves[n] = new THREE.Object3D()); g.position.set(...m.at); g.userData.m = m; for (const q of [this.mats.solid, this.mats.glass]) { const e = new THREE.Mesh(EMPTY, q); e.userData.shared = true; e.castShadow = e.receiveShadow = q === this.mats.solid; e.visible = false; g.add(e); } this.root.add(g); if (m.speed) { const d = new THREE.Mesh(DISC, disc()); d.scale.setScalar(m.R); if (m.axis === 'x') d.rotation.z = Math.PI / 2; d.visible = false; d.renderOrder = 3; d.userData.shared = true; d.position.copy(g.position); g.userData.disc = d; this.root.add(d); } }
  }
  show(q) { super.show(q); const l = this.t.lod[q]; for (const [n, g] of Object.entries(this.moves || {})) { const o = l?.set[n]; for (const [i, k] of ['solid', 'glass'].entries()) { const e = g.children[i]; e.visible = !!o?.[k]; if (o?.[k]) e.geometry = o[k]; } } this.turned(); }
  place() {}
  dent() {} // no dents in hulls yet
  state(open, harm) { this.broken = harm?.any ? harm : null; }
  // the blades while they can be seen, the disc when they are too fast
  turned() { const fast = this.spool > 0.55; for (const g of Object.values(this.moves || {})) { const d = g.userData.disc; if (!d) continue; d.visible = fast && this.level !== 2; g.children[0].visible = !!g.children[0].geometry.index && (!fast || g.userData.m.axis !== 'y' || this.level === 2); } }
  // own: the physics of the one you steer. turn: how fast somebody else's turns. air: metres over the ground, for others
  update(dt, v = 0, st = 0, siren = false, t = 0, own = null, turn = 0, tip = 0, air = 0, vx = 0) {
    const c = this.c, R = this.root, acc = dt > 0 ? clamp((v - this.v) / dt, -12, 12) : 0, on = this.driven !== false; this.v = v; this.st = st; this.acc = damp(this.acc || 0, acc, 5, dt); let p = 0, r = 0;
    if (own) { p = own.pitch; r = own.roll; } else if (this.kind === 'air') { if (air > 0.4) { p = clamp(-this.acc * 0.02 - (v / 62) * 0.13, -0.3, 0.24); r = clamp(-(turn * v) / 9.81, -0.62, 0.62); } } else { const q = clamp(v / Math.max(7, 0.45 * 24), 0, 1); p = c.plane * (Math.sin(Math.PI * Math.min(1, q * 1.05)) * 0.085 + 0.03 * q) + clamp(this.acc * 0.012, -0.05, 0.06); r = clamp(-turn * v * c.lean, -0.5, 0.5); }
    if (this.kind === 'boat') { const k = Math.min(0.1, 0.32 / c.L), x = R.position.x, z = R.position.z, s = Math.sin(R.rotation.y) * c.L * 0.35, e = Math.cos(R.rotation.y) * c.L * 0.35, f = swell(x + s, z + e, t), b = swell(x - s, z - e, t), l = swell(x + (e * c.W) / c.L, z - (s * c.W) / c.L, t), a = swell(x - (e * c.W) / c.L, z + (s * c.W) / c.L, t); R.position.y += ((f + b) / 2) * 0.05; p += (f - b) * k * 0.35; r += (l - a) * k * 0.9 + Math.sin(t * 1.3 + x) * 0.006; }
    const q = own ? 1 : 1 - Math.exp(-7 * dt); this.pitch += (-Math.atan(p) - this.pitch) * q; this.roll += (Math.atan(r) - this.roll) * q; R.rotation.x = this.pitch; R.rotation.z = this.roll;
    // rotors, oars
    if (this.kind === 'air') { this.spool = own ? own.spool : clamp(this.spool + (on || air > 0.5 ? dt / 3.2 : -dt / 9), air > 0.5 ? 0.9 : 0, 1); this.angle = (this.angle || 0) + dt * this.spool * this.spool; for (const g of Object.values(this.moves)) { const m = g.userData.m; if (m.axis === 'y') g.rotation.y = this.angle * m.speed; else g.rotation.x = this.angle * m.speed; } this.turned(); }
    else for (const g of Object.values(this.moves)) { const o = g.userData.m.oar; if (!o) continue; this.stroke = (this.stroke || 0) + dt * (on ? clamp(Math.abs(v) * 0.9 + Math.abs(st) * 0.9 + (own?.gas ? 1.2 : 0), 0, 3.2) : 0) * 0.5; const a = this.stroke; g.rotation.set(0, o * (Math.sin(a * 2) * 0.5), o * (-0.24 + Math.cos(a * 2) * 0.13)); }
    const L = this.lights, night = this.garage.night, beat = (t * 0.9) % 1; L[LIGHT.head] = on ? night * 7 : 0; L[LIGHT.sign] = on ? 1.2 + night * 3 : 0; L[LIGHT.amber] = on && this.kind === 'air' ? (beat < 0.1 ? 14 : 0.1) : 0.05; L[LIGHT.cabin] = on ? 0.4 + night * 0.6 : 0; L[LIGHT.tail] = on && night > 0.05 ? 1.6 : 0; const f = (t * 2.2) % 1; L[LIGHT.red] = siren ? (f < 0.12 || (f > 0.2 && f < 0.32) ? 14 : 0.3) : 0.05; L[LIGHT.blue] = siren ? (f > 0.5 && (f < 0.62 || (f > 0.7 && f < 0.82)) ? 14 : 0.3) : 0.05;
    this.under.visible = this.kind === 'air' && air < 0.3 && !(own && own.air); void vx; void tip;
  }
  dispose() { for (const g of Object.values(this.moves)) { g.userData.disc?.removeFromParent(); g.removeFromParent(); } super.dispose(); }
}
