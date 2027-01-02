// Everyone has one garage, and it opens at every free bay of every car park and at home. What decides where a car is are the cars that stand in the city right
// now (this.outs): one that is not there and not towed is in its owner's garage. So a crash or a restart at any moment leaves no car lost and none doubled.
import { CARS, CAR_SIZE } from '../../shared/catalog.js';
import { GOES, PARKED, kindOf, bayAt, bayNear, fills, homeAt, openTo, outAt, stands } from '../../shared/parking.js';
import { GAR, SETS, garageDim, garageSet, homeGate, isFlat, isGarage } from '../../shared/homes.js';
import { PLACES, PLOT, DRIVE, plotDrive } from '../../shared/city.js';
import { homeShape } from '../../shared/build.js';
import * as bank from '../bank.js';
import { dueFor } from './justice.js';
import { need, dist, whole } from './util.js';

export const carRow = (r) => ({ id: r.id, type: r.type, color: r.color, impounded: r.impounded, cond: r.cond, tank: r.tank });
const key = (o) => `${o.k.id}:${o.b.n}`;
const methods = {
  carsOf(id) { return this.db.q('SELECT id, type, color, impounded, cond, tank FROM cars WHERE citizen_id = $1 ORDER BY id', [id]).then((l) => l.map(carRow)); },
  outCar(id) { const v = this.outs?.get(id); if (v && this.cars.get(v.id) === v) return v; if (v) this.outs.delete(id); return null; },
  outNow(p) { return p.garage.filter((c) => this.outCar(c.id)).length; },
  // nobody else and no other car in a bay
  bayClear(o, p = null) { for (const v of this.cars.values()) if (fills(o.b, v)) return false; for (const q of this.players.values()) if (q !== p && !q.car && !q.dim && stands(o.b, q)) return false; return true; },
  // into its owner's garage, where every car is made whole again. Everyone inside gets out beside it first.
  putAway(v) {
    if (!v.garage || this.cars.get(v.id) !== v) return false; this.emptyCar(v); this.cars.delete(v.id); this.outs.delete(v.garage); const o = this.players.get(v.owner), g = o?.garage.find((c) => c.id === v.garage); if (g) { g.cond = 100; g.tank = v.tank ?? g.tank; }
    this.db.q('UPDATE cars SET cond = 100, tank = coalesce($2, tank) WHERE id = $1', [v.garage, v.tank ?? null]).catch((e) => this.log('save failed', e.message)); if (o) this.me(o); this.tellGarage(v.owner); return true;
  },
  // a car that is new to someone stands outside if there is room and they do not have too many out
  bringOut(p, g, spots) { const s = this.outNow(p) < this.conf.carsOut && this.freeSpot(spots); if (!s) return false; this.carOnRoad(p, g, s); return true; },
  // where a car comes out at home: in the drive while it is free, else at the kerb in front of the gate. At the flats in the yard beside the tower
  homeSpot(home) {
    if (isFlat(home)) return this.freeSpot(PLACES.flats.garage.spots) || this.kerb(homeGate(home)); const d = this.plots.get(home), s = plotDrive(home), u = DRIVE.u, e = PLOT.d / 2; if (d) { if (d.driveOf !== d.pieces) { d.driveOf = d.pieces; d.drive = !homeShape(d.pieces || []).solid.some((b) => b.x1 > u - 1.35 && b.x0 < u + 1.35 && b.z1 > e - 6.6 && b.z0 < e + 1 && b.y1 > 0.35 && b.y0 < 2.1); } if (!d.drive) return this.kerb(homeGate(home)); }
    return [...this.cars.values()].some((v) => dist(v, s) < 5.6) ? this.kerb(homeGate(home)) : s;
  },
  carOnRoad(p, g, s) { const old = this.outCar(g.id); if (old) { this.emptyCar(old); this.cars.delete(old.id); } const v = this.addCar({ type: g.type, color: g.color, x: s.x, z: s.z, h: s.h, ...(s.y !== undefined && { y: s.y }), owner: p.id, garage: g.id, cond: g.cond ?? 100, tank: this.outFull(g, old ? old.tank : g.tank), keys: new Set(g.keys) }); this.tellGarage(p.id); return v; },
  // may this car be called home? Not from under somebody, and not away from the police
  mayCall(p, v) { if (!v) return; need(!v.recall, 'One moment'); need(!v.filling, 'It is being filled right now'); need(!v.seats.some(Boolean), 'Someone is sitting in it'); need(!v.free && Math.abs(v.v) < 1.5, 'It has to stand still'); need(!p.wanted.some((w) => w.jail) && !p.loot, 'Not while the police are looking for you'); need(!p.race && !p.test, 'Not right now'); },
  // a helicopter does not come out in a car park, nor a boat at a front door
  fits(type, o) { const k = kindOf(type); need(o ? o.k.for === k : k === 'car', `That one is kept at ${GOES[k]}`); need(k !== 'boat' || o.b.len > CAR_SIZE[type][1] + 1, 'It is too long for this berth. Use one of the long ones.'); },
  // whoever took it out stands beside the driver's door
  beside(p, v, b) { if (b?.stand) { this.put(p, b.stand.x, b.stand.z, b.stand.h ?? v.h, b.stand.y); return; } const s = Math.max(1.65, (CAR_SIZE[v.type]?.[0] || 1.9) / 2 + 0.7); this.put(p, v.x + Math.cos(v.h) * s, v.z - Math.sin(v.h) * s, v.h); },
  outFee(p, home) { return home || Date.now() - p.created < PARKED.freeDays * 86400000 ? 0 : this.conf.carFee; },
  async loadKeys(p) { const l = await this.db.q('SELECT k.car, k.citizen_id, c.name FROM carkeys k JOIN citizens c ON c.id = k.citizen_id JOIN cars a ON a.id = k.car WHERE a.citizen_id = $1 ORDER BY k.at', [p.id]); for (const g of p.garage) { const m = l.filter((x) => Number(x.car) === g.id); g.keys = m.map((x) => x.citizen_id); g.holders = m.map((x) => ({ id: x.citizen_id, name: x.name })); const v = this.outCar(g.id); if (v) v.keys = new Set(g.keys); } p.lent = new Set((await this.db.q('SELECT car FROM carkeys WHERE citizen_id = $1', [p.id])).map((x) => Number(x.car))); },
};
// ---------- the garage as a room ----------
Object.assign(methods, {
  // what stands in there, for whoever is inside. Always in the same order, so every car keeps its bay
  homeCars(o) { return (o?.garage || []).filter((c) => kindOf(c.type) === 'car'); }, // boats and helicopters stay at the harbour and the airport
  garageList(id) { return this.homeCars(this.players.get(id)).map((c) => ({ id: c.id, type: c.type, color: c.color, out: !!this.outCar(c.id), impounded: !!c.impounded, open: this.ajarOf(c.id) })); },
  tellGarage(id) { const dim = garageDim(id), l = this.inside(dim); if (l.length) { const list = this.garageList(id); for (const q of l) this.send(q, { t: 'garage', list }); } },
  garageRoom(p, home, o = p, level = 0, at = null) {
    const n = this.homeCars(o).length, set = garageSet(n); this.intoRoom(p, { dim: garageDim(o.id), set, name: o === p ? 'Your garage' : `${o.name}'s garage`, owner: o.id, home, level: Math.min(level, Math.max(0, Math.ceil(n / GAR.page) - 1)), back: homeGate(home) });
    if (at !== null && at >= 0) { const s = SETS[set], b = s.bays[at % GAR.page]; if (b) this.put(p, s.x + b.x + 1.35, s.z + b.z * 0.42, b.h); }
  },
});
export default {
  methods,
  // whatever was out when the city stopped is in the garage now, and whole again
  start(g) { return g.db.q('UPDATE cars SET cond = 100 WHERE cond < 100 AND NOT impounded'); },
  async join(g, p, c) { p.created = +new Date(c.created); for (const v of g.cars.values()) if (v.garage && v.owner === p.id) { v.left = 0; const k = p.garage.find((x) => x.id === v.garage); if (k) { k.cond = v.cond; k.tank = v.tank; } else g.cars.delete(v.id); } await g.loadKeys(p); },
  async again(g, p) { p.garage = await g.carsOf(p.id); for (const c of p.garage) { const v = g.outCar(c.id); if (v) { c.cond = v.cond; c.tank = v.tank; } } await g.loadKeys(p); },
  me(g, p, m) { m.cars = p.garage.map((c) => { const v = g.outCar(c.id); return { id: c.id, type: c.type, color: c.color, impounded: c.impounded, due: c.impounded ? dueFor(c.type) : 0, cond: Math.round((v ? v.cond : c.cond) ?? 100), tank: g.conf.fuelUse > 0 ? Math.ceil((v ? v.tank : c.tank) ?? 100) : undefined, out: !!v, holders: c.holders || [] }; }); if (isGarage(p.in?.set) && p.in.owner === p.id) g.tellGarage(p.id); m.carFee = g.outFee(p, false); m.lent = [...(p.lent || [])]; },
  leave(g, p) { const now = Date.now(); for (const v of g.cars.values()) if (v.garage && v.owner === p.id) v.left = now; },
  // bays are for people who come and go: a car that nobody sits in goes to its owner's garage after a while, and so does one whose driver does nothing
  tick(g, now) {
    if (g.tick % 10 !== 7) return; for (const v of [...g.cars.values()]) {
      const o = g.players.get(v.owner), gone = v.garage && !o && v.left && now - v.left > PARKED.off, empty = !v.seats.some(Boolean); if (gone && empty) { g.putAway(v); continue; } const still = Math.abs(v.v) < 0.5 && !v.free && bayAt(v); if (!still) { v.wait = 0; v.told = false; continue; } if (!v.wait || v.sat === empty) { v.wait = now; v.sat = !empty; v.told = false; } const t = now - v.wait;
      if (empty) { if (v.garage && t > PARKED.alone) { g.putAway(v); if (o) g.toast(o, 'Your car stood alone in a bay. It is in your garage now.', 'info'); } else if (!v.garage && !v.keep && t > PARKED.sit) g.cars.delete(v.id); continue; }
      const d = g.players.get(v.seats[0]); if (!v.garage || !d) continue; if (t > PARKED.sit) { g.putAway(v); g.toast(d, 'The bay is for everyone. The car is in the garage now.', 'info'); } else if (!v.told && t > PARKED.sit - 60000) { v.told = true; g.toast(d, 'You have stood in this bay for a while. In a minute the car goes into the garage.', 'info'); }
    }
  },
  actions: {
    // on foot at a free bay, or at home. One that is out in the city is called here, whole again, from wherever it stands
    async carOut(p, m) {
      need(whole(m.id, 1, 2147483647), 'Choose a car'); need(!p.car, 'You are already in a car'); need(!p.dim, 'Go outside first'); need(!p.cuffed && !p.escort && !(p.jail > 0) && !(p.labour > 0), 'Not right now'); const g = p.garage.find((c) => c.id === m.id); need(g, 'That is not your car'); need(!g.impounded, 'The police have towed this car. Pay for it first.'); const away = this.outCar(g.id); this.mayCall(p, away);
      const o = bayNear(p), home = o ? null : homeAt(p, p.lives); this.fits(g.type, o); need(o || home !== null, 'Go to a bay in a car park, or home'); need(!o || o.k.kind !== 'impound', 'Only towed cars come out here'); need(!o || openTo(o.k, p.org?.id), 'This car park is only for the people who work here'); need(!p.fetching && !g.busy, 'One moment'); need(away || this.outNow(p) < this.conf.carsOut, this.conf.carsOut === 1 ? 'Your other car is out. Put it away first.' : `You have ${this.conf.carsOut} cars out already. Put one away first.`);
      const held = (this.held ||= new Set()), room = () => (o ? this.bayClear(o, p) && 'This bay' : 'Here'); need(!o || (!held.has(key(o)) && this.bayClear(o, p)), 'This bay is not free'); const s = o ? o.b : this.homeSpot(home); need(s, 'There is no room at your gate right now'); const fee = this.outFee(p, home !== null); need(p.funds >= fee, `Taking a car out costs ${fee}`);
      p.fetching = g.busy = true; if (away) away.recall = true; if (o) held.add(key(o)); try {
        const money = await this.db.tx(async (t) => { const [r] = await t.q('UPDATE cars SET cond = 100 WHERE id = $1 AND citizen_id = $2 AND NOT impounded RETURNING id', [g.id, p.id]); need(r, 'That car is not in your garage'); if (!fee) return null; const c = await bank.change(t, p.id, -fee, 'Car taken out'); await bank.treasury(t, fee, 'parking'); need(room(), 'This bay is not free any more'); return c; });
        if (money !== null) p.money = money; g.cond = 100; const now = this.outCar(g.id); if (now && now !== away) return; if (now) { g.tank = now.tank ?? g.tank; this.cars.delete(now.id); this.outs.delete(g.id); } if (this.players.get(p.id) !== p || !p.garage.includes(g)) return; const v = this.carOnRoad(p, g, o ? outAt(s, g.type) : s); if (o && !p.car && !p.dim) this.beside(p, v, s); this.me(p); if (!o) this.send(p, { t: 'mark', x: v.x, z: v.z, text: 'Your car' }); this.toast(p, fee ? `Your car is here. That was ${fee}.` : 'Your car is here', 'good');
      } finally { p.fetching = g.busy = false; if (away) away.recall = false; if (o) held.delete(key(o)); }
    },
    // from the driver's seat, in a bay or at home. A friend with a key puts it into the garage of the owner
    carIn(p) {
      need(p.car, 'Drive your car into a bay first'); const v = this.cars.get(p.car); need(v?.garage && (v.owner === p.id || v.keys?.has(p.id)), 'That is not your car'); need(p.seat === 0, 'You are not driving'); need(Math.abs(v.v) < 1.5 && !v.free, 'Stop first'); need(!p.race && !p.test, 'Not right now'); need(!p.wanted.some((w) => w.jail) && !p.loot, 'Not while the police are looking for you');
      const o = bayAt(v), home = o ? null : homeAt(v, p.lives); this.fits(v.type, o); need(o || home !== null, 'Stand straight in a bay, or drive home'); need(!o || o.k.kind !== 'impound', 'This is the impound lot'); need(!o || openTo(o.k, p.org?.id), 'This car park is only for the people who work here'); need(home === null || !(Date.now() - (p.fightAt || 0) < 60000), 'Not so soon after a fight'); need(!v.seats.some((id) => id && id !== p.id && this.players.get(id)?.cuffed), 'Someone in handcuffs sits in it'); const own = v.owner === p.id; this.putAway(v); if (home !== null && own) { const i = this.homeCars(p).findIndex((c) => c.id === v.garage); this.garageRoom(p, home, p, Math.floor(Math.max(0, i) / GAR.page), i); } this.toast(p, own ? (v.cond < 95 ? 'Your car is in your garage, and repaired' : 'Your car is in your garage') : "The car is in its owner's garage", 'good');
    },
    // from any bay, or from home: one's own car goes into the garage from wherever it stands, and is whole again
    carHome(p, m) {
      need(whole(m.id, 1, 2147483647), 'Choose a car'); const g = p.garage.find((c) => c.id === m.id); need(g, 'That is not your car'); const v = this.outCar(g.id); need(v, 'It is in your garage already'); need(!p.car && !p.dim, 'Get out first'); need(!p.cuffed && !p.escort && !(p.jail > 0) && !(p.labour > 0), 'Not right now'); const o = bayNear(p); need((o && o.k.kind !== 'impound' && openTo(o.k, p.org?.id)) || (!o && homeAt(p, p.lives) !== null), 'Go to a bay in a car park, or home'); this.fits(g.type, o); this.mayCall(p, v); this.putAway(v); this.toast(p, 'Your car is in your garage, whole again', 'good');
    },
    // on foot: from the gate, from inside the house, from the hallway of the tower, or as a guest
    garageIn(p, m) {
      this.calm(p); const q = m.id !== undefined && m.id !== p.id ? this.players.get(m.id) : null; if (m.id !== undefined && m.id !== p.id) { const a = p.roomAsks.get(m.id); need(q && a?.home !== undefined, 'You need an invitation'); need(!p.dim && homeAt(p, [a.home]) !== null, 'Go to their home'); need(isGarage(q.in?.set) && q.in.owner === q.id, `${q.name} is not in the garage now`); need(this.inside(q.dim).length < 6, 'The garage is full of people'); this.garageRoom(p, a.home, q, q.in.level); this.toast(q, `${p.name} came to your garage`, 'call'); return; }
      const hall = p.in?.set === 'hall', home = hall ? [...p.lives].find(isFlat) ?? null : p.in ? null : homeAt(p, p.lives); need(home !== null, 'Go home first'); if (p.dept) this.goOff(p); this.garageRoom(p, home);
    },
    garageLevel(p, m) { need(isGarage(p.in?.set), 'Go to your garage first'); const o = this.players.get(p.in.owner), n = Math.ceil(this.homeCars(o).length / GAR.page); need(o && whole(m.level, 0, n - 1), 'There is no such floor'); p.in.level = m.level; this.send(p, { t: 'garage', list: this.garageList(o.id), level: m.level }); },
    // behind the wheel in the garage, and out in the street in front of that home
    garageOut(p, m) {
      need(isGarage(p.in?.set), 'Go to your garage first'); need(whole(m.id, 1, 2147483647), 'Choose a car'); this.calm(p); const o = this.players.get(p.in.owner), g = o?.garage.find((c) => c.id === m.id), home = p.in.home; need(g, 'That car does not stand here'); need(o === p || p.lent?.has(g.id), 'You have no key to it'); need(!g.impounded, 'The police have towed this car. Pay for it first.'); need(!g.busy, 'One moment'); need(!this.outCar(g.id), 'That car is out in the city'); this.fits(g.type, null);
      need(this.outNow(o) < this.conf.carsOut, this.conf.carsOut === 1 ? 'Another car is out. Put it away first.' : `${this.conf.carsOut} cars are out already. Put one away first.`); const s = this.homeSpot(home); need(s, 'There is no room in front of the gate right now'); this.outOfRoom(p); const v = this.carOnRoad(o, g, s); this.put(p, v.x, v.z, v.h); p.moved = Date.now(); this.sit(p, v, 0); this.me(o); if (o !== p) { this.me(p); this.toast(o, `${p.name} drives your car`, 'call'); }
    },
    carWhere(p, m) { const g = p.garage.find((c) => c.id === m.id); need(g, 'That is not your car'); const v = this.outCar(g.id); need(v, g.impounded ? 'The police have it' : 'It is in your garage. Take it out at any free bay.'); this.send(p, { t: 'way', x: v.x, z: v.z, text: 'Your car' }); },
    // a key for a friend who stands beside the owner. Three for each car, and the owner can take them back at any time
    async keyGive(p, m) {
      need(whole(m.id, 1, 2147483647), 'Choose a car'); const g = p.garage.find((c) => c.id === m.id), q = this.players.get(m.to); need(g, 'That is not your car'); need(q && q !== p && q.dim === p.dim && dist(p, q) < 8, 'They have to stand next to you'); need(!q.blocks?.has?.(p.id), 'They do not want anything from you'); need((g.keys || []).length < 3, 'Three keys for each car, no more'); need(!g.keys?.includes(q.id), `${q.name} has a key already`);
      await this.db.tx(async (t) => { const [c] = await t.q('SELECT id FROM cars WHERE id = $1 AND citizen_id = $2 FOR UPDATE', [g.id, p.id]); need(c, 'That is not your car'); const [n] = await t.q('SELECT count(*)::int AS n FROM carkeys WHERE car = $1', [g.id]); need(n.n < 3, 'Three keys for each car, no more'); await t.q('INSERT INTO carkeys (car, citizen_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [g.id, q.id]); }); await this.loadKeys(p); await this.loadKeys(q); this.me(p); this.me(q); this.toast(p, `${q.name} has a key now`, 'good'); this.toast(q, `${p.name} gave you a key to their ${CARS[g.type]?.name || 'car'}`, 'good');
    },
    async keyBack(p, m) { need(whole(m.id, 1, 2147483647), 'Choose a car'); const g = p.garage.find((c) => c.id === m.id); need(g, 'That is not your car'); const [r] = await this.db.q('DELETE FROM carkeys WHERE car = $1 AND citizen_id = $2 AND car IN (SELECT id FROM cars WHERE citizen_id = $3) RETURNING car', [g.id, whole(m.from, 1, 2147483647) ? m.from : 0, p.id]); need(r, 'They have no key'); await this.loadKeys(p); this.me(p); this.toast(p, 'The key is yours again'); const f = this.players.get(m.from); if (f?.lent) { f.lent.delete(g.id); this.me(f); } const v = this.outCar(g.id), d = v && this.players.get(v.seats[0]); if (d && d.id === m.from && Math.abs(v.v) < 1.5) { this.getOut(d); this.toast(d, `${p.name} has taken the key back`, 'bad'); } },
  },
};
