// The mirror: one citizen in a small studio of their own, to look at while choosing a face, hair and clothes. Also takes the small portraits.
import * as THREE from 'three';
import { Person } from './people.js';

const damp = THREE.MathUtils.damp, clamp = THREE.MathUtils.clamp, FOV = 20, T = Math.tan((FOV * Math.PI) / 360);
// what the camera looks at: height of the middle above the head's joint (or as a share of the body), how much has to fit in, how far to the side
const VIEW = { body: { all: true, w: 0.95, turn: 0.25 }, face: { up: 0.035, h: 0.41, w: 0.32, turn: 0.16 }, hair: { up: 0.02, h: 0.52, w: 0.42, turn: 0.55 }, chest: { up: -0.3, h: 0.95, w: 0.7, turn: 0.3 } };
const HAZE = '#8d96a1', TOP = '#39404b', FLOOR = '#aab1b8';
const shade = (geo, f) => { const p = geo.attributes.position, c = new Float32Array(p.count * 3), a = new THREE.Color(); for (let i = 0; i < p.count; i++) { f(p.getX(i), p.getY(i), p.getZ(i), a); a.toArray(c, i * 3); } geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo; };

export class Booth {
  constructor({ renderer, people, shadow = true }) {
    this.r = renderer; this.people = people; this.s = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(FOV, 1, 0.05, 60); this.turnTo = VIEW.body.turn; this.turn = 0.9; this.zoom = 1; this.view = 'body'; this.rect = null; this.bin = [];
    const a = new THREE.Color(HAZE), b = new THREE.Color(TOP), f = new THREE.Color(FLOOR), flat = (geo) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false })); this.keep(m); this.s.add(m); return m; };
    flat(shade(new THREE.SphereGeometry(14, 32, 24), (x, y, z, c) => c.copy(a).lerp(b, clamp(y / 9, 0, 1) ** 0.8))); flat(shade(new THREE.RingGeometry(0, 14, 48, 10).rotateX(-Math.PI / 2), (x, y, z, c) => c.copy(f).lerp(a, clamp(Math.hypot(x, z) / 7, 0, 1)))).position.y = -0.004;
    // the soft dark patch under the feet, for devices without shadows too
    const n = 64, px = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const d = Math.hypot((i % n) - 31.5, Math.floor(i / n) - 31.5) / 31.5; px[i * 4 + 3] = 150 * clamp(1 - d, 0, 1) ** 1.7; } const t = new THREE.DataTexture(px, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; const spot = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); spot.position.y = 0.003; this.keep(spot); this.bin.push(t); this.s.add(spot);
    this.key = new THREE.DirectionalLight('#fff0e0', 2.5); this.key.position.set(-1.7, 3.1, 3); const rim = new THREE.DirectionalLight('#dfe9ff', 1.7); rim.position.set(2.2, 2.6, -2.6); this.s.add(this.key, rim);
    if (shadow && renderer.shadowMap.enabled) { this.key.castShadow = true; this.key.shadow.mapSize.set(1024, 1024); Object.assign(this.key.shadow.camera, { left: -1.2, right: 1.2, top: 2.1, bottom: -1.3, near: 1, far: 8 }); this.key.shadow.normalBias = 0.012; this.key.shadow.bias = -0.0004; const g = new THREE.Mesh(new THREE.PlaneGeometry(6, 6).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.32 })); g.receiveShadow = true; this.keep(g); this.s.add(g); }
    // what shines back in eyes, hair and leather: two soft windows in a grey room
    const room = new THREE.Scene(), glow = (w, h, v, at) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v * 0.97), side: THREE.DoubleSide })); m.position.set(...at); m.lookAt(0, 1, 0); room.add(m); }; room.background = new THREE.Color(0.32, 0.33, 0.35); glow(3, 3, 6, [-3, 3, 3]); glow(2, 4, 2.6, [4, 1.5, 1]); glow(6, 6, 1.1, [0, 6, 0]); const pm = new THREE.PMREMGenerator(renderer); this.env = pm.fromScene(room, 0.03); this.s.environment = this.env.texture; this.s.environmentIntensity = 0.85; room.traverse((m) => { m.geometry?.dispose(); m.material?.dispose(); }); pm.dispose();
  }
  keep(m) { this.bin.push(m.geometry, m.material); }
  // look: shared/looks.js, things: what they have on (outfitOf). While one version is being put together, only the newest wish waits
  dress(look, things) { this.want = [look, things]; if (!this.who) { this.who = new Person(this.people, look, things, { fine: true }); this.s.add(this.who.root); this.want = null; this.up = this.who.done; } return this.up; }
  look(view, still) { this.view = VIEW[view] ? view : 'body'; if (!still) { this.turnTo = VIEW[this.view].turn; this.zoom = 1; } }
  spin(a) { this.turnTo += a; }
  closer(k) { this.zoom = clamp(this.zoom * k, 0.55, 1.7); }
  // the part of the picture that nothing lies over, in the units of the page
  free(rect) { this.rect = rect; }
  aim(dt, W, H) {
    const p = this.who, V = VIEW[this.view], J = this.people.J, joint = p?.bones && J ? p.bones.wp[J.head * 3 + 1] : 1.55, tall = joint + 0.27, to = V.all ? { y: tall / 2 - 0.03, h: tall + 0.16, w: V.w } : { y: joint + V.up, h: V.h, w: V.w }, c = (this.at ||= { ...to });
    const k = dt ? 6 : 1e6; for (const q of ['y', 'h', 'w']) c[q] = damp(c[q], to[q], k, dt || 1); this.turn = damp(this.turn, this.turnTo, k, dt || 1); this.near = damp(this.near ?? 1, this.zoom, 9, dt || 1); const R = this.rect && this.rect.w > 20 && this.rect.h > 20 ? this.rect : { x: 0, y: 0, w: W, h: H }, asp = R.w / R.h, d = Math.max(c.h / 2 / T, c.w / 2 / (T * asp)) * this.near;
    // closer than the whole body, the camera goes up to the face
    const y = V.all && this.near < 1 ? c.y + (joint - 0.02 - c.y) * clamp((1 - this.near) * 1.7, 0, 1) : c.y; this.cam.aspect = asp; this.cam.position.set(0, y + d * (V.all ? 0.07 : 0.02), d); this.cam.lookAt(0, y, 0); this.cam.setViewOffset(R.w, R.h, -R.x, -R.y, W, H);
  }
  frame(dt, W, H) {
    const p = this.who, r = this.r; if (!p) return; if (this.want && !p.busy) { const [l, t] = this.want; this.want = null; p.dress(l, t); } this.aim(dt, W, H); p.root.rotation.y = this.turn; const a = ((this.turn + Math.PI * 3) % (Math.PI * 2)) - Math.PI; p.eyeTo = this.view !== 'hair' && Math.abs(a) < 1 ? this.cam.position : null; p.update(dt, 0);
    const e = r.toneMappingExposure, c = r.autoClear; r.toneMappingExposure = 0.92; r.autoClear = true; if (r.shadowMap.enabled) r.shadowMap.needsUpdate = true; r.setRenderTarget(null); r.render(this.s, this.cam); r.toneMappingExposure = e; r.autoClear = c;
  }
  // a small picture of head and shoulders, for lists and cards. Answers with a picture address, or null
  async portrait(who, W = 210, H = 280) {
    const r = this.r, p = who || this.who; if (!p?.mesh || typeof document === 'undefined') return null; const rt = (this.rt ||= new THREE.WebGLRenderTarget(W * 2, H * 2, { samples: 0, colorSpace: THREE.SRGBColorSpace })); rt.isXRRenderTarget = true; rt.texture.internalFormat = 'RGBA8'; // so that the finished colours land in it, as on the screen
    const cam = new THREE.PerspectiveCamera(17.5, W / H, 0.05, 40), y = p.bones.wp[(this.people.J?.head ?? 0) * 3 + 1] || 1.55, ry = p.root.rotation.y, was = this.who, e = r.toneMappingExposure, auto = r.autoClear; cam.position.set(0, y - 0.03, 3.4); cam.lookAt(0, y - 0.19, 0); p.root.rotation.y = 0.22; p.eyeTo = cam.position; if (was && was !== p) was.root.visible = false; this.s.add(p.root); p.fresh = true; p.update(0.01, 0);
    const px = new Uint8Array(W * H * 16); r.toneMappingExposure = 0.92; r.autoClear = true; if (r.shadowMap.enabled) r.shadowMap.needsUpdate = true; r.setRenderTarget(rt); r.render(this.s, cam); r.setRenderTarget(null); r.toneMappingExposure = e; r.autoClear = auto; p.root.rotation.y = ry; if (was) was.root.visible = true; if (p !== was) p.root.removeFromParent();
    await (r.readRenderTargetPixelsAsync ? r.readRenderTargetPixelsAsync(rt, 0, 0, W * 2, H * 2, px) : r.readRenderTargetPixels(rt, 0, 0, W * 2, H * 2, px)); const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = c.getContext('2d'), im = x.createImageData(W, H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) for (let k = 0; k < 4; k++) { const o = (((H - 1 - j) * 2 + 1) * W * 2 + i * 2) * 4 + k, q = o - W * 8; im.data[(j * W + i) * 4 + k] = k === 3 ? 255 : (px[o] + px[o + 4] + px[q] + px[q + 4]) / 4; } x.putImageData(im, 0, 0); return c.toDataURL('image/webp', 0.85);
  }
  // the mirror closes, the studio stays for the next time
  leave() { this.who?.dispose(); this.who = this.want = this.up = this.at = null; this.look('body'); this.turn = 0.9; this.near = 1; }
  dispose() { this.who?.dispose(); this.who = null; this.gone = true; for (const m of this.bin) m.dispose(); this.env.dispose(); this.rt?.dispose(); this.key.shadow?.map?.dispose(); }
}

// Portraits of citizens with a look of their own, one after the other. The twenty looks from before have a picture file each.
export class Portraits {
  constructor(booth) { this.booth = booth; this.have = new Map(); this.line = Promise.resolve(); }
  get(look, things) {
    let p = this.have.get(look); if (!p) { if (this.have.size > 150) this.have.delete(this.have.keys().next().value); p = this.line.then(() => this.take(look, things)); this.line = p.catch(() => {}); this.have.set(look, p); p.then((v) => { if (!v) this.have.delete(look); }, () => this.have.delete(look)); } return p;
  }
  async take(look, things) { const b = this.booth(); if (!b) return null; const who = new Person(b.people, null, []); who.level = 0; who.close = false; who.dress(look, things); try { const ok = await Promise.race([who.done.then(() => true), new Promise((no) => { setTimeout(no, 8000); })]); return ok && !b.gone ? await Promise.race([b.portrait(who), new Promise((no) => { setTimeout(no, 3000); })]) || null : null; } finally { who.dispose(); } }
}
