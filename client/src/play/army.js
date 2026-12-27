// The army base on this screen: the gate that is shut for whoever may not come in, the run over the training course, and one lane of the shooting range.
// The server decides who comes in, which points count and what every shot is worth. Here it is only drawn and steered.
import * as THREE from 'three';
import { Kit } from '../engine/kit.js';
import { shut } from '../engine/body.js';
import { PLACES } from '../../../shared/city.js';
import { COURSE, EYE, GATE, RANGE, boardAt, sway } from '../../../shared/army.js';
import { set, state } from '../store.js';

const A = PLACES.army, FOV = 11, DROP = 14, turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const disc = (r, color, z) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshBasicMaterial({ color })); m.position.z = z; return m; };
export class Army {
  constructor(g) { this.g = g; this.aim = null; this.run = null; this.open = 1; this.at = 0; this.people = false; }
  dispose(o) { o.removeFromParent(); o.traverse((q) => { q.geometry?.dispose(); if (q.material?.isMeshBasicMaterial || q.material?.userData.own) q.material.dispose(); }); }

  /* ---------- the gate ---------- */
  leaves() {
    const G = new THREE.Group(), k = new Kit(), w = GATE.W / 2, h = 2.7, C = '#4b5438'; k.box('paint', 0, 0.12, 0, w, 0.16, 0.14, C); k.box('paint', 0, h - 0.1, 0, w, 0.12, 0.12, C); k.box('paint', 0, 1.35, 0, w, 0.08, 0.08, C);
    for (let i = 0; i <= 24; i++) k.box('paint', -w / 2 + (i / 24) * w, 0.2, 0, i % 24 ? 0.045 : 0.14, h - 0.2, i % 24 ? 0.045 : 0.14, C); k.box('paint', 0, 1.0, 0.05, 1.5, 0.8, 0.03, '#efe6cf'); for (let i = -2; i <= 2; i++) k.box('paint', i * 0.3, 1.0, 0.068, 0.15, 0.8, 0.004, '#b3331f');
    const one = k.build(this.g.mats); for (const s of [-1, 1]) { const m = s < 0 ? one : one.clone(); m.position.set((s * w) / 2, 0, 0); G.add(m); } G.position.set(GATE.x, GATE.y0 + 1, GATE.z); this.g.scene.add(G); return G;
  }
  gate(dt, me) {
    const mine = !!state.me?.base, d = Math.hypot(me.x - GATE.x, me.z - GATE.z); if (mine || this.g.inside) shut.delete(GATE); else shut.add(GATE); // whoever is outside runs into it, on foot and in a car
    if (d > 170 || this.g.inside) { if (this.wings) this.wings.visible = false; return; } if (!this.wings) this.wings = this.leaves(); this.wings.visible = true;
    if ((this.at -= dt) < 0) { this.at = 0.3; const near = (p, r) => Math.hypot(p.x - GATE.x, p.z - GATE.z) < r; this.pass = (mine && d < 16) || [...this.g.people.values()].some((p) => !p.car && p.a !== 'down' && near(p.o.root.position, 4)) || [...this.g.cars.values()].some((c) => c.d && near(c.o.root.position, 11)); }
    const to = this.pass ? 1 : 0; if (Math.abs(to - this.open) < 0.001) return; this.open += Math.sign(to - this.open) * Math.min(dt * 0.6, Math.abs(to - this.open)); const w = GATE.W / 2; this.wings.children.forEach((m, i) => { m.position.x = (i ? 1 : -1) * (w / 2 + this.open * (w - 0.3)); });
  }

  /* ---------- the training course ---------- */
  on_course(m) {
    if (m.i === null) { const was = this.run; this.run = null; set({ course: null }); if (m.ms) { this.g.sound.paid(); set({ panel: 'drill', target: null, drill: { kind: 'course', ...m } }); } else if (m.why && was) this.g.say(m.why, 'bad'); return; }
    const now = performance.now(); if (m.wait) { this.run = { at: now + m.wait, i: 0 }; set({ course: { at: this.run.at, i: 0, n: m.n, best: m.best }, panel: null }); this.g.sound.call(); setTimeout(() => this.run && this.g.sound.whistle(), m.wait); return; }
    if (!this.run) return; this.run.i = m.i; this.g.sound.ring(); set({ course: { ...state.course, i: m.i, at: now - m.ms, split: m.ms } });
  }
  goal() { return this.run ? COURSE.points[this.run.i] : null; }

  /* ---------- the shooting range ---------- */
  on_range(m) { // first the lane is made ready: a screen of canvas goes up behind the board, and the sight comes to the eye
    const L = A.range.lanes[m.lane], b = boardAt(m.lane, 0, 0), h = Math.atan2(b.x - L.x, b.z - L.z), G = new THREE.Group(); document.activeElement?.blur?.();
    const k = new Kit(), foot = b.y - EYE - 0.1; for (let i = 0; i < 14; i++) k.box('timber_planks', -2.1 + i * 0.323, 0, 0, 0.31, 2.7 + (i % 3) * 0.04, 0.07, ['#a08a62', '#93805c', '#ab946a'][(i * 5) % 3]); for (const s of [-1.5, 0, 1.5]) k.box('timber_planks', s, 0, -0.09, 0.12, 2.9, 0.12, '#6e5c3e'); // a wall of planks behind the board
    const back = k.build(this.g.mats); back.position.set(b.x, foot, b.z - 0.14); const board = new THREE.Group(); board.add(new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ color: '#f2ead6' })));
    for (let i = 0; i < 10; i++) board.add(disc(RANGE.rings * (10 - i), i < 3 ? (i % 2 ? '#f2ead6' : '#d9cfb4') : i < 6 ? (i % 2 ? '#2b2e2c' : '#3a3f3b') : i < 8 ? (i % 2 ? '#2f6f8f' : '#3d86aa') : i === 8 ? '#d63d22' : '#ffd35a', 0.004 + i * 0.002)); G.add(back, board); this.g.scene.add(G); this.g.walk.x = L.x; this.g.walk.z = L.z; this.g.walk.h = h; this.g.yaw = h;
    this.aim = { lane: m.lane, seed: m.seed, at: performance.now() + m.wait, h, yaw: h, pitch: 0, n: 0, last: -9, kick: 0, G, board, holes: [], gun: this.rifle(), smoke: 0 }; G.add(this.aim.gun); this.aim.pitch = Math.atan2(b.y - L.y - EYE, Math.abs(b.z - L.z)); set({ range: { at: this.aim.at, n: 0, sum: 0, hits: [], best: m.best }, panel: null, near: null }); this.g.sound.call();
  }
  // the sight of the rifle as the eye sees it: a round window at the back, a post in a ring at the front, and the top of the barrel. It hangs on the camera
  rifle() {
    const G = new THREE.Group(), M = (c) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0.5 }); m.userData.own = true; return m; }, dark = M('#23262a'), steel = M('#3a3f45'), add = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, -z); G.add(o); return o; };
    add(new THREE.TorusGeometry(0.043, 0.0052, 10, 48), dark, 0, 0, 0.42); add(new THREE.BoxGeometry(0.012, 0.06, 0.012), dark, 0, -0.076, 0.42);
    add(new THREE.TorusGeometry(0.0215, 0.0019, 8, 40), steel, 0, 0, 0.86); add(new THREE.BoxGeometry(0.0042, 0.0225, 0.004), dark, 0, -0.01125, 0.86); add(new THREE.BoxGeometry(0.0022, 0.0022, 0.0042), new THREE.MeshBasicMaterial({ color: '#ff6a3a' }), 0, -0.0011, 0.858);
    const pipe = new THREE.CylinderGeometry(0.011, 0.013, 0.62, 20).rotateX(Math.PI / 2); add(pipe, steel, 0, -0.037, 0.66); add(new THREE.BoxGeometry(0.03, 0.02, 0.34), dark, 0, -0.056, 0.56);
    const fire = add(new THREE.CircleGeometry(0.05, 24), new THREE.MeshBasicMaterial({ color: '#ffd9a0', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), 0, -0.03, 1.05); const mist = add(new THREE.CircleGeometry(0.07, 24), new THREE.MeshBasicMaterial({ color: '#d9dadb', transparent: true, opacity: 0, depthWrite: false }), 0, 0, 1.2); G.userData = { fire, mist }; G.renderOrder = 5; return G;
  }
  now() { return (performance.now() - this.aim.at) / 1000; }
  turn(dx, dy) { const a = this.aim, lim = (v, r) => Math.max(-r, Math.min(r, v)); a.yaw = a.h + lim(turn(a.yaw - dx * 0.00019 - a.h), 0.16); a.pitch = lim(a.pitch - dy * 0.00019, 0.09); }
  fire() {
    const a = this.aim, s = a && this.now(); if (!a || s < 0 || s < a.last + RANGE.gap + 0.03 || a.n >= RANGE.shots || a.sentN > a.n) return; a.last = s; a.sentN = a.n + 1; a.kick = 1; this.g.sound.shot(1); this.g.net.send({ t: 'rangeShot', s: +s.toFixed(3), yaw: +a.yaw.toFixed(6), pitch: +a.pitch.toFixed(6) }); setTimeout(() => { if (this.aim === a && a.sentN > a.n) a.sentN = a.n; }, 1500);
  }
  stop() { if (this.aim) { this.g.net.send({ t: 'rangeEnd' }); this.down(); } }
  down() { const a = this.aim; if (!a) return; this.aim = null; this.dispose(a.G); const c = this.g.cam; c.fov = 58; c.updateProjectionMatrix(); set({ range: null }); }
  on_rangeHit(m) { const a = this.aim; if (!a) return; a.n = m.n; if (Math.hypot(m.u, m.v) < 0.9) { const h = new THREE.Group(), n = 9; for (const [r, c, z] of [[0.034, '#c9b88f', 0.03], [0.021, '#0d0e10', 0.0305]]) { const s = new THREE.Shape(); for (let i = 0; i <= n; i++) { const q = (i / n) * 6.2832, w = r * (0.78 + 0.44 * Math.abs(Math.sin(i * 7.3 + m.n * 3.1)) * (i % n ? 1 : 0)); s[i ? 'lineTo' : 'moveTo'](Math.cos(q) * w, Math.sin(q) * w); } const o = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: c })); o.position.z = z + m.n * 0.001; h.add(o); } h.position.set(m.u, m.v, 0); a.board.add(h); /* torn paper around a hole */ } set({ range: { ...state.range, n: m.n, sum: m.sum, hits: [...state.range.hits, m] } }); if (m.score >= 9) setTimeout(() => this.g.sound.ring(), 130); }
  on_rangeBang(m) { const L = A.range.lanes[m.lane], w = this.g.walk; if (L && w) this.g.sound.shot(Math.max(0, 1 - Math.hypot(L.x - w.x, L.z - w.z) / 95) * 0.8); }
  on_rangeDone(m) { const hits = state.range?.hits || []; if (this.aim) this.down(); if (!m.hits.length) return; this.g.sound[m.pass ? 'paid' : 'call'](); set({ panel: 'drill', target: null, drill: { kind: 'range', ...m, marks: hits } }); document.exitPointerLock?.(); }
  // the eye behind the sight. It stands in the lane, looks down it through the sight, breathes, and is thrown up a little by each shot
  view(cam, dt) {
    const a = this.aim, L = A.range.lanes[a.lane], s = this.now(), t = Math.max(0, s), up = Math.max(0, Math.min(1, (s + 2.4) / 0.7)), b = boardAt(a.lane, a.n, t), [u, v] = sway(a.seed, t); a.board.position.set(b.x, b.y, b.z); a.kick *= Math.exp(-11 * dt); const Y = a.yaw + u, P = a.pitch + v + a.kick * 0.012 * (a.kick > 0.02);
    cam.position.set(L.x, L.y + EYE, L.z); cam.lookAt(L.x + Math.sin(Y) * Math.cos(P), L.y + EYE + Math.sin(P), L.z + Math.cos(Y) * Math.cos(P)); const fov = 40 + (FOV - 40) * up * up * (3 - 2 * up); if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    this.g.self.root.visible = false; const G = a.gun, { fire, mist } = G.userData, k = a.kick; cam.updateMatrixWorld(); G.position.copy(cam.position); G.quaternion.copy(cam.quaternion); G.translateY(k * 0.004 - (1 - up) * 0.12); G.translateZ(k * 0.05); G.rotateX(k * 0.012); G.rotateZ(Math.sin(t * 0.9 + a.seed) * 0.006); // the hands move with the breath, the middle of the picture stays where the shot goes
    fire.material.opacity = k > 0.72 ? 0.9 : 0; fire.scale.setScalar(0.7 + k * 0.6); a.smoke = k > 0.9 ? 1 : a.smoke * Math.exp(-2.2 * dt); mist.material.opacity = a.smoke * 0.3; mist.scale.setScalar(1.9 - a.smoke); mist.position.y = 0.05 * (1 - a.smoke);
    if (s > RANGE.time + 0.2 && !a.over) { a.over = true; this.g.net.send({ t: 'rangeEnd' }); if (!a.n) this.down(); }
  }
  key(code) { if (code === 'KeyE' || code === 'Space') this.fire(); else if (['KeyF', 'KeyQ', 'Escape'].includes(code)) this.stop(); }
  update(dt, me) { this.gate(dt, me); if (this.aim && (this.g.ride || this.g.down || this.g.inside || Math.hypot(me.x - A.range.lanes[this.aim.lane].x, me.z - A.range.lanes[this.aim.lane].z) > 2.4)) this.down(); if (this.run && Math.hypot(me.x - A.training.start.x, me.z - A.training.start.z) > 260 + DROP) { this.run = null; set({ course: null }); } }
}
