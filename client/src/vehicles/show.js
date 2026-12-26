// The vehicles in the running game. Near ones are drawn with every seam and lamp, far ones as one simple shape.
import * as THREE from 'three';
import { BUILD } from './models.js';
import { make, seatsOf } from './make.js';
import { geometry, vehicleMaterials } from './material.js';
import { LIGHT } from './mesh.js';
import { plateGeometry, plateMaterial } from './plates.js';

const NEAR = [17, 58], M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), AT = new THREE.Vector3(), EYE = new THREE.Vector3();
export class Garage {
  constructor({ fine = true, far = 1 } = {}) { Object.assign(this, { fine, near: NEAR.map((d) => d * far), kinds: new Map(), parked: new Map(), jobs: new Map(), n: 0, night: 0, open: 0 }); this.shade = ground(); this.wheelMat = vehicleMaterials({ color: '#ffffff', fine: false }).solid; }
  has(type) { return Object.hasOwn(BUILD, type); }
  kind(type) {
    let t = this.kinds.get(type); if (t) return t; const b = BUILD[type]; t = { type, b, lod: [], want: [], L: b.L, W: b.W, H: b.H, R: b.wheels.R, wheels: seatsOf(b), size: Math.hypot(b.L, b.W, b.H) / 2 + 0.3 }; this.kinds.set(type, t); if (b.base) { t.base = this.kind(b.base); this.ask(t, 2); this.ask(t, 1); if (b.art) { const c = document.createElement('canvas'); c.width = 1024; c.height = 256; b.art(c.getContext('2d'), 1024, 256); t.art = new THREE.CanvasTexture(c); t.art.colorSpace = THREE.SRGBColorSpace; t.art.anisotropy = 4; } } else { this.ask(t, 2); this.ask(t, 1); } return t;
  }
  // a level of detail is made beside the game and comes back as numbers
  ask(t, q) {
    if (t.want[q]) return; t.want[q] = true; if (this.worker === undefined) { try { this.worker = typeof Worker === 'undefined' ? null : new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); } catch { this.worker = null; } if (this.worker) { this.worker.onmessage = ({ data }) => { const f = this.jobs.get(data.id); this.jobs.delete(data.id); if (data.e) console.warn('vehicle', data.e); else f?.(data.d); }; this.worker.onerror = () => { const l = [...this.jobs.values()]; this.worker = null; this.jobs.clear(); for (const f of l) f(null); }; } }
    const done = (d) => { d ||= make(t.type, q); const set = {}; for (const [name, p] of Object.entries(d.parts)) set[name] = { solid: p.solid && geometry(p.solid), glass: p.glass && geometry(p.glass) }; t.lod[q] = { set, wheel: d.wheel && geometry(d.wheel), wheel2: d.wheel2 && geometry(d.wheel2) }; if (d.plates.length) t.plates = d.plates; };
    if (!this.worker) return done(null); const id = ++this.n; this.jobs.set(id, done); this.worker.postMessage({ id, type: t.type, q });
  }
  get waiting() { return this.jobs.size; }
  // cars that only stand there share their paint
  paint(color, own) { if (own) return vehicleMaterials({ color, fine: this.fine }); let m = this.parked.get(color); if (!m) this.parked.set(color, (m = vehicleMaterials({ color, fine: this.fine }))); return m; }
}
class Root extends THREE.Object3D { constructor(car) { super(); this.car = car; this.isLOD = true; this.autoUpdate = true; this.rotation.order = 'YXZ'; } update(camera) { this.car.look(camera); } }
export class Vehicle3 {
  // own: this one drives, so it has its own lamps and dents
  constructor(garage, type, color, { own = true, plate = null } = {}) {
    const kit = garage.kind(type), t = (this.t = this.T = kit.base || kit); this.kit = kit.base ? kit : null; this.garage = garage; this.type = type; this.own = own; this.root = new Root(this); this.mats = garage.paint(color, own); this.lights = this.mats.own.uLights.value; this.mats.own.uHalf.value.set(t.W / 2, t.L / 2); this.level = -1; this.plate = plate;
    this.wheels = t.wheels.map(([x, z, w]) => ({ position: new THREE.Vector3(x, (w || t.b.wheels).R, z), R: (w || t.b.wheels).R, flip: x < 0 ? Math.PI : 0, front: z > 0, steer: 0, roll: 0 })); this.body = new THREE.Mesh(EMPTY, this.mats.solid); this.body.castShadow = this.body.receiveShadow = true; this.glass = new THREE.Mesh(EMPTY, this.mats.glass); this.glass.renderOrder = 1; this.turning = new THREE.InstancedMesh(EMPTY, garage.wheelMat, this.wheels.length); this.turning.castShadow = this.turning.receiveShadow = true; this.turning.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), t.size);
    const under = new THREE.Mesh(FLOOR, garage.shade); under.scale.set(t.W + 0.75, 1, t.L + 0.75); under.position.y = 0.022; under.renderOrder = -1; under.userData.shared = true; this.root.add(under); for (const m of [this.body, this.glass, this.turning]) { m.userData.shared = true; m.visible = false; this.root.add(m); } if (this.kit) { this.more = new THREE.Mesh(EMPTY, vehicleMaterials({ map: this.kit.art || null, fine: garage.fine, share: this.mats.own }).solid); this.more.castShadow = this.more.receiveShadow = true; this.more.userData.shared = true; this.more.visible = false; this.root.add(this.more); } this.place(); this.spin = 0; this.roll = this.pitch = this.v = 0; this.dents = 0; this.tails = []; if (own) this.root.userData.own = true;
  }
  get ready() { return !!(this.t.lod[2] || this.t.lod[1]); }
  look(camera) {
    AT.setFromMatrixPosition(this.root.matrixWorld); EYE.setFromMatrixPosition(camera.matrixWorld); const d = AT.distanceTo(EYE), [a, b] = this.garage.near, k = this.level; let q = d < a * (k === 0 ? 1.12 : 1) ? 0 : d < b * (k >= 0 && k < 2 ? 1.08 : 1) ? 1 : 2; const l = this.t.lod; if (q === 0 && !this.t.want[0]) this.garage.ask(this.t, 0); if (!l[q]) q = q === 0 ? (l[1] ? 1 : 2) : q === 1 ? (l[2] ? 2 : 1) : 1; if (!l[q] || q === this.level) return; this.show(q);
    if (this.kit && q === 0 && !this.kit.want[0]) this.garage.ask(this.kit, 0);
  }
  show(q) {
    this.level = q; const l = this.t.lod[q], s = l.set.body; this.body.geometry = s.solid; this.body.visible = true; this.glass.visible = !!s.glass; if (s.glass) this.glass.geometry = s.glass; this.turning.visible = !!l.wheel; if (l.wheel) this.turning.geometry = l.wheel;
    if (this.more) { const x = this.kit.lod[q] || this.kit.lod[1] || this.kit.lod[2], g = x?.set.body?.solid; this.more.visible = !!g; if (g) this.more.geometry = g; if (!this.kit.lod[q]) this.level = -1; }
    if (q < 2 && this.plate && this.t.plates) { this.sign ||= this.root.add(Object.assign(new THREE.Mesh(plateGeometry(this.plate.text, this.t.plates, this.plate.yellow), plateMaterial()), { receiveShadow: true })) && this.root.children[this.root.children.length - 1]; } if (this.sign) this.sign.visible = q < 2;
  }
  place() { this.wheels.forEach((w, i) => { E.set(w.flip ? -w.roll : w.roll, w.steer + w.flip, 0); Q.setFromEuler(E); M4.compose(w.position, Q, ONE); this.turning.setMatrixAt(i, M4); }); this.turning.instanceMatrix.needsUpdate = true; }
  // v: speed m/s, st: steering -1..1. own: the physics of the car you drive. turn, tip: how fast somebody else's car turns, and the slope it stands on
  update(dt, v = 0, st = 0, siren = false, t = 0, own = null, turn = 0, tip = 0) {
    const acc = dt > 0 ? (v - this.v) / dt : 0, two = this.wheels.length === 2, n = this.wheels.length; this.v = v; const step = v * dt; let moved = Math.abs(step) > 1e-5 || Math.abs(st - (this.st || 0)) > 0.004; this.st = st;
    this.wheels.forEach((w, i) => { const o = own?.wheels[n === 4 ? [1, 0, 3, 2][i] : i]; w.steer = w.front ? st * 0.5 : 0; if (!(own?.hand && !w.front && Math.abs(v) > 1)) w.roll = (w.roll + step / w.R) % 6.283185; if (o && !two) { const y = w.R + o.up; if (Math.abs(y - w.position.y) > 5e-4) { w.position.y = y; moved = true; } } }); if (moved && this.level < 2) this.place();
    const d = THREE.MathUtils; if (own) { this.pitch = -Math.atan(own.pitch); this.roll = two ? own.roll : Math.atan(own.roll); } else { this.pitch = d.damp(this.pitch, d.clamp(-acc * 0.0045, -0.035, 0.045) - tip, 7, dt); this.roll = d.damp(this.roll, two ? d.clamp(-Math.atan((v * turn) / 9.81), -0.85, 0.85) : d.clamp(v * turn * 0.0052, -0.075, 0.075), 7, dt); } this.root.rotation.x = this.pitch; this.root.rotation.z = this.roll;
    const L = this.lights, night = this.garage.night, on = this.driven !== false, blink = on && Math.abs(v) < 8 && Math.abs(st) > 0.45 && (t * 1.5) % 1 < 0.55; L[LIGHT.head] = on ? night * 7 : 0; L[LIGHT.day] = on ? 2.4 : 0; L[LIGHT.tail] = on && night > 0.05 ? 1.6 : 0; L[LIGHT.brake] = (own ? own.braking : acc < -1.5 && v > 0.3) ? 6 : on && night > 0.05 ? 0.7 : 0; L[LIGHT.left] = blink && st > 0 ? 5 : 0; L[LIGHT.right] = blink && st < 0 ? 5 : 0; L[LIGHT.back] = v < -0.3 ? 4 : 0; L[LIGHT.cabin] = on ? 0.4 + night * 0.6 : 0; L[LIGHT.sign] = 0.25 + night * 2.4;
    const f = (t * 2.2) % 1; L[LIGHT.red] = siren ? (f < 0.12 || (f > 0.2 && f < 0.32) ? 14 : 0.3) : 0.05; L[LIGHT.blue] = siren ? (f > 0.5 && (f < 0.62 || (f > 0.7 && f < 0.82)) ? 14 : 0.3) : 0.05; L[LIGHT.amber] = siren ? (f < 0.3 ? 9 : 0.4) : 0.1;
  }
  // two bits for each of the eight parts of the body, 0 = whole .. 3 = crumpled. The graphics card bends the skin
  dent(n) { if (n === this.dents || !this.own) return; this.dents = n; for (let i = 0; i < 8; i++) this.mats.own.uDent.value[i] = (n >> (i * 2)) & 3; }
  dispose() { this.root.removeFromParent(); this.turning.dispose(); this.sign?.geometry.dispose(); if (this.own) { this.mats.solid.dispose(); this.mats.glass.dispose(); } this.more?.material.dispose(); }
}
// the soft dark patch under a vehicle: it stands on the ground in every light and on every device
const FLOOR = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
function ground() {
  const W = 48, H = 96, d = new Uint8Array(W * H * 4); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = Math.abs((i + 0.5) / W - 0.5) * 2, z = ((j + 0.5) / H - 0.5) * 2, e = Math.min(1, Math.max(0, (1 - Math.hypot(Math.max(0, x - 0.35) / 0.65, Math.max(0, Math.abs(z) - 0.62) / 0.38)) / 0.85)); let a = e * e * (3 - 2 * e) * 0.74; for (const c of [-0.52, 0.52]) a = Math.max(a, 0.92 * Math.exp(-(((x - 0.6) / 0.17) ** 2 + ((z - c) / 0.12) ** 2))); d[(j * W + i) * 4 + 3] = Math.round(a * 255); }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return new THREE.MeshBasicMaterial({ map: t, color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, toneMapped: false });
}
const EMPTY = new THREE.BufferGeometry(); EMPTY.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
