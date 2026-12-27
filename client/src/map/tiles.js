// The drawn city as square sheets, like in a map app: every sheet is drawn once for a zoom level and then only moved. One new sheet a frame, so dragging never stutters.
const SIDE = 512, STEPS = 2; // pixels of a sheet on the screen, zoom levels for each doubling
export const levelOf = (k) => Math.ceil(Math.log2(k) * STEPS - 0.001);
const scaleOf = (l) => 2 ** (l / STEPS);
export class Tiles {
  // paint(ctx, { x, z, k }, w, h): draws the city around x, z with k pixels for a metre. most: how many sheets are kept
  constructor(paint, most = 90) { Object.assign(this, { paint, most, sheets: new Map(), t: 0, took: 8, dpr: Math.min(2, Math.max(1, globalThis.devicePixelRatio || 1)) }); }
  clear() { this.sheets.clear(); }
  // the squares of level l a view touches: ctx is turned by v.rot around the middle
  squares(l, v, w, h) { const m = SIDE / scaleOf(l), a = Math.abs(Math.cos(v.rot || 0)), b = Math.abs(Math.sin(v.rot || 0)), X = (w * a + h * b) / 2 / v.k, Z = (w * b + h * a) / 2 / v.k, o = []; for (let i = Math.floor((v.x - X) / m); i <= Math.floor((v.x + X) / m); i++) for (let j = Math.floor((v.z - Z) / m); j <= Math.floor((v.z + Z) / m); j++) o.push([i, j, Math.hypot((i + 0.5) * m - v.x, (j + 0.5) * m - v.z)]); return o.sort((p, q) => p[2] - q[2]); }
  make(l, i, j) {
    const c = document.createElement('canvas'), k = scaleOf(l), m = SIDE / k, t0 = performance.now(); c.width = c.height = SIDE * this.dpr; const x = c.getContext('2d'); x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); this.paint(x, { x: (i + 0.5) * m, z: (j + 0.5) * m, k }, SIDE, SIDE); this.took += (performance.now() - t0 - this.took) * 0.2;
    const s = { c, l, i, j, m, t: ++this.t }; this.sheets.set(`${l}:${i}:${j}`, s); if (this.sheets.size > this.most) { let old = null; for (const [n, q] of this.sheets) if (!old || q.t < old[1]) old = [n, q.t]; this.sheets.delete(old[0]); } return s;
  }
  // puts the view on the canvas. busy: a finger is moving, so slow devices draw new sheets less often. Returns true when nothing is missing any more
  draw(c, v, w, h, { busy = false, now = 1 } = {}) {
    const l = levelOf(v.k), all = this.squares(l, v, w, h), gone = all.filter(([i, j]) => !this.sheets.has(`${l}:${i}:${j}`)); this.turn = (this.turn || 0) + 1; const every = busy && this.took > 9 ? Math.min(6, Math.ceil(this.took / 7)) : 1;
    if (gone.length && this.turn % every === 0) for (const [i, j] of gone.splice(0, now)) this.make(l, i, j);
    c.save(); c.translate(w / 2, h / 2); if (v.rot) c.rotate(v.rot); const put = (s) => { s.t = ++this.t; const x = (s.i * s.m - v.x) * v.k, z = (s.j * s.m - v.z) * v.k, d = s.m * v.k; c.drawImage(s.c, x - 0.3, z - 0.3, d + 0.6, d + 0.6); };
    if (gone.length) for (const o of [...new Set([...this.sheets.values()].map((s) => s.l))].filter((q) => q !== l).sort((a, b) => Math.abs(b - l) - Math.abs(a - l))) for (const [i, j] of this.squares(o, v, w, h).slice(0, 60)) { const s = this.sheets.get(`${o}:${i}:${j}`); if (s) put(s); }
    for (const [i, j] of all) { const s = this.sheets.get(`${l}:${i}:${j}`); if (s) put(s); } c.restore(); return !gone.length;
  }
  // a ring of sheets around the view, one at a time, while nothing moves
  ahead(v, w, h) { const l = levelOf(v.k); for (const [i, j] of this.squares(l, v, w * 1.7, h * 1.7)) if (!this.sheets.has(`${l}:${i}:${j}`)) { this.make(l, i, j); return true; } return false; }
}
