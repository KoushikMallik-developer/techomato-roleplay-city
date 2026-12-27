// Citizens' homes: turns the list of pieces on a plot into meshes, level by level, so floors above you can be hidden.
import { darken } from './cityview.js';
import * as THREE from 'three';
import { homeInfo } from '../../../shared/homes.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { LAND, PLOT } from '../../../shared/city.js';
import { ITEM, PAINTS } from '../../../shared/catalog.js';
import { box, pieceY, homeShape } from '../../../shared/build.js';
import { Kit } from './kit.js';
import { GEN } from './furniture.js';
import { signTexture } from './materials.js';
import { whole, bytesOf } from './jobs.js';
import { grab } from './grab.js';

const LH = PLOT.levelH, T = 0.2;
const FR = '#f1efe9';
// one wall piece in its own frame: runs along x from -1 to 1, stands on y = 0
// joined: the ends (e, w) that touch another wall need no face of their own, or a dark line shows at the seam
export function wallMesh(k, item, c, doors = null, joined = '') {
  const m = item.mat, o = item.open;
  if (!o) { k.box(m, 0, 0, 0, 2, LH, T, c, `b${joined}`); return; }
  if (o === 'rail') { for (const x of [-0.98, 0, 0.98]) k.box('metal', x, 0, 0, 0.05, 1, 0.05, '#33383e'); k.box('metal', 0, 1, 0, 2, 0.05, 0.07, '#33383e'); for (let i = 0; i < 4; i++) k.box('metal', 0, 0.18 + i * 0.2, 0, 2, 0.02, 0.02, '#33383e'); return; }
  if (o === 'half') { k.box(m, 0, 0, 0, 2, 1, T, c, 'b'); k.box('wall_walnut', 0, 1, 0, 2, 0.05, T + 0.08, '#ffffff'); return; }
  if (o === 'glass') { k.box('metal', 0, 0, 0, 2, 0.1, 0.12, '#33383e'); k.box('metal', 0, LH - 0.12, 0, 2, 0.12, 0.12, '#33383e'); for (const x of [-0.97, 0, 0.97]) k.box('metal', x, 0.1, 0, 0.06, LH - 0.22, 0.1, '#33383e'); k.quad('pane', [-0.95, 0.1, 0], [0.95, 0.1, 0], [0.95, LH - 0.12, 0], [-0.95, LH - 0.12, 0]); return; }
  if (item.door === 'glass') { const F = '#33383e'; k.box('metal', 0, LH - 0.12, 0, 2, 0.12, 0.12, F); k.box('metal', 0, 2.15, 0, 2, 0.08, 0.12, F); for (const x of [-0.97, -0.5, 0.5, 0.97]) k.box('metal', x, 0, 0, 0.06, LH - 0.12, 0.1, F); for (const [a, b, y, z] of [[-0.95, -0.52, 0, 2.15], [0.52, 0.95, 0, 2.15], [-0.95, 0.95, 2.23, LH - 0.12]]) k.quad('pane', [a, y, 0], [b, y, 0], [b, z, 0], [a, z, 0]); if (doors) doors.push('glass'); return; }
  const [w, y0, y1] = o === 'strip' ? [1.98, 1.75, 2.45] : o === 'window' ? [1.3, 0.85, 2.3] : o === 'door' ? [1.0, 0, 2.15] : [1.1, 0, 2.3], s = (2 - w) / 2;
  for (const q of [-1, 1]) k.box(m, q * (w / 2 + s / 2), 0, 0, s, LH, T, c, `b${joined.includes(q > 0 ? 'e' : 'w') ? (q > 0 ? 'e' : 'w') : ''}`); k.box(m, 0, y1, 0, w, LH - y1, T, c); if (y0) k.box(m, 0, 0, 0, w, y0, T, c, 'b');
  const f = 0.07, dd = T + 0.06; for (const q of [-1, 1]) k.box('paint', q * (w / 2 - f / 2), y0, 0, f, y1 - y0, dd, FR); k.box('paint', 0, y1 - f, 0, w, f, dd, FR);
  if (o === 'window') { k.box('paint', 0, y0, 0, w, f, dd, FR); k.box('paint', 0, y0, 0, 0.05, y1 - y0, 0.07, FR); k.box('paint', 0, (y0 + y1) / 2 + 0.2, 0, w, 0.04, 0.06, FR); k.box('paint', 0, y0 - 0.05, 0, w + 0.14, 0.06, dd + 0.14, FR); k.quad('pane', [-w / 2, y0, 0], [w / 2, y0, 0], [w / 2, y1, 0], [-w / 2, y1, 0]); }
  if (o === 'strip') { k.box('metal', 0, y0, 0, 0.05, y1 - y0, 0.07, '#33383e'); k.box('metal', 0, y0, 0, w, 0.05, dd, '#33383e'); k.quad('pane', [-w / 2, y0, 0], [w / 2, y0, 0], [w / 2, y1, 0], [-w / 2, y1, 0]); }
  if (o === 'door' && doors) doors.push(item.door || '#ffffff');
}
export function roofMesh(k, p) {
  const i = ITEM[p.t], o = 0.5, turn = p.r % 2, W = (turn ? p.d : p.w), D = (turn ? p.w : p.d); // W along the ridge, D across, both in half-metres of extent
  const a = W + o, b = D + o, h = (D + o) * 0.58, e = 0.14, c = '#ffffff', under = '#e9e4d8';
  if (i.shape === 'flat') { const x = p.w + 0.3, z = p.d + 0.3; k.box('wall_plaster_white', 0, 0, 0, 2 * x, 0.3, 2 * z, '#f3f1ec'); k.box(i.mat, 0, 0.3, 0, 2 * x - 0.4, 0.02, 2 * z - 0.4, i.mat === 'floor_concrete' ? '#9b9a96' : '#ffffff'); if (i.solar) for (let u = 0; u < p.w - 1; u++) for (let v = 0; v < p.d - 1; v++) { const X = (u - (p.w - 2) / 2) * 2, Z = (v - (p.d - 2) / 2) * 2; k.quad('glassy', [X - 0.85, 0.42, Z + 0.6], [X + 0.85, 0.42, Z + 0.6], [X + 0.85, 0.95, Z - 0.5], [X - 0.85, 0.95, Z - 0.5], '#10213c'); k.quad('metal', [X + 0.85, 0.41, Z + 0.6], [X - 0.85, 0.41, Z + 0.6], [X - 0.85, 0.94, Z - 0.5], [X + 0.85, 0.94, Z - 0.5], '#9aa2a8'); for (let g = 1; g < 6; g++) { const q = X - 0.85 + g * 0.283; k.quad('paint', [q - 0.008, 0.423, Z + 0.6], [q + 0.008, 0.423, Z + 0.6], [q + 0.008, 0.953, Z - 0.5], [q - 0.008, 0.953, Z - 0.5], '#5f7590'); } for (const g of [-0.7, 0.7]) k.box('metal', X + g, 0.32, Z - 0.45, 0.04, 0.6, 0.04, '#9aa2a8'); } for (const [px, pz, w, d] of [[0, z - 0.1, 2 * x, 0.2], [0, -z + 0.1, 2 * x, 0.2], [x - 0.1, 0, 0.2, 2 * z - 0.4], [-x + 0.1, 0, 0.2, 2 * z - 0.4]]) k.box('metal', px, 0.3, pz, w, 0.14, d, '#3a3f45'); return; }
  const save = [k.ox, k.oy, k.oz, k.c, k.s]; if (turn) k.at(k.ox, k.oy, k.oz, Math.PI / 2);
  k.box('paint', 0, -0.02, 0, 2 * a, e, 2 * b, under, 't'); const y = e - 0.02;
  if (i.shape === 'shed') {
    const H = h * 0.95; k.quad(i.mat, [-a, y, b], [a, y, b], [a, y + H, -b], [-a, y + H, -b], c); k.quad('paint', [a, y, -b], [-a, y, -b], [-a, y + H, -b], [a, y + H, -b], under); k.box('wall_plaster_white', 0, y, -D + 0.1, 2 * W, H * ((b + D) / (2 * b)) - 0.1, 0.2, '#f3f1ec', 't');
    for (const s of [-1, 1]) { const q = [[s * W, y, D], [s * W, y, -D], [s * W, y + (H * (b + D)) / (2 * b), -D]]; if (s < 0) q.reverse(); k.tri('wall_plaster_white', ...q, '#f3f1ec'); const f = [[s * a, y, b], [s * a, y, -b], [s * a, y + H, -b]]; if (s < 0) f.reverse(); k.tri('paint', ...f, under); } [k.ox, k.oy, k.oz, k.c, k.s] = save; return;
  }
  if (i.shape === 'gable') {
    k.quad(i.mat, [-a, y, b], [a, y, b], [a, y + h, 0], [-a, y + h, 0], c); k.quad(i.mat, [a, y, -b], [-a, y, -b], [-a, y + h, 0], [a, y + h, 0], c);
    for (const s of [-1, 1]) { const x = s * (W - 0.02), P = [[x, y, D], [x, y, -D], [x, y + h * (D / b), 0]]; if (s > 0) k.tri('wall_plaster_white', P[0], P[1], P[2], '#f3f1ec'); else k.tri('wall_plaster_white', P[1], P[0], P[2], '#f3f1ec'); }
    // the underside at the gable ends, and the ridge
    for (const s of [-1, 1]) { const x0 = s * a, x1 = s * W; for (const z of [-1, 1]) { const q = [[x0, y, z * b], [x1, y, z * b], [x1, y + h, 0], [x0, y + h, 0]]; if (s * z < 0) q.reverse(); k.quad('paint', ...q.map(([u, v, w]) => [u, v - 0.05, w]), under); } }
  } else { const r = Math.max(0, a - b), hh = h; const R0 = [-r, y + hh, 0], R1 = [r, y + hh, 0]; k.quad(i.mat, [-a, y, b], [a, y, b], R1, R0, c); k.quad(i.mat, [a, y, -b], [-a, y, -b], R0, R1, c); k.tri(i.mat, [a, y, b], [a, y, -b], R1, c); k.tri(i.mat, [-a, y, -b], [-a, y, b], R0, c); }
  const rl = i.shape === 'gable' ? a : Math.max(0.1, a - b); k.geo(i.mat, new THREE.CylinderGeometry(0.11, 0.11, rl * 2, 8, 1).rotateZ(Math.PI / 2), '#d9cfc6', new THREE.Matrix4().makeTranslation(0, y + h + 0.0, 0)); [k.ox, k.oy, k.oz, k.c, k.s] = save;
}
export function stairMesh(k, p) { const n = 14, h = LH / n, d = 4 / n; for (let i = 0; i < n; i++) { k.box(ITEM[p.t].mat, 0, (i + 1) * h - 0.05, 2 - d * (i + 0.5), 1.7, 0.05, d + 0.03, '#ffffff'); k.box('paint', 0, i * h, 2 - d * i - 0.02, 1.66, h - 0.03, 0.02, '#f1efe9'); } for (const s of [-0.88, 0.88]) { for (let i = 0; i < n; i += 2) k.box('metal', s, (i + 1) * h, 2 - d * (i + 0.5), 0.025, 0.86, 0.025, '#33383e'); const L = Math.hypot(4, LH); k.geo('wall_walnut', new THREE.BoxGeometry(0.06, 0.05, L), '#ffffff', new THREE.Matrix4().makeRotationX(Math.atan2(LH, 4)).setPosition(s, LH / 2 + 0.98, 0)); k.geo('paint', new THREE.BoxGeometry(0.05, 0.26, L), '#f1efe9', new THREE.Matrix4().makeRotationX(Math.atan2(LH, 4)).setPosition(s, LH / 2 - 0.02, 0)); } }
// a door leaf is made once for each colour and then copied. A kit is empty after it was built, so it is the finished leaf that is kept
const leaves = new WeakMap();
export function doorLeaf(c, mats) { let of = leaves.get(mats); if (!of) leaves.set(mats, (of = new Map())); if (!of.has(c)) { const g = leafKit(c).build(mats); g.traverse((m) => { if (m.isMesh) m.userData.shared = true; }); of.set(c, g); } return of.get(c).clone(); }
const leafKit = (c = '#ffffff') => { const k = new Kit(); if (c === 'glass') { k.quad('pane', [0.05, 0.05, 0], [0.83, 0.05, 0], [0.83, 2.05, 0], [0.05, 2.05, 0]); for (const [x, y, w, h] of [[0.03, 0.02, 0.05, 2.06], [0.84, 0.02, 0.05, 2.06], [0.43, 0.02, 0.86, 0.08], [0.43, 2.02, 0.86, 0.06]]) k.box('metal', x, y, 0, w, h, 0.05, '#33383e'); for (const z of [-0.05, 0.05]) k.box('metal', 0.76, 0.8, z, 0.025, 0.6, 0.025, '#c3c8cc'); return k; }
  const in2 = c === '#ffffff' ? '#d9d5cc' : new THREE.Color(c).multiplyScalar(0.72); k.soft('gloss', 0.43, 0.02, 0, 0.86, 2.06, 0.05, 0.01, c); for (const [y, h] of [[0.18, 0.75], [1.08, 0.82]]) for (const z of [-0.026, 0.026]) k.box('gloss', 0.43, y, z, 0.62, h, 0.012, in2); for (const z of [-0.06, 0.06]) k.box('metal', 0.77, 1.0, z, 0.12, 0.025, 0.03, '#c9a24a'); return k; };

export class Furniture {
  constructor({ base = '', load } = {}) { this.base = base; this.load = load || grab; this.g = new GLTFLoader(); this.g.setMeshoptDecoder(MeshoptDecoder); this.m = new Map(); }
  get(id) { if (!this.m.has(id)) { const p = (async () => { const s = (await this.g.parseAsync(await this.load(`${this.base}/assets/furniture/${id}.glb`), '')).scene; s.traverse((o) => { if (o.isMesh) { if (/picture_frame.*_glass/.test(o.material.name)) o.visible = false; o.castShadow = o.receiveShadow = true; o.userData.shared = true; if (o.material.alphaTest || /leaves/.test(o.material.name)) { o.material.side = THREE.DoubleSide; o.material.alphaTest ||= 0.4; } } }); return s; })(); this.m.set(id, p); p.catch(() => this.m.delete(id)); } return this.m.get(id); }
}
// a single piece as its own object: used for the build ghost and the catalogue pictures
export async function pieceObject(p, { mats, furn, trees }) {
  const i = ITEM[p.t], k = new Kit(), c = i.paint ? PAINTS[p.c || 0] : '#ffffff', g = new THREE.Group();
  if (i.kind === 'floor') k.box(i.mat, 0, -0.1, 0, 2, 0.1, 2, c); else if (i.kind === 'wall') { const d = []; wallMesh(k, i, c, d); if (d.length) { const m = doorLeaf(d[0], mats); m.position.set(-0.43, 0, 0); g.add(m); } } else if (i.kind === 'roof') roofMesh(k, { ...p, r: 0 }); else if (i.kind === 'stairs') stairMesh(k, p); else if (i.tree !== undefined) g.add(trees.plant([{ x: 0, y: 0, z: 0, s: 1, k: i.tree }])); else if (i.model) { const m = (await furn.get(p.t)).clone(); g.add(m); } else GEN[p.t](k, c);
  g.add(k.build(mats)); return g;
}
export class HomeView {
  constructor({ scene, mats, furn, trees, idx, jobs = null, base = null }) { const p = homeInfo(idx); Object.assign(this, { base, mats, furn, trees, idx, jobs, info: p, pieces: [], shape: homeShape([]), lights: [], doors: [] }); this.root = new THREE.Group(); this.root.position.set(p.x, p.y + LAND, p.z); this.root.rotation.y = p.h; scene.add(this.root); this.levels = []; this.cut = 9; }
  // meta: {owner, ownerName, name, locked}
  // base: what is built into a flat. It is drawn and walked on like the rest, but it is not the owner's
  set(pieces, meta) { this.pieces = this.base ? [...this.base, ...pieces.filter((p) => p.id > -1000)] : pieces; if (meta) this.meta = { ...this.meta, ...meta }; if (this.base) this.meta.locked = true; this.shape = homeShape(this.pieces, this.meta?.locked); if (this.jobs && !this.levels.length && this.pieces.length) this.jobs.add(`home ${this.idx}`, this.making(), () => 30); else this.rebuild(); this.board(); this.onBuilt?.(this.idx, pieces.length > 0); }
  relock(on) { if (this.base) return; this.meta.locked = on; this.shape = homeShape(this.pieces, on); }
  rebuild() { this.jobs?.stop(`home ${this.idx}`); whole(this.making()); }
  // in small steps, and shown when all of it is there
  *making() {
    const v = (this.v = (this.v || 0) + 1), old = this.levels, levels = [], lights = [], doors = []; let steps = 0; yield;
    for (let l = 0; l < PLOT.levels; l++) {
      const list = this.pieces.filter((p) => p.l === l); if (!list.length) continue; const k = new Kit(), kp = new Kit(), kr = new Kit(), g = new THREE.Group(), props = new THREE.Group(), roof = new THREE.Group(), ends = new Map(), plants = [];
      for (const p of list) {
        if (++steps % 14 === 0) yield; const i = ITEM[p.t], c = i.paint ? PAINTS[p.c || 0] : '#ffffff', y = pieceY(this.pieces, p), ry = (p.r * Math.PI) / 2;
        if (i.kind === 'floor') { const t = l ? 0.2 : i.ground ? 0.02 + PLOT.base : PLOT.base; if (i.ground) k.at(0, 0, 0).box(i.mat, p.x, 0, p.z, 2, 0.03, 2, c, 'b'); else { k.at(0, 0, 0).box(i.mat, p.x, y - t, p.z, 2, t, 2, c, 'nsewb'); const has = (dx, dz) => list.some((q) => ITEM[q.t].kind === 'floor' && !ITEM[q.t].ground && q.x === p.x + dx && q.z === p.z + dz); k.box('wall_concrete', p.x, y - t, p.z, 2, t, 2, '#cfccc4', `t${has(0, 2) ? 's' : ''}${has(0, -2) ? 'n' : ''}${has(2, 0) ? 'e' : ''}${has(-2, 0) ? 'w' : ''}`); if (l) k.quad('wall_plaster_white', [p.x - 1, y - t - 0.002, p.z - 1], [p.x + 1, y - t - 0.002, p.z - 1], [p.x + 1, y - t - 0.002, p.z + 1], [p.x - 1, y - t - 0.002, p.z + 1], '#f6f4ef'); } } else if (i.kind === 'wall') {
          const d = [], next = (s) => list.some((q) => ITEM[q.t].kind === 'wall' && !['rail', 'glass', 'half'].includes(ITEM[q.t].open) && ITEM[q.t].door !== 'glass' && q.r % 2 === p.r % 2 && (p.r % 2 ? q.x === p.x && q.z === p.z - s * 2 : q.z === p.z && q.x === p.x + s * 2)); k.at(p.x, y, p.z, p.r % 2 ? Math.PI / 2 : 0); wallMesh(k, i, c, d, `${next(1) ? 'e' : ''}${next(-1) ? 'w' : ''}`); k.at(0, 0, 0);
          if (d.length) { const m = doorLeaf(d[0], this.mats), h = new THREE.Group(); h.position.set(p.x, y, p.z); h.rotation.y = p.r % 2 ? Math.PI / 2 : 0; m.position.x = -0.43; h.add(m); g.add(h); doors.push({ m, x: p.x, z: p.z, y, a: 0 }); }
          if (!['rail', 'glass', 'half'].includes(i.open) && i.door !== 'glass') for (const s of [-1, 1]) { const e = p.r % 2 ? [p.x, p.z + s] : [p.x + s, p.z], key = e.join(); const q = ends.get(key) || { e, mat: i.mat, c, y, r: new Set() }; q.r.add(p.r % 2); ends.set(key, q); }
        } else if (i.kind === 'roof') { kr.at(p.x, y, p.z); roofMesh(kr, p); } else if (i.kind === 'stairs') { k.at(p.x, y, p.z, ry); stairMesh(k, p); k.at(0, 0, 0); } else if (i.tree !== undefined) plants.push({ x: p.x, y, z: p.z, s: 0.95, k: i.tree }); else if (i.model) this.furn.get(p.t).then((s) => { if (this.v !== v) return; const m = s.clone(); m.position.set(p.x, y, p.z); m.rotation.y = ry; props.add(m); }).catch((e) => console.warn('furniture', p.t, e.message)); else { kp.at(p.x, y, p.z, ry); GEN[p.t](kp, c); }
        if (i.light) lights.push({ x: p.x, y: y + (i.hang ? 0.15 : i.size[2] * 0.85), z: p.z, c: i.light, l });
      }
      for (const q of ends.values()) if (q.r.size > 1) k.at(0, 0, 0).box(q.mat, q.e[0], q.y, q.e[1], T, LH, T, q.c, 'b');
      kp.at(0, 0, 0); kr.at(0, 0, 0); const nc = { noCast: ['pane', 'glow', 'water'] }; yield; for (const [q, to, o] of [[k, g, nc], [kp, props, nc], [kr, roof, {}]]) for (const m of q.pieces(this.mats, o)) { to.add(m); yield; } if (plants.length) g.add(this.trees.plant(plants)); g.add(props); levels.push({ l, g, props, roof });
    }
    if (this.v !== v) return; for (const o of levels) { this.root.add(o.g, o.roof); if (old.length === 0) yield bytesOf(o.g) + bytesOf(o.roof); } this.levels = levels; this.lights = lights; this.doors = doors;
    for (const o of old) for (const q of [o.g, o.roof]) { q.removeFromParent(); q.traverse((m) => { if (m.isInstancedMesh) m.dispose(); else if (m.isMesh && !m.userData.shared) m.geometry.dispose(); }); }
    this.show(this.cut, true);
  }
  // ceilings, roofs and hanging lamps, as boxes in the measures of the plot. The camera stays below and beside them
  get lids() { if (this.lidsOf !== this.pieces) { this.lidsOf = this.pieces; this._lids = this.pieces.flatMap((p) => { const i = ITEM[p.t], y = pieceY(this.pieces, p); if (i.kind === 'roof' || (i.kind === 'floor' && p.l > 0)) { const b = box(p); return [{ x0: b[0], z0: b[1], x1: b[2], z1: b[3], y0: y - 0.42, y1: y + 0.6 }]; } const w = i.hang && i.size[0] / 2 + 0.12; return w ? [{ x0: p.x - w, x1: p.x + w, z0: p.z - w, z1: p.z + w, y0: y - 0.15, y1: y + i.size[2] }] : []; }); } return this._lids; }
  // hide everything above level `cut`, and its roof
  show(cut, force) { if (cut === this.cut && !force) return; this.cut = cut; for (const o of this.levels) { o.g.visible = o.l <= cut; o.roof.visible = o.l < cut; } }
  power(on) { if (this.off === !on && this.offV === this.v) return; this.off = !on; this.offV = this.v; darken(this.root, this.mats, !on); }
  board() { if (this.base) return; this.sign?.removeFromParent(); this.sign = null; this.lotSign(); const t = this.meta?.owner ? `#${this.meta.owner}  ${this.meta.name || this.meta.ownerName}` : null; if (!t) return; const s = signTexture(t, { fg: '#2b2e33', bg: '#f4efe4' }); const h = 0.34, w = h * s.ratio, g = new THREE.Group(), k = new Kit(); k.box('wall_walnut', 0, 0.78, -0.03, w + 0.1, h + 0.1, 0.05, '#ffffff'); for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) k.box('wall_walnut', x, 0, -0.03, 0.06, 0.8, 0.05, '#ffffff'); g.add(k.build(this.mats)); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: s.t, roughness: 0.7 })); m.position.set(0, 0.83 + h / 2, 0.002); g.add(m); g.position.set(2.2 + w / 2, 0, PLOT.d / 2 + 0.25); this.sign = g; this.root.add(g); }
  // a post at the gate of a plot that is up for auction, with the price
  lotSign() {
    this.post?.removeFromParent(); this.post = null; const l = this.meta?.lot; if (!l) return; const n = (l.bid || l.start).toLocaleString('en-IN'), g = new THREE.Group(), k = new Kit(); for (const x of [-0.72, 0.72]) k.box('timber_planks', x, 0, 0, 0.09, 2.05, 0.09, '#f2efe6'); k.box('gloss', 0, 1.05, 0, 1.7, 0.94, 0.06, '#c8381f'); g.add(k.build(this.mats));
    for (const [text, y, h, fg] of [['FOR AUCTION', 1.72, 0.27, '#ffffff'], [`${l.bid ? 'Bid' : 'From'} ${n}`, 1.36, 0.32, '#ffd35a']]) for (const s of [1, -1]) { const t = signTexture(text, { fg, bg: '#c8381f' }), m = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(1.56, h * t.ratio), h), new THREE.MeshStandardMaterial({ map: t.t, roughness: 0.6 })); m.position.set(0, y, s * 0.033); if (s < 0) m.rotation.y = Math.PI; g.add(m); }
    g.position.set(-2.4, 0, PLOT.d / 2 + 0.4); this.post = g; this.root.add(g);
  }
  // doors swing open for anyone standing near, unless the home is locked; far homes drop their furniture
  update(dt, lx, ly, lz, near) { for (const o of this.levels) o.props.visible = near; if (!near) return; for (const d of this.doors) { const open = !this.meta?.locked && Math.hypot(lx - d.x, lz - d.z) < 1.9 && Math.abs(ly - d.y) < 1.5; d.a = THREE.MathUtils.damp(d.a, open ? 1.75 : 0, 7, dt); d.m.rotation.y = d.a; } }
  dispose() { this.v = (this.v || 0) + 1; this.jobs?.stop(`home ${this.idx}`); this.root.removeFromParent(); this.root.traverse((m) => { if (m.isInstancedMesh) m.dispose(); else if (m.isMesh && !m.userData.shared) m.geometry.dispose(); }); }
}
