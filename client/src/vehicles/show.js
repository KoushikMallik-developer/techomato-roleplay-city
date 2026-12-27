// The vehicles in the running game. Near ones are drawn with every seam and lamp, far ones as one simple shape.
import * as THREE from 'three';
import { BUILD } from './models.js';
import { make, seatsOf } from './make.js';
import { geometry, shadowMaterial, vehicleMaterials } from './material.js';
import { PART, pose } from './openings.js';
import { LIGHT } from './mesh.js';
import { streets } from './street.js';
import { plateGeometry, plateMaterial } from './plates.js';

const NEAR = [17, 58], M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), AT = new THREE.Vector3(), EYE = new THREE.Vector3();
export class Garage {
  // rich: how many cars, the nearest ones, are drawn in every detail at the same time. The others close by get the light version
  constructor({ fine = true, far = 1, rich = 3 } = {}) { Object.assign(this, { fine, rich, seen: [], limit: Infinity, ghosts: 0, near: NEAR.map((d) => d * far), kinds: new Map(), parked: new Map(), jobs: new Map(), n: 0, night: 0, open: 0 }); this.shade = ground(); this.beam = beam(); this.wheelMat = this.mats({ color: '#ffffff', fine: false }).solid; }
  // sky: the one of the city, once its pictures are there
  reflect(renderer, sky) { this.sky = sky; this.street = streets(renderer, sky); this.was = null; this.light(); }
  dress(...l) { this.all ||= new Set(); for (const m of l) { this.all.add(m); m.addEventListener('dispose', () => this.all.delete(m)); if (this.air) { m.envMap = this.air; m.envMapIntensity = m.userData.shine * this.bright; } } }
  // once a frame: which distance the last of the rich cars had in the frame before
  rank() { const l = this.seen; if (l.length > this.rich) { l.sort((a, b) => a - b); this.limit = this.rich ? (l[this.rich - 1] + l[this.rich]) / 2 : 0; } else this.limit = this.rich ? Infinity : 0; l.length = 0; }
  light() { if (!this.street) return; const n = this.sky.was || 'day', b = Math.round((this.sky.scene.environmentIntensity ?? 1) * 40) / 40; if (n === this.was && b === this.bright) return; this.was = n; this.bright = b; this.air = this.street[n]; for (const m of this.all || []) { m.envMap = this.air; m.envMapIntensity = m.userData.shine * b; } }
  mats(o) { const m = vehicleMaterials({ fine: this.fine, ...o }); this.dress(m.solid, m.glass); return m; }
  has(type) { return Object.hasOwn(BUILD, type); }
  kind(type) {
    let t = this.kinds.get(type); if (t) return t; const b = BUILD[type]; t = { type, b, lod: [], want: [], L: b.L, W: b.W, H: b.H, R: b.wheels.R, wheels: seatsOf(b), size: Math.hypot(b.L, b.W, b.H) / 2 + 0.3 }; this.kinds.set(type, t); if (b.base) { t.base = this.kind(b.base); this.ask(t, 2); this.ask(t, 1); if (b.art) { const c = document.createElement('canvas'); c.width = 1024; c.height = 256; b.art(c.getContext('2d'), 1024, 256); t.art = new THREE.CanvasTexture(c); t.art.colorSpace = THREE.SRGBColorSpace; t.art.anisotropy = 4; } } else { this.ask(t, 2); this.ask(t, 1); } return t;
  }
  // a level of detail is made beside the game and comes back as numbers
  ask(t, q) {
    if (t.want[q]) return; t.want[q] = true; if (this.worker === undefined) { try { this.worker = typeof Worker === 'undefined' ? null : new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); } catch { this.worker = null; } if (this.worker) { this.worker.onmessage = ({ data }) => { const f = this.jobs.get(data.id); this.jobs.delete(data.id); if (data.e) console.warn('vehicle', data.e); else f?.(data.d); }; this.worker.onerror = () => { const l = [...this.jobs.values()]; this.worker = null; this.jobs.clear(); for (const f of l) f(null); }; } }
    const done = (d) => { d ||= make(t.type, q); const set = {}; for (const [name, p] of Object.entries(d.parts)) set[name] = { solid: p.solid && geometry(p.solid), glass: p.glass && geometry(p.glass) }; t.lod[q] = { set, wheel: d.wheel && geometry(d.wheel), wheel2: d.wheel2 && geometry(d.wheel2) }; if (d.plates.length) t.plates = d.plates; if (d.hinges) t.hinges = d.hinges; };
    if (!this.worker) return done(null); const id = ++this.n; this.jobs.set(id, done); this.worker.postMessage({ id, type: t.type, q });
  }
  get waiting() { return this.jobs.size; }
  // cars that only stand there share their paint
  paint(color, own) { if (own) return this.mats({ color }); let m = this.parked.get(color); if (!m) this.parked.set(color, (m = this.mats({ color }))); return m; }
}
class Root extends THREE.Object3D { constructor(car) { super(); this.car = car; this.isLOD = true; this.autoUpdate = true; this.rotation.order = 'YXZ'; } update(camera) { this.car.look(camera); } }
export class Vehicle3 {
  // own: this one drives, so it has its own lamps and dents
  constructor(garage, type, color, { own = true, plate = null } = {}) {
    const kit = garage.kind(type), t = (this.t = this.T = kit.base || kit); this.kit = kit.base ? kit : null; this.garage = garage; this.type = type; this.own = own; this.root = new Root(this); this.mats = garage.paint(color, own); this.lights = this.mats.own.uLights.value; this.mats.own.uHalf.value.set(t.W / 2, t.L / 2); this.level = -1; this.plate = plate;
    this.wheels = t.wheels.map(([x, z, w]) => ({ position: new THREE.Vector3(x, (w || t.b.wheels).R, z), R: (w || t.b.wheels).R, flip: x < 0 ? Math.PI : 0, front: z > 0, steer: 0, roll: 0 })); this.body = new THREE.Mesh(EMPTY, this.mats.solid); this.body.castShadow = this.body.receiveShadow = true; this.glass = new THREE.Mesh(EMPTY, this.mats.glass); this.glass.renderOrder = 1; this.turning = new THREE.InstancedMesh(EMPTY, garage.wheelMat, this.wheels.length); this.turning.castShadow = this.turning.receiveShadow = true; this.turning.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), t.size);
    const under = new THREE.Mesh(FLOOR, garage.shade); under.scale.set(t.W + 0.75, 1, t.L + 0.75); under.position.y = 0.022; under.renderOrder = -1; under.userData.shared = true; this.root.add(under); for (const m of [this.body, this.glass, this.turning]) { m.userData.shared = true; m.visible = false; this.root.add(m); } if (this.kit) { this.more = new THREE.Mesh(EMPTY, garage.mats({ map: this.kit.art || null, share: this.mats.own }).solid); this.more.castShadow = this.more.receiveShadow = true; this.more.userData.shared = true; this.more.visible = false; this.root.add(this.more); } const b = t.b, hx = b.eyes?.[0] ?? t.W * 0.36, hy = b.eyes?.[1] ?? t.H * 0.43, tx = b.eyes?.[2] ?? t.W * 0.4, ty = b.eyes?.[3] ?? t.H * 0.56; this.halo = new THREE.Mesh(halos(hx, hy, t.L / 2 + 0.03, tx, ty, -t.L / 2 - 0.01), HALO); this.pool = new THREE.Mesh(POOL, garage.beam); this.pool.position.set(0, 0.05, t.L / 2 + 7.2); this.pool.scale.set(t.W * 3.4, 1, 15); for (const m of [this.halo, this.pool]) { m.visible = false; m.userData.shared = true; m.renderOrder = 2; this.root.add(m); }
    this.place(); this.spin = 0; this.roll = this.pitch = this.v = 0; this.dents = 0; this.harm = 0; this.want = new Float32Array(7); this.now = new Float32Array(7); this.tails = []; if (own) this.root.userData.own = true;
  }
  get ready() { return !!(this.t.lod[2] || this.t.lod[1]); }
  look(camera) {
    AT.setFromMatrixPosition(this.root.matrixWorld); EYE.setFromMatrixPosition(camera.matrixWorld); const d = AT.distanceTo(EYE), [a, b] = this.garage.near, k = this.level; if (d < a * 1.2) this.garage.seen.push(d); let q = d < a * (k === 0 || k === 3 ? 1.12 : 1) ? (d < this.garage.limit * (k === 0 ? 1.06 : 0.97) ? 0 : 3) : d < b * (k >= 0 && k !== 2 ? 1.08 : 1) ? 1 : 2; const l = this.t.lod; if ((q === 0 || q === 3) && !this.t.want[q]) this.garage.ask(this.t, q); if (!l[q]) q = q === 0 ? (l[3] ? 3 : l[1] ? 1 : 2) : q === 3 ? (l[0] && k === 0 ? 0 : l[1] ? 1 : 2) : q === 1 ? (l[2] ? 2 : 1) : 1; if (!l[q] || q === this.level) return; this.show(q);
    if (this.kit && (q === 0 || q === 3) && !this.kit.want[q]) this.garage.ask(this.kit, q);
  }
  // the old shape stays for a moment on top of the new one and dissolves, so that the change does not jump
  ghost(q) {
    if (!this.own || this.level < 0 || this.garage.ghosts > 3 || !this.body.visible) return; if (!this.fading) { this.fade = { value: 0 }; const m = this.garage.mats({ share: this.mats.own, fade: this.fade }); this.fading = [new THREE.Mesh(EMPTY, m.solid), new THREE.Mesh(EMPTY, m.glass)]; for (const f of this.fading) { f.userData.shared = true; f.receiveShadow = true; f.visible = false; this.root.add(f); } }
    if (!this.fading[0].visible) this.garage.ghosts++; this.fade.value = 0.02; for (const [f, o] of [[this.fading[0], this.body], [this.fading[1], this.glass]]) { f.geometry = o.geometry; f.visible = o.visible; f.renderOrder = o.renderOrder; }
  }
  thaw(dt) { if (!this.fading?.[0].visible) return; this.fade.value += dt / 0.3; if (this.fade.value >= 1) { for (const f of this.fading) f.visible = false; this.garage.ghosts--; } }
  show(q) {
    this.ghost(q); this.level = q; const l = this.t.lod[q], s = l.set.body; this.body.geometry = (this.apart && s.solid.userData.open) || s.solid; this.body.visible = true; this.glass.visible = !!s.glass; if (s.glass) this.glass.geometry = s.glass; this.turning.visible = !!l.wheel; if (l.wheel) this.turning.geometry = l.wheel;
    if (this.more) { const x = this.kit.lod[q] || this.kit.lod[1] || this.kit.lod[2], g = x?.set.body?.solid; this.more.visible = !!g; if (g) this.more.geometry = g; if (!this.kit.lod[q]) this.level = -1; }
    if (q !== 2 && this.plate && this.t.plates) { this.sign ||= this.root.add(Object.assign(new THREE.Mesh(plateGeometry(this.plate.text, this.t.plates, this.plate.yellow), plateMaterial()), { receiveShadow: true })) && this.root.children[this.root.children.length - 1]; } if (this.sign) this.sign.visible = q !== 2 && !this.apart?.signs; for (const m of this.apart?.signs || []) m.visible = q !== 2;
  }
  place() { this.wheels.forEach((w, i) => { E.set(w.flip ? -w.roll : w.roll, w.steer + w.flip, 0); Q.setFromEuler(E); M4.compose(w.position, Q, ONE); this.turning.setMatrixAt(i, M4); }); this.turning.instanceMatrix.needsUpdate = true; }
  // v: speed m/s, st: steering -1..1. own: the physics of the car you drive. turn, tip: how fast somebody else's car turns, and the slope it stands on
  update(dt, v = 0, st = 0, siren = false, t = 0, own = null, turn = 0, tip = 0) {
    this.thaw(dt); if (this.stir) this.swing(dt);
    const acc = dt > 0 ? (v - this.v) / dt : 0, two = this.wheels.length === 2, n = this.wheels.length; this.v = v; const step = v * dt; let moved = Math.abs(step) > 1e-5 || Math.abs(st - (this.st || 0)) > 0.004; this.st = st;
    this.wheels.forEach((w, i) => { const o = own?.wheels[n === 4 ? [1, 0, 3, 2][i] : n > 4 ? (w.front ? 0 : 2) + (w.flip ? 0 : 1) : i]; w.steer = w.front ? st * 0.5 : 0; if (!(own?.hand && !w.front && Math.abs(v) > 1)) w.roll = (w.roll + step / w.R) % 6.283185; if (o && !two) { const y = w.R + o.up; if (Math.abs(y - w.position.y) > 5e-4) { w.position.y = y; moved = true; } } }); if (moved && this.level !== 2) this.place();
    const d = THREE.MathUtils; if (own) { this.pitch = -Math.atan(own.pitch); this.roll = two ? own.roll : Math.atan(own.roll); } else { this.pitch = d.damp(this.pitch, d.clamp(-acc * 0.0045, -0.035, 0.045) - tip, 7, dt); this.roll = d.damp(this.roll, two ? d.clamp(-Math.atan((v * turn) / 9.81), -0.85, 0.85) : d.clamp(v * turn * 0.0052, -0.075, 0.075), 7, dt); } this.root.rotation.x = this.pitch; this.root.rotation.z = this.roll;
    const L = this.lights, night = this.garage.night, on = this.driven !== false, blink = on && Math.abs(v) < 8 && Math.abs(st) > 0.45 && (t * 1.5) % 1 < 0.55; L[LIGHT.head] = on ? night * 7 : 0; L[LIGHT.day] = on ? 2.4 : 0; L[LIGHT.tail] = on && night > 0.05 ? 1.6 : 0; L[LIGHT.brake] = (own ? own.braking : acc < -1.5 && v > 0.3) ? 6 : on && night > 0.05 ? 0.7 : 0; L[LIGHT.left] = blink && st > 0 ? 5 : 0; L[LIGHT.right] = blink && st < 0 ? 5 : 0; L[LIGHT.back] = v < -0.3 ? 4 : 0; L[LIGHT.cabin] = on ? 0.4 + night * 0.6 : 0; L[LIGHT.sign] = 0.25 + night * 2.4;
    // the needles of the car you drive: speed on the left, engine on the right
    if (own && (this.level === 0 || this.level === 3) && this.t.b.dials) { if (!this.needles) { this.needles = new THREE.InstancedMesh(NEEDLE, RED, 2); this.needles.userData.shared = true; this.needles.frustumCulled = false; this.root.add(this.needles); } const [x, y, z] = this.t.b.dials; for (const [i, a] of [[0, Math.min(1.05, Math.abs(v) / 55)], [1, Math.min(1.05, own.rpm || 0)]]) { E.set(0.12, 0, 0); Q.setFromEuler(E); Q2.setFromAxisAngle(AXIS, 2.356 - a * 4.712); M4.compose(P.set(x + (i ? -0.085 : 0.085), y, z), Q.multiply(Q2), ONE); this.needles.setMatrixAt(i, M4); } this.needles.instanceMatrix.needsUpdate = true; this.needles.visible = true; } else if (this.needles) this.needles.visible = false;
    const lit = on && night > 0.15 && this.level !== 2; if (this.halo.visible !== lit) this.halo.visible = lit; const far = on && night > 0.15 && this.level !== 2 && this.t.b.dark !== true; if (this.pool.visible !== far) this.pool.visible = far;
    const f = (t * 2.2) % 1; L[LIGHT.red] = siren ? (f < 0.12 || (f > 0.2 && f < 0.32) ? 14 : 0.3) : 0.05; L[LIGHT.blue] = siren ? (f > 0.5 && (f < 0.62 || (f > 0.7 && f < 0.82)) ? 14 : 0.3) : 0.05; L[LIGHT.amber] = siren ? (f < 0.3 ? 9 : 0.4) : 0.1;
  }
  // two bits for each of the eight parts of the body, 0 = whole .. 3 = crumpled. The graphics card bends the skin
  dent(n) { if (n === this.dents || !this.own) return; this.dents = n; for (let i = 0; i < 8; i++) this.mats.own.uDent.value[i] = (n >> (i * 2)) & 3; }
  // open: one bit for each part from the left front door (1) to the boot (32). harm: what is broken, see shared/parts.js. load: how full the boot is, 0..3
  state(open = 0, harm = null, load = 0, at = false) {
    let l = 0; for (let i = 1; i < 7; i++) { const w = (open >> (i - 1)) & 1; if (w !== this.want[i]) { this.want[i] = w; l = 1; } if (at) this.now[i] = w; } if (harm !== null && JSON.stringify(harm) !== this.hurt) { this.hurt = JSON.stringify(harm); this.broken = harm; l = 1; } if (load !== this.load) { this.load = load; l = 1; } if (l) this.stir = true;
  }
  swing(dt) {
    if (!this.t.hinges) { if (this.kit || this.ready) this.stir = !!this.t.want[1] && !this.t.lod[1]; return; } let moving = false; for (let i = 1; i < 7; i++) { const a = this.now[i], b = this.want[i]; if (a === b) continue; this.now[i] = b > a ? Math.min(b, a + dt * (i > 4 ? 1.3 : 2.2)) : Math.max(b, a - dt * (i > 4 ? 1.6 : 2.6)); moving = true; }
    const h = this.broken, some = moving || this.now.some((x) => x > 0) || !!h?.any; if (!some) { if (this.apart) this.whole(); this.stir = false; return; } const A = this.apart || this.split(), ease = (x) => x * x * (3 - 2 * x);
    pose(this.t.hinges, { open: Array.from(this.now, ease), gone: h?.gone, hang: h?.hang, load: this.load }, A.list); A.uPart.value.forEach((m, i) => m.fromArray(A.list[i])); const c = this.t.hinges; A.uCut.value.set(c.cutF, c.cutR, h?.gone?.[PART.bumperFront] ? 1 : 0, h?.gone?.[PART.bumperRear] ? 1 : 0); for (let i = 0; i < 16; i++) A.uGlass.value[i] = h?.glass?.[i] || 0; const L = h?.lamps || [0, 0, 0, 0]; A.uLamp.value.set(...L.map((x) => (x ? 0 : 1)));
    if (A.signs) this.t.plates.forEach((p, i) => { A.signs[i].matrix.fromArray(A.list[p.part || 0]); if (p.part === PART.bumperFront || p.part === PART.bumperRear) A.signs[i].visible = this.level !== 2 && !h?.gone?.[p.part]; A.signs[i].matrixWorldNeedsUpdate = true; }); if (!moving) this.stir = false;
  }
  // from now on every part has a place of its own
  split() {
    const parts = { uPart: { value: Array.from({ length: 16 }, () => new THREE.Matrix4()) }, uCut: { value: new THREE.Vector4() }, uGlass: { value: new Float32Array(16) }, uLamp: { value: new THREE.Vector4(1, 1, 1, 1) } }, m = this.garage.mats({ share: this.mats.own, parts }), A = (this.apart = { ...parts, list: undefined, m, depth: shadowMaterial(this.mats.own, parts) }); A.list = pose(this.t.hinges, { open: [] }); this.body.material = m.solid; this.glass.material = m.glass; this.body.customDepthMaterial = A.depth;
    if (this.more) { A.old = this.more.material; A.kit = this.garage.mats({ map: this.kit.art || null, share: this.mats.own, parts }); this.more.material = A.kit.solid; this.more.customDepthMaterial = A.depth; } if (this.plate && this.t.plates) A.signs = this.t.plates.map((p) => { const s = new THREE.Mesh(plateGeometry(this.plate.text, [p], this.plate.yellow), plateMaterial()); s.receiveShadow = true; s.matrixAutoUpdate = false; s.userData.shared = true; this.root.add(s); return s; }); const q = this.level; if (q >= 0) { this.level = -1; this.show(q); } return A;
  }
  whole() { const A = this.apart; this.apart = null; this.body.material = this.mats.solid; this.glass.material = this.mats.glass; this.body.customDepthMaterial = undefined; if (this.more) { this.more.material = A.old; this.more.customDepthMaterial = undefined; A.kit.solid.dispose(); A.kit.glass.dispose(); } for (const s of A.signs || []) { s.removeFromParent(); s.geometry.dispose(); } A.m.solid.dispose(); A.m.glass.dispose(); A.depth.dispose(); const q = this.level; if (q >= 0) { this.level = -1; this.show(q); } }
  dispose() { if (this.apart) { const A = this.apart; A.m.solid.dispose(); A.m.glass.dispose(); A.depth.dispose(); A.kit?.solid.dispose(); A.kit?.glass.dispose(); for (const s of A.signs || []) s.geometry.dispose(); } if (this.fading) { if (this.fading[0].visible) this.garage.ghosts--; for (const f of this.fading) f.material.dispose(); } this.root.removeFromParent(); this.turning.dispose(); this.sign?.geometry.dispose(); this.halo.geometry.dispose(); this.needles?.dispose(); if (this.own) { this.mats.solid.dispose(); this.mats.glass.dispose(); } this.more?.material.dispose(); }
}
// at night: a glow in front of every lamp, and the light of the headlamps on the road
const NEEDLE = new THREE.BoxGeometry(0.003, 0.036, 0.001).translate(0, 0.012, 0), RED = new THREE.MeshBasicMaterial({ color: '#ff5a26', toneMapped: false }), Q2 = new THREE.Quaternion(), AXIS = new THREE.Vector3(0, 0, 1), POOL = new THREE.PlaneGeometry(1, 1, 1, 6).rotateX(-Math.PI / 2), HALO = new THREE.MeshBasicMaterial({ map: spot(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false });
function spot() { const n = 32, d = new Uint8Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const r = Math.min(1, Math.hypot(i - 15.5, j - 15.5) / 15.5), a = (1 - r) ** 3 * 0.75 + Math.max(0, 1 - r * 3.4) * 0.6; d.fill(Math.min(255, a * 255), (j * n + i) * 4, (j * n + i) * 4 + 3); d[(j * n + i) * 4 + 3] = 255; } const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }
function halos(hx, hy, hz, tx, ty, tz) {
  const p = [], u = [], c = [], q = (x, y, z, r, s, col) => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { p.push(x + a * r * s, y + b * r, z); u.push((a + 1) / 2, (b + 1) / 2); c.push(...col); } }; for (const m of [-1, 1]) { q(hx * m, hy, hz, 0.3, 1, [0.62, 0.66, 0.74]); q(tx * m, ty, tz, 0.18, -1, [0.5, 0.02, 0.02]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g;
}
function beam() {
  const W = 48, H = 64, d = new Uint8Array(W * H * 4); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = (i + 0.5) / W - 0.5, z = 1 - (j + 0.5) / H, y = 1 - z; let a = 0; for (const s of [-1, 1]) { const wide = 0.05 + z * 0.2, e = (x - s * (0.1 + z * 0.03)) / wide; a += Math.exp(-e * e) * Math.min(1, z * 9) * Math.max(0, 1 - z) ** 1.3 * (0.35 + 0.65 * y); } d.set([255 * Math.min(1, a) * 0.98, 255 * Math.min(1, a) * 0.96, 255 * Math.min(1, a) * 0.86, 255], (j * W + i) * 4); }
  const t = new THREE.DataTexture(d, W, H); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return new THREE.MeshBasicMaterial({ map: t, color: 0x5c5c5c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, toneMapped: false, fog: false });
}
// the soft dark patch under a vehicle: it stands on the ground in every light and on every device
const FLOOR = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
function ground() {
  const W = 48, H = 96, d = new Uint8Array(W * H * 4); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = Math.abs((i + 0.5) / W - 0.5) * 2, z = ((j + 0.5) / H - 0.5) * 2, e = Math.min(1, Math.max(0, (1 - Math.hypot(Math.max(0, x - 0.35) / 0.65, Math.max(0, Math.abs(z) - 0.62) / 0.38)) / 0.85)); let a = e * e * (3 - 2 * e) * 0.74; for (const c of [-0.52, 0.52]) a = Math.max(a, 0.92 * Math.exp(-(((x - 0.6) / 0.17) ** 2 + ((z - c) / 0.12) ** 2))); d[(j * W + i) * 4 + 3] = Math.round(a * 255); }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return new THREE.MeshBasicMaterial({ map: t, color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, toneMapped: false });
}
const EMPTY = new THREE.BufferGeometry(); EMPTY.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
