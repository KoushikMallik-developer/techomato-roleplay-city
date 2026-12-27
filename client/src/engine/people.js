// People: rigged models (Microsoft Rocketbox, MIT) with one shared set of moves per body type.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { measure, dress } from './wear.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const fetchBuf = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.arrayBuffer(); };
export function readClips(buf) {
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), data = new Int16Array(buf, 4 + n), out = {};
  for (const [name, c] of Object.entries(head.clips)) {
    const tracks = c.tr.map(([node, pos, m, off]) => { const w = pos ? 3 : 4, t = new Float32Array(m), v = new Float32Array(m * w), k = pos ? 1 / 8000 : 1 / 32767; for (let i = 0; i < m; i++) t[i] = m > 1 ? (i / (m - 1)) * c.dur : 0; for (let i = 0; i < v.length; i++) v[i] = data[off + i] * k; return pos ? new THREE.VectorKeyframeTrack(`${node}.position`, t, v) : new THREE.QuaternionKeyframeTrack(`${node}.quaternion`, t, v); });
    out[name] = new THREE.AnimationClip(name, c.dur, tracks); out[name].speed = c.speed || 0;
  }
  return out;
}
export class People {
  constructor({ base = '', load = fetchBuf } = {}) { this.base = base; this.load = load; this.models = new Map(); this.clips = {}; this.gltf = new GLTFLoader(); this.gltf.setMeshoptDecoder(MeshoptDecoder); }
  moves(g) { return (this.clips[g] ||= this.load(`${this.base}/assets/people/anims_${g}.bin`).then(readClips)); }
  model(look) {
    if (!this.models.has(look)) this.models.set(look, (async () => {
      const [buf, clips] = await Promise.all([this.load(`${this.base}/assets/people/${look}.glb`), this.moves(/_m\d*$/.test(look) ? 'm' : 'f')]), g = await this.gltf.parseAsync(buf, '');
      g.scene.traverse((o) => { if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; const m = o.material; m.envMapIntensity = 0.9; m.metalness = 0; if (/opacity/.test(m.name) || m.transparent) { m.transparent = false; m.alphaTest = 0.4; m.side = THREE.DoubleSide; } });
      return { scene: g.scene, clips, info: /^citizen/.test(look) ? measure(g.scene, look) : null };
    })());
    return this.models.get(look);
  }
}
const ahead = new THREE.Vector3(), ONCE = new Set(['wave', 'cheer']);
export class Person {
  constructor(people, look) { this.people = people; this.root = new THREE.Group(); this.a = 'idle'; this.speed = 0; this.setLook(look); }
  async setLook(look) {
    if (this.look === look) return; this.look = look; const m = await this.people.model(look).catch((e) => { console.warn('could not load', look, e); return null; }); if (!m || this.look !== look || this.gone) return;
    this.body?.removeFromParent(); this.body = SkeletonUtils.clone(m.scene); this.root.add(this.body); this.mixer = new THREE.AnimationMixer(this.body); this.act = {}; this.clips = m.clips; this.info = m.info; dress(this.body, m.info, this.worn); this.cur = null; this.play(this.a, true); this.mixer.update(Math.random() * 3);
  }
  wear(w) { const k = JSON.stringify(w || {}); if (k === this.wornKey) return; this.wornKey = k; this.worn = w; if (this.body) dress(this.body, this.info, w); }
  play(a, now) {
    const k = this.clips?.[a] ? a : 'idle'; this.a = a; if (!this.mixer) return; if (this.cur === k) return;
    const n = (this.act[k] ||= this.mixer.clipAction(this.clips[k])), o = this.cur && this.act[this.cur]; n.reset(); n.enabled = true; if (ONCE.has(k)) { n.setLoop(THREE.LoopPingPong, 40); } n.setEffectiveWeight(1).play(); if (o && !now) n.crossFadeFrom(o, 0.22, false); else o?.stop(); this.cur = k;
  }
  // in a crowd: people you cannot see are not drawn, and those far away move in fewer steps. eye: the camera
  watch(eye, dt, sp) {
    const p = this.root.position, x = p.x - eye.position.x, z = p.z - eye.position.z, d = Math.hypot(x, z); eye.getWorldDirection(ahead); if (d > 10 && (x * ahead.x + z * ahead.z) / d < 0.2 && Math.abs(ahead.y) < 0.7) this.root.visible = false;
    this.owed = (this.owed || 0) + dt; this.turn = (this.turn ?? Math.floor(Math.random() * 8)) + 1; const every = !this.root.visible ? 8 : d > 70 ? 4 : d > 30 ? 2 : 1; if (this.turn % every) return; const all = Math.min(0.5, this.owed); this.owed = 0; this.update(all, sp);
  }
  // sp: ground speed in m/s, so feet do not slide
  update(dt, sp = 0) {
    if (!this.mixer) return; const c = this.act[this.cur]; if (c) c.timeScale = this.cur === 'walk' || this.cur === 'run' ? Math.max(0.5, sp / (this.clips[this.cur].speed || 1.4)) : 1;
    const flat = this.a === 'down' || this.a === 'hurt' || this.a === 'bed' ? 1 : 0; this.fall = THREE.MathUtils.damp(this.fall ?? flat, flat, 6, dt); this.body.rotation.x = -this.fall * 1.5; this.body.position.set(0, this.fall * 0.14, this.fall * 0.85); this.mixer.update(dt);
  }
  dispose() { this.gone = true; this.root.removeFromParent(); this.mixer?.stopAllAction(); this.body?.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); }
}
export function nameTag(name, id, color = '#ffffff') {
  const c = document.createElement('canvas'), f = '700 40px "Barlow Condensed", Arial, sans-serif', x = c.getContext('2d'); x.font = f; const a = x.measureText(name).width, t = id === '' ? '' : `#${id}`, b = x.measureText(t).width; c.width = Math.ceil(a + b) + (t ? 62 : 48); c.height = 64; const y = c.getContext('2d'); y.font = f; y.textBaseline = 'middle';
  y.fillStyle = 'rgba(18,19,23,.72)'; y.beginPath(); y.roundRect(0, 2, c.width, 60, 30); y.fill(); y.fillStyle = color; y.fillText(t, 22, 34); y.fillStyle = '#ffffff'; y.fillText(name, (t ? 36 : 24) + b, 34);
  const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: m, transparent: true, depthWrite: false, toneMapped: false })); const h = 0.19; s.scale.set((h * c.width) / 64, h, 1); s.position.y = 2.04; s.renderOrder = 5; return s;
}
