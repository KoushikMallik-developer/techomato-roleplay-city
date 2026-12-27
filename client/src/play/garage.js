// The garage of a citizen: every car they own in its own bay. A bay whose car is out stays empty, with a small sign that says where the car is.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CARS, CAR_COLORS, CAR_SPEC } from '../../../shared/catalog.js';
import { GAR } from '../../../shared/homes.js';
import { loadOf } from '../../../shared/harm.js';
import { plateOf } from '../../../shared/tablet.js';
import { signTexture } from '../engine/materials.js';
import { state } from '../store.js';
import { Inside } from './inside.js';

const flat = (w, l, x, z) => new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2).translate(x, 0.156, z);
export class GarageRoom extends Inside {
  constructor(g, m) {
    super(g, { ...m, home: undefined }); this.g = g; this.garage = true; this.at = m.home; this.level = m.level || 0; this.cars = []; const s = this.s, root = this.home.root, lines = []; this.fixed = new THREE.Group(); root.add(this.fixed);
    for (const b of s.bays) { const e = b.z < 0 ? -1 : 1; for (const k of [-1, 1]) lines.push(flat(0.09, 5.4, b.x + k * GAR.wide / 2, b.z)); lines.push(flat(GAR.wide, 0.09, b.x, b.z + e * 2.7)); this.label(String(b.n), b.x, 0.16, b.z - e * 2.35, 0.5, -Math.PI / 2, b.h, '#e9edf1', null); }
    lines.push(flat(s.box[2] - s.box[0], 0.09, 0, -2.75)); if (s.box[3] > 5) lines.push(flat(s.box[2] - s.box[0], 0.09, 0, 2.75)); const add = (geo, o) => { const q = new THREE.Mesh(geo, new THREE.MeshStandardMaterial(o)); q.receiveShadow = true; this.fixed.add(q); return q; }; add(mergeGeometries(lines), { color: '#f4f6f7', roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    // a smooth floor, white walls with a dark foot and a stripe, and strips of light
    const [x0, z0, x1, z1] = [s.box[0] - 0.25, s.box[1] - 0.25, s.box[2] + 0.25, s.box[3] + 0.25], w = x1 - x0, d = z1 - z0, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, T = 0.135; add(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(mx, 0.15, mz), { color: '#8d969b', roughness: 0.42, metalness: 0.05 });
    const band = (y0, y1, e) => { const h = y1 - y0, y = (y0 + y1) / 2, l = [new THREE.PlaneGeometry(w, h).translate(mx, y, z0 + T + e), new THREE.PlaneGeometry(w, h).rotateY(Math.PI).translate(mx, y, z1 - T - e), new THREE.PlaneGeometry(d, h).rotateY(Math.PI / 2).translate(x0 + T + e, y, mz)]; for (const [a, b] of [[z0, -0.62], [0.62, z1]]) l.push(new THREE.PlaneGeometry(b - a, h).rotateY(-Math.PI / 2).translate(x1 - T - e, y, (a + b) / 2)); return mergeGeometries(l); };
    add(band(0.15, 2.95, 0), { color: '#e9ebea', roughness: 0.9 }); add(band(0.15, 1.05, 0.006), { color: '#39434d', roughness: 0.6 }); add(band(1.05, 1.13, 0.009), { color: '#e0a51c', roughness: 0.6 }); add(new THREE.PlaneGeometry(w, d).rotateX(Math.PI / 2).translate(mx, 2.945, mz), { color: '#dfe2e2', roughness: 1 });
    this.strips = add(mergeGeometries(s.strips.map((q) => new THREE.BoxGeometry(2.6, 0.05, 0.2).translate(q.x, 2.91, q.z))), { color: '#ffffff', emissive: '#f6fbff', emissiveIntensity: 2.2 });
    // the gate cars come through
    const slats = []; for (let i = 0; i < 9; i++) slats.push(new THREE.BoxGeometry(0.05, 0.27, s.gate.w).translate(s.gate.x + 0.16, 0.32 + i * 0.285, s.gate.z)); this.gate = new THREE.Mesh(mergeGeometries(slats), new THREE.MeshStandardMaterial({ color: '#aeb6bd', roughness: 0.45, metalness: 0.55 })); this.gate.receiveShadow = true; this.fixed.add(this.gate);
    this.signs = new THREE.Group(); root.add(this.signs); this.fill(m.list || [], this.level);
  }
  label(text, x, y, z, h, rx, ry, fg, bg, to = this.fixed) { const { t, ratio } = signTexture(text, { fg, bg }), q = new THREE.Mesh(new THREE.PlaneGeometry(h * ratio, h), new THREE.MeshStandardMaterial({ map: t, transparent: !bg, roughness: 0.7, polygonOffset: !!rx, polygonOffsetFactor: -3, polygonOffsetUnits: -6 })); q.rotation.set(rx, rx ? 0 : ry, rx ? ry : 0); q.position.set(x, y, z); to.add(q); return q; }
  fill(list, level = this.level) {
    this.list = list; this.level = level; this.pages = Math.max(1, Math.ceil(list.length / GAR.page)); const here = list.slice(level * GAR.page, (level + 1) * GAR.page), key = JSON.stringify([level, here.map(({ open, ...c }) => c)]); if (key === this.key) { this.doors(here); return; } this.key = key; this.clear(); const s = this.s; this.walls = null;
    here.forEach((c, i) => {
      const b = s.bays[i]; if (!b) return; const e = b.z < 0 ? -1 : 1; if (c.out || c.impounded) { this.label(`${CARS[c.type]?.name || 'Car'}: ${c.impounded ? 'towed by the police' : 'out in the city'}`, b.x, 1.5, b.z + e * 2.72, 0.2, 0, e < 0 ? 0 : Math.PI, '#f2f4f6', c.impounded ? '#8c2f22' : '#2b4c74', this.signs); return; }
      const o = this.g.cars3.make(CAR_SPEC[c.type].style, CAR_COLORS[c.color], { text: plateOf(c.id), yellow: false }); o.root.position.set(this.x + b.x, this.y, this.z + b.z); o.root.rotation.y = b.h; o.driven = false; o.update?.(0.016, 0, 0, false, 0, null, 0, 0); this.g.scene.add(o.root); this.cars.push({ ...c, open: 0, o, x: this.x + b.x, z: this.z + b.z, h: b.h });
    }); this.of = null; this.measure(); this.doors(here, true);
  }
  // doors and lids, as the server has them. The first time they simply stand open
  doors(here, first = false) { for (const c of this.cars) { const open = here.find((q) => q.id === c.id)?.open || 0; if (open === c.open) continue; const shut = c.open & ~open & 63; c.open = open; c.o.state(open & 63, null, loadOf(open), first); if (!first) { const p = this.g.cam.position; this.g.sound.door?.(!!shut, Math.hypot(p.x - c.x, p.z - c.z)); } } }
  update(dt) { super.update(dt); for (const c of this.cars) if (c.o.stir) c.o.update(dt, 0, 0, false, 0, null, 0, 0); }
  // the door or lid one stands at
  part(me) { const l = []; for (const c of this.cars) if (Math.hypot(c.x - me.x, c.z - me.z) < 7) { const p = this.g.traffic.partNear(c.id, { m: { x: c.x, z: c.z, h: c.h, v: 0 }, type: c.type, open: c.open, harm: 0 }, me, this.mine || state.me.lent?.includes(c.id)); if (p) l.push(p); } return l[0] || null; }
  clear() { for (const c of this.cars) c.o.dispose(); this.cars = []; for (const q of [...this.signs.children]) { q.removeFromParent(); q.geometry.dispose(); q.material.dispose(); } }
  measure() { const fresh = this.of !== this.home.shape; super.measure(); if (!this.lit2) this.lit2 = this.s.strips.map((q) => ({ x: this.x + q.x, y: this.y + 2.45, z: this.z + q.z, c: '#eef5ff', room: true, home: true, inside: true })); this.lamps = this.lit2; if (fresh && this.cars) for (const c of this.cars) { const w = c.o.T.W / 2, l = c.o.T.L / 2; this.solids.push({ x0: c.x - w, x1: c.x + w, z0: c.z - l, z1: c.z + l, y0: this.y, y1: this.y + 1.3 }); } }
  // the same light at noon and at midnight
  glow(sky) { sky.fill.intensity = 1.15; sky.fill.color.set('#f2f7ff'); sky.scene.environmentIntensity = 0.55; }
  offer(me) {
    if (this.near(me, 'out', 1.2)) return { label: 'Go outside', send: { t: 'roomOut' } }; if (this.pages > 1 && this.near(me, 'lift', 1.2)) { const n = (this.level + 1) % this.pages; return { label: `Lift: to floor ${n + 1} of ${this.pages}`, send: { t: 'garageLevel', level: n } }; } if (this.near(me, 'board', 1.2)) return { label: this.mine ? 'Your garage: invite a friend' : 'Your visit', panel: 'room' };
    let best = null, d = 1.5; for (const c of this.cars) { const s = Math.sin(c.h), k = Math.cos(c.h), x = me.x - c.x, z = me.z - c.z, u = Math.max(0, Math.abs(x * k - z * s) - c.o.T.W / 2), v = Math.max(0, Math.abs(x * s + z * k) - c.o.T.L / 2), e = Math.hypot(u, v); if (e < d) { d = e; best = c; } }
    if (!best) return null; const n = CARS[best.type]?.name || 'car'; return this.mine || state.me.lent?.includes(best.id) ? { label: `Trunk of the ${n}`, panel: 'trunk', target: { car: best.id }, drive: { id: `g${best.id}`, label: 'Drive out', send: { t: 'garageOut', id: best.id } } } : { label: `${n}, ${CAR_COLORS[best.color] ? 'no key for it' : ''}`.replace(/, $/, ''), panel: 'room' };
  }
  dispose() { this.clear(); this.fixed.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); super.dispose(); }
}
