// Water & Power: cable boxes that fail and darken a whole block, burst pipes, and meters to read.
import { P, INNER, blockType, blockPlan } from '../../shared/city.js';
import { homeInfo, homeGate, isFlat } from '../../shared/homes.js';
import { pickOf } from './util.js';
const tellOut = (g) => g.all({ t: 'power', blocks: [...g.outages] });
export default {
  methods: { outAt(x, z) { return this.outages.has(`${Math.round(x / P)},${Math.round(z / P)}`); } },
  start(g) { g.outages = new Set(); },
  hello(g, p, o) { o.out = [...g.outages]; },
  makeCall(g, dept) {
    if (dept !== 'utility') return null; const k = Math.random(), calls = [...g.calls.values()], cuts = calls.filter((c) => c.kind === 'powercut').length;
    if (k < 0.4 && cuts < 2) { const R = g.busy; for (let n = 0; n < 20; n++) { const i = Math.floor(Math.random() * (2 * R + 1)) - R, j = Math.floor(Math.random() * (2 * R + 1)) - R, t = blockType(i, j), id = `${i},${j}`; if (!['homes', 'offices', 'market', 'dealer'].includes(t) || g.outages.has(id)) continue; g.outages.add(id); tellOut(g); return g.addCall('powercut', { x: i * P + (Math.random() < 0.5 ? -1 : 1) * 20, z: j * P + (Math.random() < 0.5 ? -1 : 1) * (INNER + 0.9), block: id, note: `The lights are out: ${blockPlan(i, j).name}` }); } }
    if (k < 0.75) { const q = g.pavement(); return g.addCall('leak', { ...q, note: 'Water is shooting out of the pavement' }); }
    const own = [...g.plots.values()].filter((q) => q.owner && q.pieces?.length > 5 && !isFlat(q.idx)), plots = [...g.owned].filter((i) => !isFlat(i)); if (!own.length && !plots.length) return g.addCall('leak', { ...g.pavement(), note: 'Water is shooting out of the pavement' }); const idx = own.length && Math.random() < 0.6 ? pickOf(own).idx : pickOf(plots); return g.addCall('meter', { ...homeGate(idx), plot: idx, place: homeInfo(idx).address, note: 'The yearly reading is due' });
  },
  tick(g) { if (g.tick % 10 || !g.outages.size) return; const live = new Set([...g.calls.values()].filter((c) => c.kind === 'powercut').map((c) => c.block)); let n = 0; for (const b of g.outages) if (!live.has(b)) { g.outages.delete(b); n++; } if (n) tellOut(g); }, // however the call ended, the light is back
};
