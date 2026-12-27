// Every vehicle in the city. Each type is prepared once as a few merged meshes, so a street full of cars stays cheap.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CarFactory, wheelGeometry, STYLES } from './cars3d.js';
import { Kit } from './kit.js';
import { signTexture } from './materials.js';
import { Garage, Vehicle3 } from '../vehicles/show.js';

const V = THREE.Vector3;
const tinted = (g, c) => { const o = g.index ? g.toNonIndexed() : g.clone(), n = o.attributes.position.count, a = new Float32Array(n * 3), q = new THREE.Color(c); for (let i = 0; i < n; i++) q.toArray(a, i * 3); for (const k of Object.keys(o.attributes)) if (!['position', 'normal'].includes(k)) o.deleteAttribute(k); o.setAttribute('color', new THREE.BufferAttribute(a, 3)); return o; };
const NPC = ['#8a8f99', '#5b6470', '#d9d9d6', '#2e3540', '#7a2a2a', '#2c4a6e', '#4a5e3a', '#b9a77a', '#e8e8e8', '#1e1e22', '#24476b', '#992222'];

/* Working vehicles, modelled for this project */
function decal(g, text, x, y, z, h, ry, fg, bg = null) { const { t, ratio } = signTexture(text, { fg, bg }); const m = new THREE.Mesh(new THREE.PlaneGeometry(h * ratio, h), new THREE.MeshStandardMaterial({ map: t, transparent: !bg, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.set(x, y, z); m.rotation.y = ry; g.push(m); }
// a lorry cab seen from the side: z grows to the front
function cab(k, w, z0, z1, y0, y1, c, wind = 0.75) {
  const a = -w / 2, b = w / 2, hood = z1, top = z1 - wind, ym = y0 + (y1 - y0) * 0.46, gl = '#0b0f13';
  k.quad('gloss', [a, y0, hood], [b, y0, hood], [b, ym, hood], [a, ym, hood], c); k.quad('gloss', [a, ym, hood], [b, ym, hood], [b, y1, top], [a, y1, top], c); k.quad('gloss', [a, y1, top], [b, y1, top], [b, y1, z0], [a, y1, z0], c); k.quad('gloss', [b, y0, z0], [a, y0, z0], [a, y1, z0], [b, y1, z0], c);
  for (const s of [1, -1]) { const x = s * b, P = [[x, y0, z0], [x, y0, hood], [x, ym, hood], [x, y1, top], [x, y1, z0]]; const Q = (p, q, r, t, col, m = 'gloss') => (s > 0 ? k.quad(m, q, p, t, r, col) : k.quad(m, p, q, r, t, col)); Q(P[0], P[1], P[2], [x, ym, z0], c); Q([x, ym, z0], P[2], P[3], P[4], c); const o = x + s * 0.012, e = 0.09; Q([o, ym + e, z0 + 0.25], [o, ym + e, hood - 0.28], [o, y1 - 0.2, top - 0.03], [o, y1 - 0.2, z0 + 0.25], gl, 'glassy'); k.box('gloss', x + s * 0.012, y0 + 0.12, z0 + 0.13, 0.02, ym - y0 - 0.1, 0.02, '#15171a'); k.box('gloss', x + s * 0.03, ym - 0.12, z0 + 0.35, 0.05, 0.04, 0.2, '#15171a'); k.soft('gloss', x + s * 0.2, ym + 0.05, hood - 0.35, 0.14, 0.42, 0.1, 0.04, '#15171a'); }
  const n = new V(0, wind, y1 - ym).normalize(), off = (p) => [p[0], p[1] + n.y * 0.014, p[2] + n.z * 0.014], t = (u) => [0, ym + (y1 - ym) * u, hood + (top - hood) * u]; const lo = t(0.12), hi = t(0.9); k.quad('glassy', off([a + 0.13, lo[1], lo[2]]), off([b - 0.13, lo[1], lo[2]]), off([b - 0.17, hi[1], hi[2]]), off([a + 0.17, hi[1], hi[2]]), gl);
  k.soft('gloss', 0, y0 - 0.12, hood - 0.02, w + 0.04, 0.34, 0.26, 0.08, '#24272c'); k.box('gloss', 0, y0 + 0.36, hood + 0.005, w * 0.5, 0.3, 0.03, '#16181b'); for (let i = 0; i < 3; i++) k.box('gloss', 0, y0 + 0.41 + i * 0.08, hood + 0.02, w * 0.46, 0.025, 0.02, '#8d9297');
  for (const s of [-1, 1]) { k.soft('lamp', s * (w / 2 - 0.27), y0 + 0.36, hood, 0.38, 0.24, 0.06, 0.04, '#ffffff'); k.box('amber', s * (w / 2 - 0.05), y0 + 0.4, hood - 0.02, 0.07, 0.16, 0.08, '#ff9a20'); }
}
function chassis(k, w, z0, z1, y) { k.box('gloss', 0, y - 0.18, (z0 + z1) / 2, w * 0.8, 0.2, z1 - z0, '#1a1c1f'); k.soft('gloss', 0, y - 0.22, z0 + 0.05, w, 0.24, 0.18, 0.05, '#24272c'); }
function tails(k, w, y, z) { for (const s of [-1, 1]) { k.box('tail', s * (w / 2 - 0.16), y, z - 0.015, 0.2, 0.3, 0.04, '#ff2020'); k.box('amber', s * (w / 2 - 0.16), y + 0.32, z - 0.015, 0.2, 0.12, 0.04, '#ff9a20'); } }
const WORK = {
  ambulance(d) {
    const k = new Kit(), w = 2.1, white = '#f5f5f2', red = '#c8281a', y = 0.55; chassis(k, w, -3, 2.6, y); cab(k, 2, 1.15, 2.95, y, 2.25, white); k.soft('gloss', 0, y, -0.95, w + 0.14, 2.2, 4.1, 0.09, white); k.box('gloss', 0, y + 0.75, -0.95, w + 0.16, 0.34, 4.02, red); k.box('gloss', 0, y + 0.66, -0.95, w + 0.165, 0.05, 4.0, '#1f4fa8'); for (const s of [-1, 1]) { k.box('gloss', s * 1.005, y + 0.75, 2.02, 0.012, 0.34, 1.75, red); k.box('glassy', s * (w / 2 + 0.075), y + 1.35, -0.1, 0.02, 0.5, 1.1, '#0b0f13'); }
    k.box('glassy', -0.5, y + 1.3, -3.005, 0.6, 0.55, 0.03, '#0b0f13'); k.box('glassy', 0.5, y + 1.3, -3.005, 0.6, 0.55, 0.03, '#0b0f13'); k.box('gloss', 0, y + 0.1, -3.01, 0.02, 2, 0.02, '#33373c'); tails(k, w, y + 0.12, -3); decal(d, 'AMBULANCE', w / 2 + 0.09, y + 1.6, -1.95, 0.34, Math.PI / 2, red); decal(d, 'AMBULANCE', -w / 2 - 0.09, y + 1.6, -1.95, 0.34, -Math.PI / 2, red);
    return { k, L: 6, W: w, R: 0.4, front: 2, rear: -1.75, bar: [0, 2.32, 1.5, 1.5], bars: [[0, y + 2.22, -2.75, 1.6]] };
  },
  firetruck(d) {
    const k = new Kit(), w = 2.45, red = '#b3211a', y = 0.7; chassis(k, w, -4.1, 3.6, y); cab(k, w, 1.7, 4.15, y, 2.95, red, 0.45); k.box('gloss', 0, y + 0.52, 2.92, w + 0.02, 0.18, 2.42, '#f2f0ea', 'tbs'); k.soft('gloss', 0, y, -1.2, w, 2.15, 5.7, 0.06, red); k.box('gloss', 0, y + 0.52, -1.2, w + 0.02, 0.18, 5.65, '#f2f0ea'); k.box('gloss', 0, y + 0.4, -1.2, w + 0.02, 0.1, 5.65, '#e8c21a');
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const z = -3.2 + i * 1.75; k.box('metal', s * (w / 2 + 0.01), y + 0.82, z, 0.03, 1.15, 1.55, '#b9bec3'); for (let r = 0; r < 7; r++) k.box('metal', s * (w / 2 + 0.028), y + 0.86 + r * 0.16, z, 0.015, 0.02, 1.5, '#7d8388'); k.box('metal', s * (w / 2 + 0.04), y + 0.9, z, 0.03, 0.04, 0.4, '#33373c'); }
    for (const s of [-1, 1]) k.box('metal', s * 0.42, 3.12, -0.6, 0.08, 0.14, 7.2, '#c9ced2'); for (let i = 0; i < 18; i++) k.box('metal', 0, 3.16, -4 + i * 0.4, 0.84, 0.05, 0.05, '#c9ced2'); for (const z of [-3.4, 1.2]) k.box('metal', 0, 2.85, z, 1.1, 0.28, 0.3, '#7d8388'); k.geo('gloss', new THREE.TorusGeometry(0.42, 0.09, 8, 22), '#d8b34a', new THREE.Matrix4().makeTranslation(0, y + 1.3, -4.1)); tails(k, w, y + 0.15, -4.05); decal(d, 'FIRE', w / 2 + 0.03, y + 0.86, 2.7, 0.3, Math.PI / 2, '#f6efe0'); decal(d, 'FIRE', -w / 2 - 0.03, y + 0.86, 2.7, 0.3, -Math.PI / 2, '#f6efe0');
    return { k, L: 8.4, W: w, R: 0.52, front: 2.85, rear: -2.35, bar: [0, 3.0, 2.6, 2] };
  },
  service(d) {
    const k = new Kit(), w = 2.1, or = '#e08a14', y = 0.55; chassis(k, w, -3, 2.6, y); cab(k, 2.05, 0.95, 2.95, y, 2.2, or); k.soft('gloss', 0, y, -1.05, w, 0.95, 3.95, 0.05, '#e9e7e1'); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { k.box('gloss', s * (w / 2 + 0.005), y + 0.12, -2.35 + i * 1.3, 0.02, 0.72, 1.2, '#d3d0c8'); k.box('metal', s * (w / 2 + 0.02), y + 0.7, -2.35 + i * 1.3, 0.02, 0.05, 0.25, '#33373c'); } for (let i = 0; i < 8; i++) k.box('gloss', -w / 2 + 0.14 + i * 0.262, y + 0.05, -3.035, 0.262, 0.4, 0.02, i % 2 ? '#f2f0ea' : '#c2301b');
    k.box('gloss', 0, y + 0.95, -1.05, w - 0.3, 0.05, 3.7, '#3a3d42'); for (const [x, z] of [[-0.6, -2.4], [-0.2, -2.4], [0.2, -2.4]]) { k.cyl('gloss', x, y + 1, z, 0.16, 0.03, 0.62, '#e0661a', 10); k.cyl('gloss', x, y + 1.22, z, 0.105, 0.075, 0.13, '#f3f1ec', 10); } k.box('metal', 0.1, y + 1, -0.6, 1.3, 0.55, 1.1, '#8d9297'); for (const s of [-0.85, 0.85]) k.box('metal', s, y + 0.95, 0.75, 0.07, 1.05, 0.07, '#33373c'); k.box('metal', 0, y + 2, 0.75, 1.8, 0.07, 0.07, '#33373c'); k.box('metal', 0.55, y + 2.05, -0.7, 0.4, 0.06, 3.2, '#c9ced2'); tails(k, w, y + 0.5, -3.03); decal(d, 'ROADS & TRAFFIC', w / 2 + 0.025, y + 0.48, -1.05, 0.3, Math.PI / 2, '#8a4b05'); decal(d, 'ROADS & TRAFFIC', -w / 2 - 0.025, y + 0.48, -1.05, 0.3, -Math.PI / 2, '#8a4b05');
    return { k, L: 6, W: w, R: 0.4, front: 2, rear: -1.75, bar: [0, 2.27, 1.35, 1.3], amber: true };
  },
};

WORK.bus = (d) => {
  const k = new Kit(), w = 2.5, y = 0.34, h = 2.72, z0 = -5.5, z1 = 5.5, teal = '#1f8a9e', cream = '#f2efe6', gl = '#0b0f13', L = z1 - z0; chassis(k, w, z0 + 0.3, z1 - 0.3, y + 0.05);
  k.soft('gloss', 0, y, 0, w, h, L, 0.14, cream, 0, 3); k.box('gloss', 0, y + 0.16, 0, w + 0.015, 0.62, L - 0.32, teal); k.box('gloss', 0, y + 0.82, 0, w + 0.016, 0.05, L - 0.32, '#e2b21a'); k.soft('gloss', 0, y + h - 0.06, -0.4, w - 0.5, 0.26, L - 3, 0.08, '#dcd8cc');
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const z = -4.5 + i * 1.62; if (s > 0 && (i === 2 || i === 5)) continue; k.box('glassy', s * (w / 2 + 0.006), y + 1.08, z, 0.02, 1.02, 1.46, gl); }
  for (const z of [-1.26, 3.6]) { k.box('gloss', w / 2 + 0.012, y + 0.08, z, 0.02, 2.2, 1.4, '#22262b'); for (const q of [-0.34, 0.34]) k.box('glassy', w / 2 + 0.024, y + 0.22, z + q, 0.02, 1.92, 0.58, '#1a2229'); } // two doors on the kerb side
  k.box('glassy', 0, y + 0.95, z1 + 0.004, w - 0.26, 1.2, 0.02, gl); k.box('glassy', 0, y + 1.15, z0 - 0.004, w - 0.5, 0.95, 0.02, gl); k.box('gloss', 0, y + 2.2, z1 + 0.006, w - 0.5, 0.34, 0.03, '#15171b'); k.soft('gloss', 0, y - 0.04, z1 + 0.02, w + 0.02, 0.34, 0.16, 0.06, '#24272c'); k.soft('gloss', 0, y - 0.04, z0 - 0.02, w + 0.02, 0.34, 0.16, 0.06, '#24272c');
  for (const s of [-1, 1]) { k.soft('lamp', s * 0.88, y + 0.42, z1, 0.4, 0.24, 0.06, 0.05, '#ffffff'); k.box('amber', s * 1.14, y + 0.46, z1 - 0.01, 0.08, 0.16, 0.06, '#ff9a20'); k.box('gloss', s * (w / 2 + 0.16), y + 1.5, z1 - 0.05, 0.16, 0.42, 0.1, '#22262b'); k.box('metal', s * (w / 2 + 0.06), y + 1.9, z1 - 0.08, 0.2, 0.04, 0.04, '#22262b'); } tails(k, w, y + 0.5, z0); for (const z of [3.05, -3.0]) for (const s of [-1, 1]) k.geo('gloss', new THREE.CylinderGeometry(0.56, 0.56, 0.03, 24).rotateZ(1.5708), '#141619', new THREE.Matrix4().makeTranslation(s * (w / 2 + 0.002), 0.52, z));
  decal(d, 'CITY BUS', 0, y + 2.37, z1 + 0.028, 0.24, 0, '#ffb84a'); decal(d, 'TECHOMATO CITY BUS', w / 2 + 0.022, y + 0.48, -3.3, 0.3, Math.PI / 2, cream); decal(d, 'TECHOMATO CITY BUS', -w / 2 - 0.022, y + 0.48, 0, 0.34, -Math.PI / 2, cream);
  return { k, L, W: w, R: 0.48, front: 3.05, rear: -3.0, H: 3.2 };
};
export class Cars {
  constructor({ fine = true, far = 1, rich = 3 } = {}) {
    this.garage = new Garage({ fine, far, rich }); this.f = new CarFactory(); this.t = new Map(); this.paints = new Map();
    this.mat = { trim: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.35 }), gloss: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.08, clearcoat: 0.7, clearcoatRoughness: 0.12 }), glassy: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.05, metalness: 0.1 }), metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.8 }), lamp: new THREE.MeshStandardMaterial({ color: 0xf4f6f8, emissive: 0xfff2d8, emissiveIntensity: 0.5, roughness: 0.2 }), amber: new THREE.MeshStandardMaterial({ color: 0xc26a10, emissive: 0xff8a10, emissiveIntensity: 0.25, roughness: 0.3 }), tail: new THREE.MeshStandardMaterial({ color: 0x5a0808, emissive: 0xff1020, emissiveIntensity: 0.7, roughness: 0.3 }), brake: new THREE.MeshStandardMaterial({ color: 0x7a0a0a, emissive: 0xff1020, emissiveIntensity: 4, roughness: 0.3 }), wheel: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.45 }) };
    this.barMats = { red: ['#300000', '#ff0a1e'], blue: ['#000030', '#1a4dff'], amber: ['#3a2000', '#ff9010'] };
  }
  wheel(R, style) { const w = wheelGeometry(R, style); return { g: mergeGeometries([tinted(w.tire, '#141414'), tinted(w.rim, '#b9bdc4'), tinted(w.disc, '#55585e')]), tw: w.tw }; }
  template(type) {
    if (this.t.has(type)) return this.t.get(type);
    let T; const cop = type === 'police', style = cop || type === 'taxi' ? 'sedan' : type;
    if (WORK[type]) {
      const decals = [], q = WORK[type](decals), group = q.k.build({ get: (n) => this.mat[n] || this.mat.gloss }); const tail = []; group.children.forEach((m) => { m.castShadow = m.name === 'gloss'; if (m.name === 'tail') tail.push(m); }); const w = this.wheel(q.R, 'steel');
      T = { parts: [...group.children, ...decals].map((m) => ({ g: m.geometry, m: m.material, at: m.position, ry: m.rotation.y, tail: m.name === 'tail', cast: m.name === 'gloss' })), wheel: w, wheels: [[-1, q.front], [1, q.front], [-1, q.rear], [1, q.rear]].map(([s, z]) => [s * (q.W / 2 - w.tw / 2 - 0.02), q.R, z]), R: q.R, L: q.L, W: q.W, H: q.H, bars: [q.bar, ...(q.bars || [])].filter(Boolean), amber: q.amber };
    } else {
      const S = STYLES[style], b = this.f.build(style, '#ffffff', { cop }), kids = b.group.children.filter((m) => m.isMesh), sh = this.f.shared, tone = new Map([[sh.trim, '#0e0f12'], [sh.chrome, '#d5d8dc'], [sh.glass, '#050607'], [sh.plate, '#d8d8d0']]);
      const trim = kids.filter((m) => tone.has(m.material)), body = kids.filter((m) => m.material === b.paint), tail = kids.filter((m) => m.material === b.tail), rest = kids.filter((m) => m.material === sh.police), w = this.wheel(S.R, S.rim || 'five');
      const T0 = { parts: [...body.map((m, i) => ({ g: m.geometry, paint: true, cast: !i })), { g: mergeGeometries(trim.map((m) => tinted(m.geometry, tone.get(m.material)))), m: this.mat.trim }, { g: mergeGeometries(tail.map((m) => m.geometry)), m: this.mat.tail, tail: true }, ...rest.map((m) => ({ g: m.geometry, m: m.material }))], wheel: w, wheels: b.wheels.map((s) => s.parent.position.toArray()), R: S.R, L: S.L, W: S.W, paint: b.paint };
      if (type === 'taxi') { const top = Math.max(...body.map((m) => { m.geometry.computeBoundingBox(); return m.geometry.boundingBox.max.y; })), kk = new Kit(), dec = []; kk.soft('lamp', 0, top - 0.02, 0, 0.66, 0.2, 0.2, 0.05, '#fff3d0'); kk.box('gloss', 0, top - 0.03, 0, 0.74, 0.03, 0.26, '#1b1c20'); const g = kk.build({ get: (n) => this.mat[n] || this.mat.gloss }); decal(dec, 'TAXI', 0, top + 0.085, 0.108, 0.14, 0, '#17181c'); decal(dec, 'TAXI', 0, top + 0.085, -0.108, 0.14, Math.PI, '#17181c'); T0.parts.push(...[...g.children, ...dec].map((m) => ({ g: m.geometry, m: m.material, at: m.position, ry: m.rotation.y }))); }
      if (cop) { const r = b.lightbar && b.group.children.find((m) => m.material === b.lightbar.red); T0.bars = [[0, r.position.y - 0.05, r.position.z, 1.1]]; } T = T0;
    }
    this.t.set(type, T); return T;
  }
  paint(type, color) { const k = type + color; if (!this.paints.has(k)) { const m = this.template(type).paint.clone(); if (type !== 'police') m.color.set(color); this.paints.set(k, m); } return this.paints.get(k); }
  npcColor(i) { return NPC[i % NPC.length]; }
  // a car that only stands there. plate: { text, yellow }
  still(type, color, plate = null) { return this.garage.has(type) ? new Vehicle3(this.garage, type, color, { own: false, plate }).root : new Car(this, type, color).root; }
  make(type, color, plate = null) { return this.garage.has(type) ? new Vehicle3(this.garage, type, color, { plate }) : new Car(this, type, color); }
  get waiting() { return this.garage.waiting; }
  reflect(renderer, sky) { this.garage.reflect(renderer, sky); }
  // once a frame, before it is drawn
  frame() { this.garage.rank(); }
  setNight(n) { this.garage.night = n; this.garage.light(); this.mat.lamp.emissiveIntensity = 0.4 + n * 5; this.mat.tail.emissiveIntensity = 0.7 + n * 1.6; for (const m of this.paints.values()) m.emissiveIntensity = 0.5 + n * 3; }
}
const BAR = new THREE.BoxGeometry(1, 0.13, 0.26);
export class Car {
  constructor(cars, type, color = '#888888') {
    this.cars = cars; this.type = type; const T = (this.T = cars.template(type)); this.root = new THREE.Group(); this.root.rotation.order = 'YXZ'; this.tails = [];
    for (const p of T.parts) { const m = new THREE.Mesh(p.g, p.paint ? cars.paint(type, color) : p.m); if (p.at) m.position.copy(p.at); if (p.ry) m.rotation.y = p.ry; m.castShadow = !!p.cast; m.receiveShadow = !!p.cast; m.userData.shared = true; if (p.tail) this.tails.push(m); this.root.add(m); }
    this.wheels = T.wheels.map((w, i) => { const o = new THREE.Mesh(T.wheel.g, cars.mat.wheel); o.position.set(...w); o.rotation.order = 'YXZ'; o.userData.shared = true; o.castShadow = true; if (w[0] < 0) o.userData.flip = Math.PI; o.userData.front = w[2] > 0; this.root.add(o); return o; });
    this.bar = (T.bars || []).map(([x, y, z, w]) => [-1, 1].map((s) => { const [c, e] = cars.barMats[T.amber ? 'amber' : s < 0 ? 'red' : 'blue'], m = new THREE.Mesh(BAR, new THREE.MeshStandardMaterial({ color: c, emissive: e, emissiveIntensity: 0.25, roughness: 0.25 })); m.scale.x = w / 2 - 0.04; m.position.set(x + (s * w) / 4, y + 0.07, z); m.userData.shared = true; m.userData.s = s; this.root.add(m); return m; })).flat();
    this.map = T.wheels.length === 4 ? [1, 0, 3, 2] : null; this.spin = 0; this.roll4 = [0, 0, 0, 0]; this.dents = 0; this.roll = 0; this.pitch = 0; this.v = 0;
  }
  // v: speed m/s, st: steering -1..1. own: the physics of the car you drive, with every wheel and spring. turn, tip: how fast somebody else's car turns, and the slope it stands on
  update(dt, v = 0, st = 0, siren = false, t = 0, own = null, turn = 0, tip = 0) {
    const acc = dt > 0 ? (v - this.v) / dt : 0, two = this.wheels.length === 2; this.v = v; this.spin = (this.spin + (v * dt) / this.T.R) % 6.283185; this.wheels.forEach((w, i) => { const f = w.userData.flip, front = w.userData.front, o = own?.wheels[this.map?.[i] ?? i]; w.rotation.y = (front ? st * 0.45 : 0) + (f || 0); if (!(own?.hand && !front && Math.abs(v) > 1)) this.roll4[i] = this.spin; w.rotation.x = f ? -this.roll4[i] : this.roll4[i]; if (o && !two) w.position.y = this.T.R + o.up; });
    const d = THREE.MathUtils; if (own) { this.pitch = -Math.atan(own.pitch); this.roll = own.wheels.length === 2 ? own.roll : Math.atan(own.roll); } else { this.pitch = d.damp(this.pitch, d.clamp(-acc * 0.0045, -0.035, 0.045) - tip, 7, dt); this.roll = d.damp(this.roll, two ? d.clamp(-Math.atan((v * turn) / 9.81), -0.85, 0.85) : d.clamp(v * turn * 0.0052, -0.075, 0.075), 7, dt); } this.root.rotation.x = this.pitch; this.root.rotation.z = this.roll;
    const brk = own ? own.braking : acc < -1.5 && v > 0.3; if (brk !== this.brk) { this.brk = brk; for (const m of this.tails) m.material = brk ? this.cars.mat.brake : this.cars.mat.tail; }
    for (const b of this.bar) b.material.emissiveIntensity = siren ? (Math.sin(t * 14 + (b.userData.s > 0 ? Math.PI : 0)) > 0 ? 7 : 0.2) : 0.25;
  }
  // dents: two bits for each of the eight parts of the body, 0 = whole .. 3 = crumpled. The number comes from the server, so everyone sees the same car
  dent(n) {
    if (n === this.dents) return; this.dents = n; for (const m of this.root.children) { const u = m.userData; if (!m.isMesh || !u.shared || this.wheels.includes(m) || u.s !== undefined) continue; const whole = (u.whole ||= m.geometry); if (m.geometry !== whole) m.geometry.dispose(); m.geometry = n ? crumple(whole, n, this.T, m.position) : whole; }
  }
  dispose() { this.dent(0); this.root.removeFromParent(); for (const b of this.bar) b.material.dispose(); }
}
// pushes the body in around the parts that were hit. A copy is made only for a car that has been in a crash
const rough = (x, y, z) => { const n = Math.sin(x * 12.99 + y * 78.23 + z * 37.72) * 43758.55; return n - Math.floor(n); };
function crumple(g, n, T, at) {
  const o = g.clone(), P = o.attributes.position, N = o.attributes.normal, hits = []; for (let i = 0; i < 8; i++) { const k = (n >> (i * 2)) & 3; if (k) { const a = i * 0.7854, s = Math.sin(a), c = Math.cos(a), m = Math.max(Math.abs(s), Math.abs(c)); hits.push([(s / m) * T.W * 0.5, (c / m) * T.L * 0.5, s, c, [0, 0.07, 0.17, 0.3][k], k]); } }
  for (let i = 0; i < P.count; i++) {
    let x = P.getX(i) + at.x, y = P.getY(i) + at.y, z = P.getZ(i) + at.z, bent = 0; const r = rough(Math.round(x * 5), Math.round(y * 5), Math.round(z * 5));
    for (const [hx, hz, nx, nz, deep, k] of hits) { const d = Math.hypot((x - hx) / 0.95, (z - hz) / 0.95, (y - 0.62) / 0.75), f = Math.max(0, 1 - d / (0.9 + k * 0.12)); if (!f) continue; const w = f * f * (3 - 2 * f) * deep * (0.55 + r * 0.9); x -= nx * w; z -= nz * w; y += (r - 0.42) * w * 0.6; bent = Math.max(bent, w / 0.3); }
    if (!bent) continue; P.setXYZ(i, x - at.x, y - at.y, z - at.z); const b = bent * 0.9, q = rough(z * 3, x * 3, y * 3); let u = N.getX(i) + (r - 0.5) * b, v = N.getY(i) + (q - 0.5) * b, w = N.getZ(i) + (rough(y, z, x) - 0.5) * b; const l = Math.hypot(u, v, w) || 1; N.setXYZ(i, u / l, v / l, w / l);
  }
  o.boundingSphere = g.boundingSphere; return o;
}
