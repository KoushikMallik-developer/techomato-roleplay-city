// Work that is too big for one frame. A job is a generator: it does a little, then yields. Yielding a number says how many bytes
// it has just handed to the graphics card, so that the card does not get a whole street in one frame either.
export class Jobs {
  constructor(now = () => performance.now()) { this.now = now; this.list = []; this.longest = 0; }
  // d: how far away it is, now. The nearest job goes first. key: a second job with the same key replaces the first
  add(key, gen, d = () => 0) { this.stop(key); this.list.push({ key, gen, d }); }
  has(key) { return this.list.some((j) => j.key === key); }
  stop(key) { const i = this.list.findIndex((j) => j.key === key); if (i >= 0) this.list.splice(i, 1)[0].gen.return?.(); }
  clear() { while (this.list.length) this.stop(this.list[0].key); }
  // works for about `ms` milliseconds, or until `bytes` are handed over. Returns true when nothing is left
  run(ms, bytes = Infinity) {
    const end = this.now() + ms; let sent = 0;
    while (this.list.length) {
      let best = this.list[0], bd = best.d(); for (const j of this.list) { const d = j.d(); if (d < bd) { best = j; bd = d; } }
      for (;;) {
        const t = this.now(); let r; try { r = best.gen.next(); } catch (e) { console.warn('job failed', best.key, e); r = { done: true }; } const took = this.now() - t; if (took > this.longest) { this.longest = took; this.slowest = best.key; }
        if (r.done) { const i = this.list.indexOf(best); if (i >= 0) this.list.splice(i, 1); break; }
        if (typeof r.value === 'number') sent += r.value; if (this.now() >= end || sent >= bytes) return false;
      }
      if (this.now() >= end || sent >= bytes) return !this.list.length;
    }
    return true;
  }
  finish(key) { const j = this.list.find((q) => q.key === key); if (!j) return; while (!j.gen.next().done); const i = this.list.indexOf(j); if (i >= 0) this.list.splice(i, 1); }
}
export const whole = (gen) => { let r; do r = gen.next(); while (!r.done); return r.value; }; // all of it at once
export const bytesOf = (o) => { let n = 0; o.traverse((m) => { const g = m.geometry; if (!g || m.userData.shared) return; if (m.isInstancedMesh) { n += m.count * 76; return; } for (const a of Object.values(g.attributes)) n += a.array?.byteLength || 0; n += g.index?.array.byteLength || 0; }); return n; };
