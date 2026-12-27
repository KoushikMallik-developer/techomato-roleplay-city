import { Maker, carried } from './make.js';
let maker; self.onmessage = async ({ data: m }) => { if (m.base !== undefined) { maker = new Maker({ base: m.base }); return; } try { const r = await maker.run(m); self.postMessage({ id: m.id, r }, carried(r)); } catch (e) { self.postMessage({ id: m.id, e: String(e?.message || e) }); } };
