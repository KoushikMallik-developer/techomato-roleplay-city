// Cars and where they are. Each car is out, in a car park, at home, on its way, or towed; never in two places, never lost.
import { PARK, PARKED, parkAt, placeOf, parkInfo, nearestPark, homeOf, moveCost, moveTime, parkCost } from '../../shared/parking.js';
import { homeGate } from '../../shared/homes.js';
import * as bank from '../bank.js';
import { need, dist, whole } from './util.js';

const COLS = 'id, type, color, impounded, cond, place, x, z, ready_at, parked_at';
export const carRow = (r) => ({ id: r.id, type: r.type, color: r.color, impounded: r.impounded, cond: r.cond, place: r.place, x: r.x, z: r.z, ready: r.ready_at ? +new Date(r.ready_at) : 0, since: r.parked_at ? +new Date(r.parked_at) : 0 });
const methods = {
  carsOf(id) { return this.db.q(`SELECT ${COLS} FROM cars WHERE citizen_id = $1 ORDER BY id`, [id]).then((l) => l.map(carRow)); },
  outCar(id) { const v = this.outs?.get(id); if (v && this.cars.get(v.id) === v) return v; if (v) this.outs.delete(id); return null; },
  // puts a car away for good order: gone from the street, and written down where it stands now
  async parkCar(v, place, x, z) {
    if (!v.garage || this.cars.get(v.id) !== v) return; this.emptyCar(v); this.cars.delete(v.id); const now = Date.now(), g = this.players.get(v.owner)?.garage.find((c) => c.id === v.garage);
    if (g) Object.assign(g, { place, x, z, since: now, ready: 0, cond: v.cond ?? g.cond });
    v.saving = this.db.q('UPDATE cars SET place = $2, x = $3, z = $4, parked_at = $5, ready_at = NULL, cond = COALESCE($6, cond) WHERE id = $1 AND NOT impounded', [v.garage, place, x, z, new Date(now), v.cond === undefined ? null : Math.max(0, v.cond)]); await v.saving;
  },
  // a car that nobody looks after goes to the nearest car park
  async tidyCar(v, why) { const k = nearestPark(v); await this.parkCar(v, k.id, k.x, k.z); const o = this.players.get(v.owner); if (o) { this.me(o); this.toast(o, `Your car stands at ${k.name} now. ${why}`, 'info'); } },
  // a car that is new to someone: on a free spot if there is one, otherwise in the car park nearest to it
  async bringOut(p, g, spots) { const s = this.freeSpot(spots); if (s) { this.carOnRoad(p, g, s); return true; } const k = nearestPark(spots[0] || p); Object.assign(g, { place: k.id, x: k.x, z: k.z, since: Date.now(), ready: 0 }); await this.db.q('UPDATE cars SET place = $2, x = $3, z = $4, parked_at = now(), ready_at = NULL WHERE id = $1', [g.id, k.id, k.x, k.z]); return false; },
  carOnRoad(p, g, s) { const old = this.outCar(g.id); if (old) { this.emptyCar(old); this.cars.delete(old.id); } Object.assign(g, { place: null, x: s.x, z: s.z, ready: 0 }); return this.addCar({ type: g.type, color: g.color, ...s, owner: p.id, garage: g.id, cond: g.cond ?? 100 }); },
  parkNew(p) { return Date.now() - p.created < PARKED.freeDays * 86400000; },
  parkBill(p, g, k, now = Date.now()) { return this.parkNew(p) || homeOf(k.id) !== null ? 0 : parkCost(this.conf.parkFee, g.since, now, k); },
};
export default {
  methods,
  // after a restart nothing is out on the street: every car that was is found at the car park nearest to where it stood
  async start(g) {
    const l = await g.db.q('SELECT k.id, k.x, k.z, (SELECT min(p.idx) FROM plots p WHERE p.citizen_id = k.citizen_id) AS home FROM cars k WHERE k.place IS NULL'); for (let i = 0; i < l.length; i += 500) {
      const part = l.slice(i, i + 500).map((c) => { const k = PARK[placeOf({ place: null, x: c.x, z: c.z }, new Set(c.home === null ? [] : [c.home]))]; return [c.id, k.id, k.x, k.z]; });
      await g.db.q('UPDATE cars SET place = n.place, x = n.x, z = n.z, parked_at = now() FROM (SELECT unnest($1::int[]) AS id, unnest($2::text[]) AS place, unnest($3::real[]) AS x, unnest($4::real[]) AS z) n WHERE cars.id = n.id AND cars.place IS NULL', [0, 1, 2, 3].map((j) => part.map((q) => q[j]))); }
  },
  join(g, p, c) { p.created = +new Date(c.created); for (const v of g.cars.values()) if (v.garage && v.owner === p.id) { v.left = 0; const k = p.garage.find((x) => x.id === v.garage); if (k) { k.cond = v.cond; k.place = null; } else g.cars.delete(v.id); } },
  me(g, p, m) { const now = Date.now(); m.cars = p.garage.map((c) => { const v = g.outCar(c.id), id = v || c.impounded ? null : placeOf(c, p.lives), k = id && parkInfo(id); return { id: c.id, type: c.type, color: c.color, impounded: c.impounded, cond: Math.round((v ? v.cond : c.cond) ?? 100), out: !!v, place: id, at: k ? k.name : null, ready: c.ready > now ? c.ready : 0, bill: k ? g.parkBill(p, c, k, now) : 0 }; }); },
  // the owner has gone: the car waits a while, then goes to the nearest car park
  leave(g, p) { const now = Date.now(); for (const v of g.cars.values()) if (v.garage && v.owner === p.id) v.left = now; },
  tick(g, now) {
    if (g.tick % 20 !== 3) return; for (const v of [...g.cars.values()]) { if (!v.garage || v.tidy || v.seats.some(Boolean)) continue; const late = v.left && !g.players.has(v.owner) && now - v.left > PARKED.off, idle = now - v.used > PARKED.idle; if (late || idle) { v.tidy = true; g.tidyCar(v, 'It stood unused for a long time.').catch((e) => { g.log('parking failed', e); }); } }
    for (const p of g.players.values()) for (const c of p.garage) if (c.ready && c.ready <= now) { c.ready = 0; g.me(p); g.toast(p, `Your car has arrived at ${parkInfo(placeOf(c, p.lives))?.name || 'the car park'}`, 'good'); }
  },
  async stop(g) { for (const v of [...g.cars.values()]) if (v.garage) await g.db.q('UPDATE cars SET x = $2, z = $3 WHERE id = $1 AND place IS NULL', [v.garage, v.x, v.z]); },
  actions: {
    // the car comes out only where it stands
    async carOut(p, m) {
      need(whole(m.id, 1, 2147483647), 'Choose a car'); need(!p.car, 'You are already in a car'); need(!p.dim, 'Go outside first'); need(!p.cuffed && !p.escort && !(p.jail > 0) && !(p.labour > 0), 'Not right now'); const g = p.garage.find((c) => c.id === m.id); need(g, 'That is not your car'); need(!g.impounded, 'The police have towed this car. Pay for it at the desk in Police Headquarters.'); need(!this.outCar(g.id), 'That car is out in the city already');
      const id = placeOf(g, p.lives), k = parkInfo(id), here = parkAt(p, p.lives); need(k, 'That car park is closed'); need(here?.id === id, `Your car stands at ${k.name}. Go there to take it out.`); need(!(g.ready > Date.now()), 'Your car is still on its way'); const s = k.spots.length ? this.freeSpot(k.spots) : this.kerb(k); need(s, 'Every place at the exit is taken. Try again in a moment.');
      const was = g.place, cost = this.parkBill(p, g, k); need(p.money >= cost, `Parking costs ${cost}`); const money = await this.db.tx(async (t) => { const [r] = await t.q('UPDATE cars SET place = NULL, x = $3, z = $4, parked_at = NULL, ready_at = NULL WHERE id = $1 AND citizen_id = $2 AND NOT impounded AND place IS NOT DISTINCT FROM $5 AND (ready_at IS NULL OR ready_at <= now()) RETURNING id', [g.id, p.id, s.x, s.z, was]); need(r && g.place === was, 'That car is not here any more'); if (!cost) return null; const c = await bank.change(t, p.id, -cost, `Parking at ${k.name}`); await bank.treasury(t, cost, 'parking'); return c; });
      if (money !== null) p.money = money; if (this.players.get(p.id) !== p || !p.garage.includes(g)) return; const free = this.freeSpot(k.spots) || s, v = this.carOnRoad(p, g, free); this.me(p); this.send(p, { t: 'mark', x: v.x, z: v.z, text: 'Your car' }); this.toast(p, g.cond < 5 ? 'Your car barely runs. Repair it, or call Roads & Traffic.' : cost ? `Your car is out. Parking cost ${cost}.` : 'Your car is out', g.cond < 5 ? 'bad' : 'good');
    },
    // the owner parks: from the driver's seat, or standing next to the empty car
    async carIn(p, m) {
      const v = p.car ? this.cars.get(p.car) : this.outCar(m.id); need(v?.garage && v.owner === p.id, 'That is not your car'); need(!p.car || p.seat === 0, 'You are not driving'); need(p.car || dist(p, v) < 8, 'Walk up to your car'); need(Math.abs(v.v) < 1.5, 'Stop first'); need(!v.seats.some((id) => id && id !== p.id), 'Someone is still sitting in it'); need(!p.race && !p.test, 'Not right now');
      const k = parkAt(v, p.lives); need(k, 'There is no car park here'); await this.parkCar(v, k.id, k.x, k.z); this.me(p); this.toast(p, `Parked: ${k.name}`, 'good');
    },
    // someone brings the car to another car park, for a fee
    async carMove(p, m) {
      need(whole(m.id, 1, 2147483647), 'Choose a car'); const g = p.garage.find((c) => c.id === m.id); need(g, 'That is not your car'); need(!g.impounded, 'The police have towed this car'); need(!(g.ready > Date.now()), 'It is on its way already'); need(!p.wanted.some((w) => w.jail) && !p.loot, 'Nobody drives your car while the police are looking for you'); const h = homeOf(m.to), to = h !== null ? (p.lives.has(h) ? parkInfo(m.to) : null) : typeof m.to === 'string' && Object.hasOwn(PARK, m.to) ? PARK[m.to] : null; need(to, 'Choose a car park');
      const v = this.outCar(g.id); if (v) { need(!v.seats.some(Boolean), 'Someone is sitting in it'); need(Math.abs(v.v) < 1, 'It is still rolling'); need(!(p.dim === 0 && dist(p, v) < 30), 'You stand next to it. Drive it there yourself.'); } const from = v || parkInfo(placeOf(g, p.lives)); need(v || from.id !== to.id, 'It stands there already');
      const was = g.place, cost = moveCost(this.conf.parkMove, from, to) + (v ? PARKED.tow : 0) + (v ? 0 : this.parkBill(p, g, from)), ready = Date.now() + moveTime(from, to); if (v) { this.cars.delete(v.id); g.cond = v.cond; }
      try { p.money = await this.db.tx(async (t) => { const [r] = await t.q('UPDATE cars SET place = $3, x = $4, z = $5, ready_at = $6, parked_at = $6, cond = COALESCE($7, cond) WHERE id = $1 AND citizen_id = $2 AND NOT impounded AND place IS NOT DISTINCT FROM $8 AND (ready_at IS NULL OR ready_at <= now()) RETURNING id', [g.id, p.id, to.id, to.x, to.z, new Date(ready), v?.cond === undefined ? null : Math.max(0, v.cond), was]); need(r && g.place === was, 'That car is not there any more'); const c = await bank.change(t, p.id, -cost, `Car brought to ${to.name}`); await bank.treasury(t, cost, 'parking'); return c; }); } catch (e) { if (v) this.cars.set(v.id, v); throw e; }
      Object.assign(g, { place: to.id, x: to.x, z: to.z, ready, since: ready }); this.me(p); this.toast(p, `Someone is bringing it to ${to.name}. It takes about ${Math.max(1, Math.round((ready - Date.now()) / 60000))} min and cost ${cost}.`, 'good');
    },
    carWhere(p, m) { const g = p.garage.find((c) => c.id === m.id); need(g, 'That is not your car'); const v = this.outCar(g.id), k = v || (g.impounded ? null : parkInfo(placeOf(g, p.lives))); need(k, 'It stands at Police Headquarters'); this.send(p, { t: 'way', x: k.x, z: k.z, text: v ? 'Your car' : k.name }); },
  },
};
