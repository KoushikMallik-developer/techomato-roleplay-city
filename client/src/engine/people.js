// The citizens. Each is one skinned mesh, put together from a body, a head, hair and everything they wear (see figure/), and moved by mixing a few movements.
import * as THREE from 'three';
import { fetchBuf } from './figure/data.js';
import { Crew } from './figure/crew.js';
import { Stack } from './figure/stack.js';
import { figureMaterial } from './figure/skin.js';
import { styleOf } from './figure/style.js';
import { readMoves, sample, Bones } from './figure/rig.js';
import { ACTS, HOLD } from './figure/acts.js';
import { item, fitItem } from './figure/items.js';

// pictures: how large, and how many of them, for people close by, for everybody else, and for what all share
const TIERS = { studio: { near: [1024, 60], far: [512, 4], base: [512, 60] }, high: { near: [1024, 22], far: [256, 230], base: [512, 42] }, medium: { near: [512, 36], far: [256, 200], base: [512, 42] }, low: { near: [512, 20], far: [128, 220], base: [256, 42] } };
const LOD = { high: [11, 38], medium: [8, 28], low: [6, 20] }, STEP = { walk: 1.79, walk_f: 1.6, jog: 3.1, run: 4.5, limp: 0.95 };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, damp = THREE.MathUtils.damp;
const ATTR = [['position', 'pos', 3, false], ['normal', 'nor', 4, true], ['uv', 'uv', 2, true], ['part', 'part', 4, false], ['lid', 'lid', 4, true], ['say', 'say', 4, true], ['grin', 'grin', 4, true], ['uv2', 'uv2', 2, true], ['skinIndex', 'bone', 4, false], ['skinWeight', 'weight', 4, true]];
const ARMS = /^(clavicle|upperarm|lowerarm|hand|thumb|index|middle|ring|pinky)/, BALL = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.2);

export class People {
  constructor({ base = '', load, renderer = null, tier = 'high', pixels, worker } = {}) {
    this.base = base; this.load = load || fetchBuf; this.crew = new Crew({ base, load, pixels, worker }); this.tier = tier; this.clips = {}; this.all = new Set(); this.ground = null; if (renderer) this.on(renderer);
    this.ready = this.load(`${base}/assets/people/moves.bin`).then((b) => { Object.assign(this.clips, readMoves(b)); this.more(); }); this.ready.catch((e) => console.warn('people: movements missing', e));
  }
  more() { return (this.rest ||= this.load(`${this.base}/assets/people/moves2.bin`).then((b) => { Object.assign(this.clips, readMoves(b)); }, () => {})); } // work, sport and fighting come a moment later
  on(renderer) { const t = TIERS[this.tier] || TIERS.high, make = (dir, [size, count]) => new Stack({ renderer, crew: this.crew, dir, size, count }); this.near = make(`fine/${t.near[0]}`, t.near); this.far = make(`fine/${Math.max(256, t.far[0])}`, t.far); this.shared = make('layers', t.base); this.lod = LOD[this.tier] || LOD.high; }
  // once in each frame: pictures go to the graphics card, one large or two small ones
  tick() { const a = this.shared?.flush(1); if (!a && !this.near?.flush(1)) this.far?.flush(this.tier === 'high' ? 1 : 2); }
  get waiting() { return !this.near || this.shared.wait.length + this.near.wait.length + this.far.wait.length > 0; }
  // a tiny piece of a person, to build the program for the graphics card ahead of time
  speck() { const g = new THREE.BufferGeometry(); for (const [n, , w, norm] of ATTR) g.setAttribute(n, new THREE.BufferAttribute(n === 'position' ? new Float32Array([0, 0, 0, 0.01, 0, 0, 0, 0.01, 0]) : n === 'uv' || n === 'uv2' ? new Uint16Array(3 * w) : n === 'part' || n.startsWith('skin') ? new Uint8Array(3 * w) : new Int8Array(3 * w), w, norm)); const m = figureMaterial(); m.userData.u.uTex.value = this.shared?.tex; m.userData.u.uFine.value = this.near?.tex || null; const s = new THREE.SkinnedMesh(g, m), b = new Bones([-1]); b.fit(new Float32Array(3), new Float32Array([0, 0, 0, 1])); b.begin(); b.finish(); s.bindMode = 'detached'; s.skeleton = b; s.frustumCulled = false; s.boundingSphere = BALL; s.castShadow = s.receiveShadow = true; return s; }
  dispose() { for (const p of [...this.all]) p.dispose(); this.crew.close(); for (const s of [this.near, this.far, this.shared]) s?.dispose(); }
}

let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const MASKS = new Map(); // which bones listen to a movement of the arms: all of the arms, a little of the chest
const maskOf = (names) => { let m = MASKS.get(names); if (!m) { m = new Float32Array(names.length); names.forEach((n, i) => { m[i] = ARMS.test(n) ? 1 : n === 'spine_03' ? 0.35 : n === 'neck_01' || n === 'head' ? 0.5 : 0; }); MASKS.set(names, m); } return m; };
const ahead = new THREE.Vector3();

export class Person {
  // look: how they are (shared/looks.js). things: what they wear, [{ part, n, a, b, r }] (shared/outfit.js). fine: always with the best pictures (you, and the person in the mirror)
  constructor(people, look, things = [], { fine = false } = {}) {
    this.people = people; this.root = new THREE.Group(); this.a = 'idle'; this.fine = fine; this.level = fine ? 0 : 2; this.close = fine; this.phase = rnd(); this.sp = 0; this.on = []; this.arm = []; this.life = rnd() * 40; this.blinkAt = 1 + rnd() * 4; this.stand = 0; this.standAt = 12 + rnd() * 20; this.gaze = { x: 0, y: 0 }; this.gazeAt = 2 + rnd() * 4; this.head = { x: 0, y: 0 }; this.lean = 0; this.tilt = 0; this.drop = 0; this.feet = [0, 0]; this.done = new Promise((ok) => { this.shown = ok; }); people.all.add(this); if (look) this.dress(look, things);
  }
  /* ---------- how they look ---------- */
  dress(look, things = []) { const k = look + JSON.stringify(things); if (k === this.key) return; this.key = k; this.code = look; this.things = things; this.f = look[0] === 'f'; this.make(); }
  async make() {
    if (this.gone || !this.people.near) return; const my = (this.job = (this.job || 0) + 1), P = this.people, st = styleOf(this.code, this.things), from = this.level, stack = this.close && P.near.fits(st.fine) ? P.near : P.far; if (this.close && stack === P.far) this.patience = this.life + 3 + rnd() * 2; let geo, pics = {}, fine = {};
    this.busy = true; try { const spec = { shape: st.shape, head: st.head, wear: st.wear.map(({ part, n }) => ({ part, n })), from }; [geo, pics, fine] = await Promise.all([P.crew.person(spec), P.shared.take(st.pics), stack.take(st.fine), P.ready]); } catch (e) { if (!this.gone) { console.warn('a citizen could not be drawn', e?.message || e); if (my === this.job) setTimeout(() => { if (my === this.job && !this.gone) this.make(); }, 15000); } }
    const giveBack = () => { P.shared.give(st.pics); stack.give(st.fine); }; if (my !== this.job || this.gone || !geo) { if (geo) giveBack(); if (my === this.job) this.busy = false; return; } this.busy = false;
    const g = new THREE.BufferGeometry(); for (const [n, k, w, norm] of ATTR) g.setAttribute(n, new THREE.BufferAttribute(geo[k], w, norm)); g.boundingSphere = BALL; const m = this.mat || (this.mat = figureMaterial()), u = m.userData.u; u.uFine.value = stack.tex; u.uTex.value = P.shared.tex; st.paint(u, (n) => pics[n], (n) => fine[n], geo); this.lack = [...Object.values(pics), ...Object.values(fine)].some((n) => !n); if (this.lack) this.lackAt = this.life + (0.7 + (this.dist || 0) / 5) * Math.min(6, (this.tries = (this.tries || 0) + 1)); else this.tries = 0; // a picture is missing: ask again, whoever is nearest first
    const old = this.held3; this.held3 = { giveBack }; if (!this.mesh) { this.mesh = new THREE.SkinnedMesh(g, m); this.mesh.bindMode = 'detached'; this.mesh.frustumCulled = false; this.mesh.boundingSphere = BALL; this.mesh.castShadow = this.mesh.receiveShadow = true; this.bones = new Bones(geo.parent); this.mesh.skeleton = this.bones; this.root.add(this.mesh); } else { this.mesh.geometry.dispose(); this.mesh.geometry = g; }
    this.index = geo.index.map((t) => t && new THREE.BufferAttribute(t, 1)); this.from = from; this.wasNear = stack === P.near; this.pick(); this.bones.fit(geo.joints, geo.rest); this.move3 = geo.move || {}; this.names = P.names ||= this.boneNames(); this.J = P.J ||= Object.fromEntries(P.names.map((n, i) => [n, i])); this.neckY = geo.joints[this.J.neck_01 * 3 + 1]; old?.giveBack(); this.fresh = true; this.pose(0); this.shown(this);
    if (this.want()) this.make();
  }
  boneNames() { return Object.values(this.people.clips)[0]?.bones || []; }
  // is another version of this citizen needed for how far away they are now?
  want() { return !this.gone && !this.busy && this.mesh && (this.level < this.from || (this.close !== this.wasNear && !(this.close && this.life < (this.patience || 0))) || (this.from === 0 && this.level === 2 && !this.fine) || (this.lack && this.life > this.lackAt)); }
  pick() { const l = Math.max(this.level, this.from); if (this.index?.[l] && this.mesh.geometry.index !== this.index[l]) this.mesh.geometry.setIndex(this.index[l]); }
  far(d) { this.dist = d; if (this.fine) return; const [a, b] = this.people.lod || LOD.high, l = this.level, n = d < a * (l > 0 ? 0.9 : 1.15) ? 0 : d < b * (l > 1 ? 0.92 : 1.12) ? 1 : 2, near = d < a * (this.close ? 1.25 : 0.95); if (n === l && near === this.close) { if (near && !this.wasNear && this.want()) this.make(); return; } this.level = n; this.close = near; if (this.mesh) { this.pick(); if (this.want()) this.make(); } }

  /* ---------- what they do ---------- */
  play(a) { if (a === this.a && !this.once) return; const was = this.a; this.a = a; this.once = null; this.t = 0; const s = ACTS[a] || ACTS.idle, C = this.people.clips; this.entry = s.in && C[s.in] && !['down', 'hurt', 'bed'].includes(was) && !this.fresh ? C[s.in] : null; }
  // one short movement (a blow, a shot, waving), then back to what they were doing
  act(a) { this.back = ACTS[this.a]?.go ? 'idle' : this.a; const b = this.back; this.play(a); this.once = b; this.t = 0; for (const x of [...this.on, ...this.arm]) if (x.key === a) x.t = 0; }
  hold(name) { this.h = name || null; }
  // rides or sits: points in the person's own space, metres. { seat, handL, handR, footL, footR, lean, clip, pedal }. null: on foot again
  ride(points) { this.seat = points || null; }
  speak(v) { this.voice = v; } // 0..1, how loud they are right now
  watch(eye, dt, sp) {
    const p = this.root.position, x = p.x - eye.position.x, z = p.z - eye.position.z, d = Math.hypot(x, z); eye.getWorldDirection(ahead); if (d > 10 && (x * ahead.x + z * ahead.z) / d < 0.2 && Math.abs(ahead.y) < 0.7) this.root.visible = false; if ((this.look2 = (this.look2 || 0) + 1) % 10 === 1) this.far(d);
    this.owed = (this.owed || 0) + dt; this.turn = (this.turn ?? Math.floor(rnd() * 8)) + 1; const every = !this.root.visible ? 8 : d > 70 ? 4 : d > 30 ? 2 : 1; if (this.turn % every) return; const all = Math.min(0.5, this.owed); this.owed = 0; this.update(all, sp);
  }
  update(dt, sp = 0) { this.sp = sp; if (this.lack && this.want()) this.make(); if (this.bones && !this.gone) this.pose(dt); }
  // fades a list of movements towards the wanted one
  fade(list, key, clip, dt, secs) {
    let it = list.find((x) => x.key === key && x.clip === clip); if (clip && !it) { it = { key, clip, w: list.length || !this.fresh ? 0 : 1, t: 0 }; list.push(it); } const k = this.fresh ? 1 : dt / secs; for (let i = list.length - 1; i >= 0; i--) { const x = list[i]; x.w = clamp(x.w + (x === it ? k : -k), 0, 1); if (x.w <= 0 && x !== it) list.splice(i, 1); } return it;
  }
  time(x, s, dt) { x.t += dt * (s.rate || 1); const d = x.clip.dur; if (s.turn === 'swing') { const q = x.t % (d * 2); return q > d ? d * 2 - q : q; } if (s.turn === 'stay' || !x.clip.loop) return Math.min(x.t, d - 1e-3); return x.t; }
  pose(dt) {
    const B = this.bones, C = this.people.clips; if (!C.idle || !B?.J) return; const J = this.J, { Q, P, wq, wp } = B; this.life += dt; this.t = (this.t || 0) + dt; let s = ACTS[this.a] || ACTS.idle;
    if (this.once) { const c = C[s.clip || s.arms]; if (c && this.t > c.dur) { const b = this.once; this.once = null; this.play(b); s = ACTS[b] || ACTS.idle; } }
    if (this.entry && this.t > this.entry.dur * 0.97) { this.entry = null; for (const x of this.on) if (x.key === 'in') x.stay = true; }
    // the body: standing, walking and running are one mixture; everything else is a movement of its own
    const seat = this.seat, fly = !seat && this.air ? (this.leapt ??= this.sp > 3 && C.jump_run ? 'leap' : 'air') : (this.leapt = null), body = seat ? C[seat.clip || 'ride'] || C.sit : fly ? (fly === 'leap' ? C.jump_run : C.air) || C.idle : this.entry || (s.clip ? C[s.clip] || C.idle : null), key = seat ? 'seat' : fly || (this.entry ? 'in' : s.clip ? this.a : 'go'), it = this.fade(this.on, key, body, dt, key === 'in' || fly ? 0.12 : this.on.some((x) => x.key === 'in') ? 0.18 : 0.26); B.begin(); let left = 1;
    // coming down: the knees give way, more after a deep fall, less when running on
    if (fly) { this.airT = (this.airT || 0) + dt; this.knock = 0; } else if (this.airT) { this.knock = C.land && this.airT > 0.2 && !seat ? clamp(this.airT * 0.95, 0.25, 0.95) * (this.sp > 2.5 ? 0.35 : 1) : 0; this.knockT = 0; this.airT = 0; } let kw = 0; if (this.knock) { this.knockT += dt; const last = 0.3 + 0.55 * this.knock, q = this.knockT / last; if (q >= 1) this.knock = 0; else { kw = this.knock * (q < 0.12 ? q / 0.12 : 1 - ss(0.25, 1, q)); sample(C.land, C.land.dur * (0.17 + 0.5 * q * this.knock), kw, Q, P); } } const rest = 1 - kw;
    const f = this.f ? '_f' : '';
    if (key === 'go' && !this.on.length) left = 1; else left = clamp(1 - this.on.reduce((a, x) => a + x.w, 0), 0, 1);
    for (const x of this.on) { const sx = x.key === 'in' || x.key === 'seat' ? {} : ACTS[x.key] || {}, w = x.w * x.w * (3 - 2 * x.w); if (w > 0.001) sample(x.clip, this.time(x, sx, dt), w * rest, Q, P); } left *= rest;
    if (left > 0.001) {
      const v = Math.max(0, this.sp), limp = s.limp && C.limp; if (this.life > this.standAt) { this.standAt = this.life + 14 + rnd() * 22; this.stand0 = this.stand; this.stand = this.stands ? this.stands[Math.floor(rnd() * this.stands.length)] : rnd() < 0.5 ? 0 : 1; this.standT = 0; } this.standT = Math.min(1, (this.standT ?? 1) + dt / 1.1);
      const wi = 1 - ss(0.08, 0.7, v), wr = ss(4.2, 6.2, v), wj = ss(1.9, 3.6, v) * (1 - wr), ww = 1 - wi - wr * (1 - wi) - wj * (1 - wi) > 0 ? (1 - wi) * (1 - wr - wj) : 0, walk = limp || C[`walk${f}`] || C.walk, L = limp ? STEP.limp : STEP[`walk${f}`], run = 1 - wi || 1, leg = this.f ? 0.9 : 1, len = (ww * L + wj * (1 - wi) * STEP.jog * leg + wr * (1 - wi) * STEP.run * leg) / run || L; this.phase = (this.phase + (dt * Math.max(v, 0.25)) / len) % 1;
      if (wi > 0.001) { const name = (n) => C[(n ? `idle${n + 1}` : 'idle') + f] || C.idle, k = ss(0, 1, this.standT); sample(name(this.stand), this.life, left * wi * k, Q, P); if (k < 0.999) sample(name(this.stand0 || 0), this.life, left * wi * (1 - k), Q, P); }
      if (ww > 0.001) sample(walk, this.phase * walk.dur, left * ww, Q, P); if (wj > 0.001) sample(C.jog, this.phase * C.jog.dur, left * wj * (1 - wi), Q, P); if (wr > 0.001) sample(C.run, this.phase * C.run.dur, left * wr * (1 - wi), Q, P);
    }
    // the arms may do something of their own
    const armName = seat ? null : s.arms || (s.go && this.h && HOLD[this.h]) || null, ac = armName && C[armName]; const ait = ac || this.arm.length ? this.fade(this.arm, armName ? this.a + armName : '', ac || null, dt, 0.2) : null; if (this.arm.length) { const mask = maskOf(this.names); for (const x of this.arm) { const w = x.w * x.w * (3 - 2 * x.w); for (let j = 0; j < B.B; j++) { const k = 1 - w * mask[j]; if (k < 1) { const e = j * 4; Q[e] *= k; Q[e + 1] *= k; Q[e + 2] *= k; Q[e + 3] *= k; } } const p0 = P[0], p1 = P[1], p2 = P[2]; sample(x.clip, this.time(x, x === ait ? s : {}, dt), w, Q, P, mask); P[0] = p0; P[1] = p1; P[2] = p2; } }
    B.fk();
    // the hips: heavier on slopes and when landing, leaning into bends and speed
    const calm = !seat && s.go ? 1 : 0, h = this.root.rotation.y, dh = dt > 0 ? ((h - (this.h0 ?? h) + Math.PI * 3) % (Math.PI * 2)) - Math.PI : 0; this.h0 = h; const bend = calm && dt > 0 ? clamp((dh / dt) * this.sp * 0.016, -0.16, 0.16) : 0, push = calm && dt > 0 ? clamp(((this.sp - (this.sp0 ?? this.sp)) / dt) * 0.014, -0.10, 0.12) : 0; this.sp0 = this.sp; this.lean = damp(this.lean, bend, 7, dt); this.tilt = damp(this.tilt, push + (this.slope || 0) * 0.35, 6, dt); if (Math.abs(this.lean) > 0.003) this.lift(0, 0, 1, -this.lean); if (Math.abs(this.tilt) > 0.003) this.lift(1, 0, 0, this.tilt);
    if (seat) this.sitting(seat, it?.w ?? 1, dt); else if (fly) { this.drop = 0; } else if (this.people.ground && calm) this.onGround(dt, this.level < 1 || this.fine); else { this.drop = 0; this.feet[0] = this.feet[1] = 0; }
    // eyes and head: looks around, at what it is told, and blinks
    if (this.level < 2) this.face(dt, s, calm || seat); if (seat) this.holding(seat, it?.w ?? 1, dt); // turning the head turns the shoulders too, so the hands come last
    if (this.level < 2) this.hair(dt, dh);
    B.done(); if (this.mesh && this.move3) { const u = this.mat.userData.u.uMove.value, q = this.move3; u.set((this.shut || 0) * 127 * (q.blink || 0), (this.mouth || 0) * 127 * (q.talk || 0), (this.smile ?? 0.14) * 127 * (q.smile || 0), 0); }
    this.carry(s); this.fresh = false;
  }
  // loose hair hangs behind what the body does: it streams back when running or riding, swings out in a turn, bounces with the steps and stirs in the wind
  hair(dt, turn) {
    const r = this.root, p = r.position, S = (this.sways ||= { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, px: p.x, pz: p.z, hy: 0 }), hy = this.bones.wp[this.J.head * 3 + 1], u = this.mat.userData.u.uSway.value; if (this.fresh || dt <= 0) { S.px = p.x; S.pz = p.z; S.hy = hy; return; }
    const s = Math.sin(r.rotation.y), c = Math.cos(r.rotation.y), far = Math.hypot(p.x - S.px, p.z - S.pz) > 2, wx = far ? 0 : (p.x - S.px) / dt, wz = far ? 0 : (p.z - S.pz) / dt, side = wx * c - wz * s, go = wx * s + wz * c, up = clamp((hy - S.hy) / dt, -2, 2), w = 0.005 + 0.0035 * (Math.sin(this.life * 1.1 + p.x) + Math.sin(this.life * 1.9 + 1.3)); S.px = p.x; S.pz = p.z; S.hy = hy;
    const tx = clamp(-side * 0.012, -0.04, 0.04) + clamp((turn / dt) * 0.011, -0.045, 0.045) + w * (0.91 * c - 0.41 * s), tz = clamp(-go * 0.0105, -0.085, 0.03) + w * (0.91 * s + 0.41 * c), ty = clamp(Math.abs(go) * 0.004, 0, 0.035) - up * 0.022, d = Math.min(dt, 0.04);
    for (const [k, v, t] of [['x', 'vx', tx], ['y', 'vy', ty], ['z', 'vz', tz]]) { S[v] += ((t - S[k]) * 95 - S[v] * 8.5) * d; S[k] += S[v] * d; } u.set(S.x, S.y, S.z, this.neckY || 0);
  }
  // turns the whole body round the ground
  lift(x, y, z, a) { const B = this.bones, s = Math.sin(a / 2), w = Math.cos(a / 2), p = B.wp, o = 3, vx = p[o], vy = p[o + 1], vz = p[o + 2], tx = 2 * (y * s * vz - z * s * vy), ty = 2 * (z * s * vx - x * s * vz), tz = 2 * (x * s * vy - y * s * vx); p[o] = vx + w * tx + (y * s * tz - z * s * ty); p[o + 1] = vy + w * ty + (z * s * tx - x * s * tz); p[o + 2] = vz + w * tz + (x * s * ty - y * s * tx); B.spin(1, x * s, y * s, z * s, w); }
  sitting(o, k) {
    const B = this.bones, J = this.J, p = B.wp, at = (v) => v, kf = ss(0, 1, k); const s = at(o.seat); p[3] += (s[0] - p[3]) * kf; p[4] += (s[1] + 0.09 - p[4]) * kf; p[5] += (s[2] + Math.min(0, o.back || 0) * 0.1 - p[5]) * kf; B.fk(1); if (o.back) { const q = o.back < 0 ? 0.55 : 0; if (q) B.about(J.pelvis, 1, 0, 0, o.back * q * kf); B.about(J.spine_01, 1, 0, 0, o.back * (0.5 - q / 2) * kf); B.about(J.spine_02, 1, 0, 0, o.back * (0.5 - q / 2) * kf); } /* leaning back starts at the hips */ this.nod = o.back ? kf : 0; if (this.level > 1) this.nodding(); // however one leans, one looks at the road
  }
  nodding(neck = true) { const B = this.bones, J = this.J, h = J.head * 4, up = () => (0.13 - 2 * Math.asin(clamp(B.wq[h], -1, 1))) * this.nod; if (neck) B.about(J.neck_01, 1, 0, 0, up() * 0.5); B.about(J.head, 1, 0, 0, up()); }
  // feet and hands go where they belong
  holding(o, k, dt) {
    const B = this.bones, J = this.J, kf = ss(0, 1, k); if (o.pedal) { const a = (this.crank = (this.crank || 0) + dt * o.pedal * 6.2832); o = { ...o, footL: [o.footL[0], o.footL[1] + Math.sin(a) * 0.17, o.footL[2] + Math.cos(a) * 0.17], footR: [o.footR[0], o.footR[1] - Math.sin(a) * 0.17, o.footR[2] - Math.cos(a) * 0.17] }; }
    for (const [q, sd, g] of [['L', '_l', 1], ['R', '_r', -1]]) {
      const f = o[`foot${q}`], h = o[`hand${q}`]; if (f) { const j = J[`foot${sd}`] * 4, r = this.bones.R, y = (o.toes ?? 0.12) * g, c = Math.cos(y / 2), n = Math.sin(y / 2), a = r[j], b = r[j + 1], d = r[j + 2], w = r[j + 3]; B.reach(J[`thigh${sd}`], J[`calf${sd}`], J[`foot${sd}`], f[0], f[1] + 0.09 * B.leg, f[2] - 0.05, g * (o.knees ?? 0.25), 0.5, 1, kf); if (kf > 0.5) B.put(J[`foot${sd}`], c * a + n * d, c * b + n * w, c * d - n * a, c * w - n * b); }
      if (h && o.barL) this.grip(sd, g, h, o[`bar${q}`], kf); else if (h) { B.reach(J[`upperarm${sd}`], J[`lowerarm${sd}`], J[`hand${sd}`], h[0] + g * 0.012, h[1] + 0.035, h[2] - 0.075, g * 0.7, -0.7, -0.5, kf); B.aim(J[`hand${sd}`], J[`middle_01${sd}`], g * -0.12, -0.18, 1); }
    }
  }
  // a hand closes round a handlebar: the knuckles lie across the bar, the palm on top of it. h: middle of the grip, bar: how the grip of the left hand runs, outwards
  grip(sd, g, h, bar, kf) {
    const B = this.bones, J = this.J, p = B.wp, H = J[`hand${sd}`], M = J[`middle_01${sd}`], I = J[`index_01${sd}`] * 3, P = J[`pinky_01${sd}`] * 3, o = H * 3, m = M * 3, arm = (x, y, z) => B.reach(J[`upperarm${sd}`], J[`lowerarm${sd}`], H, x, y, z, g * 0.7, -0.7, -0.5, kf);
    const l = Math.hypot(...bar) || 1, bx = bar[0] / l, by = bar[1] / l, bz = bar[2] / l; let fx = -0.25 * g, fy = -0.35, fz = 1; { const d = fx * bx + fy * by + fz * bz; fx -= bx * d; fy -= by * d; fz -= bz * d; } const n = Math.hypot(fx, fy, fz); fx /= n; fy /= n; fz /= n;
    arm(h[0] - fx * 0.085, h[1] + 0.05, h[2] - fz * 0.085); if (kf < 0.5) return; B.aim(H, M, fx, fy, fz);
    { let x = p[P] - p[I], y = p[P + 1] - p[I + 1], z = p[P + 2] - p[I + 2]; const d = x * fx + y * fy + z * fz; x -= fx * d; y -= fy * d; z -= fz * d; B.about(H, fx, fy, fz, Math.atan2((y * bz - z * by) * fx + (z * bx - x * bz) * fy + (x * by - y * bx) * fz, x * bx + y * by + z * bz)); }
    const up = [(fy * bz - fz * by) * g, (fz * bx - fx * bz) * g, (fx * by - fy * bx) * g], e = H * 4, q = [B.wq[e], B.wq[e + 1], B.wq[e + 2], B.wq[e + 3]], to = (i) => h[i] - (p[m + i] - p[o + i]) * 1.02 + up[i] * 0.022 + [fx, fy, fz][i] * 0.04 - [bx, by, bz][i] * 0.018; arm(to(0), to(1), to(2)); B.put(H, ...q);
  }
  // inverse kinematics: every foot looks for the ground below it, on stairs, kerbs and hills, turns with the slope, and the hips sink as far as the lower foot needs. on: only for whoever is near
  onGround(dt, on = true) {
    this.airT = 0; const B = this.bones, J = this.J, p = B.wp, r = this.root, s = Math.sin(r.rotation.y), c = Math.cos(r.rotation.y), y0 = r.position.y, F = this.feet, T = (this.toes ||= [0, 0]), k = dt ? 1 - Math.exp(-14 * dt) : 1;
    for (const [i, sd] of [[0, '_l'], [1, '_r']]) {
      let up = 0, turn = 0; if (on) { const o = J[`foot${sd}`] * 3, x = p[o], z = p[o + 2], at = (d) => clamp((this.people.ground(r.position.x + x * c + (z + d) * s, r.position.z - x * s + (z + d) * c, y0, this) ?? y0) - y0, -0.4, 0.4), heel = at(-0.03), toe = at(0.13), d = toe - heel; if (Math.abs(d) < 0.09) { up = heel + d * 0.2; turn = Math.atan2(d, 0.16); } else up = Math.max(heel, toe); } // over the edge of a step the foot rests on the step
      F[i] += (up - F[i]) * k; T[i] += (turn - T[i]) * k;
    }
    const low = Math.min(F[0], F[1], 0.1); this.drop += (low - this.drop) * k; if (Math.abs(F[0]) + Math.abs(F[1]) + Math.abs(this.drop) + Math.abs(T[0]) + Math.abs(T[1]) < 0.006) return;
    const l = [J.foot_l, J.foot_r].map((j) => [p[j * 3], p[j * 3 + 1], p[j * 3 + 2], ...B.wq.subarray(j * 4, j * 4 + 4)]); p[4] += this.drop; B.fk(1);
    for (const [i, sd, g] of [[0, '_l', 1], [1, '_r', -1]]) { const q = l[i], n = Math.sin(-T[i] / 2), m = Math.cos(T[i] / 2), a = q[3], b = q[4], d = q[5], w = q[6]; B.reach(J[`thigh${sd}`], J[`calf${sd}`], J[`foot${sd}`], q[0], q[1] + F[i], q[2], g * 0.12, 0.1, 1); B.put(J[`foot${sd}`], m * a + n * w, m * b - n * d, m * d + n * b, m * w - n * a); }
  }
  face(dt, s, calm) {
    const B = this.bones, J = this.J; if (this.life > this.blinkAt) { this.blinkAt = this.life + (rnd() < 0.15 ? 0.25 : 1.8 + rnd() * 4.2); this.blinkT = 0; } this.blinkT = (this.blinkT ?? 9) + dt; const b = this.blinkT, down = ['down', 'hurt', 'bed'].includes(this.a); this.shut = down ? 1 : b < 0.07 ? b / 0.07 : b < 0.19 ? 1 - (b - 0.07) / 0.12 : 0; const v = this.voice || 0; this.mouth = damp(this.mouth || 0, v > 0.03 ? clamp(v * (0.5 + 0.5 * Math.sin(this.life * 19) * Math.sin(this.life * 7.3)), 0, 1) : 0, 24, dt || 0.02);
    if (this.life > this.gazeAt) { this.gazeAt = this.life + 2.5 + rnd() * 5; this.gaze = rnd() < 0.4 ? { x: 0, y: 0 } : { x: (rnd() - 0.5) * 1.1, y: (rnd() - 0.6) * 0.25 }; } let to = this.gaze; if (this.sp > 1) to = { x: to.x * 0.35, y: to.y * 0.4 };
    if (this.eyeTo) { const r = this.root, dx = this.eyeTo.x - r.position.x, dz = this.eyeTo.z - r.position.z, dy = (this.eyeTo.y ?? r.position.y + 1.6) - r.position.y - 1.6, a = ((Math.atan2(dx, dz) - r.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI; if (Math.abs(a) < 1.9) to = { x: clamp(a, -1.15, 1.15), y: clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.5, 0.5) }; } const w = calm || s.arms ? 1 : 0.25; this.head.x = damp(this.head.x, to.x * w, 3.2, dt); this.head.y = damp(this.head.y, to.y * w, 3.2, dt);
    const { x, y } = this.head, nod = this.seat && this.nod; if (Math.abs(x) + Math.abs(y) > 0.004 || nod) { B.about(J.spine_03, 0, 1, 0, x * 0.12); if (nod) this.nodding(); /* after the chest: turning a bone puts its children back where the movement has them */ B.about(J.neck_01, 0, 1, 0, x * 0.33); if (nod) this.nodding(false); B.about(J.head, 0, 1, 0, x * 0.5); B.about(J.head, Math.cos(x), 0, -Math.sin(x), -y * 0.85); }
  }
  // what is in the hand
  carry(s) {
    const n = this.h || s.held || null; if (n !== this.itemName) { this.itemName = n; this.item?.removeFromParent(); this.item = n ? item(n) : null; if (this.item) { fitItem(this.item, this.bones.R, this.bones.J, this.names); this.root.add(this.item); } } const it = this.item; if (!it) return; it.visible = this.level < 2 || this.fine; const B = this.bones, j = this.J[it.userData.bone || 'hand_r'], p = B.wp, q = B.wq, e = j * 4, o = j * 3; it.position.set(p[o], p[o + 1], p[o + 2]); it.quaternion.set(q[e], q[e + 1], q[e + 2], q[e + 3]);
  }
  dispose() { this.gone = true; this.people.all.delete(this); this.root.removeFromParent(); this.held3?.giveBack(); this.held3 = null; this.mesh?.geometry.dispose(); this.mat?.dispose(); this.bones?.dispose(); }
}
export function nameTag(name, id, color = '#ffffff') {
  const c = document.createElement('canvas'), f = '700 40px "Barlow Condensed", Arial, sans-serif', x = c.getContext('2d'); x.font = f; const a = x.measureText(name).width, t = id === '' ? '' : `#${id}`, b = x.measureText(t).width; c.width = Math.ceil(a + b) + (t ? 62 : 48); c.height = 64; const y = c.getContext('2d'); y.font = f; y.textBaseline = 'middle';
  y.fillStyle = 'rgba(18,19,23,.72)'; y.beginPath(); y.roundRect(0, 2, c.width, 60, 30); y.fill(); y.fillStyle = color; y.fillText(t, 22, 34); y.fillStyle = '#ffffff'; y.fillText(name, (t ? 36 : 24) + b, 34);
  const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: m, transparent: true, depthWrite: false, toneMapped: false })); const h = 0.19; s.scale.set((h * c.width) / 64, h, 1); s.position.y = 2.04; s.renderOrder = 5; return s;
}
