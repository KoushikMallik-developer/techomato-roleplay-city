// Buses and taxis. Players drive them; with nobody on duty the city's own buses still carry people from stop to stop.
import { P, STOPS, PLACES, placeName, plotGate } from '../../shared/city.js';
import { BUS_FARE, cabFare } from '../../shared/jobs.js';
import { LOOKS } from '../../shared/catalog.js';
import * as bank from '../bank.js';
import { need, dist, pickOf, between, free } from './util.js';

const LINES = [1, 2].map((l) => STOPS.filter((s) => s.line === l)), ROUND = 5;
const PLACES_TO = ['gov', 'medical', 'police', 'dealer', 'bank', 'school', 'sports', 'courier', 'transport', 'utility'];
const methods = {
  cabs(p) { return this.onDuty('transport').some((q) => q !== p && q.post === 'taxi'); },
  // the ride ends: the passenger pays for the way, the driver gets a wage on top of it
  async endCab(c, driver, rider, m, done) {
    if (c.over) return; c.over = true; const fare = done ? c.fare : Math.min(c.fare, Math.max(10, cabFare(m)));
    const r = await bank.feeUpTo(this.db, rider.id, fare, `Taxi to ${c.to}`, 'transport'); rider.money = r.money; this.me(rider); this.toast(rider, `Taxi: ${r.paid}. ${driver.name} says goodbye.`);
    if (driver.task === c.id) await this.finish(driver, c, Math.round(r.paid * 0.9)); else this.endCall(c, 'done');
  },
};
export default {
  methods,
  makeCall(g, dept, post) {
    if (dept !== 'transport') return null;
    if (post === 'bus') { const open = [...g.calls.values()].filter((c) => c.kind === 'busline'); if (open.filter((c) => !c.taken).length > 1) return null; const line = open.at(-1)?.line === 1 ? 1 : 0, L = LINES[line], from = Math.floor(Math.random() * L.length), legs = Array.from({ length: ROUND }, (_, k) => { const s = L[(from + k) % L.length]; return { x: s.x, z: s.z, name: s.name, stop: s.id }; }); return g.addCall('busline', { ...legs[0], place: legs[0].name, legs, leg: 0, line: line + 1, on: 0, fares: 0, note: `Line ${line + 1}: ${ROUND} stops, from ${legs[0].name} to ${legs.at(-1).name}` }); }
    const a = g.pavement(); let to; for (let k = 0; k < 20 && !to; k++) { const n = pickOf(PLACES_TO), q = PLACES[n].door || PLACES[n].duty; if (dist(q, a) > 130) to = { x: q.x, z: q.z }; } if (!to) return null;
    // the taxi stops at the kerb, so the goal is the road beside the place
    const kerb = (q) => { const i = Math.round(q.x / P) * P, j = Math.round(q.z / P) * P; return { x: q.x, z: j + Math.sign(q.z - j || 1) * (P / 2 - 3.1) }; }, goal = kerb(to), place = placeName(to.x, to.z);
    return g.addCall('ride', { ...a, home: a, look: pickOf(LOOKS), a: 'wave', goal, bonus: Math.round(dist(a, goal) * 0.22), note: `Wants to go to ${place}` });
  },
  holdCheck(g, p, c) {
    const v = g.cars.get(p.car), kind = { busline: 'bus', ride: 'taxi' }[c.kind]; if (kind) { need(v && p.seat === 0 && v.type === kind, kind === 'bus' ? 'Bring the bus to the stop' : 'Bring your taxi closer'); need(Math.abs(v.v) < 2.5, 'Stop first'); }
    if (c.kind === 'bins' && c.step === 1) need(v && p.seat === 0 && v.type === 'service', 'Bring the truck');
  },
  // passengers of the bus: made up by the server, and the real ones pay their fare when they get in
  legDone(g, p, c) { if (c.kind !== 'busline') return true; const out = c.leg ? Math.min(c.on, between(0, 5)) : 0, inn = between(1, 7); c.on += inn - out; c.fares += inn; c.note = `Line ${c.line}, ${c.on} on board. Next: ${c.legs[c.leg + 1].name}`; g.toast(p, `${inn} got on${out ? `, ${out} got off` : ''}. Next stop: ${c.legs[c.leg + 1].name}`, 'good'); return true; },
  stepDone(g, p, c) {
    if (c.kind === 'busline') { g.toast(p, `Last stop. ${c.fares} passengers this round.`, 'good'); c.bonus = c.fares * 3; }
    if (c.kind === 'ride' && c.step === 0) { c.hidden = true; g.toast(p, `Your passenger ${c.note[0].toLowerCase()}${c.note.slice(1)}`, 'good'); } if (c.kind === 'bins' && c.step === 0) g.toast(p, 'All bins are empty. Tip the load at the depot.', 'good');
  },
  boarded(g, p, v) {
    if (p.seat === 0) return; const d = g.players.get(v.seats[0]); if (!d || d.dept !== 'transport') return;
    if (v.type === 'bus') g.later(p, async () => { const r = await bank.feeUpTo(g.db, p.id, BUS_FARE, 'Bus ticket', 'transport'); p.money = r.money; g.me(p); g.toast(p, `Bus ticket: ${r.paid}`); const c = g.calls.get(d.task); if (c?.kind === 'busline') c.fares += 4; });
  },
  leave(g, p) { for (const c of g.calls.values()) if (c.kind === 'cabcall' && c.who === p.id && !c.over) g.endCall(c, 'The passenger left'); },
  tick(g, now) {
    if (g.tick % 5) return;
    for (const c of g.calls.values()) {
      if (c.kind !== 'cabcall' || c.over) continue; const q = g.players.get(c.who), d = c.taken && g.players.get(c.taken); if (!q) { g.endCall(c, 'The passenger left'); continue; }
      if (c.step === 0 && !q.car) { c.x = q.x; c.z = q.z; }
      if (!d) { if (now - c.at > 180000) { g.endCall(c, 'No driver came'); g.toast(q, 'No taxi driver is free. The city taxi on the map takes you at once.', 'bad'); } continue; }
      const v = g.cars.get(d.car), inside = v && v.type === 'taxi' && d.seat === 0 && q.car === v.id;
      if (c.step === 0) { if (inside) { c.step = 1; c.from = { x: v.x, z: v.z }; c.hidden = true; g.pushCall(c); g.me(d); g.toast(d, `${q.name} wants to go to ${c.to}`, 'good'); } else if (d.car && dist(d, q) < 14 && !c.told) { c.told = 1; g.toast(q, `Your taxi is here. ${d.name} is driving. Press F to get in.`, 'good'); } continue; }
      if (!inside) { const m = dist(c.from, q); g.later(d, () => g.endCab(c, d, q, m, dist(q, c.goal) < 30), 'taxi'); continue; }
      if (dist(v, c.goal) < 22 && Math.abs(v.v) < 1.5) g.later(d, async () => { if (c.over) return; await g.endCab(c, d, q, 0, true); if (q.car === v.id) g.getOut(q); }, 'taxi');
    }
  },
  actions: {
    // the city's own bus: from the stop you are at to another one on any line
    async busTo(p, m) { free(p); need(Number.isInteger(m.to) && STOPS[m.to], 'No such stop'); need(!p.dept, 'Go off duty first'); const s = STOPS.find((q) => dist(p, q.wait) < 9); need(s, 'Walk to a bus stop first'); need(s.id !== m.to, 'You are there already'); const change = STOPS[m.to].line !== s.line ? 2 : 1; p.money = await bank.fee(this.db, p.id, BUS_FARE * change, 'Bus ticket', 'transport'); const w = STOPS[m.to].wait; this.place(p, w.x, w.z); this.me(p); this.toast(p, `${STOPS[m.to].name}. Ticket: ${BUS_FARE * change}`); },
    callTaxi(p, m) {
      if (!m.on) { const c = [...this.calls.values()].find((x) => x.kind === 'cabcall' && x.who === p.id); need(c && c.step === 0, 'You have not called a taxi'); this.endCall(c, 'The passenger does not need it any more'); this.toast(p, 'Your taxi is called off'); this.me(p); return; }
      need(!p.car && !p.downed && !p.cuffed, 'Not right now'); need(this.cabs(p), 'No taxi driver is on duty. The city taxi on the map takes you at once.'); need(![...this.calls.values()].some((c) => c.kind === 'cabcall' && c.who === p.id), 'Your taxi is on its way');
      const edge = (this.rings + 0.5) * P; let g; if (m.to === 'home') g = plotGate(p.plot); else if (Object.hasOwn(PLACES, m.to || '')) g = PLACES[m.to].door || PLACES[m.to].duty; else if (Number.isFinite(m.x) && Number.isFinite(m.z) && Math.abs(m.x) < edge && Math.abs(m.z) < edge) g = { x: m.x, z: m.z }; need(g, 'Where do you want to go?'); need(dist(p, g) > 60, 'That is close enough to walk');
      const i = Math.round(g.x / P) * P, j = Math.round(g.z / P) * P, ex = Math.abs(g.x - i), ez = Math.abs(g.z - j), goal = ex > ez ? { x: i + Math.sign(g.x - i || 1) * (P / 2 - 3.1), z: g.z } : { x: g.x, z: j + Math.sign(g.z - j || 1) * (P / 2 - 3.1) }, to = m.to === 'home' ? 'their home' : placeName(g.x, g.z), fare = cabFare(dist(p, goal));
      this.addCall('cabcall', { x: p.x, z: p.z, who: p.id, goal, to, fare, hidden: true, note: `${p.name} (#${p.id}) wants to go to ${to}` }); this.toast(p, `A taxi is called. The ride costs about ${fare}.`, 'good'); this.me(p);
    },
  },
  card(g, p, c) { if (p.dept === 'transport' && p.post === 'taxi') c.taxi = 1; },
  me(g, p, m) { const c = [...g.calls.values()].find((x) => x.kind === 'cabcall' && x.who === p.id); m.cab = c ? { to: c.to, fare: c.fare, step: c.step, driver: g.players.get(c.taken)?.name || null } : null; },
};
export { LINES };
