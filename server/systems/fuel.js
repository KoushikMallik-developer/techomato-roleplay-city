// The tank and the battery. The server alone counts them down, by the way a vehicle really made. Filling up is a call to fuelIn().
import { FUEL, energyOf, burnt, holdsOf, unitOf } from '../../shared/fuel.js';
import { PLACES } from '../../shared/city.js';
import { dist } from './util.js';

const methods = {
  // does this one need anything at all right now?
  hasTank(v) { return this.conf.fuelUse > 0 && energyOf(v.type) !== 'none'; },
  tankOf(v) { return this.hasTank(v) ? v.tank ?? 100 : 100; },
  isDry(v) { return this.tankOf(v) <= 0; },
  // the level, for everybody inside
  tellTank(v) { const n = this.hasTank(v) ? Math.ceil(this.tankOf(v)) : null; for (const id of v.seats) { const q = id && this.players.get(id); if (q) this.send(q, { t: 'fuel', v: v.id, n }); } },
  keepTank(v) { const g = this.players.get(v.owner)?.garage.find((c) => c.id === v.garage); if (g) g.tank = v.tank; if (v.garage) return this.db.q('UPDATE cars SET tank = $2 WHERE id = $1', [v.garage, v.tank]).catch((e) => this.log('save failed', e.message)); return null; },
  // for the pump, a post or a can: puts in up to n percent and says how much went in, in percent and in litres or kWh
  fuelIn(v, n) {
    if (energyOf(v.type) === 'none' || !(n > 0)) return { n: 0, amount: 0, unit: unitOf(v.type) }; const a = v.tank ?? 100, b = Math.min(100, a + n); v.tank = b; v.low = null; if (b > 0) v.dying = null; this.tellTank(v); this.keepTank(v); return { n: b - a, amount: ((b - a) / 100) * holdsOf(v.type), unit: unitOf(v.type) };
  },
  // what is in the tank when it comes out of the garage: with a little reserve, once an hour for each
  outFull(g, tank) { const n = tank ?? 100, now = Date.now(), m = (this.reserves ||= new Map()), t = m.get(g.id); if (n >= FUEL.reserve || (t && now - t < FUEL.again)) return n; if (m.size > 5000) for (const [k, at] of m) if (now - at > FUEL.again) m.delete(k); m.set(g.id, now); return FUEL.reserve; },
  // the nearest place that has what it needs
  pumpFor(v) { const kind = energyOf(v.type) === 'electric' ? 'charge' : 'petrol', l = PLACES.stations.filter((s) => s.kind === kind && (s.for || 'car') === 'car'); return l.length ? l.reduce((a, b) => (dist(b, v) < dist(a, v) ? b : a)) : null; },
  burn(p, v, d) {
    if (!this.hasTank(v) || !(d > 0)) return; if (!v.gauge) { v.gauge = true; this.tellTank(v); } const a = v.tank ?? 100; if (a <= 0) return; const b = (v.tank = Math.max(0, a - burnt(v.type, d, v.real ?? v.v, this.conf.fuelUse))), e = energyOf(v.type) === 'electric';
    if (Math.ceil(a) !== Math.ceil(b)) this.tellTank(v); if (Math.ceil(a / 5) !== Math.ceil(b / 5)) this.keepTank(v);
    const step = b <= 0 ? 0 : b <= FUEL.last ? 1 : b <= FUEL.warn ? 2 : 3; if (step >= (v.low ?? 3)) return; v.low = step; const s = this.pumpFor(v), way = s ? ` ${s.name} is ${Math.max(100, Math.round(dist(s, v) / 100) * 100)} m away.` : '';
    this.toast(p, step === 0 ? `${e ? 'The battery is empty' : 'The tank is empty'}. Let it roll to the side of the road.` : step === 1 ? `Almost empty.${way}` : `${e ? 'The battery' : 'The tank'} is getting low.${way}`, 'bad');
  },
};
export default {
  methods,
  drove(g, p, v, m, d) { g.burn(p, v, d); },
  // vehicles of the services fill up for nothing, by themselves, where they are kept
  tick(g, now) {
    if (g.tick % 20) return; if (!(g.conf.fuelUse > 0)) { for (const v of g.cars.values()) if (v.gauge) { v.gauge = false; g.tellTank(v); } return; } // switched off: no gauge, and an empty one drives again
    for (const v of g.cars.values()) { if (v.garage || !v.base) continue; if ((v.tank ?? 100) < 100 && Math.abs(v.v) < 1 && dist(v, v.base) < 45) g.fuelIn(v, 12); }
  },
  // somebody sits down: what is in the tank
  boarded(g, p, v) { if (g.hasTank(v)) g.send(p, { t: 'fuel', v: v.id, n: Math.ceil(g.tankOf(v)) }); },
};
