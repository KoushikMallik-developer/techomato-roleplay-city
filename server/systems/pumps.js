// Petrol stations and charging posts. Filling happens second by second, and only while the vehicle really stands at the pump and the person beside it.
// What has flowed is owed. How the tank goes down is in fuel.js.
import { energyOf, holdsOf, unitOf } from '../../shared/fuel.js';
import { PUMP, STATIONS, besidePump, costs, pumpOf, suits, tillNear } from '../../shared/pumps.js';
import { CAR_SPEC } from '../../shared/catalog.js';
import * as bank from '../bank.js';
import { give, take } from './goods.js';
import { need, dist, level, whole } from './util.js';

const spotOf = (m) => { const s = typeof m.st === 'string' && Object.hasOwn(STATIONS, m.st) ? STATIONS[m.st] : null; need(s, 'No such station'); need(whole(m.bay, 0, s.bays.length - 1), 'No such pump'); return { s, b: s.bays[m.bay] }; };
const atPump = (p, b, r = PUMP.reach + 0.8) => !p.car && !p.dim && !p.downed && dist(p, b.pump) < r && level(p, b.pump);
const methods = {
  // the level without writing it down: that happens when the pump stops
  setTank(v, n) { const a = Math.ceil(v.tank ?? 100); v.tank = Math.max(0, Math.min(100, n)); v.low = null; if (v.tank > 0) v.dying = null; if (Math.ceil(v.tank) !== a) this.tellTank(v); },
  pumpPrice(s) { return s.kind === 'charge' ? this.conf.chargePrice : this.conf.fuelPrice; },
  carAt(b) { let best = null, d = 9; for (const v of this.cars.values()) { if (!besidePump(b, v)) continue; const e = dist(b, v); if (e < d) { d = e; best = v; } } return best; },
  tellPump(p) { const o = p.pump; if (!o) { this.send(p, { t: 'pump', o: null }); return; } const v = this.cars.get(o.car); this.send(p, { t: 'pump', o: { st: o.st, bay: o.bay, on: o.on, l: Math.round(o.l * 100) / 100, sum: o.sum, price: o.price, free: o.free, kind: o.kind, tank: v ? Math.round((v.tank ?? 100) * 10) / 10 : null, want: o.want, why: o.why || null } }); },
  pumpEnd(p, why = null) { const o = p.pump; if (!o?.on) return; o.on = false; o.why = why; if (o.free || !o.sum) { p.pump = null; this.send(p, { t: 'pumpDone', l: Math.round(o.l * 100) / 100, sum: 0, kind: o.kind }); } else this.tellPump(p); const v = this.cars.get(o.car); if (v) { v.filling = null; this.keepTank(v); } },
  // somebody who has gone, or was knocked out, pays from what they have
  async pumpSettle(p) { const o = p.pump; if (!o || o.paying) return; this.pumpEnd(p); if (!p.pump) return; p.pump = null; await bank.feeUpTo(this.db, p.id, o.sum, 'Fuel', 'sales').catch((e) => this.log('pump failed', e.message)); },
  // the can from the store: five litres into the car one stands at
  async pourCan(p) {
    need(!p.car && !p.dim && !p.downed, 'Stand next to a car'); need(p.bag.fuelcan > 0, 'You have no fuel can. The general store sells them.'); need(!p.canBusy, 'One moment'); const v = [...this.cars.values()].filter((x) => energyOf(x.type) !== 'none' && dist(p, x) < 4.5 && level(p, x)).sort((a, b) => dist(p, a) - dist(p, b))[0]; need(v, 'Stand next to a car'); need(energyOf(v.type) === 'petrol', 'An electric car needs a charging place'); need(!v.seats[0] && Math.abs(v.v) < 0.6, 'The car has to stand still, with nobody at the wheel'); const cap = holdsOf(v.type); need(((100 - (v.tank ?? 100)) / 100) * cap >= Math.min(1, cap * 0.2), 'The tank is full');
    p.canBusy = true; try { await this.db.tx((t) => take(t, p.id, 'fuelcan', 1)); if (this.cars.get(v.id) !== v) { await this.db.tx((t) => give(t, p.id, 'fuelcan', 1)); need(false, 'The car is gone'); } this.setTank(v, (v.tank ?? 100) + (PUMP.can / cap) * 100); await this.keepTank(v); } finally { p.canBusy = false; await this.reloadBag(p); }
    this.toast(p, `Five litres are in. The tank is at ${Math.round(v.tank)} percent.`, 'good');
  },
};
export default {
  methods,
  async leave(g, p) { const o = p.pump; if (o) { const v = g.cars.get(o.car); if (v) v.filling = null; o.on = false; } },
  async left(g, p) { const o = p.pump; p.pump = null; if (o && !o.free && o.sum && !o.paying) { await bank.feeUpTo(g.db, p.id, o.sum, 'Fuel', 'sales'); } },
  async stop(g) { for (const p of g.players.values()) if (p.pump) await g.pumpSettle(p); },
  tick(g, now, dt) {
    for (const p of g.players.values()) {
      const o = p.pump; if (!o || o.paying) continue; const s = STATIONS[o.st], b = s.bays[o.bay], v = g.cars.get(o.car);
      if (o.on) {
        const why = p.downed || !atPump(p, b, PUMP.reach + 1.6) ? 'You walked away from the pump' : !v || !besidePump(b, v) || Math.abs(v.v) > 0.6 ? 'The car has left the pump' : v.seats[0] ? 'Somebody started the car' : null;
        if (why) { g.pumpEnd(p, why); continue; } const cap = holdsOf(v.type), room = ((100 - (v.tank ?? 100)) / 100) * cap, n = Math.min(room, o.want - o.l, dt * (o.kind === 'electric' ? cap / PUMP.charge : PUMP.flow));
        if (n > 0) { o.l += n; g.setTank(v, v.tank + (n / cap) * 100); o.sum = o.free ? 0 : costs(o.l, o.price); } if (o.want - o.l < 0.004 || 100 - (v.tank ?? 100) < 0.01) g.pumpEnd(p); else if (now - (o.told || 0) > 250) { o.told = now; g.tellPump(p); } continue;
      }
      if (p.downed) { g.later(p, () => g.pumpSettle(p), 'pump'); continue; } const d = dist(p, b.pump);
      if (d > 9 && !o.asked && !(s.till && dist(p, s.till) < 14)) { o.asked = true; g.toast(p, `You still have to pay ${o.sum} at the pump`, 'bad'); }
      if (d > PUMP.leave) { p.pump = null; g.offence(p, 'Left without paying', o.sum + PUMP.fine); g.send(p, { t: 'pump', o: null }); g.toast(p, 'You left the station without paying. The police know.', 'bad'); }
    }
  },
  me(g, p, m) { m.owes = p.pump && !p.pump.on ? p.pump.sum : 0; },
  actions: {
    // what the window at the pump shows
    pumpSee(p, m) { const { s, b } = spotOf(m); need(atPump(p, b), 'Go to the pump'); const v = this.carAt(b), kind = v && energyOf(v.type); this.send(p, { t: 'pumpAt', st: String(s.id), bay: m.bay, name: s.name, kind: s.kind === 'charge' ? 'electric' : 'petrol', open: !!this.conf.fuelUse > 0, price: this.pumpPrice(s), car: v ? { id: v.id, type: v.type, name: CAR_SPEC[v.type].name, fits: suits(s, v.type), burns: kind, tank: Math.round((v.tank ?? 100) * 10) / 10, cap: holdsOf(v.type), free: !!v.dept, busy: !!v.filling && v.filling !== p.id, driver: !!v.seats[0] } : null }); if (p.pump) this.tellPump(p); },
    // out of the car and to the pump beside it
    pumpOut(p) { const v = p.car && this.cars.get(p.car); need(v && p.seat === 0, 'You are not driving'); need(Math.abs(v.v) < 1.5 && !v.free, 'Stop first'); const o = pumpOf(v); need(o, 'Drive to a pump first'); need(suits(o.s, v.type), o.s.kind === 'charge' ? 'This one is for electric cars' : 'An electric car needs a charging place'); const q = o.b.pump, k = Math.min(1, 1.25 / (Math.hypot(v.x - q.x, v.z - q.z) || 1)), x = q.x + (v.x - q.x) * k * 0.62, z = q.z + (v.z - q.z) * k * 0.62; v.v = 0; this.put(p, x, z, Math.atan2(q.x - x, q.z - z), q.y); this.send(p, { t: 'pumpOpen', st: String(o.s.id), bay: o.i }); },
    fuelStart(p, m) {
      const { s, b } = spotOf(m); need(this.conf.fuelUse > 0, 'The pumps are switched off at the moment'); need(atPump(p, b), 'Go to the pump'); need(!p.cuffed && !p.escort && !(p.jail > 0), 'Not right now'); need(!p.pump, p.pump?.on ? 'It is running already' : 'Pay for the last one first');
      const v = this.carAt(b); need(v, 'Bring a car next to the pump first'); need(suits(s, v.type), s.kind === 'charge' ? 'This one is for electric cars' : energyOf(v.type) === 'electric' ? 'An electric car needs a charging place' : 'It needs no fuel'); need(!v.seats[0], 'Everybody at the wheel has to get out first'); need(Math.abs(v.v) < 0.6 && !v.free, 'The car has to stand still'); need(!v.filling && !v.recall, 'Somebody is filling it already'); need(!v.dept || v.dept === p.dept, 'That is a service vehicle');
      const cap = holdsOf(v.type), room = ((100 - (v.tank ?? 100)) / 100) * cap; need(room > 0.05, energyOf(v.type) === 'electric' ? 'The battery is full' : 'The tank is full'); need(m.want === 0 || (Number.isFinite(m.want) && m.want > 0 && m.want <= 1000), 'Choose how much'); const free = !!v.dept, price = this.pumpPrice(s); let want = Math.min(room, m.want || room);
      if (!free && costs(want, price) > p.funds) { want = Math.floor(p.funds / price); need(want >= 1, 'You do not have enough money'); this.toast(p, `Your money is enough for ${want} ${unitOf(v.type)}`, 'info'); }
      v.filling = p.id; p.pump = { st: String(s.id), bay: m.bay, car: v.id, kind: energyOf(v.type), price, free, want, l: 0, sum: 0, on: true, why: null }; this.tellPump(p);
    },
    fuelStop(p) { need(p.pump?.on, 'Nothing is running'); this.pumpEnd(p); },
    // cash or card, at the pump or at the till of the shop. total is what the citizen has seen
    async fuelPay(p, m) {
      const o = p.pump; need(o && !o.on, 'There is nothing to pay'); need(!o.paying, 'One moment'); const s = STATIONS[o.st]; need(!p.car && !p.dim && (dist(p, s.bays[o.bay].pump) < 9 || tillNear(p)?.id === s.id), 'Pay at the pump or at the till'); need(['cash', 'bank', 'both'].includes(m.how), 'Choose cash or card'); need(m.total === o.sum, `It is ${o.sum}`);
      o.paying = true; try { await this.db.tx(async (t) => { await bank.change(t, p.id, -o.sum, `${o.kind === 'electric' ? 'Charging' : 'Fuel'}: ${o.l.toFixed(1)} ${o.kind === 'electric' ? 'kWh' : 'litres'}`, m.how === 'both' ? null : m.how); await bank.treasury(t, o.sum, 'sales'); }); if (p.pump === o) p.pump = null; } finally { o.paying = false; }
      this.me(p); this.send(p, { t: 'pumpDone', l: Math.round(o.l * 100) / 100, sum: o.sum, kind: o.kind });
    },
  },
};
