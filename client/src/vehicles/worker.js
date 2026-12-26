import { make, buffers } from './make.js';
self.onmessage = ({ data: { id, type, q } }) => { try { const d = make(type, q); self.postMessage({ id, d }, buffers(d)); } catch (e) { self.postMessage({ id, e: String(e?.stack || e) }); } };
