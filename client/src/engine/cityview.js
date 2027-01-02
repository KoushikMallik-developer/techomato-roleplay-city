// The city around the player: squares of 96 metres that come and go as you move. Each one is built in small steps, so the picture never stops for it.
// Where everything stands is in shared/; this file only puts it on the screen.
import * as THREE from 'three';
import { P, LAND, PLOT, BOUNDS, CELLS, LOOSE, SITES, ROADS, toWorld, roadNear, landY, blockPlan, layer, plotInfo, DRIVE, roadside, shopKind, houseKind, onOpened } from '../../../shared/city.js';
import { near, hasHouse, toSea, readySlowly } from '../../../shared/world.js';
import { carpark, LANE } from '../../../shared/lots.js';
import { wild } from '../../../shared/roadside.js';
import { CAR_COLORS } from '../../../shared/catalog.js';
import { Kit } from './kit.js';
import { drawBuilding } from './buildings.js';
import { ARMY as BASE, sweep } from './army.js';
import { GANG } from './gangs.js';
import { PRISON } from './prison.js';
import { BORDER, fences } from './border.js';
import { AIRPORT } from './airport.js'; import { HARBOUR } from './harbour.js'; import { SHOW } from './showroom.js'; import { BANK } from './bank.js'; import { YARDS } from './yards.js'; import { MALLPARTS } from './mall.js'; import { COLLEGE } from './college.js'; import { ROOFPARTS } from './roofs.js';
import { onFence } from '../../../shared/border.js';
import { draw, LAWN } from './usa.js';
import { STREET, footShade } from './street.js';
import { Herd } from './herd.js';
import { Leaves } from './leaves.js';
import { stockProps, parkCars } from './props.js';
import * as greens from './greens.js';
import { stockAir, Birds, Gusts, Motes } from './air.js';
import { Jobs, bytesOf } from './jobs.js';
import { furniture, Signals } from './roadside.js';
import { Far } from './far.js';
import { decals } from './decals.js';
import { skins } from './murals.js';
import { gateways } from './gates.js';
import { paths, Marks } from './parks.js';
import { parkIn, parkSlowly } from '../../../shared/parks.js';
import { shoreIn, shoreSlowly } from '../../../shared/shore.js';
import { shore } from './shore.js';
import { gates } from '../../../shared/gates.js';
import { festoons, ribbon, welcome, porch, cinema, cinemas, Halos } from './evening.js';
import { yardOf } from '../../../shared/dressing.js';
import { ground, streets } from './land.js';
import { water, sea, waterMaterial } from './water.js';
import { edges } from './track.js';
import { signTexture } from './materials.js';
import { Fades } from './fade.js';

// materials of small things: see near()
const SMALL = new Set(['decal', 'plates', 'poster', 'grate', 'fabric_cloth', 'rope']);
const LAMP_H = 6.2, ARMY = { ...BASE, ...GANG, ...PRISON, ...BORDER, ...AIRPORT, ...HARBOUR, ...SHOW, ...BANK, ...YARDS, ...MALLPARTS, ...COLLEGE, ...ROOFPARTS };
// how high above the block the flat things lie
const FLAT = { bays: 0.064, arrow: 0.066, hatch: 0.068, courtlines: 0.064, grate: 0.004, gravel: 0.06, lawn: 0.03, bed: 0.05 };
export function bench(k, x, y, z, r) { k.at(x, y, z, (r * Math.PI) / 2); for (const s of [-0.75, 0.75]) { k.box('metal', s, 0, 0, 0.06, 0.45, 0.45, '#2d3238', 'b'); k.box('metal', s, 0.45, -0.22, 0.06, 0.45, 0.05, '#2d3238'); } for (let i = 0; i < 4; i++) k.box('timber_grey_oak', 0, 0.45, -0.17 + i * 0.12, 1.9, 0.04, 0.1, '#e0b98c'); for (let i = 0; i < 3; i++) k.box('timber_grey_oak', 0, 0.56 + i * 0.13, -0.25, 1.9, 0.1, 0.035, '#e0b98c'); k.at(0, 0, 0); }
// the street furniture of a public place. Everything here is in the place's own metres, like its ground plan
function* props(k, plan, view, g) {
  let n = 0; for (const p of plan.props) {
    if (LOOSE.has(p.t)) continue; if (n++ % 6 === 5 || ARMY[p.t]) yield;
    const y = LAND + (ROOFPARTS[p.t] ? p.y : 0); k.at(p.x, y, p.z, (p.r * Math.PI) / 2);
    if (STREET[p.t]) { k.at(p.x, y + FLAT[p.t] || y + 0.05, p.z, (p.r * Math.PI) / 2); STREET[p.t](k, p, view, g); } else if (p.t === 'parked') { if (view.cars) { const c = view.cars.still(p.v, CAR_COLORS[p.c]); c.position.set(p.x, y + 0.045, p.z); c.rotation.y = (p.r * Math.PI) / 2; g.add(c); } } else if (p.t === 'bench') bench(k, p.x, y, p.z, p.r); else if (ARMY[p.t]) ARMY[p.t](k, p, view, g); else if (PROPS[p.t]) { k.at(p.x, y + 0.03, p.z, (p.r * Math.PI) / 2); PROPS[p.t](k); }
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
function stopSign(g, p) { const h = p.t === 'shelter' ? 0.34 : 0.26, { t, ratio } = signTexture(p.sign, { fg: '#ffffff', bg: '#1b6a7a' }), a = p.h, m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.15 }), top = p.t === 'shelter' ? [0, 2.7, 0.79] : [0, 2.68, 0]; for (const s of [0, 1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(h * ratio, h), m), o = s ? -0.03 : 0.03; q.position.set(p.x + Math.sin(a) * (top[2] + o), p.y + top[1], p.z + Math.cos(a) * (top[2] + o)); q.rotation.y = a + s * Math.PI; g.add(q); } }
// the word above a cash machine, on the front and both sides. All machines share one picture
let CASH = null; function cashSign(g, p) { if (!CASH) { const { t, ratio } = signTexture('CASH', { fg: '#0f4a3c', bg: '#dff5ea' }); CASH = { ratio, m: new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35 }) }; } for (const [x, z, r] of [[0, 0.635, 0], [0.668, 0.12, Math.PI / 2], [-0.668, 0.12, -Math.PI / 2]]) { const h = 0.18, q = new THREE.Mesh(new THREE.PlaneGeometry(h * CASH.ratio, h), CASH.m), c = Math.cos(p.h), s = Math.sin(p.h); q.position.set(p.x + x * c + z * s, p.y + 0.03 + 2.27, p.z - x * s + z * c); q.rotation.y = p.h + r; g.add(q); } }
const PROPS = {
  shelter(k) { const c = '#2d3238'; for (const x of [-1.65, 1.65]) for (const z of [-0.5, 0.45]) k.box('metal', x, 0, z, 0.07, 2.45, 0.07, c); k.soft('gloss', 0, 2.45, 0.05, 3.7, 0.1, 1.45, 0.03, '#1b6a7a'); k.quad('pane', [-1.6, 0.2, -0.5], [1.6, 0.2, -0.5], [1.6, 2.3, -0.5], [-1.6, 2.3, -0.5]); k.quad('pane', [-1.65, 0.2, -0.5], [-1.65, 0.2, 0.45], [-1.65, 2.3, 0.45], [-1.65, 2.3, -0.5]); for (let i = 0; i < 3; i++) k.box('timber_grey_oak', 0, 0.45, -0.36 + i * 0.12, 2.6, 0.04, 0.1, '#e0b98c'); for (const x of [-1.1, 1.1]) k.box('metal', x, 0, -0.24, 0.05, 0.45, 0.3, c); k.box('gloss', 1.5, 0.7, -0.44, 0.5, 1.1, 0.04, '#f3f1ec'); k.box('paint', 1.5, 1.5, -0.415, 0.42, 0.2, 0.01, '#1b6a7a'); for (let i = 0; i < 6; i++) k.box('paint', 1.5, 0.82 + i * 0.1, -0.415, 0.4, 0.03, 0.01, '#8d9297'); },
  cashpoint(k) { const g = '#1b5a4b'; k.box('wall_concrete', 0, -0.12, 0, 1.25, 0.16, 0.9, '#b9bdc0', 'b'); k.soft('gloss', 0, 0.04, -0.06, 1.1, 2.16, 0.66, 0.05, g); k.soft('gloss', 0, 2.1, 0.12, 1.3, 0.34, 1, 0.05, g); k.box('glow', 0, 2.09, 0.3, 1, 0.02, 0.4, '#fff3dc'); k.box('gloss', 0, 0.72, 0.265, 0.84, 1.18, 0.03, '#e9edef'); k.quad('screen', [-0.27, 1.3, 0.287], [0.27, 1.3, 0.287], [0.27, 1.7, 0.287], [-0.27, 1.7, 0.287], '#c8f0ff'); k.box('metal', -0.08, 0.98, 0.3, 0.42, 0.03, 0.16, '#c9ced2'); for (let i = 0; i < 12; i++) k.box('metal', -0.2 + (i % 3) * 0.07, 1.012, 0.26 + Math.floor(i / 3) * 0.032, 0.05, 0.008, 0.024, '#5a6167'); k.box('paint', 0.28, 1.12, 0.282, 0.16, 0.022, 0.006, '#111111'); k.box('paint', 0, 0.84, 0.282, 0.36, 0.035, 0.006, '#111111'); k.box('lampOn', 0, 2.17, 0.622, 1.1, 0.2, 0.012, '#dff5ea'); for (const s of [-1, 1]) k.box('lampOn', s * 0.655, 2.17, 0.12, 0.01, 0.2, 0.8, '#dff5ea'); },
  stoppole(k) { k.cyl('metal', 0, 0, 0, 0.12, 0.1, 0.06, '#2d3238', 14); k.cyl('metal', 0, 0, 0, 0.035, 0.035, 2.9, '#2d3238', 10); k.geo('gloss', new THREE.CylinderGeometry(0.24, 0.24, 0.04, 26).rotateX(1.5708), '#1b6a7a', M4(0, 3.05, 0)); k.geo('gloss', new THREE.CylinderGeometry(0.17, 0.17, 0.05, 26).rotateX(1.5708), '#f3f1ec', M4(0, 3.05, 0)); k.box('gloss', 0, 1.25, 0.045, 0.36, 0.56, 0.02, '#f3f1ec'); k.box('paint', 0, 1.69, 0.057, 0.34, 0.09, 0.005, '#1b6a7a'); for (let i = 0; i < 8; i++) for (const [x, w] of [[-0.12, 0.07], [0.05, 0.2 - (i % 3) * 0.04]]) k.box('paint', x, 1.29 + i * 0.045, 0.057, w, 0.016, 0.005, '#4b5257'); },
  hoop(k) { k.cyl('metal', 0, 0, -1.2, 0.09, 0.08, 3.6, '#33383e', 10); k.box('metal', 0, 3.4, -0.75, 0.08, 0.08, 0.9, '#33383e'); k.box('gloss', 0, 2.95, -0.3, 1.5, 0.95, 0.05, '#f3f1ec'); k.box('line', 0, 3.1, -0.27, 0.5, 0.36, 0.005, '#c8381f'); k.geo('metal', new THREE.TorusGeometry(0.23, 0.02, 7, 24).rotateX(1.5708), '#d9621e', M4(0, 3.05, 0)); for (let i = 0; i < 10; i++) { const a = i * 0.628; k.geo('paint', new THREE.CylinderGeometry(0.004, 0.004, 0.42, 4), '#ffffff', M4(Math.cos(a) * 0.19, 2.83, Math.sin(a) * 0.19)); } },
  goal(k) { for (const s of [-3.1, 3.1]) { k.cyl('gloss', s, 0, 0, 0.06, 0.06, 2.2, '#f7f7f4', 10); k.box('gloss', s, 0.02, -0.75, 0.05, 0.05, 1.5, '#d9dcdc'); k.geo('gloss', new THREE.CylinderGeometry(0.03, 0.03, 2.65, 6), '#d9dcdc', new THREE.Matrix4().makeRotationX(0.6).setPosition(s, 1.1, -0.76)); } k.geo('gloss', new THREE.CylinderGeometry(0.06, 0.06, 6.26, 10).rotateZ(1.5708), '#f7f7f4', M4(0, 2.2, 0)); for (let i = 0; i <= 20; i++) k.geo('paint', new THREE.CylinderGeometry(0.006, 0.006, 2.65, 4), '#e9ecec', new THREE.Matrix4().makeRotationX(0.6).setPosition(-3.1 + i * 0.31, 1.1, -0.76)); for (let i = 0; i < 8; i++) k.geo('paint', new THREE.CylinderGeometry(0.006, 0.006, 6.2, 4).rotateZ(1.5708), '#e9ecec', M4(0, 0.1 + i * 0.3, -1.45 + i * 0.205)); },
  pitch(k) { k.quad('grass', [-20, 0.012, 13], [20, 0.012, 13], [20, 0.012, -13], [-20, 0.012, -13], '#d9ecc0'); for (let i = 0; i < 5; i++) k.quad('grass', [-16 + i * 8 - 2, 0.016, 13], [-16 + i * 8 + 2, 0.016, 13], [-16 + i * 8 + 2, 0.016, -13], [-16 + i * 8 - 2, 0.016, -13], '#b9d59a'); const L = (x, z, w, d) => k.box('line', x, 0.02, z, w, 0.004, d, '#ffffff', 'bnsew'); for (const s of [-1, 1]) { L(0, s * 12, 37, 0.1); L(s * 18.5, 0, 0.1, 24); L(s * 15.5, 0, 0.1, 11); L(s * 17, 5.5, 3, 0.1); L(s * 17, -5.5, 3, 0.1); } L(0, 0, 0.1, 24); ring(k, 3.6, 0.1, 0.03, '#ffffff'); for (let q = 0; q < 4; q++) { const w = 29 + q * 2.1, d = 18.6 + q * 2.1; const pts = []; for (let i = 0; i < 80; i++) { const a = (i / 80) * 6.2832, c = Math.cos(a), s = Math.sin(a); pts.push([Math.sign(c) * Math.abs(c) ** 0.55 * w, Math.sign(s) * Math.abs(s) ** 0.55 * d]); } for (let i = 0; i < 80; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % 80], l = Math.hypot(x1 - x0, z1 - z0); k.geo('line', new THREE.PlaneGeometry(l, 0.08).rotateX(-Math.PI / 2), '#ffffff', new THREE.Matrix4().makeRotationY(-Math.atan2(z1 - z0, x1 - x0)).setPosition((x0 + x1) / 2, 0.014, (z0 + z1) / 2)); } } },
  stand(k) { for (let i = 0; i < 4; i++) { k.box('wall_concrete', 0, 0, 2.25 - i * 1.5, 14, 0.45 * (i + 1), 1.5, '#c9c7c1', 'b'); for (let q = 0; q < 14; q++) k.soft('gloss', -6.5 + q, 0.45 * (i + 1), 2 - i * 1.5, 0.5, 0.36, 0.45, 0.05, (q + i) % 5 ? '#3a7a3f' : '#f3f1ec', 0, 1); } },
  watertower(k) { for (const s of [-1, 1]) for (const q of [-1, 1]) { k.geo('metal', new THREE.CylinderGeometry(0.2, 0.26, 14.2, 10), GREY, new THREE.Matrix4().makeRotationZ(s * 0.06).multiply(new THREE.Matrix4().makeRotationX(-q * 0.06)).setPosition(s * 2.6, 7, q * 2.6)); } for (const y of [4, 9]) for (const s of [-1, 1]) { k.box('metal', 0, y, s * 2.65, 5.3, 0.12, 0.12, GREY); k.box('metal', s * 2.65, y, 0, 0.12, 0.12, 5.3, GREY); } k.cyl('gloss', 0, 14, 0, 4.6, 4.6, 5, '#dfe9ee', 36); k.cyl('gloss', 0, 13, 0, 1.4, 4.6, 1, '#dfe9ee', 36); k.cyl('gloss', 0, 19, 0, 4.8, 0.3, 1.8, '#2f6f8f', 36); k.cyl('gloss', 0, 15.6, 0, 4.63, 4.63, 1.2, '#2f6f8f', 36); k.cyl('metal', 0, 0, 0, 0.35, 0.35, 13.4, GREY, 14); },
  tank(k) { k.cyl('wall_concrete', 0, 0, 0, 5, 5, 4.6, '#d5d8d8', 40); k.cyl('water', 0, 4.35, 0, 4.7, 4.7, 0.02, '#ffffff', 40); k.geo('metal', new THREE.TorusGeometry(5, 0.05, 6, 44).rotateX(1.5708), GREY, M4(0, 5.6, 0)); for (let i = 0; i < 18; i++) { const a = i * 0.349; k.cyl('metal', Math.cos(a) * 5, 4.6, Math.sin(a) * 5, 0.03, 0.03, 1, GREY, 6); } k.geo('metal', new THREE.CylinderGeometry(0.3, 0.3, 6, 14).rotateZ(1.5708), '#2f6f8f', M4(7, 0.5, 0)); },
  transformer(k) { k.box('wall_concrete', 0, 0, 0, 3, 0.3, 2.6, '#c9c9c6'); k.soft('gloss', 0, 0.3, 0, 1.9, 1.7, 1.3, 0.04, '#8a9a98'); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) k.box('metal', s * 1.1, 0.5, -0.5 + i * 0.2, 0.3, 1.3, 0.06, '#7d8b89'); for (let i = 0; i < 3; i++) for (let q = 0; q < 5; q++) k.cyl('ceramic', -0.55 + i * 0.55, 2 + q * 0.14, 0, 0.13, 0.09, 0.12, '#8a5a3a', 12); },
  pylon(k) { for (const s of [-1, 1]) for (const q of [-1, 1]) k.geo('metal', new THREE.CylinderGeometry(0.06, 0.09, 20, 6), GREY, new THREE.Matrix4().makeRotationZ(s * 0.05).multiply(new THREE.Matrix4().makeRotationX(-q * 0.05)).setPosition(s * 0.62, 10, q * 0.62)); for (let i = 0; i < 9; i++) { const y = 1 + i * 2.1, w = 2.1 - i * 0.2; for (const s of [-1, 1]) { k.box('metal', 0, y, (s * w) / 2, w, 0.06, 0.06, GREY); k.box('metal', (s * w) / 2, y, 0, 0.06, 0.06, w, GREY); } } for (const y of [14, 17]) { k.box('metal', 0, y, 0, 7, 0.14, 0.14, GREY); for (const x of [-3.3, -1.8, 1.8, 3.3]) k.cyl('ceramic', x, y - 0.7, 0, 0.08, 0.08, 0.7, '#8a5a3a', 8); } },
};
const NOCAST = ['asphalt', 'road', 'paving', 'pave_bond', 'pave_slab', 'pave_sett', 'line', 'glow', 'glass', 'glassLit', 'win', 'pane', 'shade', 'water', 'letters', 'plates', 'bright', 'decal', 'mural', 'poster', 'bulbs', 'shop', 'grass', 'pool'];
// the edge of a lot, down to the ground around it
function pad(k, p, top = null, tone = null) { k.turn(p); k.at(p.x, LAND, p.z); const a = p.w / 2, b = p.d / 2; if (top) k.quad(top, [-a, 0, b], [a, 0, b], [a, 0, -b], [-a, 0, -b], tone || (top === 'grass' ? LAWN : '#ffffff')); k.box('wall_stone', 0, -2.4, 0, p.w, 2.4, p.d, '#ddd6c8', 'tb'); k.turn(null); }
// a piece of land larger than a square is laid in slabs, each by the square it lies in
const SLAB = 10, BIG = (p) => p.w > P || p.d > P;
function slabs(k, p, i, j, mat, tone) { const nx = Math.ceil(p.w / SLAB), nz = Math.ceil(p.d / SLAB), c = Math.cos(p.h), s = Math.sin(p.h); k.turn(p); k.at(p.x, LAND - 0.05, p.z); for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) { const x0 = -p.w / 2 + a * SLAB, z0 = -p.d / 2 + b * SLAB, x1 = Math.min(p.w / 2, x0 + SLAB), z1 = Math.min(p.d / 2, z0 + SLAB), u = (x0 + x1) / 2, v = (z0 + z1) / 2, X = p.x + u * c + v * s, Z = p.z - u * s + v * c; if (Math.round(X / P) !== i || Math.round(Z / P) !== j) continue; k.quad(mat, [x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0], tone); const W = (q, r) => k.quad('wall_concrete', [q[0], -3, q[1]], [r[0], -3, r[1]], [r[0], 0, r[1]], [q[0], 0, q[1]], '#b9b3a6'); if (b === 0) W([x1, z0], [x0, z0]); if (b === nz - 1) W([x0, z1], [x1, z1]); if (a === 0) W([x0, z0], [x0, z1]); if (a === nx - 1) W([x1, z1], [x1, z0]); } k.turn(null); }
// the way from a lot over the pavement to the street, as wide as x0..x1, lying on the ground
function apron(k, p, x0, x1, mat, tone) { const r = ROADS[p.road], [mx, mz] = toWorld(p, (x0 + x1) / 2, p.d / 2), o = roadNear(mx, mz, 60, (q) => q === r); if (!o) return; const far = Math.max(0.5, Math.min(14, o.d - r.half - 0.1)), n = Math.ceil(far / 1.2), row = []; for (let i = 0; i <= n; i++) row.push([x0, (x0 + x1) / 2, x1].map((x) => { const wide = 1 + (i / n) * 0.18, [X, Z] = toWorld(p, x * wide, p.d / 2 + (far * i) / n - 0.02); return [X, landY(X, Z, p.y + 1.5) + (i ? 0.02 : 0), Z]; })); row[0].forEach((v) => { v[1] = Math.max(v[1], p.y + LAND + 0.012); }); k.at(0, 0, 0); for (let i = 0; i < n; i++) for (const a of [0, 1]) k.quad(mat, row[i + 1][a], row[i + 1][a + 1], row[i][a + 1], row[i][a], tone); }
// buildings of the city stand right behind the pavement: the ground between the two is paved, not grass
const PAVED = new Set(['main', 'loft', 'setback', 'glass', 'office', 'apartments', 'brownstone', 'deco', 'garage', 'strip', 'petrol', 'diner', 'motel', 'parking', 'warehouse']);
const over = (c, ...q) => [...q, c, q.map((v) => [v[0], -v[2]])]; // tiles run on over steep and narrow pieces
function forecourt(k, p, kind) { if (!PAVED.has(kind)) return; const r = ROADS[p.road], n = Math.ceil(p.w / 5), row = []; for (let i = 0; i <= n; i++) { const u = -p.w / 2 + (p.w * i) / n, [x, z] = toWorld(p, u, p.d / 2), o = roadNear(x, z, 40, (q) => q === r); if (!o) return; const gap = Math.max(0, Math.min(9, o.d - r.half - r.walk + 0.5)), at = (w) => { const [X, Z] = toWorld(p, u, w); return [X, landY(X, Z, p.y + 1.5) + 0.03, Z]; }, a = at(p.d / 2 - 0.02); a[1] = Math.max(a[1], p.y + LAND + 0.004); row.push([a, at(p.d / 2 + gap * 0.5), at(p.d / 2 + gap), gap]); } k.at(0, 0, 0); for (let i = 0; i < n; i++) if (row[i][3] > 0.03 || row[i + 1][3] > 0.03) for (const m of [0, 1]) k.quad(row[i][3] + row[i + 1][3] < 3.6 ? 'slab' : ['brownstone', 'apartments', 'deco'].includes(kind) ? 'pave_slab' : 'paving', ...over(row[i][3] + row[i + 1][3] < 3.6 ? '#8d8a84' : '#f2efe8', row[i][m + 1], row[i + 1][m + 1], row[i + 1][m], row[i][m])); }
// low walls and a gate around a plot, so a citizen sees where their land ends
function fence(k, p) {
  k.turn(p); k.at(p.x, LAND, p.z); const w = PLOT.w / 2, d = PLOT.d / 2, c = '#ded9cf', wall = (x, z, a, b) => { k.box('wall_concrete', x, -0.4, z, a, 0.82, b, c, 'b'); k.box('wall_stone', x, 0.42, z, a + 0.08, 0.06, b + 0.08, '#efeae0', 'b'); };
  wall(-(w + 1.5) / 2, d, w - 1.5, 0.2); { const a = DRIVE.u - 1.9, b = DRIVE.u + 1.9; wall((1.5 + a) / 2, d, a - 1.5, 0.2); wall((b + w) / 2, d, w - b, 0.2); for (const x of [a, b]) { k.box('wall_stone', x, 0, d, 0.34, 0.95, 0.34, '#efeae0', 'b'); k.box('wall_stone', x, 0.95, d, 0.44, 0.08, 0.44, '#d8d2c6'); } } wall(-w, 0, 0.18, d * 2 + 0.2); wall(w, 0, 0.18, d * 2 + 0.2);
  for (const s of [-1, 1]) { k.box('wall_stone', s * 1.5, 0, d, 0.34, 0.95, 0.34, '#efeae0', 'b'); k.box('wall_stone', s * 1.5, 0.95, d, 0.44, 0.08, 0.44, '#d8d2c6'); }
  k.box('pave_bond', 0, 0, d - 0.6, 2.6, 0.014, 1.4, '#ffffff', 'b'); k.turn(null); driveway(k, p);
}
// the way in for a car at a home: two strips of paving with grass between inside the plot, and a slope over the pavement
function driveway(k, p) {
  const at = way(p); k.at(0, 0, 0); for (let v = -6.4; v < -0.01; v += 1.6) for (const s of [-1, 1]) strip(k, at, s < 0 ? DRIVE.u - 1.7 : DRIVE.u + 0.55, s < 0 ? DRIVE.u - 0.55 : DRIVE.u + 1.7, v, v + 1.6, 'slab', '#8f8c85'); ramp(k, p, { u: DRIVE.u, w: 3.5 }, '#8f8c85');
}
const way = (p, own) => (u, v, up = 0.025) => { const [x, z] = toWorld(p, u, p.d / 2 + v); const y = landY(x, z, p.y + 2) + up; return own ? [u, y - p.y, p.d / 2 + v] : [x, y, z]; }, strip = (k, at, a, b, v0, v1, m, c) => k.quad(m, ...over(c, at(a, v1), at(b, v1), at(b, v0), at(a, v0)));
// from the front of a lot down or up to the kerb, in pieces that follow the ground, with sides where it stands above it
function ramp(k, p, d, tone, m = 'slab', own = false) {
  const at = way(p, own), n = Math.max(2, Math.ceil(d.w / 2.4)), side = []; for (let i = 0; i < n; i++) {
    const a = d.u - d.w / 2 + (d.w * i) / n, b = a + d.w / n, [x, z] = toWorld(p, (a + b) / 2, p.d / 2), e = roadNear(x, z, 40); if (!e) continue; const end = Math.min(14, e.d - e.r.half - 0.08); if (end < 0.4) continue; const q = Math.ceil(end / 0.9); for (let j = 0; j < q; j++) strip(k, at, a, b, (end * j) / q, (end * (j + 1)) / q, m, tone); if (!i) side.push([a, -1, end]); if (i === n - 1) side.push([b, 1, end]);
  }
  const lo = (w) => [w[0], w[1] - 0.8, w[2]]; for (const [u, s, end] of side) for (let j = 0, q = Math.ceil(end / 0.9); j < q; j++) { const f = at(u - s * 0.02, (end * j) / q), g = at(u - s * 0.02, (end * (j + 1)) / q); k.quad(m, ...(s > 0 ? [lo(g), lo(f), f, g] : [lo(f), lo(g), g, f]), '#7d7a74'); }
}
// where a street lies higher than the yard, the yard rises towards it
function risen(k, p, d, m, tone) { const at = way(p, true), n = Math.max(2, Math.ceil(d.w / 2.4)); let up = false; for (let i = 0; i <= n && !up; i++) up = at(d.u - d.w / 2 + 0.1 + ((d.w - 0.2) * i) / n, -0.05)[1] > LAND + 0.1; if (!up) return; for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const a = d.u - d.w / 2 + 0.06 + ((d.w - 0.12) * i) / n; strip(k, at, a, a + (d.w - 0.12) / n, -DRIVE.in + 1.25 * j, -DRIVE.in + 1.25 * (j + 1), m, tone); } }
const TONE = { apron: ['slab', '#83827d'], court: ['slab', '#33628f'], track: ['slab', '#9a3d25'], play: ['slab', '#7f9a5a'], tactile: ['slab', '#d9a520'], road: ['road', '#c2c3c8'], pave_slab: ['pave_slab', '#cfcbc4'], pave_bond: ['pave_bond', '#e6e2da'] };
const LAWNS = new Set(['garden', 'airport', 'army']);
let FLAG = null; // the flag of India on public buildings: three stripes, and the wheel with 24 spokes in the middle
function flagTexture() {
  if (FLAG) return FLAG; const c = document.createElement('canvas'), W = 384, H = 256; c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#ff9933'; x.fillRect(0, 0, W, H / 3); x.fillStyle = '#ffffff'; x.fillRect(0, H / 3, W, H / 3); x.fillStyle = '#138808'; x.fillRect(0, (H * 2) / 3, W, H / 3);
  const r = H / 3 / 2 - 5; x.strokeStyle = x.fillStyle = '#000080'; x.lineWidth = 4; x.beginPath(); x.arc(W / 2, H / 2, r, 0, 7); x.stroke(); x.lineWidth = 1.6; for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12; x.beginPath(); x.moveTo(W / 2, H / 2); x.lineTo(W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r); x.stroke(); } x.beginPath(); x.arc(W / 2, H / 2, 6, 0, 7); x.fill();
  FLAG = new THREE.CanvasTexture(c); FLAG.colorSpace = THREE.SRGBColorSpace; FLAG.anisotropy = 4; return FLAG;
}

export class CityView {
  constructor({ scene, mats, cars = null, radius = 2, reach = radius * P, lite = false, base = null, loadFar = null }) {
    this.lite = lite; // fewer flowers, bikes and lights on strings, for phones and slow computers
    Object.assign(this, { scene, mats, cars, radius, reach, blocks: new Map(), fades: new Fades(), soft: false, jobs: new Jobs(), at: { x: 0, z: 0 }, clock: { value: 0 } }); this.out = new Set(); this.shops = []; this.root = new THREE.Group(); this.root.name = 'city'; scene.add(this.root); this.herd = new Herd({ root: this.root, reach: lite ? 0.8 : radius > 2 ? 1.2 : 1 }); this.trees = new Leaves(mats, this.clock, lite); this.trees.stock(this.herd); stockProps(this.herd, mats, this.clock, lite); stockAir(this.herd, mats, this.clock, lite); this.birds = new Birds(this.root, this.clock, lite); this.halos = new Halos(this.root, mats, lite, this.clock); this.motes = lite ? null : new Motes(this.root, this.clock); this.gusts = lite ? null : new Gusts(this.root, this.clock); gates(); cinemas(); this.marks = new Marks(this.root, mats, lite); this.jobs.add('marks', this.marks.build(NOCAST), () => 300); this.turf = new greens.Turf(this.herd, lite, (idx) => this.built?.has(idx)); if (cars?.garage) parkCars(this.herd, cars.garage, lite); this.broken = new Set(); this.signals = new Signals(this.root);
    this.sea = waterMaterial(this.clock, lite); this.far = base === null ? null : new Far({ base, scene, small: lite, load: loadFar });
    const offFence = onFence((i, j) => { if (this.blocks.has(`${i},${j}`)) this.again(`${i},${j}`); });
    const offPlots = onOpened((a, b) => { const again = new Set(); for (let n = a; n < b; n++) { const p = plotInfo(n); if (p && this.blocks.has(`${p.i},${p.j}`)) again.add(`${p.i},${p.j}`); } for (const k of again) this.again(k); }); this.off = () => { offPlots(); offFence(); };
  }
  // keeps the squares near (x, z). New ones become jobs, the nearest first; run them with jobs.run(). go: [x, z], where the player will be soon.
  // max: build up to this many squares at once, right now (while loading)
  update(x, z, max = 0, go = null) {
    this.at.x = x; this.at.z = z; const spots = go ? [[x, z], go] : [[x, z]], aim = go ? { x: (x + go[0]) / 2, z: (z + go[1]) / 2 } : this.at, want = new Map(), n = Math.ceil(this.reach / P + 0.5), edge = (a, b) => Math.max(0, Math.abs(a - b * P) - P / 2); this.aim = aim;
    for (const [px, pz] of spots) { const ci = Math.round(px / P), cj = Math.round(pz / P); for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) if (((i * P > BOUNDS.x0 - P && i * P < BOUNDS.x1 + P && j * P > BOUNDS.z0 - P && j * P < BOUNDS.z1 + P) || (j === CELLS.j && i === ci)) && Math.hypot(edge(px, i), edge(pz, j)) < this.reach) want.set(`${i},${j}`, [i, j]); }
    for (const [k, [i, j]] of want) if (!this.blocks.has(k) && !this.jobs.has(k)) this.jobs.add(k, this.making(i, j), () => Math.hypot(i * P - this.aim.x, j * P - this.aim.z)); this.wants = want.size;
    // a square stays a good bit longer than it takes to come, so that nothing comes and goes when somebody turns round
    const far = (i, j) => spots.every(([a, b]) => Math.hypot(edge(a, i), edge(b, j)) > this.reach + 70);
    for (const [k, b] of this.blocks) if (far(b.i, b.j)) { this.remove(k); break; } // one a frame
    for (const j of [...this.jobs.list]) if (/^-?\d+,-?\d+$/.test(j.key) && !want.has(j.key)) { const [i, q] = j.key.split(',').map(Number); if (far(i, q)) this.jobs.stop(j.key); }
    if (max) for (const k of [...want.keys()].filter((q) => !this.blocks.has(q)).map((q) => [q, want.get(q)]).sort((a, b) => Math.hypot(a[1][0] * P - x, a[1][1] * P - z) - Math.hypot(b[1][0] * P - x, b[1][1] * P - z)).slice(0, max)) this.jobs.finish(k[0]);
       return [...want.keys()].every((k) => this.blocks.has(k));
  }
  // the same square once more, because something in it changed. The old one stays until the new one is ready
  again(k) { const [i, j] = k.split(',').map(Number); this.jobs.add(k, this.making(i, j), () => Math.hypot(i * P - this.at.x, j * P - this.at.z)); }
  // one square, in small steps: shapes first, then mesh by mesh into the scene
  *making(i, j) {
    const cell = j === CELLS.j; if (!cell) yield* readySlowly(i, j); if (!cell) { yield* parkSlowly(i, j); yield* shoreSlowly(i, j); } const plan = blockPlan(i, j), { mats, lite } = this, g = new THREE.Group(), k = Object.assign(new Kit(), { lite, later: [] }), parts = [], late = [], flags = [], jets = [], beams = [], here = near(i, j); let done = false, side = null; const put = {}; yield;
    try {
      if (!cell) {
        parts.push(yield* ground(mats, i, j, lite)); yield; for (const [name, make] of [['water', water], ['sea', sea]]) { const w = make(i, j, lite); if (w) { const m = new THREE.Mesh(w, this.sea); m.name = name; m.renderOrder = 1; parts.push(m); } yield; }
        yield* streets(k, i, j, lite); yield; { const m = yield* edges(mats, k, i, j, lite); if (m) parts.push(m); } yield; yield* paths(k, parkIn(i, j), lite); yield; yield* shore(k, shoreIn(i, j), lite); yield; side = roadside(i, j); yield* furniture(k, side); yield; yield* decals(k, i, j, side, lite); yield; skins(k, plan); yield* ribbon(k, i, j, lite); festoons(k, side, here.shops); gateways(k, i, j); welcome(k, i, j); yield; fences(k, i, j, g, lite); yield;
        greens.merge(put, plan.dress || {}); greens.beds(put, plan.props, lite); greens.beds(put, side.things, lite); for (const t of side.trees) greens.tree(put, t); yield; for (const t of wild(i, j)) greens.tree(put, t); yield;
        for (const p of [...here.shops, ...here.houses]) if (p.carpark) for (const t of carpark(p).trees) { const [x, z] = toWorld(p, t.x, t.z); greens.tree(put, { ...t, x, z, y: p.y + LAND }, 'maple'); }
        for (const p of here.shops) { pad(k, p); draw(k, p, shopKind(p)); while (k.later.length) { yield; k.turn(p); k.at(p.x, LAND, p.z); k.later.shift()(); k.turn(null); k.at(0, 0, 0); } forecourt(k, p, shopKind(p)); cinema(k, p); if (p.carpark) apron(k, p, -LANE, LANE, 'asphalt', '#8d8e92'); yield; }
        for (const p of [...here.houses, ...here.plots]) { if (!hasHouse(p)) { pad(k, p, 'grass'); fence(k, p); continue; } pad(k, p); draw(k, p, houseKind(p)); forecourt(k, p, houseKind(p)); { const Y = yardOf(p, houseKind(p)); if (Y) porch(k, p, Y); } if (p.carpark) apron(k, p, -LANE, LANE, 'asphalt', '#8d8e92'); yield; }
        for (const p of this.wide ||= Object.values(SITES).filter(BIG)) if (Math.abs(p.x - i * P) < p.w + p.d && Math.abs(p.z - j * P) < p.w + p.d) slabs(k, p, i, j, 'grass', LAWN); yield;
        
        for (const p of plan.props) if (!p.site) { k.at(p.x, p.y + 0.03, p.z, p.h); PROPS[p.t]?.(k); if (p.sign) stopSign(g, p); if (p.t === 'cashpoint') cashSign(g, p); } k.at(0, 0, 0);
        for (const q of plan.grounds) { const s = yield* this.place(q); for (const t of s.trees) greens.tree(put, t); greens.merge(put, s.put); late.push(s.g); flags.push(...s.flags); jets.push(...s.jets); beams.push(...s.beams); }
      }
      yield; for (const m of k.pieces(mats, { noCast: NOCAST })) { parts.push(m); yield; }
      const old = this.blocks.get(`${i},${j}`); parts.sort((a, b) => b.geometry.attributes.position.count - a.geometry.attributes.position.count); if (old) g.visible = false; this.root.add(g); for (const m of parts) { g.add(m); yield bytesOf(m); } for (const m of late) { g.add(m); yield bytesOf(m); }
      const own = {}; for (const [n, l] of Object.entries(put)) own[n] = Float32Array.from(l); yield; const b = { i, j, g, plan, flags, jets, beams, lamps: side ? side.lamps : [], signals: side ? side.signals : [] }; done = true; if (old) { this.fades.stop(old.g); this.clear(old.g); g.visible = true; } this.blocks.set(`${i},${j}`, b); this.herd.put(`${i},${j}`, own); if (!cell) for (const p of here.plots) this.meadow(p); this.relight(); this.dress(b); this.near(b); if (this.soft && !old && !cell) this.fades.start(g, 1, () => this.far?.square(i, j, true)); else this.far?.square(i, j, true); this.onBlock?.(i, j, true);
    } finally { if (!done) { k.parts.clear(); this.clear(g); } } // given up halfway
  }
  // a public place: its paving, furniture and buildings, drawn in its own metres and then turned to where it stands
  *place({ id, site, plan }) {
    const g = new THREE.Group(), k = Object.assign(new Kit(), { lite: this.lite }), keep = { mats: this.mats, cars: this.cars, flags: [], beams: [], fountains: [], extraTrees: [] }, put = {}, green = LAWNS.has(id); g.position.set(site.x, site.y, site.z); g.rotation.y = site.h;
    if (!BIG(site)) pad(k, { x: 0, y: 0, z: 0, h: 0, w: site.w, d: site.d }, green ? 'grass' : 'pave_slab', green ? '#ffffff' : '#d6d1c8');
    plan.pave.forEach((p, n) => { const y = LAND + layer(p, n), [mat, tone] = TONE[p.m] || [p.m, '#ffffff']; k.quad(mat, [p.x - p.w / 2, y, p.z + p.d / 2], [p.x + p.w / 2, y, p.z + p.d / 2], [p.x + p.w / 2, y, p.z - p.d / 2], [p.x - p.w / 2, y, p.z - p.d / 2], tone); }); yield;
    for (const d of site.drives || []) { if (!/^post_/.test(id)) { const yard = plan.pave.some((b) => b.m === 'road' && Math.abs(b.x - d.u) < b.w / 2 && b.z + b.d / 2 > site.d / 2 - 1.2), t = yard ? TONE.road : [green ? 'pave_bond' : 'pave_slab', '#d6d1c8']; ramp(k, site, d, yard ? '#8f8c85' : '#cfcbc4', yard ? 'slab' : 'pave_slab', true); risen(k, site, d, ...t); } } yield;
    for (const l of plan.lamps) { k.at(l.x, LAND, l.z, (l.r * Math.PI) / 2); k.cyl('metal', 0, 0, 0, 0.11, 0.09, 0.5, '#2d3238', 8); k.cyl('metal', 0, 0.5, 0, 0.065, 0.05, LAMP_H - 0.5, '#2d3238', 8); k.box('metal', 0, LAMP_H - 0.05, 0.9, 0.07, 0.07, 1.8, '#2d3238'); k.box('metal', 0, LAMP_H - 0.03, 1.7, 0.26, 0.09, 0.7, '#2d3238'); k.box('glow', 0, LAMP_H - 0.06, 1.7, 0.2, 0.03, 0.56, '#fff3dc'); } k.at(0, 0, 0);
    yield* props(k, plan, keep, g); yield; for (const b of plan.buildings) { k.at(b.x, 0, b.z); footShade(k, b, LAND + 0.075); drawBuilding(k, b, g, this.mats); yield; } k.at(0, 0, 0);
    for (const m of k.pieces(this.mats, { noCast: NOCAST })) { g.add(m); yield; }
    const trees = plan.trees.map((t) => { const [x, z] = toWorld(site, t.x, t.z); return { ...t, x, z, y: site.y + LAND }; }); for (const t of keep.extraTrees) { const [x, z] = toWorld(site, t.x, t.z); (put.bush ||= []).push(x, site.y + t.y, z, x, 1.5, 1.1, 0xffffff, 0); } yield;
    const flags = keep.flags.map((f) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.4, 12, 1).translate(1.07, 0, 0), new THREE.MeshStandardMaterial({ map: flagTexture(), side: THREE.DoubleSide, roughness: 0.7 })); m.position.set(f.x, f.y, f.z); m.castShadow = true; g.add(m); return m; });
    const jets = keep.fountains.map((f) => { const n = 260, a = new Float32Array(n * 3), m = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(a, 3)), new THREE.PointsMaterial({ color: 0xe8f6fa, size: 0.09, transparent: true, opacity: 0.75, depthWrite: false })); m.position.set(f.x, f.y, f.z); m.frustumCulled = false; g.add(m); return m; });
    return { g, trees, put, flags, jets, beams: keep.beams };
  }
  add(i, j) { for (const _ of this.making(i, j)); }
  // small things on walls and roads that nobody can make out from afar are left out there
  near(b) { const d = Math.hypot(Math.max(0, Math.abs(this.at.x - b.i * P) - P / 2), Math.max(0, Math.abs(this.at.z - b.j * P) - P / 2)), on = d < (this.lite ? 90 : 150); if (b.close === on) return; b.close = on; b.g.traverse((m) => { if (m.isMesh && SMALL.has(m.name)) m.visible = on; }); }
  // the traffic lights of all squares are one drawing
  relight() { this.signals.set([...this.blocks.values()].flatMap((b) => b.signals)); this.halos.set([...this.blocks.values()].flatMap((b) => (this.out.has(`${b.i},${b.j}`) ? [] : b.lamps))); }
  // plots somebody has built on lose their wild grass
  setBuilt(idx, on) { this.built ||= new Set(); if (this.built.has(idx) === on) return; this.built[on ? 'add' : 'delete'](idx); this.turf.clear(); const p = plotInfo(idx); if (this.blocks.has(`${p.i},${p.j}`)) this.meadow(p); }
  // land that is for sale: high grass and wild flowers, until somebody builds
  meadow(p) { const k = `plot ${p.idx}`; if (hasHouse(p) || this.built?.has(p.idx) || !this.blocks.has(blockKey(p))) this.herd.drop(k); else this.herd.put(k, greens.meadow(p, this.lite)); }
  // shop names on the fronts, and blocks without power in the dark
  setShops(list) { this.shops = list; for (const b of this.blocks.values()) this.dress(b); }
  setOut(list) { this.out = new Set(list); this.herd.setDark(this.out); this.relight(); for (const b of this.blocks.values()) this.dress(b); }
  dress(b) {
    darken(b.g, this.mats, this.out.has(`${b.i},${b.j}`)); if (!b.plan.grounds.some((q) => q.type === 'market')) return;
    b.g.traverse((m) => { const u = m.userData, s = u.shop !== undefined && this.shops.find((q) => q.id === u.shop), text = s && s.name ? s.name.toUpperCase() : u.own; if (u.shop === undefined || u.shows === text) return; u.shows = text; const { t, ratio } = signTexture(text, u.look); m.material.map = m.material.emissiveMap = t; m.material.needsUpdate = true; m.scale.set(ratio / u.ratio, 1, 1); });
  }
  clear(g) { g.removeFromParent(); g.traverse((o) => { if (o.isMesh && !o.userData.shared) o.geometry.dispose(); }); }
  remove(k) { const b = this.blocks.get(k); this.fades.stop(b.g); if (this.soft && b.j !== CELLS.j) this.fades.start(b.g, -1, () => this.clear(b.g)); else this.clear(b.g); this.blocks.delete(k); this.herd.drop(k); for (const p of near(b.i, b.j).plots) this.herd.drop(`plot ${p.idx}`); this.far?.square(b.i, b.j, false); this.relight(); this.onBlock?.(b.i, b.j, false); }
  // once a frame, when the camera stands where it will be drawn from
  look(cam, dt = 0.016) { const p = cam.position; this.turf.update(p.x, p.z, dt); this.herd.update(cam); this.halos.look(cam, this.tall || 720); this.motes?.look(cam, this.tall || 720, dt, this.mats.night || 0); this.gusts?.look(p, dt, this.mats.night || 0); this.birds.update(p.x, landY(p.x, p.z), p.z, toSea(p.x, p.z), this.mats.night || 0); }
  animate(t, cam = null) {
    this.clock.value = t % 3600; this.fades.update(); for (const b of this.blocks.values()) this.near(b); const run = this.mats.m.get('bulbs'); if (run) run.map.offset.x = Math.floor(t * 7) / -4 % 1; this.marks.look(this.at.x, this.at.z, t, this.mats.night || 0); if (cam) this.look(cam); this.signals.show(t, this.broken);
    for (const b of this.blocks.values()) {
      if (b.beams.length) sweep(b.beams, t, this.mats.night);
      for (const f of b.flags) { const p = f.geometry.attributes.position, s = f.geometry.parameters?.width > 4 ? 0.3 : 1; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x * 2.4 * s - t * (s < 1 ? 2.6 : 5)) * 0.1 * x); } p.needsUpdate = true; }
      for (const j of b.jets) { const p = j.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const u = (t * 0.75 + i * 0.7548777) % 1, a = i * 2.399, r = u * (1 + (i % 5) * 0.32); p.setXYZ(i, Math.cos(a) * r, 2.6 * u - 5.2 * u * u + (i % 3) * 0.1, Math.sin(a) * r); } p.needsUpdate = true; }
    }
  }
  // the lamps nearest to a point, for the handful of real lights at night
  nearLamps(x, z, n) { const l = []; for (const b of this.blocks.values()) if (!this.out.has(`${b.i},${b.j}`) && Math.abs(b.i * P - x) < P * 1.2 && Math.abs(b.j * P - z) < P * 1.2) l.push(...b.lamps); return l.sort((a, b) => (a.x - x) ** 2 + (a.z - z) ** 2 - (b.x - x) ** 2 - (b.z - z) ** 2).slice(0, n).map((q) => { const o = q.big ? 2.5 : 0.6; return { x: q.x + Math.cos(q.h) * o, y: q.y + (q.big ? 8.3 : 4), z: q.z - Math.sin(q.h) * o }; }); }
}
const blockKey = (p) => `${Math.round(p.x / P)},${Math.round(p.z / P)}`;
const GLOW = ['ceil', 'lining', 'glow', 'glassLit', 'win', 'shop', 'bright', 'lampOn', 'screen', 'poster', 'bulbs'];
// swaps everything that shines for a dead copy of itself, and back
export function darken(g, mats, on) { g.traverse((m) => { if (!m.isMesh || !GLOW.includes(m.name)) return; m.material = on ? mats.dead(m.name) : mats.get(m.name); }); }
