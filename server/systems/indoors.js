// Houses from the inside. A house stands on its plot for everybody, but what is indoors lies in a dimension of its own at the very same place: whoever walks through
// the door is gone for the street, and the street hears and learns nothing of them. Only the server decides who is where, from the plan of the house (shared/indoors.js).
import { plotAt, plotInfo, toLocal, LAND } from '../../shared/city.js';
import { isFlat, homeGate, houseDim, homeInfo } from '../../shared/homes.js';
import { roomsIn } from '../../shared/indoors.js';
import { far } from './util.js';

const NEAR = 24; // metres to the middle of a plot, from where on somebody who may go in is told what is inside, so nothing pops up in the doorway
const ready = (d) => d && typeof d.then !== 'function';
const methods = {
  plan(d) { if (d.planOf !== d.pieces) { d.planOf = d.pieces; d.plan = roomsIn(d.pieces); d.outer = d.pieces.filter((q) => !d.plan.hidden(q)); } return d.plan; },
  // may this person know what is inside?
  seesIn(p, d) { return isFlat(d.idx) || p.dim === houseDim(d.idx) || this.livesIn(d) === p.id || !!p.keys?.has(d.idx) || (!p.dim && this.mayEnter(p, d) && far(p, homeInfo(d.idx)) < NEAR); },
  // a whole home for one page, with or without what is inside
  sendPlot(p, d) { const all = this.seesIn(p, d); (p.full ||= new Set())[all ? 'add' : 'delete'](d.idx); (p.knows ||= new Set()).add(d.idx); if (!all) this.plan(d); const o = this.plotFor(p, d); this.send(p, { t: 'plot', d: all ? o : { ...o, pieces: d.outer } }); },
  // what changed in a home. Those who only see it from outside get what they may see, before and after
  tellPieces(d, was, m, by) {
    this.plan(d); const ids = new Set(was.map((q) => q.id)), now = new Set(d.outer.map((q) => q.id)), out = { ...m, gone: [...was.filter((q) => !now.has(q.id)).map((q) => q.id), ...m.gone.filter((id) => ids.has(id) && now.has(id))], added: d.outer.filter((q) => !ids.has(q.id) || m.added.includes(q)) };
    for (const q of this.players.values()) if (q === by || q.full?.has(d.idx)) this.send(q, m); else if (q.knows?.has(d.idx) && (out.gone.length || out.added.length)) this.send(q, out);
    for (const q of this.players.values()) if (!q.in && !q.car && (q.dim === houseDim(d.idx) || plotAt(q.x, q.z) === d.idx)) this.inOrOut(q); // a wall may have come or gone around somebody
  },
  // in or out? After every step on foot, and whenever somebody was put somewhere
  inOrOut(p) {
    if (p.in || p.car) { if (p.car && p.dim && !p.in) this.toStreet(p); return; } const idx = plotAt(p.x, p.z), d = idx >= 0 ? this.plots.get(idx) : null; if (!ready(d)) { if (p.dim) this.toStreet(p); if (!d && idx >= 0 && this.owned.has(idx)) this.plotData(idx).then((x) => { if (x && this.players.get(p.id) === p) this.inOrOut(p); }).catch(() => {}); return; }
    if (d.pieces.length < 5) { if (p.dim) this.toStreet(p); return; } const [u, v] = toLocal(plotInfo(idx), p.x, p.z), plan = this.plan(d), here = p.dim === houseDim(idx), now = plan.any ? plan.who(u, v, p.y - LAND - plotInfo(idx).y) : false;
    if (p.dim && !here) this.toStreet(p); if (now === true && !here) { if (!this.mayEnter(p, d)) { const g = homeGate(idx); this.place(p, g.x, g.z); return; } this.toHouse(p, d); } else if (now === false && here) this.toStreet(p);
    if (!p.full?.has(idx) && p.knows?.has(idx) && this.seesIn(p, d)) this.sendPlot(p, d);
  },
  crossed(p) { if (p.voice) { this.unpeer(p); this.send(p, { t: 'vpeers', list: [] }); } this.me(p); if (p.escort) { const q = this.players.get(p.escort); if (q && !q.in && !q.car) this.inOrOut(q); } },
  toHouse(p, d) { p.dim = houseDim(d.idx); this.send(p, { t: 'house', home: d.idx, name: d.name || (d.ownerName ? `${d.ownerName}'s home` : 'Home') }); this.sendPlot(p, d); this.crossed(p); },
  toStreet(p) { p.dim = 0; this.send(p, { t: 'house', home: null }); this.crossed(p); },
  // whoever has no right to be in there any more stands at the gate
  clearHouse(d, text) { for (const q of [...this.players.values()]) { if (q.dim === houseDim(d.idx) && !this.mayEnter(q, d)) { const g = homeGate(d.idx); this.place(q, g.x, g.z); this.toast(q, text); } if (q.full?.has(d.idx) && !this.seesIn(q, d)) this.sendPlot(q, d); } },
};
export default { methods, entered(g, p) { g.inOrOut(p); }, leave(g, p) { p.full = null; },
  // whoever is led by the arm does not send steps of their own
  tick(g) { if (g.tick % 3 === 0) for (const p of g.players.values()) if (p.cuffed && !p.in && !p.car) g.inOrOut(p); } };
