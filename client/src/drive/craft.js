// Steering a boat or a helicopter in the running game, and what water and air do around them: wake, spray, dust below the rotor, sound.
import * as THREE from 'three';
import { floorAt, waterAt } from '../../../shared/craft.js';
import { LOOSE } from '../../../shared/ground.js';
import { around } from '../engine/body.js';

const OUT = {}, N = 420, LIFE = 7;
// white water behind boats: one long strip for all of them, which spreads and fades by itself on the graphics card
export class Wake {
  constructor(scene) {
    const g = new THREE.BufferGeometry(), at = (n, s) => { const a = new THREE.BufferAttribute(new Float32Array(N * 4 * s), s).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }, idx = new Uint16Array(N * 6); for (let i = 0; i < N; i++) idx.set([0, 1, 2, 2, 1, 3].map((k) => i * 4 + k), i * 6); this.p = at('position', 3); this.d = at('side', 3); this.b = at('born', 2); g.setIndex(new THREE.BufferAttribute(idx, 1)); this.b.array.fill(-99); this.t = { value: 0 }; this.light = { value: 1 }; this.n = 0; this.last = new Map();
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { t: this.t, light: this.light }, vertexShader: `attribute vec3 side; attribute vec2 born; uniform float t; varying vec4 v; varying vec2 w; void main(){ float a = t - born.x; vec3 p = position + side * (1. + a * .55); w = p.xz; v = vec4(sign(side.y), a / ${LIFE.toFixed(1)}, born.y, 0.); p.y = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`.replace('side * (1.', 'vec3(side.x, 0., side.z) * (1.'),
      fragmentShader: `varying vec4 v; varying vec2 w; uniform float light, t; float h(vec2 p){ p = mod(p, 289.); return fract(sin(dot(p, vec2(12.99, 78.23))) * 4375.85); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
void main(){ if (v.y > 1.) discard; float e = abs(v.x), q = n(w * 2.1) * .6 + n(w * 5.7 + t * .2) * .4, rim = smoothstep(.55, .86, e) * smoothstep(1., .9, e), mid = smoothstep(.75, .1, e) * (1. - v.y) * .8; float a = (rim * .75 + mid) * smoothstep(.25 + v.y * .5, .75 + v.y * .2, q + .12) * pow(1. - v.y, 1.3) * v.z; gl_FragColor = vec4(vec3(.8, .86, .87) * light, a);\n#include <colorspace_fragment>\n}` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; scene.add(this.mesh);
  }
  // id: the boat. Its stern at x, z; wide: half of it. Nothing below walking pace
  add(id, x, y, z, h, wide, v) {
    const l = this.last.get(id), k = Math.min(1, (Math.abs(v) - 0.8) / 6); if (k <= 0) { if (l) this.last.delete(id); return; } const c = Math.cos(h) * wide, s = -Math.sin(h) * wide, q = { x, y, z, c, s, k, t: this.t.value }; if (!l || Math.hypot(x - l.x, z - l.z) > 14) { this.last.set(id, q); return; } if (Math.hypot(x - l.x, z - l.z) < 0.7) return;
    const i = this.n++ % N; this.p.array.set([l.x, l.y + 0.03, l.z, l.x, l.y + 0.03, l.z, x, y + 0.03, z, x, y + 0.03, z], i * 12); this.d.array.set([-l.c, -1, -l.s, l.c, 1, l.s, -c, -1, -s, c, 1, s], i * 12); this.b.array.set([l.t, l.k, l.t, l.k, q.t, k, q.t, k], i * 8); for (const [a, n] of [[this.p, 12], [this.d, 12], [this.b, 8]]) { a.addUpdateRange(i * n, n); a.needsUpdate = true; } this.last.set(id, q);
  }
}
const FOAM = [0.86, 0.9, 0.92];
// spray at the bow, a wake behind, dust or spray below a rotor. m: where it is and how fast, y: what it lies on
export function around3(T, id, type, m, y, dt, own) {
  const fx = T.fx, c = T.craftOf(type); if (c.kind === 'boat') {
    const v = m.v, s = Math.sin(m.h), k = Math.cos(m.h), L = c.L / 2; T.wake.add(id, m.x - s * L * 0.92, y, m.z - k * L * 0.92, m.h, c.W * 0.42, type === 'rowboat' ? v * 0.5 : v); if (v > 4.5 && Math.random() < dt * Math.min(40, v * 2.4)) { const q = Math.random() < 0.5 ? -1 : 1, f = L * (0.5 - Math.min(0.5, v / 50)), w = c.W * 0.46; fx.puff(m.x + s * f + k * q * w, y + 0.12, m.z + k * f - s * q * w, s * v * 0.45 + k * q * (1 + v * 0.14), k * v * 0.45 - s * q * (1 + v * 0.14), 0.22 + Math.min(0.5, v * 0.02) * Math.min(1.6, c.W / 2.2), FOAM, 0.34, 0.55); } return;
  }
  const g = floorAt(m.x, m.z, m.y + 0.3, [], OUT), wet = g.water !== null && g.water !== undefined && g.water > g.y, low = (wet ? g.water : g.y), high = m.y - low, loose = LOOSE[g.kind]; if (high > 9 || !(wet || loose) || !(own ? own.spool > 0.7 : m.driven)) return; const n = dt * (1 - high / 9) * 34; if (Math.random() < n) { const a = Math.random() * 6.283, r = c.rotor * (0.5 + Math.random() * 0.7), e = 5 + Math.random() * 5; fx.puff(m.x + Math.sin(a) * r, low + 0.15, m.z + Math.cos(a) * r, Math.sin(a) * e, Math.cos(a) * e, 0.8 + Math.random() * 0.5, wet ? FOAM : g.kind === 'sand' ? [0.6, 0.47, 0.3] : [0.34, 0.27, 0.18], (wet ? 0.3 : 0.24) * (1 - high / 11), 1.2); }
}
// once a frame for the one you steer
export function steer(T, dt, gas, turn, hand, lift) {
  const g = T.g, d = g.drive, near = []; d.bump = 0; d.lift = lift; const reach = 12 + d.L + d.speed * 0.12; for (const [id, c] of g.cars) { if (id === g.ride || !c.m || c.o.gone) continue; const q = c.m; if (Math.abs(q.x - d.x) > reach + q.L || Math.abs(q.z - d.z) > reach + q.L) continue; q.id = id; q.free = !q.driven; q.quiet = (T.met.get(id) || 0) > g.t + 0.3; near.push(q); }
  d.step(dt, gas, turn, hand, near, g.homes, (kind, dv, k, o, out) => T.hit(kind, dv, k, o, out)); if (d.bump > 1.4) { g.sound.bump(d.bump); if (d.bump > 3) g.pad?.thud?.(d.bump); T.shake = Math.min(1, T.shake + d.bump * 0.07); } if (g.t - T.send > 0.1) T.flush(); if (d.wet > 1.4 && g.t - (T.wetAt || -9) > 3) { T.wetAt = g.t; g.net?.send({ t: 'wet' }); }
  const c = g.cars.get(g.ride), air = d.craft === 'air'; if (c) { const up = air && !d.air ? T.paved(d.x, d.z) : 0; c.o.root.position.set(d.x, d.y + up, d.z); c.o.root.rotation.y = d.h; c.o.update(dt, d.v, d.st, c.siren, g.t, d, d.w, 0, air && !d.air ? 0 : 1); around3(T, g.ride, d.type, d, air ? d.y : d.level ?? d.y, dt, d); }
  if (air) { g.sound.engine(null); g.sound.rotor?.(d.spool, 1, Math.max(0, lift)); } else { g.sound.rotor?.(0); if (d.power === 0 || !d.t.voice) g.sound.engine(null); else g.sound.engine(d.v, d.gas > 0.1, d.rpm, d.t.voice); } g.sound.road?.(d.speed * (air ? 0.8 : 1), 0); g.sound.skid?.(0); T.dt = dt; T.back = 0;
}
// somebody else's, or one that only lies there. Gives how loud its rotor is here
export function show(T, id, c, m, dt, far) {
  const g = T.g, k = T.craftOf(c.type), r = c.o.root, f = 1 - Math.exp(-14 * dt); let y = m.y ?? 0, air = 0; if (k.kind === 'boat') { const q = c.askedAt && g.t - c.askedAt < 1 ? c.level : ((c.askedAt = g.t), (c.level = waterAt(m.x, m.z, y, 0.6, OUT)?.level ?? y)); if (!m.driven) y = q; } else { const fl = c.askedAt && g.t - c.askedAt < 0.3 ? c.floor : ((c.askedAt = g.t), (c.floor = floorAt(m.x, m.z, y + 0.4, far < 200 ? around(m.x, m.z, null, 3) : [], OUT).y)); air = y - fl; if (air < 0.5) y += T.paved(m.x, m.z) * (1 - Math.max(0, air) * 2); }
  c.y = c.y === undefined || Math.abs(y - c.y) > 12 ? y : c.y + (y - c.y) * f; r.position.set(m.x, c.y, m.z); r.rotation.y = m.h; c.o.update(dt, m.driven ? m.v : 0, m.st, c.siren, g.t, null, m.w, 0, air); if (far < 160) around3(T, id, c.type, { x: m.x, y, z: m.z, h: m.h, v: m.driven ? m.v : 0, driven: m.driven }, c.level ?? y, dt, null); return k.kind === 'air' && (m.driven || air > 0.5) ? c.o.spool * Math.max(0, 1 - far / 240) ** 2 : 0;
}
