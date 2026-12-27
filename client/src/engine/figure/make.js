// The heavy work for people, away from the game: reads the number files, joins a citizen into one mesh, and unpacks pictures. Runs in a worker where there is one.
import { unpack, fetchBuf } from './data.js';
import { assemble, PARTS } from './build.js';
const KEYS = { pos: 3, nor: 4, uv: 2, part: 4, lid: 4, say: 4, grin: 4, uv2: 2, bone: 4, weight: 4 };
// only the points that the simpler versions use
function compact(f, from) {
  const map = new Int32Array(f.nv).fill(-1); let n = 0; for (let l = from; l < 3; l++) for (const i of f.index[l]) if (map[i] < 0) map[i] = n++;
  const out = { ...f, nv: n, index: f.index.map((t, l) => (l < from ? null : (n > 65535 ? Uint32Array : Uint16Array).from(t, (i) => map[i]))) }; for (const [k, w] of Object.entries(KEYS)) { const a = f[k], b = new a.constructor(n * w); for (let i = 0; i < f.nv; i++) { const j = map[i]; if (j >= 0) for (let c = 0; c < w; c++) b[j * w + c] = a[i * w + c]; } out[k] = b; } return out;
}
// four grey pictures side by side become the four channels of one, with all its smaller versions
export function channels(px, W, size) {
  const H = W >> 1, k = Math.max(1, Math.round(H / size)), n = k * k; let a = new Uint8Array(size * size * 4); for (let c = 0; c < 4; c++) { const ox = c & 1 ? H : 0, oy = c & 2 ? H : 0; for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { let s = 0; for (let v = 0; v < k; v++) for (let u = 0; u < k; u++) s += px[((oy + y * k + v) * W + ox + x * k + u) * 4]; a[(y * size + x) * 4 + c] = s / n; } }
  const out = [a]; for (let s = size >> 1; s >= 1; s >>= 1) { const b = new Uint8Array(s * s * 4), w = s * 2; for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const p = (y * 2 * w + x * 2) * 4, q = p + w * 4, o = (y * s + x) * 4; for (let c = 0; c < 4; c++) b[o + c] = (a[p + c] + a[p + 4 + c] + a[q + c] + a[q + 4 + c] + 2) >> 2; } out.push(b); a = b; } return out;
}
async function decode(buf) {
  const im = await createImageBitmap(new Blob([buf], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }).catch(() => createImageBitmap(new Blob([buf], { type: 'image/webp' }))), W = im.width, c = globalThis.OffscreenCanvas ? new OffscreenCanvas(W, W) : Object.assign(document.createElement('canvas'), { width: W, height: W }), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); im.close?.(); return { W, data: x.getImageData(0, 0, W, W).data };
}
export class Maker {
  constructor({ base = '', load = fetchBuf, pixels = decode } = {}) { this.base = `${base}/assets/people/`; this.load = load; this.pixels = pixels; this.files = new Map(); }
  file(name, keep) { let p = this.files.get(name); if (!p) { p = this.load(`${this.base}${name}.bin`).then(unpack); this.files.set(name, p); p.catch(() => this.files.delete(name)); if (!keep && this.files.size > 90) for (const k of this.files.keys()) if (k !== 'bodies') { this.files.delete(k); break; } } return p; }
  // spec: { shape, head, wear: [{ part, n }], from: the finest version that is needed }
  async person(spec) {
    const g = spec.shape.g === 'f' ? 'f' : 'm', [D, head, ...G] = await Promise.all([this.file('bodies', true), this.file(`heads/${spec.head}`), ...spec.wear.map((w) => this.file(`wear/${w.n}_${g}`).catch(() => null))]);
    let f = assemble(D, spec.shape, spec.wear.map((w, i) => ({ ...w, G: G[i] })).filter((w) => w.G), head); if (spec.from) f = compact(f, spec.from); return { ...f, tone: head.tone, parent: D.parent };
  }
  async picture(name, size) { const p = await this.pixels(await this.load(`${this.base}${name}.webp`)); return channels(p.data, p.W, size); }
  async run(m) { return m.k === 'person' ? this.person(m.spec) : this.picture(m.name, m.size); }
}
export const carried = (r) => { const out = new Set(), go = (v) => { if (ArrayBuffer.isView(v)) { if (v.byteLength === v.buffer.byteLength) out.add(v.buffer); } else if (Array.isArray(v)) v.forEach(go); }; if (Array.isArray(r)) go(r); else for (const k of ['pos', 'nor', 'uv', 'part', 'lid', 'say', 'grin', 'uv2', 'bone', 'weight', 'index', 'joints']) go(r[k]); return [...out]; };
export { PARTS };
