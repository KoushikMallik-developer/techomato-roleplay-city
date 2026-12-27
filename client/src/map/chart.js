// The map that can be moved: a canvas with the drawn sheets, the way and the words, and one place that knows where every metre is on the screen. Mouse, wheel, fingers, keys and the controller all end up here.
import { LOOKS } from './looks.js';
import { Tiles } from './tiles.js';
import { LOOSE, bounds, heart, hills, ground, names, stay } from './atlas.js';
const sheets = {}, charts = new Set(), wipe = () => { for (const t of Object.values(sheets)) t.clear(); for (const c of charts) c.dirty = true; };
export const sheetsOf = (look) => { hills.load(wipe); return (sheets[look] ||= new Tiles((c, v, w, h) => ground(c, v, w, h, look), 90)); }; // shared by the small and the large map
const FONT = '"Barlow Condensed", sans-serif', clamp = (n, a, b) => Math.max(a, Math.min(b, n)), MOST = 5;
export class Chart {
  constructor(canvas, { x, z, k = 0.5, look = 'dark', moved = () => {}, calm = false }) { Object.assign(this, { canvas, v: { x, z, k }, to: { x, z, k }, look, moved, calm, w: 0, h: 0, held: 0, slip: { x: 0, z: 0 }, words: null, dirty: true, line: null, extra: null, block: [] }); charts.add(this); this.fit(); const step = (t) => { this.raf = requestAnimationFrame(step); this.frame(t); }; this.raf = requestAnimationFrame(step); }
  stop() { charts.delete(this); cancelAnimationFrame(this.raf); }
  least() { const b = bounds(); return Math.min(this.w / (b.x1 - b.x0), this.h / (b.z1 - b.z0)) * LOOSE || 0.05; }
  fit() { const c = this.canvas, w = c.clientWidth || 0, h = c.clientHeight || 0; if (!w || (w === this.w && h === this.h)) return; const d = Math.min(2, Math.max(1, globalThis.devicePixelRatio || 1)); Object.assign(this, { w, h, d, dirty: true, words: null }); c.width = Math.round(w * d); c.height = Math.round(h * d); this.keep(); }
  keep() { this.to.k = clamp(this.to.k, this.least(), MOST); const [x, z] = stay(this.to.x, this.to.z), H = heart(), pull = (q, a, b, px) => { const t = clamp((px / this.to.k / (b - a) - 0.8) / 0.4, 0, 1); return q + ((a + b) / 2 - q) * t; }; this.to.x = pull(x, H.x0, H.x1, this.w); this.to.z = pull(z, H.z0, H.z1, this.h); } // the more of the city is in view, the more it sits in the middle
  px(x, z) { return [this.w / 2 + (x - this.v.x) * this.v.k, this.h / 2 + (z - this.v.z) * this.v.k]; }
  at(u, v) { return { x: this.v.x + (u - this.w / 2) / this.v.k, z: this.v.z + (v - this.h / 2) / this.v.k }; }
  fly(x, z, k = this.to.k, pad = { x: 0, y: 0 }) { this.nail = null; this.slip = { x: 0, z: 0 }; this.to.k = clamp(k, this.least(), MOST); this.to.x = x - pad.x / this.to.k; this.to.z = z - pad.y / this.to.k; this.keep(); if (this.calm) Object.assign(this.v, this.to); this.dirty = true; }
  // the signs, so no word is written under one: [x, z, width, height] with the size in pixels
  avoid(l) { this.block = l; this.words = null; this.dirty = true; }
  pan(du, dv, live = true) { this.nail = null; const k = this.v.k; this.to.x -= du / k; this.to.z -= dv / k; this.keep(); if (live) { this.v.x = this.to.x; this.v.z = this.to.z; } this.dirty = true; }
  // f times closer, and the place under the pointer stays where it is
  zoom(f, u = this.w / 2, v = this.h / 2, live = false) { const p = this.nail && Math.hypot(this.nail.u - u, this.nail.v - v) < 3 ? this.nail : { u, v, ...this.at(u, v) }; this.nail = p; this.to.k = clamp(this.to.k * f, this.least(), MOST); this.hang(this.to); this.keep(); if (live || this.calm) Object.assign(this.v, this.to); this.dirty = true; }
  hang(q) { const n = this.nail; q.x = n.x - (n.u - this.w / 2) / q.k; q.z = n.z - (n.v - this.h / 2) / q.k; }
  let(vu, vv) { if (this.calm) return; this.slip = { x: -vu / this.v.k, z: -vv / this.v.k }; }
  frame(t) {
    const dt = Math.min(0.05, (t - (this.t || t)) / 1000); this.t = t; if ((this.turn = (this.turn || 0) + 1) % 20 === 0) this.fit(); if (!this.w) return; const v = this.v, to = this.to, s = this.slip;
    if (s.x || s.z) { this.to.x += s.x * dt; this.to.z += s.z * dt; this.keep(); v.x = to.x; v.z = to.z; const f = Math.exp(-dt * 5); s.x *= f; s.z *= f; if (Math.hypot(s.x, s.z) * v.k < 8) s.x = s.z = 0; this.dirty = true; }
    const far = Math.abs(to.x - v.x) * v.k + Math.abs(to.z - v.z) * v.k > 0.3 || Math.abs(to.k / v.k - 1) > 0.002; if (far) { const f = 1 - Math.exp(-dt * 13); v.k *= (to.k / v.k) ** f; if (this.nail) { this.hang(v); const [x, z] = stay(v.x, v.z); v.x = x; v.z = z; } else { v.x += (to.x - v.x) * f; v.z += (to.z - v.z) * f; } this.dirty = true; } else if (v.k !== to.k || v.x !== to.x) { Object.assign(v, to); this.nail = null; this.dirty = true; }
    const T = sheetsOf(this.look); if (!this.dirty) { if (!this.full) this.draw(false); else if (this.turn % 4 === 0) T.ahead(v, this.w, this.h); return; } this.dirty = false; this.draw(!!this.held || far); this.moved(v);
  }
  draw(busy) {
    const { w, h, v } = this, c = this.canvas.getContext('2d'), L = LOOKS[this.look]; c.setTransform(this.d, 0, 0, this.d, 0, 0); c.fillStyle = L.land; c.fillRect(0, 0, w, h); this.full = sheetsOf(this.look).draw(c, v, w, h, { busy });
    if (this.line) { const T = new Path2D(); this.line.forEach((p, i) => { const [a, b] = this.px(p.x, p.z); if (i) T.lineTo(a, b); else T.moveTo(a, b); }); c.lineJoin = c.lineCap = 'round'; c.strokeStyle = L.wayEdge; c.lineWidth = 9; c.stroke(T); c.strokeStyle = L.way; c.lineWidth = 5; c.stroke(T); }
    this.write(c, L); this.extra?.(c, w, h, v);
  }
  // the words are chosen once for an area larger than the view, so none of them jumps while the map moves
  write(c, L) {
    const { v, w, h } = this, o = this.words; if (!o || v.k / o.k > 1.14 || o.k / v.k > 1.14 || Math.abs(v.x - o.x) * v.k > w * 0.3 || Math.abs(v.z - o.z) * v.k > h * 0.3) { const fits = [], taken = this.block.map(([x, z, a, b]) => [x * v.k, z * v.k, a, b]), [W, H] = [w * 1.8, h * 1.8]; for (const n of names({ ...v }, W, H)) { c.font = `${n.w} ${n.s}px ${FONT}`; const l = c.measureText(n.t).width + 8, a = Math.abs(Math.cos(n.a)), b = Math.abs(Math.sin(n.a)), bw = a * l + b * n.s, bh = b * l + a * n.s, X = n.x * v.k, clash = (Z) => taken.some((q) => Math.abs(q[0] - X) < (q[2] + bw) / 2 + 6 && Math.abs(q[1] - Z) < (q[3] + bh) / 2 + 4), Z = (n.kind === 'word' ? [0] : [0, -30, 34]).map((d) => n.z * v.k + d).find((q) => !clash(q)); if (Z === undefined) continue; taken.push([X, Z, bw, bh]); fits.push({ ...n, z: Z / v.k }); } this.words = { x: v.x, z: v.z, k: v.k, fits }; }
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; for (const n of this.words.fits) { const [x, y] = this.px(n.x, n.z); if (x < -90 || y < -90 || x > w + 90 || y > h + 90) continue; c.font = `${n.w} ${n.s}px ${FONT}`; c.save(); c.translate(x, y); if (n.a) c.rotate(n.a); c.lineWidth = n.s > 14 ? 4 : 3.2; c.strokeStyle = L.halo; c.strokeText(n.t, 0, 0); c.fillStyle = L[n.kind] || L.word; c.fillText(n.t, 0, 0); c.restore(); }
  }
}
// fingers and mouse on the stage. tap(u, v): somebody meant this point
export function hands(el, chart, tap) {
  const l = new Map(); let start = null, moved = false, last = null, pace = [0, 0]; const spot = (e) => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, two = () => { const [a, b] = [...l.values()]; return { u: (a[0] + b[0]) / 2, v: (a[1] + b[1]) / 2, d: Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])) }; };
  const down = (e) => { if (e.button > 0 || e.target.closest?.('[data-off]')) return; l.set(e.pointerId, spot(e)); chart.slip = { x: 0, z: 0 }; chart.held = l.size; if (l.size === 1) { start = [...spot(e), e.timeStamp]; moved = false; pace = [0, 0]; } last = l.size > 1 ? two() : null; };
  const move = (e) => { const was = l.get(e.pointerId); if (!was) return; const now = spot(e); l.set(e.pointerId, now); if (l.size > 1) { const q = two(); moved = true; if (last) { chart.nail = null; chart.pan(q.u - last.u, q.v - last.v); chart.nail = null; chart.zoom(q.d / last.d, q.u, q.v, true); chart.nail = null; } last = q; return; } if (!moved && Math.hypot(now[0] - start[0], now[1] - start[1]) < 8) return; if (!moved) { moved = true; try { el.setPointerCapture(e.pointerId); } catch { /* the finger is gone already */ } } const du = now[0] - was[0], dv = now[1] - was[1], dt = Math.max(1, e.timeStamp - (start[3] || e.timeStamp - 16)); start[3] = e.timeStamp; pace = [pace[0] * 0.6 + (du / dt) * 400, pace[1] * 0.6 + (dv / dt) * 400]; chart.pan(du, dv); };
  const up = (e) => { if (!l.delete(e.pointerId)) return; chart.held = l.size; last = l.size > 1 ? two() : null; if (l.size) { start = [...[...l.values()][0], 0]; return; } if (moved) { if (e.type === 'pointerup' && e.timeStamp - (start[3] || 0) < 60) chart.let(pace[0], pace[1]); chart.dirty = true; } };
  const click = (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; return; } if (e.target === chart.canvas) tap(...spot(e)); };
  const wheel = (e) => { if (e.target.closest?.('[data-off]')) return; e.preventDefault(); chart.zoom(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 24 : 1), -240, 240) * (e.ctrlKey ? 0.01 : 0.0022)), ...spot(e)); };
  const all = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['click', click, true], ['wheel', wheel, { passive: false }]]; for (const [n, f, o] of all) el.addEventListener(n, f, o); return () => { for (const [n, f, o] of all) el.removeEventListener(n, f, o); };
}
