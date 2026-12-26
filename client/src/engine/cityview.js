// The ground, roads, buildings, trees, lamps and traffic lights, one block at a time around the player.
import * as THREE from 'three';
import { P, ROAD_HALF, WALK, INNER, LAND, LANE, SIDE, PLOT, blockPlan, plotsOfBlock, plotInfo, nodePos, signal, hash2, CELLS, LOOSE } from '../../../shared/city.js';
import { CAR_COLORS } from '../../../shared/catalog.js';
import { Kit } from './kit.js';
import { drawBuilding } from './buildings.js';
import { STREET, footShade, wildPlots } from './street.js';
import { Trees } from './nature.js';
import { Jobs, bytesOf } from './jobs.js';
import { edgePlan, setEdge } from '../../../shared/edge.js';
import { drawEdge, Outlands } from './edge.js';
import { signTexture } from './materials.js';

const E = INNER + WALK, H = P / 2, STOP = ROAD_HALF + 2.2;
const LAMP_H = 6.2;

// paint on the road along the local +z side of a block: each block draws its own half of the four roads around it
export function paintRoad(k, x, z, turn, type) {
  const W = '#e9e8e2', Y = 0.012, L = (x0, z0, x1, z1) => k.quad('line', [x0, Y, z1], [x1, Y, z1], [x1, Y, z0], [x0, Y, z0], W);
  k.at(x, 0, z, turn);
  for (let a = -H + STOP + 7; a < H - STOP - 7; a += 6) L(a, H - 0.07, a + 3, H);
  L(-H + STOP + 0.4, H - 0.09, -H + STOP + 5, H); L(H - STOP - 5, H - 0.09, H - STOP - 0.4, H);
  L(-H + STOP + 0.5, E + 0.25, H - STOP - 0.5, E + 0.35);
  // zebra crossings at both ends, stop line on the side where cars arrive
  for (let q = E + 0.35; q < H - 0.1; q += 1) { L(-H + ROAD_HALF + 0.2, q, -H + ROAD_HALF + 2.0, q + 0.5); L(H - ROAD_HALF - 2.0, q, H - ROAD_HALF - 0.2, q + 0.5); }
  const e = SIDE > 0 ? -1 : 1; L(Math.min(e * (H - STOP - 0.2), e * (H - STOP - 0.65)), E + 0.35, Math.max(e * (H - STOP - 0.2), e * (H - STOP - 0.65)), H - 0.1);
  if (type !== 'homes') { const c = H - LANE; for (const a of [-14, 16]) { L(e < 0 ? a : a, c - 0.07, a + 2.2, c + 0.07); const t = e < 0 ? a - 0.1 : a + 2.3, d = e < 0 ? -1 : 1; k.quad('line', ...(d > 0 ? [[t, Y, c + 0.35], [t + 0.9, Y, c], [t + 0.9, Y, c], [t, Y, c - 0.35]] : [[t, Y, c - 0.35], [t - 0.9, Y, c], [t - 0.9, Y, c], [t, Y, c + 0.35]]), W); } }
  k.at(0, 0, 0);
}
function ground(k, plan) {
  const { x, z, type } = plan; k.at(x, 0, z);
  k.quad('road', [-H, 0, H], [H, 0, H], [H, 0, -H], [-H, 0, -H], '#a9aab0');
  // pavement ring and the land inside
  const R = (mat, x0, z0, x1, z1, y, c) => k.quad(mat, [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], c);
  const green = ['homes', 'park', 'garden'].includes(type);
  const tone = type === 'homes' ? '#e2ded6' : '#d6d1c8'; R('pave_bond', -E, -E, E, -INNER, LAND, tone); R('pave_bond', -E, INNER, E, E, LAND, tone); R('pave_bond', -E, -INNER, -INNER, INNER, LAND, tone); R('pave_bond', INNER, -INNER, E, INNER, LAND, tone); for (const s of [-1, 1]) { R('pave_sett', -INNER, s > 0 ? INNER - 0.24 : -INNER, INNER, s > 0 ? INNER : -INNER + 0.24, LAND + 0.05, '#ffffff'); R('pave_sett', s > 0 ? INNER - 0.24 : -INNER, -INNER, s > 0 ? INNER : -INNER + 0.24, INNER, LAND + 0.05, '#ffffff'); }
  if (green) R('grass', -INNER, -INNER, INNER, INNER, LAND, type === 'homes' ? '#f2f5e6' : '#ffffff');
  const kerb = '#c4c2bc'; for (const [a, b, c, d] of [[-E, E, E, E], [E, E, E, -E], [E, -E, -E, -E], [-E, -E, -E, E]]) k.quad('wall_concrete', [a, 0, b], [c, 0, d], [c, LAND, d], [a, LAND, b], kerb);
  for (const s of [-1, 1]) { R('wall_concrete', -E, s > 0 ? E - 0.22 : -E, E, s > 0 ? E : -E + 0.22, LAND + 0.004, kerb); R('wall_concrete', s > 0 ? E - 0.22 : -E, -E, s > 0 ? E : -E + 0.22, E, LAND + 0.004, kerb); }
  k.at(0, 0, 0); plan.pave.forEach((p, i) => { const y = LAND + 0.006 + i * 0.004; const [mat, tone] = p.m === 'court' ? ['slab', '#33628f'] : p.m === 'track' ? ['slab', '#9a3d25'] : p.m === 'play' ? ['slab', '#7f9a5a'] : p.m === 'tactile' ? ['slab', '#d9a520'] : [p.m, p.m === 'road' ? '#c2c3c8' : p.m === 'pave_slab' ? '#cfcbc4' : p.m === 'pave_bond' ? '#e6e2da' : '#ffffff']; k.quad(mat, [p.x - p.w / 2, y, p.z + p.d / 2], [p.x + p.w / 2, y, p.z + p.d / 2], [p.x + p.w / 2, y, p.z - p.d / 2], [p.x - p.w / 2, y, p.z - p.d / 2], tone); }); k.at(x, 0, z);
  for (const t of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) paintRoad(k, x, z, t, type);
  k.at(0, 0, 0);
}
function lamps(k, plan) {
  for (const l of plan.lamps) { k.at(l.x, LAND, l.z, (l.r * Math.PI) / 2); k.cyl('metal', 0, 0, 0, 0.11, 0.09, 0.5, '#2d3238', 8); k.cyl('metal', 0, 0.5, 0, 0.065, 0.05, LAMP_H - 0.5, '#2d3238', 8); k.box('metal', 0, LAMP_H - 0.05, 0.9, 0.07, 0.07, 1.8, '#2d3238'); k.box('metal', 0, LAMP_H - 0.03, 1.7, 0.26, 0.09, 0.7, '#2d3238'); k.box('glow', 0, LAMP_H - 0.06, 1.7, 0.2, 0.03, 0.56, '#fff3dc'); }
  k.at(0, 0, 0);
}
// how high above the block the flat things lie
const FLAT = { bays: 0.09, arrow: 0.09, hatch: 0.092, courtlines: 0.09, grate: 0.004, gravel: 0.086, lawn: 0.03, bed: 0.05 };
export function bench(k, x, y, z, r) { k.at(x, y, z, (r * Math.PI) / 2); for (const s of [-0.75, 0.75]) { k.box('metal', s, 0, 0, 0.06, 0.45, 0.45, '#2d3238', 'b'); k.box('metal', s, 0.45, -0.22, 0.06, 0.45, 0.05, '#2d3238'); } for (let i = 0; i < 4; i++) k.box('timber_grey_oak', 0, 0.45, -0.17 + i * 0.12, 1.9, 0.04, 0.1, '#e0b98c'); for (let i = 0; i < 3; i++) k.box('timber_grey_oak', 0, 0.56 + i * 0.13, -0.25, 1.9, 0.1, 0.035, '#e0b98c'); k.at(0, 0, 0); }
function* props(k, plan, view, g) {
  let n = 0; for (const p of plan.props) {
    if (LOOSE.has(p.t)) continue; if (n++ % 6 === 5) yield;
    const y = LAND; k.at(p.x, y, p.z, (p.r * Math.PI) / 2);
    if (STREET[p.t]) { k.at(p.x, y + FLAT[p.t] || y + 0.05, p.z, (p.r * Math.PI) / 2); STREET[p.t](k, p, view, g); } else if (p.t === 'parked') { if (view.cars) { const c = view.cars.still(p.v, CAR_COLORS[p.c]); c.position.set(p.x, y + 0.05, p.z); c.rotation.y = (p.r * Math.PI) / 2; g.add(c); } } else if (p.t === 'bench') bench(k, p.x, y, p.z, p.r); else if (PROPS[p.t]) { k.at(p.x, y + 0.03, p.z, (p.r * Math.PI) / 2); PROPS[p.t](k); if (p.sign) stopSign(g, p, y); }
    else if (p.t === 'planter') { k.soft('wall_stone', 0, 0, 0, 1.7, 0.6, 1.7, 0.06, '#e8e2d4'); k.box('grass', 0, 0.55, 0, 1.5, 0.06, 1.5, '#ffffff', 'b'); view.extraTrees.push({ x: p.x, y: y + 0.4, z: p.z, s: 0.42, k: 1 }); } else if (p.t === 'flag') { k.cyl('metal', 0, 0, 0, 0.09, 0.05, 9, '#d5d8da', 10); k.geo('metal', new THREE.SphereGeometry(0.12, 10, 8), '#d9b45a', new THREE.Matrix4().makeTranslation(0, 9.05, 0)); view.flags.push({ x: p.x, y: y + 7.9, z: p.z }); } else if (p.t === 'cone') { k.box('paint', 0, 0, 0, 0.36, 0.04, 0.36, '#c2510f'); k.cyl('paint', 0, 0.04, 0, 0.13, 0.03, 0.6, '#e0661a', 12); k.cyl('paint', 0, 0.26, 0, 0.1, 0.075, 0.14, '#f3f1ec', 12); } else if (p.t === 'barrier') { for (const s of [-0.9, 0.9]) k.box('metal', s, 0, 0, 0.06, 1, 0.4, '#8f959a'); for (let i = 0; i < 6; i++) k.box('paint', -0.85 + i * 0.34, 0.62, 0, 0.34, 0.28, 0.05, i % 2 ? '#f3f1ec' : '#c2301b'); } else if (p.t === 'pipes') { for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) k.geo('wall_concrete', new THREE.CylinderGeometry(0.55, 0.55, 5, 16, 1, true).rotateX(Math.PI / 2), '#c9c5bc', new THREE.Matrix4().makeTranslation(i * 1.12 + r * 0.56 - 1.7, 0.55 + r * 0.97, 0)); } else if (p.t === 'fountain') {
      const ring = (r, h, y0, c, w = 0.35) => k.geo('wall_stone', new THREE.LatheGeometry([[r - w, 0], [r, 0], [r, h], [r - w, h], [r - w, 0]].map(([a, b]) => new THREE.Vector2(a, b + y0)), 40).toNonIndexed(), c);
      ring(4.6, 0.65, 0, '#e8e2d4'); k.cyl('wall_stone', 0, 0, 0, 0.7, 0.45, 2, '#e8e2d4', 20); ring(1.9, 0.3, 1.7, '#f0ebdf', 0.25); k.cyl('wall_stone', 0, 1.62, 0, 0.5, 1.85, 0.1, '#e8e2d4', 24); k.cyl('wall_stone', 0, 2, 0, 0.28, 0.2, 1.1, '#e8e2d4', 14); k.cyl('wall_stone', 0, 3.05, 0, 0.2, 0.75, 0.14, '#f0ebdf', 18);
      const w = view.mats.get('water'); for (const [r, h] of [[4.3, 0.5], [1.7, 1.93]]) { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 36).rotateX(-Math.PI / 2), w); m.position.set(p.x, y + h, p.z); m.receiveShadow = true; g.add(m); } view.fountains.push({ x: p.x, y: y + 3.2, z: p.z });
    } else if (p.t === 'showcar' && view.cars) { const c = view.cars.still(p.v, CAR_COLORS[p.c]); c.position.set(p.x, y, p.z); c.rotation.y = 0.35; g.add(c); }
  }
  k.at(0, 0, 0);
}
const M4 = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z), GREY = '#9aa1a6';
const ring = (k, r, w, y, c, sx = 1, sz = 1) => k.geo('line', new THREE.RingGeometry(r - w, r, 44).rotateX(-Math.PI / 2).scale(sx, 1, sz), c, M4(0, y, 0));
// the name of a bus stop, readable from both sides
function stopSign(g, p, y) { const h = p.t === 'shelter' ? 0.22 : 0.2, { t, ratio } = signTexture(p.sign, { fg: '#ffffff', bg: '#1b6a7a' }), a = (p.r * Math.PI) / 2, m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.15 }), top = p.t === 'shelter' ? [0, 2.62, 0.66] : [0, 2.72, 0]; for (const s of [0, 1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(h * ratio, h), m), o = s ? -0.03 : 0.03; q.position.set(p.x + Math.sin(a) * (top[2] + o), y + top[1], p.z + Math.cos(a) * (top[2] + o)); q.rotation.y = a + s * Math.PI; g.add(q); } }
const PROPS = {
  shelter(k) { const c = '#2d3238'; for (const x of [-1.65, 1.65]) for (const z of [-0.5, 0.45]) k.box('metal', x, 0, z, 0.07, 2.45, 0.07, c); k.soft('gloss', 0, 2.45, 0.05, 3.7, 0.1, 1.45, 0.03, '#1b6a7a'); k.quad('pane', [-1.6, 0.2, -0.5], [1.6, 0.2, -0.5], [1.6, 2.3, -0.5], [-1.6, 2.3, -0.5]); k.quad('pane', [-1.65, 0.2, -0.5], [-1.65, 0.2, 0.45], [-1.65, 2.3, 0.45], [-1.65, 2.3, -0.5]); for (let i = 0; i < 3; i++) k.box('timber_grey_oak', 0, 0.45, -0.36 + i * 0.12, 2.6, 0.04, 0.1, '#e0b98c'); for (const x of [-1.1, 1.1]) k.box('metal', x, 0, -0.24, 0.05, 0.45, 0.3, c); k.box('gloss', 1.5, 0.7, -0.44, 0.5, 1.1, 0.04, '#f3f1ec'); k.box('paint', 1.5, 1.5, -0.415, 0.42, 0.2, 0.01, '#1b6a7a'); for (let i = 0; i < 6; i++) k.box('paint', 1.5, 0.82 + i * 0.1, -0.415, 0.4, 0.03, 0.01, '#8d9297'); },
  stoppole(k) { k.cyl('metal', 0, 0, 0, 0.12, 0.1, 0.06, '#2d3238', 14); k.cyl('metal', 0, 0, 0, 0.035, 0.035, 2.9, '#2d3238', 10); k.geo('gloss', new THREE.CylinderGeometry(0.24, 0.24, 0.04, 26).rotateX(1.5708), '#1b6a7a', M4(0, 3.05, 0)); k.geo('gloss', new THREE.CylinderGeometry(0.17, 0.17, 0.05, 26).rotateX(1.5708), '#f3f1ec', M4(0, 3.05, 0)); k.box('gloss', 0, 1.25, 0.045, 0.32, 0.5, 0.02, '#f3f1ec'); },
  hoop(k) { k.cyl('metal', 0, 0, -1.2, 0.09, 0.08, 3.6, '#33383e', 10); k.box('metal', 0, 3.4, -0.75, 0.08, 0.08, 0.9, '#33383e'); k.box('gloss', 0, 2.95, -0.3, 1.5, 0.95, 0.05, '#f3f1ec'); k.box('line', 0, 3.1, -0.27, 0.5, 0.36, 0.005, '#c8381f'); k.geo('metal', new THREE.TorusGeometry(0.23, 0.02, 7, 24).rotateX(1.5708), '#d9621e', M4(0, 3.05, 0)); for (let i = 0; i < 10; i++) { const a = i * 0.628; k.geo('paint', new THREE.CylinderGeometry(0.004, 0.004, 0.42, 4), '#ffffff', M4(Math.cos(a) * 0.19, 2.83, Math.sin(a) * 0.19)); } },
  goal(k) { for (const s of [-3.1, 3.1]) { k.cyl('gloss', s, 0, 0, 0.06, 0.06, 2.2, '#f7f7f4', 10); k.box('gloss', s, 0.02, -0.75, 0.05, 0.05, 1.5, '#d9dcdc'); k.geo('gloss', new THREE.CylinderGeometry(0.03, 0.03, 2.65, 6), '#d9dcdc', new THREE.Matrix4().makeRotationX(0.6).setPosition(s, 1.1, -0.76)); } k.geo('gloss', new THREE.CylinderGeometry(0.06, 0.06, 6.26, 10).rotateZ(1.5708), '#f7f7f4', M4(0, 2.2, 0)); for (let i = 0; i <= 20; i++) k.geo('paint', new THREE.CylinderGeometry(0.006, 0.006, 2.65, 4), '#e9ecec', new THREE.Matrix4().makeRotationX(0.6).setPosition(-3.1 + i * 0.31, 1.1, -0.76)); for (let i = 0; i < 8; i++) k.geo('paint', new THREE.CylinderGeometry(0.006, 0.006, 6.2, 4).rotateZ(1.5708), '#e9ecec', M4(0, 0.1 + i * 0.3, -1.45 + i * 0.205)); },
  pitch(k) { k.quad('grass', [-20, 0.012, 13], [20, 0.012, 13], [20, 0.012, -13], [-20, 0.012, -13], '#d9ecc0'); for (let i = 0; i < 5; i++) k.quad('grass', [-16 + i * 8 - 2, 0.016, 13], [-16 + i * 8 + 2, 0.016, 13], [-16 + i * 8 + 2, 0.016, -13], [-16 + i * 8 - 2, 0.016, -13], '#b9d59a'); const L = (x, z, w, d) => k.box('line', x, 0.02, z, w, 0.004, d, '#ffffff', 'bnsew'); for (const s of [-1, 1]) { L(0, s * 12, 37, 0.1); L(s * 18.5, 0, 0.1, 24); L(s * 15.5, 0, 0.1, 11); L(s * 17, 5.5, 3, 0.1); L(s * 17, -5.5, 3, 0.1); } L(0, 0, 0.1, 24); ring(k, 3.6, 0.1, 0.03, '#ffffff'); for (let q = 0; q < 4; q++) { const w = 29 + q * 2.1, d = 18.6 + q * 2.1; const pts = []; for (let i = 0; i < 80; i++) { const a = (i / 80) * 6.2832, c = Math.cos(a), s = Math.sin(a); pts.push([Math.sign(c) * Math.abs(c) ** 0.55 * w, Math.sign(s) * Math.abs(s) ** 0.55 * d]); } for (let i = 0; i < 80; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % 80], l = Math.hypot(x1 - x0, z1 - z0); k.geo('line', new THREE.PlaneGeometry(l, 0.08).rotateX(-Math.PI / 2), '#ffffff', new THREE.Matrix4().makeRotationY(-Math.atan2(z1 - z0, x1 - x0)).setPosition((x0 + x1) / 2, 0.014, (z0 + z1) / 2)); } } },
  stand(k) { for (let i = 0; i < 4; i++) { k.box('wall_concrete', 0, 0, 2.25 - i * 1.5, 14, 0.45 * (i + 1), 1.5, '#c9c7c1', 'b'); for (let q = 0; q < 14; q++) k.soft('gloss', -6.5 + q, 0.45 * (i + 1), 2 - i * 1.5, 0.5, 0.36, 0.45, 0.05, (q + i) % 5 ? '#3a7a3f' : '#f3f1ec', 0, 1); } },
  watertower(k) { for (const s of [-1, 1]) for (const q of [-1, 1]) { k.geo('metal', new THREE.CylinderGeometry(0.2, 0.26, 14.2, 10), GREY, new THREE.Matrix4().makeRotationZ(s * 0.06).multiply(new THREE.Matrix4().makeRotationX(-q * 0.06)).setPosition(s * 2.6, 7, q * 2.6)); } for (const y of [4, 9]) for (const s of [-1, 1]) { k.box('metal', 0, y, s * 2.65, 5.3, 0.12, 0.12, GREY); k.box('metal', s * 2.65, y, 0, 0.12, 0.12, 5.3, GREY); } k.cyl('gloss', 0, 14, 0, 4.6, 4.6, 5, '#dfe9ee', 36); k.cyl('gloss', 0, 13, 0, 1.4, 4.6, 1, '#dfe9ee', 36); k.cyl('gloss', 0, 19, 0, 4.8, 0.3, 1.8, '#2f6f8f', 36); k.cyl('gloss', 0, 15.6, 0, 4.63, 4.63, 1.2, '#2f6f8f', 36); k.cyl('metal', 0, 0, 0, 0.35, 0.35, 13.4, GREY, 14); },
  tank(k) { k.cyl('wall_concrete', 0, 0, 0, 5, 5, 4.6, '#d5d8d8', 40); k.cyl('water', 0, 4.35, 0, 4.7, 4.7, 0.02, '#ffffff', 40); k.geo('metal', new THREE.TorusGeometry(5, 0.05, 6, 44).rotateX(1.5708), GREY, M4(0, 5.6, 0)); for (let i = 0; i < 18; i++) { const a = i * 0.349; k.cyl('metal', Math.cos(a) * 5, 4.6, Math.sin(a) * 5, 0.03, 0.03, 1, GREY, 6); } k.geo('metal', new THREE.CylinderGeometry(0.3, 0.3, 6, 14).rotateZ(1.5708), '#2f6f8f', M4(7, 0.5, 0)); },
  transformer(k) { k.box('wall_concrete', 0, 0, 0, 3, 0.3, 2.6, '#c9c9c6'); k.soft('gloss', 0, 0.3, 0, 1.9, 1.7, 1.3, 0.04, '#8a9a98'); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) k.box('metal', s * 1.1, 0.5, -0.5 + i * 0.2, 0.3, 1.3, 0.06, '#7d8b89'); for (let i = 0; i < 3; i++) for (let q = 0; q < 5; q++) k.cyl('ceramic', -0.55 + i * 0.55, 2 + q * 0.14, 0, 0.13, 0.09, 0.12, '#8a5a3a', 12); },
  pylon(k) { for (const s of [-1, 1]) for (const q of [-1, 1]) k.geo('metal', new THREE.CylinderGeometry(0.06, 0.09, 20, 6), GREY, new THREE.Matrix4().makeRotationZ(s * 0.05).multiply(new THREE.Matrix4().makeRotationX(-q * 0.05)).setPosition(s * 0.62, 10, q * 0.62)); for (let i = 0; i < 9; i++) { const y = 1 + i * 2.1, w = 2.1 - i * 0.2; for (const s of [-1, 1]) { k.box('metal', 0, y, (s * w) / 2, w, 0.06, 0.06, GREY); k.box('metal', (s * w) / 2, y, 0, 0.06, 0.06, w, GREY); } } for (const y of [14, 17]) { k.box('metal', 0, y, 0, 7, 0.14, 0.14, GREY); for (const x of [-3.3, -1.8, 1.8, 3.3]) k.cyl('ceramic', x, y - 0.7, 0, 0.08, 0.08, 0.7, '#8a5a3a', 8); } },
};
// low walls and a gate around every plot, so a citizen sees where their land ends
function* fences(k, plan) {
  if (plan.type !== 'homes') return;
  for (const idx of plotsOfBlock(plan.i, plan.j)) {
    yield; const p = plotInfo(idx); k.at(p.x, LAND, p.z, p.rot === 2 ? Math.PI : 0); const w = PLOT.w / 2 + 0.12, d = PLOT.d / 2, c = '#ded9cf';
    const wall = (x, z, a, b) => { k.box('wall_concrete', x, 0, z, a, 0.42, b, c, 'b'); k.box('wall_stone', x, 0.42, z, a + 0.08, 0.06, b + 0.08, '#efeae0', 'b'); };
    wall(-(w + 1.5) / 2 - 0.0, d, w - 1.5, 0.2); wall((w + 1.5) / 2, d, w - 1.5, 0.2); wall(-w, 0, 0.18, d * 2 + 0.2); wall(w, 0, 0.18, d * 2 + 0.2);
    for (const s of [-1, 1]) { k.box('wall_stone', s * 1.5, 0, d, 0.34, 0.95, 0.34, '#efeae0', 'b'); k.box('wall_stone', s * 1.5, 0.95, d, 0.44, 0.08, 0.44, '#d8d2c6'); }
    k.box('pave_bond', 0, 0, d - 0.6, 2.6, 0.014, 1.4, '#ffffff', 'b');
  }
  k.at(0, 0, 0);
}

export class CityView {
  constructor({ scene, mats, cars = null, radius = 2, lite = false }) {
    this.lite = lite; // fewer flowers, bikes and lights on strings, for phones and slow computers
    Object.assign(this, { scene, mats, cars, radius, blocks: new Map(), rings: 3, jobs: new Jobs(), at: { x: 0, z: 0 } }); this.out = new Set(); this.shops = []; this.trees = new Trees(mats, lite); this.root = new THREE.Group(); scene.add(this.root); this.broken = new Set();
    this.signalInit();
  }
  setRings(r) {
    this.rings = r; setEdge(r); for (const [k, b] of this.blocks) if (b.plan.type === 'edge') this.remove(k); this.jobs.clear(); // the old edge becomes a street like any other
    this.land?.dispose(); this.land = new Outlands(this.mats, this.trees, r, this.lite); this.root.add(this.land.root); this.signalPlace();
  }
  // keeps the blocks near (x, z). New ones become jobs, the nearest first; run them with jobs.run(). go: [x, z], where the player will be soon.
  // max: build up to this many blocks at once, right now (while loading)
  update(x, z, max = 0, go = null) {
    this.at.x = x; this.at.z = z; const R = this.radius, want = new Map();
    for (const [px, pz] of go ? [[x, z], go] : [[x, z]]) { const ci = Math.round(px / P), cj = Math.round(pz / P); for (let i = ci - R; i <= ci + R; i++) for (let j = cj - R; j <= cj + R; j++) if (Math.max(Math.abs(i), Math.abs(j)) <= this.rings + 1 || (j === CELLS.j && i === ci)) want.set(`${i},${j}`, [i, j]); }
    for (const [k, [i, j]] of want) if (!this.blocks.has(k) && !this.jobs.has(k)) this.jobs.add(k, this.making(i, j), () => Math.hypot(i * P - this.at.x, j * P - this.at.z));
    const far = (i, j) => [[x, z], ...(go ? [go] : [])].every(([a, b]) => Math.max(Math.abs(i - Math.round(a / P)), Math.abs(j - Math.round(b / P))) > R + 1);
    for (const [k, b] of this.blocks) if (far(b.i, b.j)) { this.remove(k); break; } // one a frame
    for (const j of [...this.jobs.list]) if (/^-?\d+,-?\d+$/.test(j.key) && !want.has(j.key)) { const [i, q] = j.key.split(',').map(Number); if (far(i, q)) this.jobs.stop(j.key); }
    if (max) for (const k of [...want.keys()].filter((q) => !this.blocks.has(q)).map((q) => [q, want.get(q)]).sort((a, b) => Math.hypot(a[1][0] * P - x, a[1][1] * P - z) - Math.hypot(b[1][0] * P - x, b[1][1] * P - z)).slice(0, max)) this.jobs.finish(k[0]);
    for (const b of this.blocks.values()) { const near = Math.hypot(b.i * P - x, b.j * P - z) < (b.near ? 104 : 94); if (near !== !!b.near) { b.near = near; this.trees.detail(b.wood, near); } }
    return [...want.keys()].every((k) => this.blocks.has(k));
  }
  // one block, in small steps: shapes first, then mesh by mesh into the scene
  *making(i, j) {
    const cell = j === CELLS.j, edge = !cell && Math.max(Math.abs(i), Math.abs(j)) > this.rings, plan = edge ? edgePlan(i, j, this.rings) : blockPlan(i, j), g = new THREE.Group(), k = Object.assign(new Kit(), { lite: this.lite }), keep = { mats: this.mats, cars: this.cars, flags: [], fountains: [], extraTrees: [] }, inner = new THREE.Group(); let done = false; yield;
    try {
      if (edge) drawEdge(k, plan, this.rings, bench); else if (!cell) ground(k, plan); yield; lamps(k, plan); yield* props(k, plan, keep, inner); yield; yield* fences(k, plan); for (const b of plan.buildings) { yield; if (cell) continue; k.at(b.x, 0, b.z); footShade(k, b, LAND + 0.075); drawBuilding(k, b, inner, this.mats); }
      yield; const parts = []; for (const m of k.pieces(this.mats, { noCast: ['asphalt', 'road', 'paving', 'pave_bond', 'pave_slab', 'pave_sett', 'line', 'glow', 'glass', 'glassLit', 'win', 'pane', 'shade', 'water'] })) { parts.push(m); yield; }
      const wood = this.trees.plant([...plan.trees.map((t) => ({ ...t, y: LAND })), ...keep.extraTrees], true); yield;
      let wild = null; if (plan.type === 'homes') { wild = wildPlots(this.mats, plotsOfBlock(i, j).map((n) => plotInfo(n)), PLOT.w, PLOT.d, LAND + 0.01, this.lite); for (const n of plotsOfBlock(i, j)) if (this.built?.has(n)) wild.userData.show(n, false); yield; }
      const flags = keep.flags.map((f) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.15, 12, 1).translate(0.97, 0, 0), new THREE.MeshStandardMaterial({ color: 0xc8381f, side: THREE.DoubleSide, roughness: 0.7 })); m.position.set(f.x, f.y, f.z); m.castShadow = true; g.add(m); return m; });
      const jets = keep.fountains.map((f) => { const n = 260, a = new Float32Array(n * 3), m = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(a, 3)), new THREE.PointsMaterial({ color: 0xe8f6fa, size: 0.09, transparent: true, opacity: 0.75, depthWrite: false })); m.position.set(f.x, f.y, f.z); m.frustumCulled = false; g.add(m); return m; });
      this.root.add(g); parts.sort((a, b) => b.geometry.attributes.position.count - a.geometry.attributes.position.count); for (const m of parts) { g.add(m); yield bytesOf(m); } for (const m of [wood, ...(wild ? [wild] : []), inner]) { g.add(m); yield bytesOf(m); }
      const b = { i, j, g, wood, plan, flags, jets, wild, homes: plan.type === 'homes' ? plotsOfBlock(i, j) : [] }; done = true; this.blocks.set(`${i},${j}`, b); this.dress(b); if (!edge) this.onBlock?.(i, j, true);
    } finally { if (!done) { k.parts.clear(); this.clear(g); } } // given up halfway
  }
  add(i, j) { for (const _ of this.making(i, j)); }
  // plots somebody has built on lose their wild grass
  setBuilt(idx, on) { this.built ||= new Set(); if (this.built.has(idx) === on) return; this.built[on ? 'add' : 'delete'](idx); const p = plotInfo(idx); this.blocks.get(`${p.i},${p.j}`)?.wild?.userData.show(idx, !on); }
  // shop names on the fronts, and blocks without power in the dark
  setShops(list) { this.shops = list; for (const b of this.blocks.values()) this.dress(b); }
  setOut(list) { this.out = new Set(list); for (const b of this.blocks.values()) this.dress(b); }
  dress(b) {
    darken(b.g, this.mats, this.out.has(`${b.i},${b.j}`)); if (b.plan.type !== 'market') return;
    b.g.traverse((m) => { const u = m.userData, s = u.shop !== undefined && this.shops.find((q) => q.id === u.shop), text = s && s.name ? s.name.toUpperCase() : u.own; if (u.shop === undefined || u.shows === text) return; u.shows = text; const { t, ratio } = signTexture(text, u.look); m.material.map = m.material.emissiveMap = t; m.material.needsUpdate = true; m.scale.set(ratio / u.ratio, 1, 1); });
  }
  clear(g) { g.removeFromParent(); g.traverse((o) => { if (o.isInstancedMesh) o.dispose(); else if (o.isMesh && !o.userData.shared) o.geometry.dispose(); }); }
  remove(k) { const b = this.blocks.get(k); this.clear(b.g); this.blocks.delete(k); if (b.plan.type !== 'edge') this.onBlock?.(b.i, b.j, false); }

  /* traffic lights: posts and three lamps for each way into every junction */
  signalInit() {
    const k = new Kit(); k.cyl('metal', 0, 0, 0, 0.09, 0.07, 4.2, '#2d3238', 8); k.box('metal', 0, 3, 0.08, 0.36, 1.05, 0.22, '#14161a'); for (let i = 0; i < 3; i++) k.box('metal', 0, 3.98 - i * 0.33, 0.27, 0.24, 0.03, 0.18, '#14161a'); const g = k.build(this.mats).children[0].geometry;
    this.postGeo = g; this.bulbGeo = new THREE.CircleGeometry(0.105, 14);
  }
  signalPlace() {
    this.posts?.removeFromParent(); this.bulbs?.removeFromParent(); this.posts?.dispose(); this.bulbs?.dispose(); const R = this.rings, list = [];
    for (let a = -R - 1; a <= R; a++) for (let b = -R - 1; b <= R; b++) [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([dx, dz], d) => { if (Math.max(Math.abs(a - dx + 0.5), Math.abs(b - dz + 0.5)) > R + 0.6) return; const o = ROAD_HALF + 0.75, lx = dz * SIDE, lz = -dx * SIDE; list.push({ a, b, axis: d % 2 ? 'z' : 'x', x: nodePos(a) - dx * (o + 1.9) + lx * o, z: nodePos(b) - dz * (o + 1.9) + lz * o, h: Math.atan2(-dx, -dz) }); });
    this.heads = list; this.posts = new THREE.InstancedMesh(this.postGeo, this.mats.get('metal'), list.length); this.bulbs = new THREE.InstancedMesh(this.bulbGeo, new THREE.MeshBasicMaterial({ toneMapped: false }), list.length * 3); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    list.forEach((s, i) => { q.setFromAxisAngle(up, s.h); m.compose(new THREE.Vector3(s.x, LAND, s.z), q, one); this.posts.setMatrixAt(i, m); for (let l = 0; l < 3; l++) { m.compose(new THREE.Vector3(s.x + Math.sin(s.h) * 0.2, LAND + 3.86 - l * 0.33, s.z + Math.cos(s.h) * 0.2), q, one); this.bulbs.setMatrixAt(i * 3 + l, m); this.bulbs.setColorAt(i * 3 + l, OFF); } });
    this.posts.castShadow = true; this.posts.computeBoundingSphere(); this.bulbs.computeBoundingSphere(); this.root.add(this.posts, this.bulbs); this.lastLights = 0;
  }
  lights(t) {
    if (Math.abs(t - this.lastLights) < 0.2 || !this.heads) return; this.lastLights = t; const blink = Math.floor(t * 1.6) % 2;
    this.heads.forEach((s, i) => { const v = this.broken.has(`${s.a},${s.b}`) ? (blink ? 'y' : '-') : signal(s.a, s.b, s.axis, t); this.bulbs.setColorAt(i * 3, v === 'r' ? RED : OFF); this.bulbs.setColorAt(i * 3 + 1, v === 'y' ? AMBER : OFF); this.bulbs.setColorAt(i * 3 + 2, v === 'g' ? GREEN : OFF); }); this.bulbs.instanceColor.needsUpdate = true;
  }
  animate(t) {
    this.land?.animate(t);
    this.lights(t);
    for (const b of this.blocks.values()) {
      for (const f of b.flags) { const p = f.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x * 2.4 - t * 5) * 0.14 * x); } p.needsUpdate = true; }
      for (const j of b.jets) { const p = j.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const u = (t * 0.75 + i * 0.7548777) % 1, a = i * 2.399, r = u * (1 + (i % 5) * 0.32); p.setXYZ(i, Math.cos(a) * r, 2.6 * u - 5.2 * u * u + (i % 3) * 0.1, Math.sin(a) * r); } p.needsUpdate = true; }
    }
  }
  // the lamps nearest to a point, for the handful of real lights at night
  nearLamps(x, z, n) { const l = []; for (const b of this.blocks.values()) if (!this.out.has(`${b.i},${b.j}`) && Math.abs(b.plan.x - x) < P * 1.2 && Math.abs(b.plan.z - z) < P * 1.2) for (const q of b.plan.lamps) l.push(q); return l.sort((a, b) => (a.x - x) ** 2 + (a.z - z) ** 2 - (b.x - x) ** 2 - (b.z - z) ** 2).slice(0, n).map((q) => ({ x: q.x + Math.sin((q.r * Math.PI) / 2) * 1.7, y: LAND + LAMP_H - 0.2, z: q.z + Math.cos((q.r * Math.PI) / 2) * 1.7 })); }
}
const GLOW = ['ceil', 'lining', 'glow', 'glassLit', 'win', 'lampOn', 'screen'];
// swaps everything that shines for a dead copy of itself, and back
export function darken(g, mats, on) { g.traverse((m) => { if (!m.isMesh || !GLOW.includes(m.name)) return; m.material = on ? mats.dead(m.name) : mats.get(m.name); }); }
const OFF = new THREE.Color(0x15171a), RED = new THREE.Color(0xff2a1a), AMBER = new THREE.Color(0xffb020), GREEN = new THREE.Color(0x22e06a);
