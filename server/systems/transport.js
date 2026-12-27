// Buses and taxis. Citizens drive them. With nobody on duty the driverless shuttle still brings people from stop to stop.
import { P, STOPS, PLACES, placeName, plotGate } from '../../shared/city.js';
import { BUS_FARE, cabFare } from '../../shared/jobs.js';
import * as bank from '../bank.js';
import { need, dist, free } from './util.js';

const LINES = [1, 2].map((l) => STOPS.filter((s) => s.line === l)), ROUND = 5;
const methods = {
  cabs(p) { return this.onDuty('transport').some((q) => q !== p && q.post === 'taxi'); },
  // the ride ends: the passenger pays for the way, the driver gets a wage on top of it
  async endCab(c, driver, rider, m, done) {
    if (c.over) return; c.over = true; const fare = done ? c.fare : Math.min(c.fare, Math.max(10, cabFare(m)));
    const r = await bank.feeUpTo(this.db, rider.id, fare, `Taxi to ${c.to}`, 'transport'); rider.money = r.money; this.me(rider); this.toast(rider, `Taxi: ${r.paid}. ${driver.name} says goodbye.`);
    // the city pays for driving: the whole of it for a real ride, a part for a short one, and less when it is the same guest again and again
    const way = Math.min(1, (done ? c.far : m) / 150), pair = `${driver.id} ${rider.id}`, now = Date.now(), l = (this.rides.get(pair) || []).filter((t) => now - t < 3600000); l.push(now); this.rides.set(pair, l); if (this.rides.size > 3000) for (const [k, t] of this.rides) if (now - t.at(-1) > 3600000) this.rides.delete(k);
    if (driver.task === c.id) await this.finish(driver, c, Math.round(r.paid * 0.9), way * (l.length > 3 ? 0.4 : 1)); else this.endCall(c, 'done');
  },
};
export default {
  methods,
  start(g) { g.rides = new Map(); },
  makeCall(g, dept, post) {
    if (dept !== 'transport') return null;
    if (post === 'bus') { const open = [...g.calls.values()].filter((c) => c.kind === 'busline'); if (open.filter((c) => !c.taken).length > 1) return null; const line = open.at(-1)?.line === 1 ? 1 : 0, L = LINES[line], from = Math.floor(Math.random() * L.length), legs = Array.from({ length: ROUND }, (_, k) => { const s = L[(from + k) % L.length]; return { x: s.x, z: s.z, name: s.name, stop: s.id }; }); return g.addCall('busline', { ...legs[0], place: legs[0].name, legs, leg: 0, line: line + 1, on: 0, fares: 0, note: `Line ${line + 1}: ${ROUND} stops, from ${legs[0].name} to ${legs.at(-1).name}` }); }
    return null; // taxis wait for real citizens
  },
  holdCheck(g, p, c) {
    const v = g.cars.get(p.car); if (c.kind === 'busline') { need(v && p.seat === 0 && v.type === 'bus', 'Bring the bus to the stop'); need(Math.abs(v.v) < 2.5, 'Stop first'); }
    if (c.kind === 'bins' && c.step === 1) need(v && p.seat === 0 && v.type === 'service', 'Bring the truck');
  },
  // the round pays for the stops served in time; citizens on board pay their fare when they get in, and the driver earns more with them
  legDone(g, p, c) { if (c.kind !== 'busline') return true; c.on = Math.max(0, (g.cars.get(p.car)?.seats.filter(Boolean).length || 1) - 1); c.note = `Line ${c.line}, ${c.on} on board. Next: ${c.legs[c.leg + 1].name}`; g.toast(p, `Next stop: ${c.legs[c.leg + 1].name}`, 'good'); return true; },
  stepDone(g, p, c) {
    if (c.kind === 'busline') { g.toast(p, c.fares ? `Last stop. ${c.fares} ${c.fares === 1 ? 'citizen' : 'citizens'} rode with you.` : 'Last stop. The line ran on time.', 'good'); c.bonus = Math.min(10, c.fares) * 25; }
    if (c.kind === 'bins' && c.step === 0) g.toast(p, 'All bins are empty. Tip the load at the depot.', 'good');
  },
  boarded(g, p, v) {
    if (p.seat === 0) return; const d = g.players.get(v.seats[0]); if (!d || d.dept !== 'transport') return;
    if (v.type === 'bus') g.later(p, async () => { const r = await bank.feeUpTo(g.db, p.id, BUS_FARE, 'Bus ticket', 'transport'); p.money = r.money; g.me(p); g.toast(p, `Bus ticket: ${r.paid}`); const c = g.calls.get(d.task); if (c?.kind === 'busline' && !(c.rode ||= new Set()).has(p.id)) { c.rode.add(p.id); c.fares++; } });
  },
  leave(g, p) { for (const c of g.calls.values()) if (c.kind === 'cabcall' && c.who === p.id && !c.over) g.endCall(c, 'The passenger left'); },
  tick(g, now) {
    if (g.tick % 5) return;
    for (const c of g.calls.values()) {
      if (c.kind !== 'cabcall' || c.over) continue; const q = g.players.get(c.who), d = c.taken && g.players.get(c.taken); if (!q) { g.endCall(c, 'The passenger left'); continue; }
      if (c.step === 0 && !q.car) { c.x = q.x; c.z = q.z; }
      if (!d) { if (now - c.at > 180000) { g.endCall(c, 'No driver came'); g.toast(q, 'No taxi driver is free. The driverless taxi on the map takes you at once.', 'bad'); } continue; }
      const v = g.cars.get(d.car), inside = v && v.type === 'taxi' && d.seat === 0 && q.car === v.id;
      if (c.step === 0) { if (inside) { c.step = 1; c.from = { x: v.x, z: v.z }; c.far = dist(v, c.goal); c.hidden = true; g.pushCall(c); g.me(d); g.toast(d, `${q.name} wants to go to ${c.to}`, 'good'); } else if (d.car && dist(d, q) < 14 && !c.told) { c.told = 1; g.toast(q, `Your taxi is here. ${d.name} is driving. Press F to get in.`, 'good'); } continue; }
      if (!inside) { const m = dist(c.from, q); g.later(d, () => g.endCab(c, d, q, m, dist(q, c.goal) < 30), 'taxi'); continue; }
      if (dist(v, c.goal) < 22 && Math.abs(v.v) < 1.5) g.later(d, async () => { if (c.over) return; await g.endCab(c, d, q, 0, true); if (q.car === v.id) g.getOut(q); }, 'taxi');
    }
  },
  actions: {
    // the driverless shuttle: from the stop you are at to another one on any line
    async busTo(p, m) { free(p); need(Number.isInteger(m.to) && STOPS[m.to], 'No such stop'); need(!p.dept, 'Go off duty first'); const s = STOPS.find((q) => dist(p, q.wait) < 9); need(s, 'Walk to a bus stop first'); need(s.id !== m.to, 'You are there already'); const change = STOPS[m.to].line !== s.line ? 2 : 1; p.money = await bank.fee(this.db, p.id, BUS_FARE * change, 'Bus ticket', 'transport'); const w = STOPS[m.to].wait; this.place(p, w.x, w.z); this.me(p); this.toast(p, `${STOPS[m.to].name}. Ticket: ${BUS_FARE * change}`); },
    callTaxi(p, m) {
      if (!m.on) { const c = [...this.calls.values()].find((x) => x.kind === 'cabcall' && x.who === p.id); need(c && c.step === 0, 'You have not called a taxi'); this.endCall(c, 'The passenger does not need it any more'); this.toast(p, 'Your taxi is called off'); this.me(p); return; }
      need(!p.car && !p.downed && !p.cuffed, 'Not right now'); need(this.cabs(p), 'No taxi driver is on duty. The driverless taxi on the map takes you at once.'); need(![...this.calls.values()].some((c) => c.kind === 'cabcall' && c.who === p.id), 'Your taxi is on its way');
      const edge = (this.rings + 0.5) * P; let g; if (m.to === 'home') g = this.homeGate(p, m.plot); else if (Object.hasOwn(PLACES, m.to || '')) g = PLACES[m.to].door || PLACES[m.to].duty; else if (Number.isFinite(m.x) && Number.isFinite(m.z) && Math.abs(m.x) < edge && Math.abs(m.z) < edge) g = { x: m.x, z: m.z }; need(g, 'Where do you want to go?'); need(dist(p, g) > 60, 'That is close enough to walk');
      const i = Math.round(g.x / P) * P, j = Math.round(g.z / P) * P, ex = Math.abs(g.x - i), ez = Math.abs(g.z - j), goal = ex > ez ? { x: i + Math.sign(g.x - i || 1) * (P / 2 - 3.1), z: g.z } : { x: g.x, z: j + Math.sign(g.z - j || 1) * (P / 2 - 3.1) }, to = m.to === 'home' ? 'their home' : placeName(g.x, g.z), fare = cabFare(dist(p, goal));
      this.addCall('cabcall', { x: p.x, z: p.z, who: p.id, goal, to, fare, hidden: true, note: `${p.name} (#${p.id}) wants to go to ${to}` }); this.toast(p, `A taxi is called. The ride costs about ${fare}.`, 'good'); this.me(p);
    },
  },
  card(g, p, c) { if (p.dept === 'transport' && p.post === 'taxi') c.taxi = 1; },
  me(g, p, m) { const c = [...g.calls.values()].find((x) => x.kind === 'cabcall' && x.who === p.id); m.cab = c ? { to: c.to, fare: c.fare, step: c.step, driver: g.players.get(c.taken)?.name || null } : null; },
};
export { LINES };
