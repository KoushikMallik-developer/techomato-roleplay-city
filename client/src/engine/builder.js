// Build mode: a free camera over your own plot, a ghost of the chosen piece, and clicks that become requests to the server.
import * as THREE from 'three';
import { LAND, PLOT, toLocal } from '../../../shared/city.js';
import { homeInfo, isFlat, fits } from '../../../shared/homes.js';
import { ITEM, priceOf } from '../../../shared/catalog.js';
import { replaces, levelY, box, pieceY, footprint } from '../../../shared/build.js';
import { pieceObject } from './homes.js';

const W = PLOT.w / 2, D = PLOT.d / 2, clamp = THREE.MathUtils.clamp;
const cx = (u) => clamp(Math.floor((u + W) / 2) * 2 - W + 1, -W + 1, W - 1), cz = (v) => clamp(Math.floor((v + D) / 2) * 2 - D + 1, -D + 1, D - 1), lx = (u) => clamp(Math.round((u + W) / 2) * 2 - W, -W, W), lz = (v) => clamp(Math.round((v + D) / 2) * 2 - D, -D, D);
// the piece (or pieces, when dragging) the pointer stands for. a = where the drag began, b = now, plot-local
export function draft(tool, a, b, o) {
  const i = ITEM[tool], base = { t: tool, l: o.level, r: 0, c: i.paint ? o.paint : 0 };
  if (i.kind === 'floor') { const out = [], x0 = cx(Math.min(a.x, b.x)), x1 = cx(Math.max(a.x, b.x)), z0 = cz(Math.min(a.z, b.z)), z1 = cz(Math.max(a.z, b.z)); for (let x = x0; x <= x1; x += 2) for (let z = z0; z <= z1; z += 2) out.push({ ...base, x, z }); return out; }
  if (i.kind === 'wall') {
    const dx = Math.abs(b.x - a.x), dz = Math.abs(b.z - a.z), drag = Math.max(dx, dz) > 1.2;
    if (!drag) { const nx = Math.abs(b.x - lx(b.x)), nz = Math.abs(b.z - lz(b.z)); return nx < nz ? [{ ...base, r: 1, x: lx(b.x), z: cz(b.z) }] : [{ ...base, x: cx(b.x), z: lz(b.z) }]; }
    const out = []; if (dx >= dz) { const z = lz(a.z); for (let x = cx(Math.min(a.x, b.x)); x <= cx(Math.max(a.x, b.x)); x += 2) out.push({ ...base, x, z }); } else { const x = lx(a.x); for (let z = cz(Math.min(a.z, b.z)); z <= cz(Math.max(a.z, b.z)); z += 2) out.push({ ...base, r: 1, x, z }); } return out;
  }
  if (i.kind === 'roof') { const x0 = lx(Math.min(a.x, b.x)), z0 = lz(Math.min(a.z, b.z)); let x1 = lx(Math.max(a.x, b.x)), z1 = lz(Math.max(a.z, b.z)); if (x1 === x0) x1 = Math.min(W, x0 + 2); if (z1 === z0) z1 = Math.min(D, z0 + 2); const w = (x1 - x0) / 2, d = (z1 - z0) / 2; return [{ ...base, x: x0 + w, z: z0 + d, w, d, r: (o.rot % 2) ^ (w >= d ? 0 : 1) }]; }
  const p = { ...base, r: o.rot }; const [fw, fd] = footprint(p);
  if (i.kind === 'stairs') return [{ ...p, x: clamp(lx(b.x - fw / 2), -W, W - fw) + fw / 2, z: clamp(lz(b.z - fd / 2), -D, D - fd) + fd / 2 }];
  const q = (v, h, m) => clamp(Math.round(v * 4) / 4, Math.ceil((-m + h) * 4) / 4, Math.floor((m - h) * 4) / 4);
  return [{ ...p, x: q(b.x, fw / 2, W), z: q(b.z, fd / 2, D) }];
}
// the piece under a point on the current level: furniture first, then walls, then floors, then the roof
export function pick(pieces, u, v, level) {
  const here = pieces.filter((p) => p.l === level); let best = null, area = 1e9;
  for (const p of here) { const k = ITEM[p.t].kind; if (k !== 'prop' && k !== 'stairs') continue; const b = box(p), m = 0.12, s = (b[2] - b[0]) * (b[3] - b[1]); if (u > b[0] - m && u < b[2] + m && v > b[1] - m && v < b[3] + m && s < area) { best = p; area = s; } } if (best) return best;
  let near = 0.45; for (const p of here) { if (ITEM[p.t].kind !== 'wall') continue; const b = box(p), d = Math.hypot(u - clamp(u, b[0], b[2]), v - clamp(v, b[1], b[3])); if (d < near) { near = d; best = p; } } if (best) return best;
  return here.find((p) => ITEM[p.t].kind === 'floor' && Math.abs(p.x - u) <= 1 && Math.abs(p.z - v) <= 1) || here.find((p) => { const b = ITEM[p.t].kind === 'roof' && box(p); return b && u > b[0] && u < b[2] && v > b[1] && v < b[3]; }) || null;
}
export class Builder {
  constructor(game, idx = game.you.plot) { this.g = game; this.idx = idx; this.info = homeInfo(this.idx); this.flat = isFlat(this.idx); this.y = this.info.y + LAND; this.home = game.homeOf(this.idx); Object.assign(this, { tool: null, mode: 'pick', level: 0, rot: 0, paint: 0, sel: null, moving: null, yaw: this.info.h, tilt: 0.86, dist: this.flat ? 15 : 25, fx: 0, fz: 0, mouse: new THREE.Vector2(0, 0), drag: null, ghostKey: '', roofs: false, day: true }); this.root = new THREE.Group(); this.root.position.set(this.info.x, this.y, this.info.z); this.root.rotation.y = this.info.h; game.scene.add(this.root); this.grid(); this.sel3 = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0xffd35a, depthTest: false, toneMapped: false })); this.sel3.visible = false; this.sel3.renderOrder = 9; this.root.add(this.sel3); this.cut(); }
  grid() { this.lines?.removeFromParent(); const p = [], y = levelY(this.level) + 0.03, [W, D] = this.flat ? [6, 5] : [PLOT.w / 2, PLOT.d / 2]; for (let x = -W; x <= W; x += 2) p.push(x, y, -D, x, y, D); for (let z = -D; z <= D; z += 2) p.push(-W, y, z, W, y, z); this.lines = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28 })); this.root.add(this.lines); }
  cut() { this.home?.show(this.roofs || (this.tool && ITEM[this.tool].kind === 'roof') ? 9 : this.level); }
  set(o) { Object.assign(this, o); if ('level' in o) this.grid(); if ('tool' in o || 'mode' in o) { this.sel = null; this.moving = null; this.pinned = false; } this.cut(); this.tell(); }
  tell(extra = {}) { this.g.ui({ build: { tool: this.tool, mode: this.mode, level: this.level, paint: this.paint, roofs: this.roofs, day: this.day, sel: this.sel && { ...this.sel, back: Math.floor((this.sel.paid || 0) * 0.7) }, moving: !!this.moving, pinned: !!this.pinned, why: this.why || null, cost: this.cost || 0, ...extra } }); }
  camera(cam, dt, keys) {
    const s = (keys.ShiftLeft ? 26 : 13) * dt, f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), r = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0); this.fx = clamp(this.fx - Math.sin(this.yaw) * f * s + Math.cos(this.yaw) * r * s, -20, 20); this.fz = clamp(this.fz - Math.cos(this.yaw) * f * s - Math.sin(this.yaw) * r * s, -24, 24); if (keys.KeyQ) this.yaw -= 1.6 * dt; if (keys.KeyE) this.yaw += 1.6 * dt;
    const x = this.info.x + this.fx, z = this.info.z + this.fz, y = this.y + levelY(this.level), h = Math.cos(this.tilt) * this.dist; cam.position.set(x + Math.sin(this.yaw) * h, y + Math.sin(this.tilt) * this.dist, z + Math.cos(this.yaw) * h); cam.lookAt(x, y, z);
  }
  // moves the view the way fingers or a stick push it, in screen points
  pan(dx, dy) { const s = this.dist * 0.0018, c = Math.cos(this.yaw), n = Math.sin(this.yaw); this.fx = clamp(this.fx + (-dx * c - dy * n) * s, -20, 20); this.fz = clamp(this.fz + (dx * n - dy * c) * s, -24, 24); }
  // touch: the piece waits where you tapped until you say so
  pin() { this.pinned = true; this.tell(); }
  turn(dx, dy) { this.yaw -= dx * 0.005; this.tilt = clamp(this.tilt + dy * 0.004, 0.25, 1.5); }
  zoom(d) { this.dist = clamp(this.dist * (d > 0 ? 1.1 : 0.9), 7, 60); }
  // where the pointer meets the current floor, plot-local
  point(cam) { const r = new THREE.Raycaster(); r.setFromCamera(this.mouse, cam); const y = this.y + levelY(this.level), t = (y - r.ray.origin.y) / r.ray.direction.y; if (!(t > 0)) return null; const [u, v] = toLocal(this.info, r.ray.origin.x + r.ray.direction.x * t, r.ray.origin.z + r.ray.direction.z * t); return { x: u, z: v }; }
  plan(at) { const pieces = this.home.pieces.filter((p) => !this.moving || p.id !== this.moving.id); if (this.moving) { const m = this.moving, i = ITEM[m.t]; const l = i.kind === 'roof' ? [{ ...m, l: this.level, x: lx(at.x - m.w) + m.w, z: lz(at.z - m.d) + m.d }] : draft(m.t, at, at, { level: this.level, rot: this.rot, paint: m.c }); return { list: l.map((q) => ({ ...q, w: m.w, d: m.d })), pieces }; } return { list: draft(this.tool, this.drag || at, at, this), pieces }; }
  check({ list, pieces }) { const bag = { ...this.g.bag?.() }; let cost = 0, why = null; const work = [...pieces], go = []; for (const [n, q] of list.entries()) { const old = replaces(work, q); if (old && old.t === q.t && old.c === q.c) continue; if (old) work.splice(work.indexOf(old), 1); const w = fits(this.idx, work, q, this.g.rents(this.idx)); if (w) { why ||= w; continue; } work.push({ ...q, id: -1 - n }); go.push(q); const own = `piece_${q.t}`; if (bag[own] > 0) bag[own]--; else cost += priceOf(q); if (old) cost -= Math.floor((old.paid || 0) * 0.7); } if (this.moving) cost = 0; if (!go.length && !why) why = 'That is there already'; if (cost > this.g.money) why = 'You do not have enough money'; return { go, why: go.length && cost <= this.g.money && !this.moving ? null : why, cost }; }
  async ghost(list, ok) {
    const key = JSON.stringify(list.map((p) => [p.t, p.r, p.c, p.w, p.d])); if (key !== this.ghostKey) { this.ghostKey = key; const v = (this.gv = (this.gv || 0) + 1); const one = await Promise.all(list.slice(0, 120).map((p) => pieceObject(p, this.g))); if (v !== this.gv || this.gone) return; this.ghostRoot?.removeFromParent(); this.ghostRoot = new THREE.Group(); one.forEach((o) => { o.traverse((m) => { if (m.isMesh) { m.material = GHOST; m.castShadow = false; } }); this.ghostRoot.add(o); }); this.root.add(this.ghostRoot); }
    if (!this.ghostRoot) return; GHOST.color.set(ok ? 0x59d67c : 0xff5a4a); this.ghostRoot.visible = true; list.slice(0, 120).forEach((p, i) => { const o = this.ghostRoot.children[i]; if (!o) return; o.position.set(p.x, pieceY(this.home.pieces, p) + 0.01, p.z); o.rotation.y = ITEM[p.t].kind === 'roof' ? (p.r * Math.PI) / 2 : p.r % 2 && ITEM[p.t].kind === 'wall' ? Math.PI / 2 : (p.r * Math.PI) / 2; });
  }
  update(cam) {
    if (!this.home) { this.home = this.g.homeOf(this.idx); if (!this.home) return; this.cut(); } const at = this.over ? this.point(cam) : null, active = this.moving || this.tool; let why = null, cost = 0;
    if (active && at && Math.abs(at.x) < W + 4 && Math.abs(at.z) < D + 4) { const plan = this.plan(at), c = this.check(plan); this.now = c; why = c.why; cost = c.cost; this.ghost(plan.list, !c.why); } else { this.now = null; if (this.ghostRoot) this.ghostRoot.visible = false; }
    if (this.sel) { const s = this.home.pieces.find((p) => p.id === this.sel.id); if (!s) { this.sel = null; this.tell(); } else { const b = box(s), i = ITEM[s.t], h = i.kind === 'wall' ? 3 : i.kind === 'floor' ? 0.1 : i.kind === 'roof' ? 2.5 : i.size[2]; this.sel3.scale.set(Math.max(0.3, b[2] - b[0]), h, Math.max(0.3, b[3] - b[1])); this.sel3.position.set((b[0] + b[2]) / 2, pieceY(this.home.pieces, s) + h / 2, (b[1] + b[3]) / 2); } } this.sel3.visible = !!this.sel && !this.moving;
    if (why !== this.why || cost !== this.cost) { this.why = why; this.cost = cost; this.tell(); }
  }
  down(cam) { if (!this.home) return; const at = this.point(cam); if (!at) return; if (this.tool && ['floor', 'wall', 'roof'].includes(ITEM[this.tool].kind)) { this.drag = at; return; } if (this.tool || this.moving) { this.commit(); return; } const p = pick(this.home.pieces.filter((q) => q.id > -1000), at.x, at.z, this.level); if (p && this.g.rents(this.idx) && p.who !== this.g.you.id) { this.g.say('That belongs to the owner', 'bad'); return; } if (this.mode === 'sell') { if (p) this.g.net.send({ plot: this.idx, t: 'sell', id: p.id }); return; } this.sel = p; this.tell(); }
  up() { if (this.drag) { this.commit(); this.drag = null; } }
  commit() { const c = this.now; if (!c || c.why || !c.go.length) { if (c?.why) this.g.say(c.why, 'bad'); return; } if (this.moving) { this.g.net.send({ plot: this.idx, t: 'shift', id: this.moving.id, p: c.go[0] }); this.moving = null; this.pinned = false; this.tell(); } else for (let k = 0; k < c.go.length; k += 200) this.g.net.send({ plot: this.idx, t: 'place', list: c.go.slice(k, k + 200) }); this.g.sound.put(); }
  key(code) { if (code === 'KeyR') { this.rot = (this.rot + 1) % 4; return true; } if (code === 'Escape') { if (this.moving || this.tool || this.sel) { this.set({ tool: null, mode: 'pick' }); return true; } return false; } if ((code === 'Delete' || code === 'KeyX') && this.sel) { this.g.net.send({ plot: this.idx, t: 'sell', id: this.sel.id }); this.sel = null; this.tell(); return true; } if (code === 'KeyM' && this.sel) { this.move(); return true; } if (this.flat && (code === 'PageUp' || code === 'PageDown')) return true; if (code === 'PageUp') { this.set({ level: Math.min(PLOT.levels - 1, this.level + 1) }); return true; } if (code === 'PageDown') { this.set({ level: Math.max(0, this.level - 1) }); return true; } return false; }
  move() { if (!this.sel || !this.home) return; this.moving = this.home.pieces.find((p) => p.id === this.sel.id); if (!this.moving) return; this.rot = this.moving.r; this.tell(); }
  repaint(c) { this.paint = c; const s = this.sel && this.home.pieces.find((p) => p.id === this.sel.id); if (s && ITEM[s.t].paint) this.g.net.send({ plot: this.idx, t: 'shift', id: s.id, p: { ...s, c } }); this.tell(); }
  close() { this.gone = true; this.root.removeFromParent(); this.home?.show(9); }
}
const GHOST = new THREE.MeshBasicMaterial({ color: 0x59d67c, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
