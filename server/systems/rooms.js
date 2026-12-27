// Dimensions: one room, many copies. Only the server says who is in which. People in different dimensions never meet, and everything that asks how far away someone is knows it.
import { HOTEL, SETS, roomDim, isGarage, homeInfo } from '../../shared/homes.js';
import * as bank from '../bank.js';
import { need, dist } from './util.js';

const CALM = 60; // seconds after a fight before a door opens
const GUESTS = 6;
const today = () => new Date().toISOString().slice(0, 10);
const methods = {
  // o: { dim, set, name, owner, back: where the door leads }
  intoRoom(p, o) {
    if (p.in) this.outOfRoom(p, true); if (p.car) this.getOut(p); const s = SETS[o.set], n = this.inside(o.dim).length; p.in = { ...o }; p.dim = o.dim; p.still = 0; this.send(p, { t: 'dim', dim: o.dim, set: o.set, name: o.name, owner: o.owner, mine: o.owner === p.id, home: o.home, wing: o.wing, floor: o.floor, level: o.level, list: isGarage(o.set) ? this.garageList(o.owner) : undefined });
    this.put(p, s.x + s.spots.in.x + (n % 3) * 0.5, s.z + s.spots.in.z + (n > 2 ? 0.5 : 0), s.spots.in.h || 0); this.me(p);
  },
  // forgets the room. Whoever calls this says where they go next
  outOfRoom(p, next) { p.in = null; p.dim = 0; if (p.voice) { this.unpeer(p); this.send(p, { t: 'vpeers', list: [] }); } if (!next) { this.send(p, { t: 'dim', dim: 0 }); this.me(p); } },
  leaveRoom(p, text) { if (!p.in) return; const b = p.in.back; this.place(p, b.x + (Math.random() - 0.5) * 1.6, b.z + Math.random(), b.h || 0); if (text) this.toast(p, text); },
  inside(dim) { return [...this.players.values()].filter((q) => q.dim === dim); },
  // the staff go where someone is, into the same copy of the room
  join2(p, q) { this.intoRoom(p, { ...q.in }); },
  // walls of a room, on the server too
  inRoom(p, m) { const s = SETS[p.in.set], [x0, z0, x1, z1] = s.box; if (p.still > Date.now() || m.x < s.x + x0 - 0.4 || m.x > s.x + x1 + 0.4 || m.z < s.z + z0 - 0.4 || m.z > s.z + z1 + 0.4) { this.send(p, { t: 'fix', x: p.x, y: p.y, z: p.z, h: p.h }); return false; } return true; },
  // whoever has no home of their own and shares none
  needsRoom(p) { return !p.lives.size && !p.keys.size; },
  calm(p) { need(!p.downed, 'You are hurt'); need(!p.cuffed && !p.escort && !(p.jail > 0) && !(p.labour > 0), 'Not right now'); need(!p.wanted.some((w) => w.jail) && !p.loot, 'The door stays shut while the police are looking for you'); need(!(Date.now() - (p.fightAt || 0) < CALM * 1000), 'Not so soon after a fight'); need(!p.car, 'Get out of the car first'); need(!p.task, 'Finish your task first'); },
  async roomPaid(p) { const cost = this.conf.hotelPrice, day = today(); if (!cost || p.roomDay === day) return; p.money = await this.db.tx(async (t) => { const c = await bank.change(t, p.id, -cost, 'Hotel room for a day'); await bank.treasury(t, cost, 'hotel'); await t.q('UPDATE citizens SET room_day = $2 WHERE id = $1', [p.id, day]); return c; }); p.roomDay = day; this.me(p); },
  hotelRoom(p, owner = p) { this.intoRoom(p, { dim: roomDim(owner.id), set: 'room', name: owner === p ? 'Your hotel room' : `${owner.name}'s hotel room`, owner: owner.id, back: HOTEL.door }); },
};
const OUTSIDE = ['carOut', 'carIn', 'help', 'callTaxi', 'lap', 'joinMatch', 'take', 'workCar', 'rob'];
export default {
  methods,
  join(g, p, c) { p.roomDay = c.room_day ? new Date(c.room_day).toISOString().slice(0, 10) : null; p.roomAsks = new Map(); },
  entered(g, p) { if (p.newHere) g.hotelRoom(p); },
  me(g, p, m) { m.dim = p.dim; { const l = [...p.roomAsks.values()]; m.hotel = { open: g.needsRoom(p), price: g.conf.hotelPrice, asks: l.filter((a) => !a.home) }; m.garages = l.filter((a) => a.home); } if (p.in) m.room = { name: p.in.name, mine: p.in.owner === p.id, people: g.inside(p.dim).filter((q) => q !== p).map((q) => ({ id: q.id, name: q.name })) }; },
  before(g, p, m) { if (p.in) need(!OUTSIDE.includes(m.t), 'Go outside first'); },
  leave(g, p) { for (const q of g.players.values()) q.roomAsks?.delete(p.id); if (p.in?.owner === p.id && (p.in.set === 'room' || isGarage(p.in.set))) for (const q of g.inside(p.dim)) if (q !== p) g.leaveRoom(q, `${p.name} left the city`); },
  // a home of their own ends the stay
  homeChanged(g, p) { if (isGarage(p.in?.set) && p.in.owner === p.id && !p.lives.has(p.in.home)) for (const q of g.inside(p.dim)) g.leaveRoom(q, 'That home has changed hands'); if (g.needsRoom(p) || p.in?.set !== 'room') return; for (const q of g.inside(roomDim(p.id))) g.leaveRoom(q, q === p ? 'You have a home now. The hotel wishes you well.' : `${p.name} moved out`); },
  actions: {
    async hotelIn(p, m) {
      need(dist(p, HOTEL.door) < 6 || dist(p, HOTEL.desk) < 6, 'Go to the hotel'); this.calm(p); if (p.dept) this.goOff(p);
      if (Number.isInteger(m.id) && m.id !== p.id) { const q = this.players.get(m.id); need(p.roomAsks.has(m.id) && !p.roomAsks.get(m.id).home && q, 'You need an invitation'); need(this.needsRoom(q), `${q?.name} has moved out`); need(this.inside(roomDim(q.id)).length < GUESTS, 'The room is full'); this.hotelRoom(p, q); this.toast(q, `${p.name} came to your room`, 'call'); return; }
      need(this.needsRoom(p), 'The hotel is for citizens without a home, and you have one'); await this.roomPaid(p); this.hotelRoom(p);
    },
    roomOut(p) { need(p.in, 'You are outside already'); const s = SETS[p.in.set], o = s.spots.out; need(o && Math.hypot(p.x - s.x - o.x, p.z - s.z - o.z) < 3, 'Go to the door'); if (p.in.set === 'flat') this.intoHall(p, p.in.wing, p.in.floor, p.in.door); else this.leaveRoom(p); },
    roomAsk(p, m) { need(p.in?.owner === p.id && (p.in.set === 'room' || isGarage(p.in.set)), 'Invite people from your room'); const q = this.players.get(m.id); need(q && q !== p, 'They are not in the city now'); need(this.hears(q, p), `${q.name} cannot be reached`); need(p.friends.get(q.id)?.state === 'ok', 'Only friends can visit your room'); need(!p.askedAt || Date.now() - p.askedAt > 1500, 'Slow down a little'); p.askedAt = Date.now(); const gar = isGarage(p.in.set); q.roomAsks.set(p.id, { id: p.id, name: p.name, ...(gar && { home: p.in.home }) }); this.me(q); this.toast(q, gar ? `${p.name} invites you to their garage at ${homeInfo(p.in.home).address}` : `${p.name} invites you to their hotel room. Come to the hotel.`, 'call'); this.toast(p, `${q.name} is invited`, 'good'); },
    roomKick(p, m) { need(p.in?.owner === p.id, 'This is not your room'); const q = this.players.get(m.id); need(q && q !== p && q.dim === p.dim, 'They are not here'); q.roomAsks.delete(p.id); this.leaveRoom(q, `${p.name} asked you to leave`); this.me(p); },
  },
};
