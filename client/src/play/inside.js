// A room that only the people in it can see. The server says which copy we are in; this draws it above its building, with the city in the windows.
import * as THREE from 'three';
import { LAND } from '../../../shared/city.js';
import { SETS, floorOf } from '../../../shared/homes.js';
import { HomeView } from '../engine/homes.js';
import { STEP, pushOut } from '../engine/body.js';

const G = 0.3; // how wide a person is
export class Inside {
  constructor(g, m) {
    const s = (this.s = SETS[m.set]); Object.assign(this, { dim: m.dim, name: m.name, mine: m.mine, idx: m.home ?? null, y: floorOf(s), x: s.x, z: s.z });
    const h = (this.home = new HomeView({ scene: g.scene, mats: g.mats, furn: g.furn, trees: g.trees, idx: m.home ?? 0, base: m.home ? s.pieces : null })); h.info = { x: s.x, y: s.y, z: s.z, h: 0, i: 0, j: 0 }; h.root.position.set(s.x, s.y + LAND, s.z); h.root.rotation.y = 0;
    h.set(m.home ? [] : s.pieces.map((p, i) => ({ ...p, id: i + 1 })), { locked: true, owner: null });
    const y0 = s.y + LAND; this.y0 = y0; this.measure();
    const [a, b, c, d] = s.box; this.lid = { x0: s.x + a - 1, x1: s.x + c + 1, z0: s.z + b - 1, z1: s.z + d + 1, y0: this.y + 2.68, y1: this.y + 5 }; // the ceiling stops the camera
    // thick blocks outside the walls that only throw a shadow, so no sunlight creeps in along the floor. The window side stays free
    const none = (this.none = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })), slab = (x0, y0b, z0, x1, y1b, z1) => { const q = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1b - y0b, z1 - z0), none); q.position.set((x0 + x1) / 2, (y0b + y1b) / 2, (z0 + z1) / 2); q.castShadow = true; h.root.add(q); };
    slab(a - 2, -1, d + 0.4, c + 2, 4, d + 2); slab(a - 2, -1, b, a - 0.4, 4, d + 2); slab(c + 0.4, -1, b, c + 2, 4, d + 2); slab(a - 2, 3.3, b - 0.2, c + 2, 4.3, d + 2);
  }
  // what is in the way, and the lamps. Again after someone has moved the furniture
  measure() { const h = this.home, s = this.s, y0 = this.y0; if (this.of !== h.shape) { this.of = h.shape; this.solids = h.shape.solid.map((q) => ({ x0: q.x0 + s.x, x1: q.x1 + s.x, z0: q.z0 + s.z, z1: q.z1 + s.z, y0: q.y0 + y0, y1: q.y1 + y0 })); } if (this.lit !== h.lights) { this.lit = h.lights; this.lamps = h.lights.map((q) => ({ x: s.x + q.x, y: y0 + q.y, z: s.z + q.z, c: q.c, room: false, home: true, inside: true })); } }
  // walking, against the walls and things of this room only
  step(w, dt, want, run, jump) {
    const len = Math.min(1, Math.hypot(want.x, want.z)), top = len * (run ? 4.2 : 2.1); w.sp += Math.max(-26 * dt, Math.min(14 * dt, top - w.sp));
    if (len > 0.05) { const h = Math.atan2(want.x, want.z), d = ((h - w.h + Math.PI * 3) % (Math.PI * 2)) - Math.PI; w.h += d * Math.min(1, 12 * dt); w.dx = want.x / len; w.dz = want.z / len; }
    const n = Math.max(1, Math.ceil((w.sp * dt) / 0.15)), [a, b, c, d] = this.s.box; for (let i = 0; i < n; i++) { w.x += (w.dx || 0) * w.sp * (dt / n); w.z += (w.dz || 0) * w.sp * (dt / n); pushOut(w, G, w.y + STEP, w.y + 1.7, this.solids); w.x = Math.max(this.x + a, Math.min(this.x + c, w.x)); w.z = Math.max(this.z + b, Math.min(this.z + d, w.z)); }
    if (jump && !w.air) { w.vy = 3.6; w.air = true; } if (w.air) { w.vy -= 13 * dt; w.y += w.vy * dt; if (w.y <= this.y) { w.y = this.y; w.vy = 0; w.air = false; } } else w.y = this.y; return w;
  }
  update(dt) { this.measure(); this.home.update(dt, 99, 99, 99, true); }
  near(me, k, r) { const q = this.s.spots[k]; return q && Math.hypot(me.x - this.x - q.x, me.z - this.z - q.z) < r; }
  // what E does in here
  offer(me) {
    if (this.near(me, 'out', 1.15)) return { label: this.idx ? 'Go to the hallway' : 'Go outside', send: { t: 'roomOut' } };
    if (!this.idx && this.near(me, 'bed', 1.3)) return { label: this.mine ? 'Your room' : 'Your visit', panel: 'room' };
    return null;
  }
  power(on) { this.home.power(on); }
  dispose() { this.home.dispose(); this.none.dispose(); }
}
// a short fade, so nobody sees the walls being put up
export function blink(doc = globalThis.document) { if (!doc?.body) return; const d = doc.createElement('div'); d.className = 'blink'; doc.body.appendChild(d); setTimeout(() => d.remove(), 900); }
