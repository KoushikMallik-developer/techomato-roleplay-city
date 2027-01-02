// The insides of the public buildings. Built when someone comes near, taken down when everybody has left.
import * as THREE from 'three';
import { LAND, toWorld, toLocal, isOpen } from '../../../shared/city.js';
import { WALL, shopItems } from '../../../shared/rooms.js';
import { FITTINGS } from '../../../shared/fittings.js';
import { ITEM, CAR_COLORS } from '../../../shared/catalog.js';
import { Kit } from './kit.js';
import { FIT } from './fittings.js'; import { gateOf } from './bank.js';
import { GEN } from './furniture.js';
import { signTexture } from './materials.js';
import { holed } from './facade.js';
import { Jobs, whole, bytesOf } from './jobs.js';

// ceilings: tiles with light panels, coffers with a round lamp in each, timber beams, or the bare roof of a garage with ducts and tubes
const clear = (R, x, z, m) => R.walls.every(([a, b, c, d]) => x < a - m || x > c + m || z < b - m || z > d + m);
function ceiling(k, R, W, D, H) {
  const kind = R.ceil || 'tile', n = (l, s) => Math.max(1, Math.round((2 * l) / s)), each = (sx, sz, fn) => { const a = n(W, sx), c = n(D, sz); for (let i = 0; i < a; i++) for (let j = 0; j < c; j++) fn(-W + ((2 * W) / a) * (i + 0.5), -D + ((2 * D) / c) * (j + 0.5), i, j); };
  if (kind === 'tile') each(4.8, 3.6, (x, z) => { if (!clear(R, x, z, 0.8)) return; k.box('lampOn', x, H - 0.02, z, 1.18, 0.02, 1.18, '#fffdf8', 't'); for (const s of [-1, 1]) { k.box('metal', x + s * 0.6, H - 0.03, z, 0.03, 0.03, 1.22, '#dfe2e4', 't'); k.box('metal', x, H - 0.03, z + s * 0.6, 1.22, 0.03, 0.03, '#dfe2e4', 't'); } });
  else if (kind === 'coffer') { const a = n(W, 4), c = n(D, 4); for (let i = 0; i <= a; i++) k.box('lining', -W + (2 * W * i) / a, H - 0.28, 0, 0.34, 0.28, 2 * D, '#fffaf0', 't'); for (let j = 0; j <= c; j++) k.box('lining', 0, H - 0.27, -D + (2 * D * j) / c, 2 * W, 0.27, 0.34, '#fffaf0', 't'); each(4, 4, (x, z) => { k.geo('lampOn', new THREE.CylinderGeometry(0.42, 0.42, 0.05, 20), '#fff4dc', new THREE.Matrix4().makeTranslation(x, H - 0.03, z)); k.geo('metal', new THREE.TorusGeometry(0.45, 0.035, 6, 24).rotateX(1.5708), '#d9b45a', new THREE.Matrix4().makeTranslation(x, H - 0.04, z)); }); }
  else if (kind === 'rings') { // a dark ceiling with a ring of light over every car, and small spots between
    for (const [, x, z] of R.cars || []) { k.geo('lampOn', new THREE.TorusGeometry(2.3, 0.06, 6, 48).rotateX(1.5708), '#fffaf0', new THREE.Matrix4().makeTranslation(x, H - 1.1, z)); k.geo('metal', new THREE.TorusGeometry(2.3, 0.085, 6, 48).rotateX(1.5708), '#3a3e43', new THREE.Matrix4().makeTranslation(x, H - 1.03, z)); for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.283 + 0.78; k.box('metal', x + Math.cos(a) * 2.3, H - 1, z + Math.sin(a) * 2.3, 0.012, 1, 0.012, '#8b9197'); } }
    each(2.4, 2.4, (x, z, i, j) => { if ((i + j) % 2) k.geo('lampOn', new THREE.CylinderGeometry(0.07, 0.07, 0.03, 10), '#fff4dc', new THREE.Matrix4().makeTranslation(x, H - 0.015, z)); }); for (const x of [-W / 2, 0, W / 2]) k.box('metal', x, H - 0.16, 0, 0.1, 0.16, 2 * D, '#3a3e43', 't'); }
  else if (kind === 'sky') { // a long skylight over the hall, plain fields with round lamps over the shops
    k.quad('lampOn', [-4.4, H - 0.02, -D + 14], [4.4, H - 0.02, -D + 14], [4.4, H - 0.02, D - 1], [-4.4, H - 0.02, D - 1], '#e6f3fb'); for (const s of [-1, 1]) k.box('lining', s * 4.6, H - 0.5, 7 - 0.5, 0.4, 0.5, 2 * D - 15, '#ffffff', 't'); const m = n(D - 7, 2.6); for (let i = 0; i <= m; i++) { const z = -D + 14 + ((2 * D - 15) * i) / m; k.box('gloss', 0, H - 0.24, z, 9.2, 0.24, 0.14, '#ffffff', 't'); } k.box('gloss', 0, H - 0.2, 6.5, 0.14, 0.2, 2 * D - 15, '#ffffff', 't');
    each(4.6, 3.4, (x, z) => { if (Math.abs(x) < 5.6 && z > -D + 13) return; if (!clear(R, x, z, 0.7)) return; k.geo('lampOn', new THREE.CylinderGeometry(0.5, 0.5, 0.05, 22), '#fff8ea', new THREE.Matrix4().makeTranslation(x, H - 0.9, z)); k.geo('metal', new THREE.CylinderGeometry(0.12, 0.54, 0.3, 22), '#3a3e43', new THREE.Matrix4().makeTranslation(x, H - 0.72, z)); k.box('metal', x, H - 0.6, z, 0.02, 0.6, 0.02, '#3a3e43'); }); }
  else if (kind === 'beams') { const a = n(W, 2.6); for (let i = 0; i <= a; i++) k.box('timber_planks', -W + (2 * W * i) / a, H - 0.2, 0, 0.18, 0.2, 2 * D, '#a87a52', 't'); each(5.2, 4.6, (x, z) => k.box('lampOn', x, H - 0.03, z, 1.5, 0.03, 0.22, '#fff4dc', 't')); }
  else { const a = n(W, 5); for (let i = 0; i <= a; i++) { k.box('metal', -W + (2 * W * i) / a, H - 0.34, 0, 0.12, 0.34, 2 * D, '#59616a', 't'); k.box('metal', -W + (2 * W * i) / a, H - 0.36, 0, 0.26, 0.03, 2 * D, '#59616a'); } for (const z of [-D * 0.62, D * 0.5]) { k.geo('metal', new THREE.CylinderGeometry(0.2, 0.2, 2 * W - 1, 14).rotateZ(1.5708), '#aeb5ba', new THREE.Matrix4().makeTranslation(0, H - 0.6, z)); } k.geo('gloss', new THREE.CylinderGeometry(0.05, 0.05, 2 * W - 0.6, 8).rotateZ(1.5708), '#b32a20', new THREE.Matrix4().makeTranslation(0, H - 0.46, 0.4)); each(5, 5.4, (x, z) => { if (!clear(R, x, z, 0.4)) return; k.box('lampOn', x, H - 0.42, z, 2.4, 0.05, 0.16, '#fdfefe', 't'); k.box('metal', x, H - 0.37, z, 2.5, 0.05, 0.26, '#c9ced2'); }); }
}
// frames and the wall above every way through an inside wall
function doorways(k, R, H, mat, col) { const lines = new Map(); for (const [x0, z0, x1, z1] of R.walls) { const along = z0 === z1, key = along ? `z${z0}` : `x${x0}`; if (!lines.has(key)) lines.set(key, { along, at: along ? z0 : x0, seg: [] }); lines.get(key).seg.push(along ? [x0, x1] : [z0, z1]); } for (const { along, at, seg } of lines.values()) { seg.sort((a, b) => a[0] - b[0]); for (let i = 0; i + 1 < seg.length; i++) { const a = seg[i][1], c = seg[i + 1][0], w = c - a; if (w < 0.6 || w > 4.6) continue; const B = (m, u, y, l, h, t, q, s) => (along ? k.box(m, u, y, at, l, h, t, q, s) : k.box(m, at, y, u, t, h, l, q, s)); B(mat, (a + c) / 2, 2.5, w, H - 2.5, 0.16, col, 't'); B('paint', (a + c) / 2, 2.42, w + 0.2, 0.1, 0.24, '#efece4', ''); for (const e of [a, c]) B('paint', e, 0, 0.1, 2.42, 0.24, '#efece4', 'tb'); } } }
// windows in the three outside walls that have no front, wherever nothing tall stands against them
function daylights(k, R, W, D, H) {
  if (H > 4.4) return; const tall = [...R.items, ...(R.block || []).map((q) => ({ ...q, tall: q.size[2] > 1.2 }))].filter((q) => q.tall || FITTINGS[q.t]?.wall !== undefined || ITEM[q.t]?.wall !== undefined || (FITTINGS[q.t] || ITEM[q.t])?.size[2] > 1.25), save = [k.ox, k.oy, k.oz, k.c, k.s], y0 = 1.22, y1 = Math.min(H - 0.35, 2.75), w = 1.7;
  for (const [L, out, r] of [[W, D, 0], [D, W, 1], [D, W, 3]]) { const n = Math.floor((2 * L - 1) / 3.4); for (let i = 0; i < n; i++) { const u = -L + ((2 * L) / n) * (i + 0.5), [x, z] = r === 0 ? [u, -out] : r === 1 ? [-out, u] : [out, u]; if (tall.some((q) => Math.abs(q.x - x) < (r ? 1.1 : 2) && Math.abs(q.z - z) < (r ? 2 : 1.1))) continue; if (!R.walls.every(([a, b, c, d]) => x < a - 1.1 || x > c + 1.1 || z < b - 1.1 || z > d + 1.1)) continue; if ((R.feature || []).some(([fx, fz, fw, fr]) => fr === r && Math.abs(fz - z) < 0.4 && Math.abs(fx - x) < fw / 2 + 1)) continue;
    [k.ox, k.oy, k.oz, k.c, k.s] = save; k.ox += x; k.oz += z; const a = (r * Math.PI) / 2; k.c = Math.cos(a); k.s = Math.sin(a); k.quad('daylight', [-w / 2, y0, 0.03], [w / 2, y0, 0.03], [w / 2, y1, 0.03], [-w / 2, y1, 0.03], '#ffffff', [[0, 0.1], [1, 0.1], [1, 0.95], [0, 0.95]]); for (const s of [-1, 1]) k.box('gloss', s * (w / 2 + 0.03), y0, 0.05, 0.1, y1 - y0, 0.1, '#f7f6f2', 'ntb'); k.box('gloss', 0, y0, 0.05, 0.05, y1 - y0, 0.06, '#f7f6f2', 'ntb'); k.box('gloss', 0, y1, 0.05, w + 0.16, 0.1, 0.1, '#f7f6f2', 'n'); k.box('gloss', 0, y0 - 0.08, 0.1, w + 0.3, 0.08, 0.2, '#f7f6f2', 'n'); } } [k.ox, k.oy, k.oz, k.c, k.s] = save;
}
const board = (text, h, fg, bg) => { const { t, ratio } = signTexture(text, { fg, bg }); return new THREE.Mesh(new THREE.PlaneGeometry(h * ratio, h), new THREE.MeshStandardMaterial({ map: t, transparent: !bg, roughness: 0.7, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.25, polygonOffset: true, polygonOffsetFactor: -3 })); };
// a building stands on its site, which is turned: from the city to metres from the middle of the building, and from the site's metres to the city
const placeIn = (b, x, z) => { const [u, v] = b.site ? toLocal(b.site, x, z) : [x, z]; return [u - b.x, v - b.z]; }, world = (b, x, z) => (b.site ? toWorld(b.site, x, z) : [x, z]);
export class Rooms {
  constructor({ scene, mats, cars, furn, jobs = null }) { Object.assign(this, { scene, mats, cars, furn, jobs, on: new Map(), shops: {}, at: -9 }); }
  // blocks: the city blocks now drawn; who: everybody whose feet can open a door
  update(t, dt, blocks, x, z, who) {
    if (t - this.at > 0.4) {
      this.at = t; const want = new Set();
      for (const { plan } of blocks.values()) for (const b of plan.buildings) if (b.inside) { const [u, v] = placeIn(b, x, z), d = Math.hypot(Math.max(0, Math.abs(u) - b.w / 2), Math.max(0, Math.abs(v) - b.d / 2)); if (d < (this.on.has(b) ? 62 : 48)) want.add(b); }
      for (const [b, r] of this.on) if (!want.has(b) || r.kind !== this.kindOf(b)) { this.drop(r); this.on.delete(b); }
      for (const b of want) if (!this.on.has(b)) { if (this.jobs) { const key = `room ${b.site?.id || ''} ${b.x},${b.z}`; if (!this.jobs.has(key)) this.jobs.add(key, this.making(b), () => 40); } else { whole(this.making(b)); break; } }
    }
    for (const { plan } of blocks.values()) for (const b of plan.buildings) if (b.fill) b.fill.visible = !this.on.get(b)?.ready;
    for (const r of this.on.values()) { const near = who.some((p) => Math.abs(p.x - r.dx) < 3.2 && Math.abs(p.z - r.dz) < 3.6); r.open = THREE.MathUtils.damp(r.open, near ? 1 : 0, 7, dt); for (const o of r.gates || []) { const t = isOpen(o.id) ? 1 : 0; if (o.t !== t) { o.t = Math.abs(o.t - t) < 0.004 ? t : THREE.MathUtils.damp(o.t, t, 2.2, dt); o.move(o.t); } } for (const l of r.leaves) l.position.x = l.userData.x + l.userData.s * r.open * (r.b.inside.door.w / 2 - 0.12); }
  }
  kindOf(b) { return b.shop === undefined ? '' : this.shops[b.shop]?.kind || 'food'; }
  *making(b) {
    const R = b.inside, nice = (m) => (m === 'wall_plaster_white' ? 'lining' : m), k = new Kit(), g = new THREE.Group(), Y = LAND + (R.base || 0), W = b.w / 2 - WALL, D = b.d / 2 - WALL, H = R.h, d = R.door, mat = nice(R.wall[0]), col = R.wall[1], kind = this.kindOf(b), r = { b, g, kind, leaves: [], open: 0, lamps: [] }; [r.dx, r.dz] = world(b, b.x + d.x, b.z + b.d / 2); if (b.site) { g.position.set(b.site.x, b.site.y, b.site.z); g.rotation.y = b.site.h; } this.on.set(b, r); yield;
    k.at(b.x, Y, b.z); k.quad(R.floor, [-W, 0.02, D + WALL], [W, 0.02, D + WALL], [W, 0.02, -D], [-W, 0.02, -D], R.tone || '#ffffff'); { const c = new Kit().at(b.x, Y, b.z); c.quad('ceil', [-W, H, -D], [W, H, -D], [W, H, D], [-W, H, D], R.ceilTone || (R.ceil === 'raw' ? '#a9adae' : R.ceil === 'beams' ? '#efe6d6' : '#ffffff')); g.add(c.build(this.mats)); } // the ceiling keeps the sun out
    yield; ceiling(k, R, W, D, H); yield; for (const [m, tone, x, z, w, q] of R.zones || []) { k.quad(m, [x - w / 2, 0.021, z + q / 2], [x + w / 2, 0.021, z + q / 2], [x + w / 2, 0.021, z - q / 2], [x - w / 2, 0.021, z - q / 2], tone); }
    const face = (a, c, y0, y1, m = mat, cc = col) => k.quad(m, [a[0], y0, a[1]], [c[0], y0, c[1]], [c[0], y1, c[1]], [a[0], y1, a[1]], cc);
    const gaps = [...(R.shut ? [] : [[d.x - d.w / 2, d.x + d.w / 2, 0, d.h]]), ...(R.front || [])];
    const lining = (y0, y1, m, cc, o = 0) => { const w = W - o, q = D - o; face([-w, -q], [w, -q], y0, y1, m, cc); face([-w, q], [-w, -q], y0, y1, m, cc); if (R.back) { const e = R.back; holed(-q, q, y0, y1, [[e.z - e.w / 2, e.z + e.w / 2, 0, e.h]], (a, c2, p, u) => face([w, a], [w, c2], p, u, m, cc)); } else face([w, -q], [w, q], y0, y1, m, cc); if (!R.glassFront) holed(-w, w, y0, y1, gaps, (a, c2, p, u) => face([c2, q], [a, q], p, u, m, cc)); };
    const [wm, wc] = R.wains || [mat, col]; lining(0, H); lining(0, 1.06, wm, wc, 0.02); lining(0, 0.14, 'paint', '#3a3d41', 0.034); lining(1.06, 1.13, 'paint', R.trim, 0.03); lining(H - 0.1, H, 'paint', '#f4f2ec', 0.03);
    for (const [x0, z0, x1, z1] of R.walls) { const along = z0 === z1, w = along ? x1 - x0 : 0.16, q = along ? 0.16 : z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; k.box(mat, cx, 0, cz, w, H, q, col, 'tb'); k.box(wm, cx, 0, cz, w + 0.04, 1.06, q + 0.04, wc, 'b'); k.box('paint', cx, 0, cz, w + 0.06, 0.14, q + 0.06, '#3a3d41', 'b'); k.box('paint', cx, 1.06, cz, w + 0.06, 0.07, q + 0.06, R.trim, 'b'); k.box('paint', cx, H - 0.1, cz, w + 0.05, 0.1, q + 0.05, '#f4f2ec', 't'); }
    if (R.back) { const e = R.back; for (const s of [-1, 1]) k.box('metal', W + 0.14, 0, e.z + s * (e.w / 2 + 0.04), 0.36, e.h, 0.08, '#4c555b', 'b'); k.box('metal', W + 0.14, e.h, e.z, 0.36, 0.08, e.w + 0.16, '#4c555b'); }
    yield; doorways(k, R, H, mat, col); daylights(k, R, W, D, H); yield;
    for (const [x, z, w, r, m, c] of R.feature || []) { k.at(b.x + x, Y, b.z + z, (r * Math.PI) / 2); k.box(m, 0, 0.14, 0.03, w, H - 0.5, 0.06, c, 'nb'); k.box('glow', 0, H - 0.33, 0.06, w, 0.03, 0.08, '#fff0d2'); if (m !== 'paint') for (let i = 0; i <= Math.round(w / 0.9); i++) k.box('paint', -w / 2 + (w * i) / Math.round(w / 0.9), 0.14, 0.062, 0.03, H - 0.5, 0.012, '#2b2622', 'ntb'); k.at(b.x, Y, b.z); }
    for (const [x, z] of R.lamps) { const [X, Z] = world(b, b.x + x, b.z + z); r.lamps.push({ x: X, y: (b.site?.y || 0) + Y + H - 0.5, z: Z, room: true }); }
    const props = [...R.items, ...(R.shop ? shopItems(kind) : [])];
    let n = 0; for (const q of props) {
      if (n++ % 3 === 2) { yield; if (r.gone) return; } const ry = (q.r * Math.PI) / 2, y = Y + (FITTINGS[q.t]?.wall ?? ITEM[q.t]?.wall ?? 0);
      if (FIT[q.t]) { k.at(b.x + q.x, y, b.z + q.z, ry); FIT[q.t](k, '#ffffff', q.c || 0); } else if (ITEM[q.t].model) this.furn.get(q.t).then((s) => { if (r.gone) return; const m = s.clone(); m.position.set(b.x + q.x, y, b.z + q.z); m.rotation.y = ry; g.add(m); }).catch(() => {}); else { k.at(b.x + q.x, y + (q.t === 'computer' ? 0.76 : 0), b.z + q.z, ry); GEN[q.t](k, '#7f9bb0'); }
    }
    k.at(0, 0, 0); const parts = []; for (const m of k.pieces(this.mats, { cast: false })) { parts.push(m); yield; }
    for (const [text, x, y, z, turn, h] of R.signs) { const m = board(text, h, '#ffffff', R.trim); m.position.set(b.x + x, Y + y, b.z + z); m.rotation.y = (turn * Math.PI) / 2; g.add(m); }
    for (const [type, x, z, ry, c] of R.cars || []) { const m = this.cars.still(type, CAR_COLORS[c || 0]); m.position.set(b.x + x, Y + 0.02, b.z + z); m.rotation.y = ry || 0; g.add(m); }
    r.gates = (R.gates || []).map((q) => { const o = gateOf(this.mats, q); o.m.position.set(b.x + q.x, Y, b.z + q.z); o.t = isOpen(q.id) ? 1 : 0; o.move(o.t); g.add(o.m); return o; });
    r.plates = (R.plates || []).map(([x, y, z, turn, h]) => ({ x: b.x + x, y: Y + y, z: b.z + z, turn, h, m: null })); this.number(r);
    if (!R.shut) for (const s of [-1, 1]) { const q = new Kit(), w = d.w / 2; q.quad('pane', [-w / 2, 0.05, 0], [w / 2, 0.05, 0], [w / 2, d.h, 0], [-w / 2, d.h, 0]); for (const e of [-1, 1]) q.box('metal', e * (w / 2 - 0.04), 0.03, 0, 0.08, d.h - 0.04, 0.06, '#2b2e33'); for (const y of [0.03, d.h - 0.09]) q.box('metal', 0, y, 0, w, 0.08, 0.06, '#2b2e33'); q.box('metal', -s * (w / 2 - 0.14), 0.9, 0.05, 0.04, 0.5, 0.05, '#d5d8da'); const m = q.build(this.mats, { cast: false }); m.userData = { s, x: b.x + d.x + (s * w) / 2 }; m.position.set(m.userData.x, Y, b.z + b.d / 2 - 0.12 - (s > 0 ? 0.03 : 0)); g.add(m); r.leaves.push(m); }
    if (r.gone) return; this.scene.add(g); for (const m of parts) { g.add(m); yield bytesOf(m); if (r.gone) { this.drop(r); return; } } r.ready = true;
  }
  // the numbers on the doors of a room that is used for many floors, such as plates('hallway', ['701', '702'])
  plates(room, texts) { this.numbers = { ...this.numbers, [room]: texts }; for (const r of this.on.values()) if (r.b.room === room && r.plates) this.number(r); }
  number(r) { const texts = this.numbers?.[r.b.room] || []; r.plates.forEach((q, i) => { const text = String(texts[i] ?? ''); if (q.text === text) return; q.text = text; if (q.m) { q.m.removeFromParent(); q.m.geometry.dispose(); q.m = null; } if (!text) return; q.m = board(text, q.h, '#2b2e33', '#d9b45a'); q.m.position.set(q.x, q.y, q.z); q.m.rotation.y = (q.turn * Math.PI) / 2; r.g.add(q.m); }); }
  drop(r) { r.gone = true; r.g.removeFromParent(); r.g.traverse((m) => { if (m.isMesh && !m.userData.shared) m.geometry.dispose(); }); }
  lampsNear(x, z) { const out = []; for (const r of this.on.values()) { const [u, v] = placeIn(r.b, x, z); if (Math.abs(u) < r.b.w / 2 && Math.abs(v) < r.b.d / 2) out.push(...r.lamps); } return out; }
}
