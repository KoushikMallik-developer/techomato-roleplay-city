// Light things on the street that move when a car or a citizen runs into them: cones, bins, crates, barrels, café chairs and tables.
// They are only scenery, so every browser moves them by itself; the server is not asked. When nobody is near they stand in their places again.
import * as THREE from 'three';
import { P, LOOSE, blockPlan, standY, hash2 } from '../../../shared/city.js';
import { Kit } from '../engine/kit.js';

const D = '#2d3238', M = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z), WHITE = new THREE.Color('#ffffff');
// m: weight, r: how wide, h: how tall, lie: height of the middle when it lies on its side, dye: the material that takes the thing's own colour
const KINDS = {
  cone: { m: 3, r: 0.18, h: 0.66, lie: 0.13, draw(k) { k.soft('paint', 0, 0, 0, 0.38, 0.045, 0.38, 0.02, '#23262a'); k.cyl('paint', 0, 0.045, 0, 0.135, 0.032, 0.62, '#e2571a', 18); k.cyl('gloss', 0, 0.3, 0, 0.0975, 0.0755, 0.14, '#f6f5f0', 18); k.cyl('gloss', 0, 0.5, 0, 0.061, 0.046, 0.08, '#f6f5f0', 18); } },
  bin: { m: 16, r: 0.27, h: 0.92, lie: 0.25, draw(k) { k.cyl('metal', 0, 0, 0, 0.21, 0.24, 0.86, '#2f4a3c', 18); for (let i = 0; i < 12; i++) { const a = i * 0.5236, m = new THREE.Matrix4().makeRotationY(a).multiply(M(0, 0.46, 0.246)); k.geo('timber_planks', new THREE.BoxGeometry(0.1, 0.7, 0.02), '#c79a68', m); } for (const y of [0.09, 0.8]) k.geo('metal', new THREE.TorusGeometry(0.25, 0.014, 6, 24).rotateX(1.5708), D, M(0, y, 0)); k.cyl('metal', 0, 0.86, 0, 0.268, 0.262, 0.05, D, 24); k.cyl('metal', 0, 0.91, 0, 0.17, 0.15, 0.012, '#0d0f12', 20); } },
  barrier: { m: 14, r: 0.5, h: 1, lie: 0.1, draw(k) { for (const s of [-0.8, 0.8]) { k.box('metal', s, 0, 0, 0.05, 1, 0.05, '#c9ced2'); k.box('metal', s, 0, 0, 0.06, 0.04, 0.6, '#c9ced2'); } for (const y of [0.5, 0.78]) for (let i = 0; i < 8; i++) k.box('gloss', -0.875 + i * 0.25, y, 0, 0.25, 0.2, 0.03, i % 2 ? '#f6f5f0' : '#c8281a', i > 0 && i < 7 ? 'ew' : ''); for (const s of [-0.8, 0.8]) k.cyl('amber', s, 1, 0, 0.05, 0.05, 0.09, '#ffb020', 12); } },
  crate: { m: 6, r: 0.36, h: 0.42, lie: 0.2, draw(k) { for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) { k.box('timber_planks', 0, 0.02 + i * 0.1, s * 0.26, 0.72, 0.085, 0.018, '#c9a77c'); k.box('timber_planks', s * 0.35, 0.02 + i * 0.1, 0, 0.018, 0.085, 0.5, '#bf9b70'); } for (const q of [-0.24, 0.24]) k.box('timber_planks', s * 0.33, 0.02, q, 0.04, 0.4, 0.03, '#a98457'); } for (let i = 0; i < 5; i++) k.box('timber_planks', 0, 0.01, -0.2 + i * 0.1, 0.7, 0.015, 0.085, '#b99468'); } },
  barrel: { m: 18, r: 0.3, h: 0.88, lie: 0.29, dye: 'gloss', draw(k) { k.cyl('gloss', 0, 0, 0, 0.285, 0.285, 0.88, '#ffffff', 22); for (const y of [0.02, 0.3, 0.58, 0.86]) k.geo('gloss', new THREE.TorusGeometry(0.287, 0.014, 6, 24).rotateX(1.5708), '#e8e8e8', M(0, y, 0)); k.cyl('metal', 0.14, 0.88, 0, 0.035, 0.035, 0.02, D, 10); } },
  table: { m: 22, r: 0.42, h: 2.4, lie: 0.38, dye: 'fabric_cloth', draw(k) { k.cyl('metal', 0, 0, 0, 0.24, 0.22, 0.03, D, 20); k.cyl('metal', 0, 0.03, 0, 0.032, 0.032, 0.69, D, 10); k.cyl('gloss', 0, 0.72, 0, 0.4, 0.4, 0.028, '#f3f1ec', 28); k.geo('metal', new THREE.TorusGeometry(0.4, 0.012, 6, 30).rotateX(1.5708), '#9aa1a6', M(0, 0.734, 0)); k.cyl('metal', 0, 0.74, 0, 0.022, 0.022, 1.66, '#d5d8da', 10); k.geo('fabric_cloth', new THREE.CylinderGeometry(0.04, 1.25, 0.46, 8, 1, true), '#ffffff', M(0, 2.25, 0)); k.geo('fabric_cloth', new THREE.CylinderGeometry(1.25, 0.04, 0.44, 8, 1, true), '#d9d9d9', M(0, 2.23, 0).multiply(new THREE.Matrix4().makeScale(1, -1, 1))); for (let i = 0; i < 8; i++) { const a = ((i + 0.5) * Math.PI) / 4 + Math.PI / 8; k.geo('fabric_cloth', new THREE.PlaneGeometry(0.955, 0.14), '#f4f0e6', new THREE.Matrix4().makeRotationY(a).multiply(M(0, 1.95, 1.155))); } for (const [x, z] of [[0.17, 0.1], [-0.16, -0.08]]) { k.cyl('ceramic', x, 0.75, z, 0.075, 0.08, 0.008, '#ffffff', 16); k.cyl('ceramic', x, 0.756, z, 0.028, 0.04, 0.06, '#ffffff', 14); } } },
  chair: { m: 5, r: 0.24, h: 0.86, lie: 0.2, draw(k) { const c = '#5f8076'; k.soft('gloss', 0, 0.44, 0, 0.42, 0.03, 0.42, 0.012, c); for (let i = 0; i < 4; i++) k.box('gloss', -0.15 + i * 0.1, 0.52, -0.2, 0.05, 0.32, 0.016, c); k.soft('gloss', 0, 0.82, -0.205, 0.42, 0.05, 0.03, 0.012, c); for (const s of [-0.18, 0.18]) { k.cyl('metal', s, 0, 0.18, 0.012, 0.012, 0.45, D, 8); k.cyl('metal', s, 0, -0.2, 0.012, 0.012, 0.83, D, 8); } } },
};
const seed = (p) => Math.abs(Math.round(p.x * 3 + p.z * 7));
// what a thing in the city plan is made of
function itemsOf(p) {
  const y = p.y, c = Math.cos(p.site.h), s = Math.sin(p.site.h), at = (kind, x, z, ry = 0, dye = null, dy = 0) => ({ kind, x0: p.x + x * c + z * s, z0: p.z - x * s + z * c, y0: y + dy, a0: p.h + ry, dye });
  if (p.t === 'cafe') return [at('table', 0, 0, 0, p.c), ...[0.5, 2.6, 4.7].map((a) => at('chair', Math.sin(a) * 0.8, Math.cos(a) * 0.8, a + Math.PI))];
  if (p.t === 'crates') { const s = p.r % 2 ? [[0, -0.45], [0.05, 0.4], [0, -0.05]] : [[-0.45, 0], [0.4, 0.05], [-0.05, 0]]; const l = [at('crate', ...s[0], 0.1), at('crate', ...s[1], -0.15), at('crate', ...s[2], 0.3, null, 0.42)]; for (const o of l) o.pile = l; return l; }
  if (p.t === 'barrel') return [at('barrel', 0, 0, 0, seed(p) % 2 ? '#1f6fa8' : '#c99216')];
  return [at(p.t, 0, 0, p.t === 'bin' ? hash2(Math.round(p.x), Math.round(p.z), 4) * 3 : 0)];
}
const E = new THREE.Euler(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), V = new THREE.Vector3(), AX = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0), MAT = new THREE.Matrix4();
export class Loose {
  constructor({ scene, mats, amber }) { this.root = new THREE.Group(); scene.add(this.root); this.mats = { get: (n) => (n === 'amber' ? amber : mats.get(n)) }; this.blocks = new Map(); this.awake = new Set(); this.sets = new Map(); this.key = ''; }
  model(kind) { const K = KINDS[kind]; if (!K.parts) { const k = new Kit(); K.draw(k); K.parts = k.build({ get: () => null }).children.map((m) => ({ g: m.geometry, name: m.name })); } return K; }
  // the things of the blocks around (x, z), as many as the picture quality shows
  look(x, z, radius) {
    const ci = Math.round(x / P), cj = Math.round(z / P), key = `${ci},${cj},${radius}`; if (key === this.key) return; this.key = key; const want = new Map();
    for (let i = ci - radius; i <= ci + radius; i++) for (let j = cj - radius; j <= cj + radius; j++) { const plan = blockPlan(i, j); if (plan.props.length) want.set(`${i},${j}`, plan); }
    for (const [k, b] of this.blocks) if (!want.has(k) || want.get(k) !== b.plan) { for (const o of b.list) this.home(o, true); this.blocks.delete(k); }
    for (const [k, plan] of want) if (!this.blocks.has(k)) { const list = []; for (const p of plan.props) if (p.site && LOOSE.has(p.t)) { const wall = plan.solid.find((s) => s.loose === p), l = itemsOf(p); l.forEach((o) => { o.wall = wall; this.home(o); list.push(o); }); } this.blocks.set(k, { plan, list }); }
    this.lay();
  }
  lay() {
    const by = new Map(); for (const b of this.blocks.values()) for (const o of b.list) { const l = by.get(o.kind); if (l) l.push(o); else by.set(o.kind, [o]); }
    for (const [kind, s] of this.sets) if (!by.has(kind)) for (const m of s.meshes) m.count = 0;
    for (const [kind, list] of by) {
      let s = this.sets.get(kind); const K = this.model(kind);
      if (!s || s.room < list.length) { if (s) for (const m of s.meshes) { m.removeFromParent(); m.dispose(); } const room = Math.ceil(list.length * 1.5) + 8; s = { room, meshes: K.parts.map((p) => { const m = new THREE.InstancedMesh(p.g, this.mats.get(p.name), room); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.name = p.name; if (K.dye === p.name) m.setColorAt(0, WHITE); this.root.add(m); return m; }) }; this.sets.set(kind, s); }
      list.forEach((o, i) => { o.i = i; this.put(o, s); if (K.dye) for (const m of s.meshes) if (m.instanceColor && m.name === K.dye) { m.setColorAt(i, new THREE.Color(o.dye || '#ffffff')); m.instanceColor.needsUpdate = true; } }); for (const m of s.meshes) { m.count = list.length; m.instanceMatrix.needsUpdate = true; }
    }
  }
  home(o, gone = false) { Object.assign(o, { x: o.x0, y: o.y0, z: o.z0, ry: o.a0, vx: 0, vy: 0, vz: 0, wy: 0, tilt: 0, vt: 0, ax: 1, az: 0, moved: false, quiet: 0 }); this.awake.delete(o); if (o.wall) o.wall.gone = false; if (!gone && o.i !== undefined) this.put(o); }
  // turning over happens around the middle of the thing, so it neither sinks nor floats
  put(o, s = this.sets.get(o.kind)) { if (!s) return; Q.setFromEuler(E.set(0, o.ry, 0)); if (o.tilt) { const K = KINDS[o.kind], half = K.h / 2; Q2.setFromAxisAngle(AX.set(o.ax, 0, o.az), o.tilt); Q.premultiply(Q2); V.set(0, half, 0).applyQuaternion(Q); V.set(o.x - V.x, o.y + half + (K.lie - half) * Math.min(1, Math.abs(Math.sin(o.tilt))) - V.y, o.z - V.z); } else V.set(o.x, o.y, o.z); MAT.compose(V, Q, ONE); for (const m of s.meshes) { m.setMatrixAt(o.i, MAT); m.instanceMatrix.needsUpdate = true; } }
  hit(o, vx, vz, lift) { const K = KINDS[o.kind], v = Math.hypot(vx, vz); if (v < 0.05) return; Object.assign(o, { vx, vz, vy: Math.max(o.vy, lift), wy: (Math.random() - 0.5) * v * 1.6, ax: vz / v, az: -vx / v, vt: v > 1.4 ? Math.min(11, v * (1.1 / K.h)) : o.vt, moved: true, quiet: 0 }); if (o.wall) o.wall.gone = true; this.awake.add(o); if (o.pile) for (const q of o.pile) if (q !== o && !this.awake.has(q)) { q.moved = true; this.awake.add(q); } }
  // cars: { x, z, h, W, L, vx, vz, w }. walk: the citizen on foot, or null. Returns the hardest knock with one of the cars, and gives the thing's weight to onHit
  step(dt, me, cars, walk, onHit) {
    for (const b of this.blocks.values()) {
      if (Math.abs(b.plan.x - me.x) > P * 1.2 || Math.abs(b.plan.z - me.z) > P * 1.2) continue;
      for (const o of b.list) {
        const K = KINDS[o.kind]; if (o.y > o.y0 + 1.6) continue;
        for (const c of cars) { const dx = o.x - c.x, dz = o.z - c.z; if (Math.abs(dx) > c.L || Math.abs(dz) > c.L) continue; const s = Math.sin(c.h), k = Math.cos(c.h), f = dx * s + dz * k, l = dx * k - dz * s, r = K.r * 0.9, pf = c.L / 2 + r - Math.abs(f), pl = c.W / 2 + r - Math.abs(l); if (pf <= 0 || pl <= 0) continue;
          let nx, nz, d; if (pf < pl) { d = pf; nx = Math.sign(f) * s; nz = Math.sign(f) * k; } else { d = pl; nx = Math.sign(l) * k; nz = -Math.sign(l) * s; } const ux = c.vx + c.w * dz, uz = c.vz - c.w * dx, into = (ux - o.vx) * nx + (uz - o.vz) * nz; o.x += nx * d; o.z += nz * d; if (into > 0.05) { this.hit(o, o.vx + nx * into * 1.15 + (ux - nx * into) * 0.12, o.vz + nz * into * 1.15 + (uz - nz * into) * 0.12, into > 3 ? Math.min(4.2, into * 0.22) * (0.6 + Math.random() * 0.6) : 0); if (into > 1) onHit?.(c, K.m, into, o); } else if (!this.awake.has(o)) { o.moved = true; if (o.wall) o.wall.gone = true; this.awake.add(o); } }
        if (walk && walk.sp > 0.4 && (o.wall?.gone || !o.wall)) { const dx = o.x - walk.x, dz = o.z - walk.z, d = Math.hypot(dx, dz), r = K.r + 0.22; if (d < r && d > 0.01 && Math.abs(o.y - walk.y) < 0.6) { o.x += (dx / d) * (r - d); o.z += (dz / d) * (r - d); this.hit(o, (dx / d) * walk.sp * Math.min(1, 9 / K.m) * 0.7, (dz / d) * walk.sp * Math.min(1, 9 / K.m) * 0.7, walk.sp > 4 ? 0.8 : 0); } }
      }
    }
    for (const o of this.awake) {
      const K = KINDS[o.kind], g = standY(o.x, o.z, o.y), down = o.y <= g + 0.002; o.vy -= 9.8 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.ry += o.wy * dt; o.tilt += o.vt * dt;
      if (o.y <= g) { o.y = g; if (o.vy < -1.2) { o.vy *= -0.32; o.vt *= 0.75; } else o.vy = 0; } if (down) { const v = Math.hypot(o.vx, o.vz), f = v > 0.01 ? Math.max(0, 1 - ((K.lie > 0.23 && Math.abs(Math.sin(o.tilt)) > 0.8 ? 2.2 : 5.5) * dt) / v) : 0; o.vx *= f; o.vz *= f; o.wy *= Math.exp(-3 * dt);
        // it comes to rest standing or lying, whichever is nearer
        const q = Math.PI / 2, to = Math.round(o.tilt / q) * q, slow = Math.hypot(o.vx, o.vz) < 2.4; o.vt += (to - o.tilt) * (slow ? 60 : 14) * dt; o.vt *= Math.exp(-(slow ? 9 : 2) * dt); if (Math.hypot(o.vx, o.vz) < 0.03 && Math.abs(o.vt) < 0.05 && Math.abs(to - o.tilt) < 0.02) { o.tilt = to; o.vx = o.vz = o.wy = o.vt = 0; this.awake.delete(o); o.quiet = 0; if (Math.round(to / q) % 4 === 0 && o.wall && Math.hypot(o.x - o.x0, o.z - o.z0) < 0.05) o.wall.gone = false; } }
      this.put(o);
    }
    // back to their places when nobody is near enough to see it
    this.wait = (this.wait || 0) + dt; if (this.wait > 1) { for (const b of this.blocks.values()) for (const o of b.list) if (o.moved && !this.awake.has(o)) { o.quiet += this.wait; if (o.quiet > 25 && Math.hypot(o.x - me.x, o.z - me.z) > 70 && Math.hypot(o.x0 - me.x, o.z0 - me.z) > 70) this.home(o); } this.wait = 0; }
  }
}
export { KINDS as LOOSE_KINDS };
