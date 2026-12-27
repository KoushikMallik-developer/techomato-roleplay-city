// Builds one vehicle in one level of detail. Runs in the worker, and in the page itself where there is none.
import { Mesh } from './mesh.js';
import { BUILD } from './models.js';
import { wheel } from './parts.js';

const spin = (k, w) => (w.draw ? w.draw(k) : wheel(k, w));
export function make(type, q) {
  const b = BUILD[type], k = new Mesh(q); b.draw(k); const n = seatsOf(b);
  if (b.base) return { parts: k.pack(), plates: [] };
  if (q === 2) for (const [x, z, w] of n) k.at(x, (w || b.wheels).R, z, () => spin(k, w || b.wheels), x < 0 ? Math.PI : 0); // far away the wheels do not turn
  const out = { parts: k.pack(), plates: k.plates || [], hinges: k.hinges || null }; if (q !== 2) { const w = new Mesh(q); spin(w, b.wheels); out.wheel = w.pack().body.solid; if (b.wheels2) { const v = new Mesh(q); spin(v, b.wheels2); out.wheel2 = v.pack().body.solid; } } return out;
}
export const seatsOf = (b) => b.at || [[b.track / 2, b.axle[0]], [-b.track / 2, b.axle[0]], [(b.track2 || b.track) / 2, b.axle[1]], [-(b.track2 || b.track) / 2, b.axle[1]]];
export function buffers(o, l = []) { for (const v of Object.values(o)) if (ArrayBuffer.isView(v)) l.push(v.buffer); else if (v && typeof v === 'object') buffers(v, l); return l; }
