// Hands work to the worker and waits for it. Where a worker cannot run, or a test wants none, the same work is done right here.
import { Maker } from './make.js';
const canDraw = () => { try { return !!new OffscreenCanvas(2, 2).getContext('2d'); } catch { return false; } };
export class Crew {
  constructor({ base = '', load, pixels, worker = true } = {}) {
    this.n = 0; this.open = new Map(); this.here = () => (this.maker ||= new Maker({ base, load, pixels }));
    if (worker && !load && typeof Worker !== 'undefined') try {
      this.w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); this.draws = canDraw(); this.w.postMessage({ base: base || location.origin });
      this.w.onmessage = ({ data: m }) => { const o = this.open.get(m.id); this.open.delete(m.id); if (o) m.e ? o.no(new Error(m.e)) : o.ok(m.r); };
      this.w.onerror = (e) => { e.preventDefault?.(); console.warn('people: working without a helper', e.message || ''); this.w.terminate(); this.w = null; const all = [...this.open.values()]; this.open.clear(); for (const o of all) this.here().run(o.m).then(o.ok, o.no); };
    } catch { this.w = null; }
  }
  ask(m) { if (!this.w || (m.k === 'picture' && !this.draws)) return this.here().run(m); const id = ++this.n; return new Promise((ok, no) => { this.open.set(id, { ok, no, m }); this.w.postMessage({ ...m, id }); }); }
  person(spec) { return this.ask({ k: 'person', spec }); }
  picture(name, size) { return this.ask({ k: 'picture', name, size }); }
  close() { this.w?.terminate(); this.w = null; this.open.clear(); }
}
