// The world around the player: squares of 96 metres come and go as you move. Close ones have everything, the distance is drawn in one simple piece.
import * as THREE from 'three';
import { AREA } from '../../../shared/world.js';
import { Kit } from './kit.js';
import { Jobs } from './jobs.js';
import { near, hasHouse, districtAt, LAND, ROADS } from '../../../shared/world.js';
import { draw, LAWN } from './usa.js';
import { kindOf, houseOf } from '../../../shared/lots.js';
import { roadside, wild } from '../../../shared/roadside.js';
import { Trees } from './nature.js';
import { furniture, Signals } from './roadside.js';
import { ground, streets, water, waterMaterial } from './land.js';

// the edge of a lot, down to the ground around it
function pad(k, p, top = null) { k.turn(p); k.at(p.x, LAND, p.z); const a = p.w / 2, b = p.d / 2; if (top) k.quad(top, [-a, 0, b], [a, 0, b], [a, 0, -b], [-a, 0, -b], top === 'grass' ? LAWN : '#ffffff'); k.box('wall_concrete', 0, -2.4, 0, p.w, 2.4, p.d, '#b9b3a6', 'tb'); k.turn(null); }
export class WorldView {
  constructor({ scene, mats, cars, radius = 2, lite = false }) { Object.assign(this, { scene, mats, cars, radius, lite, blocks: new Map(), clock: { value: 0 } }); this.root = new THREE.Group(); scene.add(this.root); this.sea = waterMaterial(this.clock); const m = new THREE.Mesh(new THREE.PlaneGeometry(24000, 24000).rotateX(-Math.PI / 2), this.sea); m.name = 'sea'; this.root.add(m); this.jobs = new Jobs(); this.trees = new Trees(mats, lite); this.signals = new Signals(this.root); }
  *make(b, i, j) {
    const { mats, lite } = this, own = (m) => { b.root.add(m); return m; }; own(yield* ground(mats, i, j, lite)); yield; const w = water(i, j); if (w) own(new THREE.Mesh(w, this.sea)); yield;
    const k = Object.assign(new Kit(), { lite }); yield* streets(k, i, j, lite); yield; const side = roadside(i, j); yield* furniture(k, side); if (side.trees.length) own(this.trees.plant(side.trees)); const w2 = wild(i, j); if (w2.length) own(this.trees.plant(w2, true, true)); b.signals = side.signals; this.signals.set([...this.blocks.values()].flatMap((q) => q.signals || [])); yield; const at = near(i, j); for (const p of at.shops) { const kind = this.only?.(p) || kindOf(p, districtAt(p.x, p.z), ROADS[p.road].kind === 'avenue'); pad(k, p); draw(k, p, kind); yield; } for (const p of [...at.houses, ...at.plots]) { if (!hasHouse(p)) { pad(k, p, 'grass'); continue; } pad(k, p); draw(k, p, houseOf(p, districtAt(p.x, p.z))); yield; } for (const p of at.sites) pad(k, p, 'paving'); yield; for (const m of k.pieces(mats, { noCast: ['road', 'line', 'paving', 'pave_slab', 'letters', 'grass', 'asphalt', 'pool'] })) { own(m); yield; }
  }
  update(x, z, most = 1) {
    const ci = Math.round(x / AREA), cj = Math.round(z / AREA), R = this.radius; let left = most, all = true;
    for (const [k, b] of this.blocks) if (Math.max(Math.abs(b.i - ci), Math.abs(b.j - cj)) > R + 1) { b.root.removeFromParent(); b.root.traverse((o) => o.geometry?.dispose()); this.blocks.delete(k); }
    for (let r = 0; r <= R && left; r++) for (let i = ci - r; i <= ci + r && left; i++) for (let j = cj - r; j <= cj + r && left; j++) { if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r) continue; const k = `${i},${j}`; if (this.blocks.has(k)) continue; if (left-- <= 0) { all = false; break; } const b = { i, j, root: new THREE.Group() }; this.blocks.set(k, b); this.root.add(b.root); for (const _ of this.make(b, i, j)); }
    return all && left > 0;
  }
  animate(t) { this.clock.value = t % 3600; this.signals.show(t); }
}
