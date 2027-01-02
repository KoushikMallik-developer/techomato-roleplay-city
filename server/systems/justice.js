// Police work between players: robbing a till, arrest, custody, bail or community work, towed cars, and the records.
import { PLACES, MARKET, onRoad, someStreet, pavementAt, tooDeep } from '../../shared/city.js';
import { CRIMES, FEES, LABOUR, bailFor } from '../../shared/jobs.js';
import { CARS, CAR_SPEC } from '../../shared/catalog.js';
import { bayAt, bayNear } from '../../shared/parking.js';
import { isLaw } from '../../shared/orgs.js';
import * as bank from '../bank.js';
import { need, dist, between } from './util.js';

// what a towed car costs its owner: a share of its price
export const dueFor = (type) => Math.max(FEES.impound, Math.round(((CARS[type]?.price || 0) * FEES.impoundShare) / 100));
const { cells, book, impound, free } = PLACES.police;
export const TILLS = MARKET.map((m) => m.till);
// g and right: what the rank has to allow as well
const cop = (p, g, right) => { need(isLaw(p.dept), 'Only police can do that'); need(!right || g.may(p, right), 'Your rank may not do that'); };
const jailTime = (p) => p.wanted.reduce((s, w) => s + (w.jail || 0), 0);
const WORK_AREA = 330; // metres from Police Headquarters in which community work is done
// something to pick up on the pavements around it
const spotToClean = () => { for (let n = 0; ; n++) { const q = pavementAt(someStreet(free, 220)); if (n > 20 || (dist(q, free) < WORK_AREA - 60 && !tooDeep(q.x, q.z))) return { x: q.x, y: q.y, z: q.z }; } };

const methods = {
  record(id, what, outcome, officer = null) { return this.db.q('INSERT INTO offences (citizen_id, what, outcome, officer) VALUES ($1, $2, $3, $4)', [id, what, outcome, officer]); },
  // into a cell with the fewest people in it
  lockUp(p, seconds) {
    if (p.dept) this.goOff(p); const load = cells.map((c) => [...this.players.values()].filter((q) => q !== p && q.pen && q.pen.x === c.x).length), c = cells[load.indexOf(Math.min(...load))];
    this.release(p); p.jail = seconds; p.labour = 0; p.litter = null; this.place(p, c.x, c.z); p.pen = { x: c.x, z: c.z, r: 2.6 }; this.me(p); this.all({ t: 'who', who: this.card(p) });
  },
  release(p) { const c = p.cuffed && this.players.get(p.cuffed); if (c) c.escort = null; if (p.escort) { const q = this.players.get(p.escort); if (q) { q.cuffed = null; this.toast(q, 'You are free to go', 'good'); this.me(q); } p.escort = null; } p.cuffed = null; },
  setFree(p, text) { p.jail = 0; p.pen = null; p.labour = 0; p.litter = null; this.place(p, free.x, free.z); this.me(p); this.toast(p, text, 'good'); },
  nextLitter(p) { p.litter = spotToClean(); this.me(p); },
};

export default {
  methods,
  start(g) { g.tills = TILLS.map(() => 0); },
  join(g, p, c) { p.jail = c.jail; p.labour = c.labour; p.cuffed = null; p.escort = null; p.pen = null; p.litter = null; p.robAt = 0; p.loot = null; },
  entered(g, p) { if (p.jail > 0) g.lockUp(p, p.jail); else if (p.labour > 0) { g.nextLitter(p); g.toast(p, `Community work: ${p.labour} spots to go`); } },
  leave(g, p) { if (p.cuffed && !(g.stopping && !jailTime(p))) { const c = g.players.get(p.cuffed); p.jail = Math.max(60, jailTime(p) || 60); p.wanted = p.wanted.filter((w) => !w.jail); if (c) { c.escort = null; g.toast(c, `${p.name} left while in handcuffs and will wake up in a cell`, 'good'); g.me(c); } } if (p.escort) g.release(p); },
  offDuty(g, p) { if (p.escort) g.release(p); },
  me(g, p, m) { m.jail = p.jail > 0 ? { left: Math.ceil(p.jail), bail: bailFor(p.jail), spots: Math.ceil(p.jail / LABOUR) } : null; m.labour = p.labour > 0 ? { left: p.labour, at: p.litter } : null; m.cuffed = p.cuffed; m.escort = p.escort; },
  card(g, p, c) { if (p.labour > 0) c.vest = 1; if (jailTime(p)) c.wanted = 1; },
  before(g, p, m) {
    if (p.cuffed) need(['chat', 'plots', 'report', 'block', 'dm', 'dmOpen', 'phone', 'friend', 'dmFriends', 'voice', 'vsig', 'hold', 'ledger', 'mapSee', 'askSay'].includes(m.t) && !(m.t === 'hold' && m.on), 'You are in handcuffs');
    if (p.jail > 0) need(['chat', 'plots', 'report', 'block', 'ledger', 'bail', 'labour', 'emote', 'mapSee'].includes(m.t) || m.t.startsWith('mod') || m.t.startsWith('adm'), 'You are in custody');
    if (p.labour > 0) need(!['taxi', 'duty', 'enter', 'carOut', 'carIn', 'carMove', 'busTo', 'homeVisit', 'eventGo', 'joinMatch', 'lap', 'callTaxi'].includes(m.t), 'Finish your community work first');
  },
  tick(g, now, dt) {
    for (const p of g.players.values()) {
      if (p.escort) {
        const q = g.players.get(p.escort), v = p.car && g.cars.get(p.car); if (!q || p.downed) { g.release(p); g.me(p); continue; }
        if (now - p.escortAt > 300000) { g.toast(p, `You took too long. ${q.name} had to be released.`, 'bad'); g.release(p); g.me(p); continue; }
        if (v && q.car !== v.id) { const s = v.seats.findIndex((x, i) => i && !x); if (s > 0) { if (q.car) g.getOut(q); v.seats[s] = q.id; q.car = v.id; q.seat = s; g.send(q, { t: 'in', v: v.id, seat: s, x: v.x, y: v.y, z: v.z, h: v.h, type: v.type }); } } else if (!v && q.car) g.getOut(q);
        if (!q.car) { q.x = p.x - Math.sin(p.h) * 1.1 + Math.cos(p.h) * 0.4; q.z = p.z - Math.cos(p.h) * 1.1 - Math.sin(p.h) * 0.4; q.y = p.y; q.h = p.h; q.a = Math.abs(p.sp) > 3.2 ? 'run' : Math.abs(p.sp) > 0.25 ? 'walk' : 'idle'; q.budget = 5; } else { q.x = v.x; q.y = v.y; q.z = v.z; }
        q.seen = now;
      }
      if (p.jail > 0) { p.jail -= dt; p.seen = now; if (p.jail <= 0) g.setFree(p, 'You served your time. You are free.'); else if (g.tick % 50 === 0) g.me(p); }
      if (p.labour > 0 && dist(p, free) > WORK_AREA && !p.downed) { g.later(p, async () => { if (!p.labour) return; await g.record(p.id, CRIMES.escape.what, 'back in custody'); g.toast(p, 'You ran from community work, so you are back in a cell.', 'bad'); const left = p.labour * LABOUR + CRIMES.escape.jail; p.labour = 0; g.lockUp(p, left); g.all({ t: 'who', who: g.card(p) }); }); }
      if (p.loot && now - p.loot.at > 600000) p.loot = null;
    }
  },
  holds: {
    rob(p, m) {
      need(!p.dept && !p.labour, 'Not while you work for the city'); need(Number.isInteger(m.id) && TILLS[m.id], 'There is no till here'); const k = m.id, now = Date.now();
      need(this.law().some((q) => q !== p), 'The till is locked. The city is quiet tonight.'); need(now - p.robAt > 900000, 'The shops are watching you. Lie low for a while.'); need(now - this.tills[k] > 480000, 'The till is empty');
      return { act: 'Emptying the till', s: 8, r: 2.2, spot: () => TILLS[k], done: async () => {
        need(Date.now() - this.tills[k] > 480000, 'The till is empty'); this.tills[k] = Date.now(); p.robAt = Date.now(); const take = between(150, 350); // insured by the city, so no shopkeeper loses it
        p.money = await this.db.tx(async (t) => { const c = await bank.change(t, p.id, take, 'Found some money', 'cash'); await bank.treasury(t, -take, 'other'); return c; }); p.loot = { amount: take, at: Date.now() };
        this.offence(p, CRIMES.rob.what, 0, CRIMES.rob.jail); this.toast(p, `You took ${take}. The police know. Stay free for ten minutes and it is yours.`, 'bad'); for (const q of this.law()) { this.toast(q, `Shop robbery at Market Row: ${p.name} (#${p.id})`, 'call'); this.send(q, { t: 'mark', x: p.x, z: p.z, text: 'Shop robbery' }); }
      } };
    },
    arrest(p, m) {
      cop(p, this, 'arrest'); const q = this.players.get(m.id); need(q && q !== p, 'Nobody is there'); need(!q.car || Math.abs(this.cars.get(q.car)?.v || 0) < 2, 'The car has to stop first'); need(!p.escort, 'You already have someone in handcuffs'); need(!q.cuffed && !(q.jail > 0) && !q.downed, `You cannot arrest ${q.name} now`); need(jailTime(q) > 0, `${q.name} is not wanted for anything that needs an arrest`);
      this.toast(q, `Officer ${p.name} is arresting you`, 'bad'); return { act: `Arresting ${q.name}`, s: 1.6, r: 3, spot: () => (this.players.has(q.id) ? q : null), done: () => { need(!q.cuffed && !p.escort, 'Too late'); if (q.car) this.getOut(q); q.hold = null; q.cuffed = p.id; p.escort = q.id; p.escortAt = Date.now(); this.me(q); this.me(p); this.toast(p, `${q.name} is in handcuffs. Take them to Custody in Police Headquarters.`, 'good'); this.send(p, { t: 'mark', x: PLACES.police.drop.x, z: PLACES.police.drop.z, text: 'Custody' }); } };
    },
    book(p) {
      cop(p, this, 'jail'); need(p.escort, 'You have nobody with you'); return { act: 'Booking into custody', s: 2, r: 4, spot: () => book, done: async () => {
        const q = this.players.get(p.escort); need(q, 'They have left the city'); const s = jailTime(q), what = q.wanted.map((w) => w.what).join(', '); need(s > 0, 'Nothing to hold them for'); q.wanted = [];
        let back = 0; if (q.loot) { const r = await bank.feeUpTo(this.db, q.id, q.loot.amount, 'Stolen money taken back'); q.money = r.money; back = r.paid; q.loot = null; }
        await this.record(q.id, what, `${Math.round(s / 60)} minutes in custody`, p.id); this.lockUp(q, s); this.notice(q, 'You are in custody', `${what}. You can wait, pay bail, or clean the streets instead.${back ? ` The ${back} you took went back.` : ''}`);
        await this.pay(p, p.dept, 260, `Arrested ${q.name}`);
      } };
    },
    tow(p, m) {
      cop(p); const v = this.cars.get(m.id); need(v && v.garage && !v.recall, 'Only a citizen\'s car can be towed'); need(!CAR_SPEC[v.type].for, 'Boats and helicopters cannot be towed'); need(!v.seats.some(Boolean), 'Someone is sitting in it'); const o = this.players.get(v.owner); need(onRoad(v.x, v.z) || (bayNear(v, 9) && !bayAt(v)) || (o && o.wanted.some((w) => w.jail)), 'It is parked well. Only cars left on the road, or of someone wanted, can be towed.'); need(Date.now() - v.used > 60000 || (o && o.wanted.some((w) => w.jail)), 'Give the owner a minute to come back');
      return { act: 'Towing the car', s: 4, r: 4, spot: () => (this.cars.has(v.id) ? v : null), done: async () => { need(this.cars.has(v.id) && !v.recall && !v.seats.some(Boolean), 'The car is gone'); const [c] = await this.db.q('UPDATE cars SET impounded = true WHERE id = $1 AND NOT impounded RETURNING citizen_id', [v.garage]); if (this.cars.get(v.id) === v) this.emptyCar(v); this.cars.delete(v.id); this.outs.delete(v.garage); need(c, 'Already towed'); { const q = await this.nowHere(c.citizen_id), g = q?.garage.find((x) => x.id === v.garage); if (g) { g.impounded = true; this.me(q); } } await this.tell(c.citizen_id, 'Your car was towed', `Officer ${p.name} had it taken away. You can pay for it at the desk in Police Headquarters.`); await this.pay(p, p.dept, 80, 'Car towed'); } };
    },
    litter(p) { need(p.labour > 0 && p.litter, 'You have no community work'); const at = p.litter; return { act: 'Cleaning up', s: 2.5, r: 2.6, spot: () => (p.litter === at ? at : null), done: () => { p.labour--; if (!p.labour) { p.litter = null; this.me(p); this.all({ t: 'who', who: this.card(p) }); this.toast(p, 'Done. The city thanks you, and you are free.', 'good'); } else this.nextLitter(p); } }; },
  },
  actions: {
    async bail(p) { need(p.jail > 0, 'You are not in custody'); const cost = bailFor(p.jail); p.money = await bank.fee(this.db, p.id, cost, 'Bail', 'fines'); this.setFree(p, `Bail paid: ${cost}`); },
    labour(p) { need(p.jail > 0, 'You are not in custody'); const n = Math.ceil(p.jail / LABOUR); this.setFree(p, `Clean ${n} spots in the streets around Police Headquarters. Go further away and you are back in a cell.`); p.labour = n; this.nextLitter(p); this.all({ t: 'who', who: this.card(p) }); },
    async release(p, m) { cop(p); need(p.escort, 'You have nobody with you'); this.release(p); this.me(p); },
    // at the desk it goes into the garage; in a free bay of the impound lot it comes out right there
    async impounded(p, m) {
      const o = bayNear(p), yard = o?.k.kind === 'impound'; need(yard || dist(p, impound) < 6, 'Go to the desk in Police Headquarters'); const g = p.garage.find((c) => c.id === m.id && c.impounded); need(g, 'That car is not here'); const a = dueFor(g.type);
      p.money = await this.db.tx(async (t) => { const [r] = await t.q('UPDATE cars SET impounded = false, cond = 100 WHERE id = $1 AND citizen_id = $2 AND impounded RETURNING id', [g.id, p.id]); need(r, 'That car is not here'); const c = await bank.change(t, p.id, -a, 'Towed car'); await bank.treasury(t, a, 'fines'); return c; }); for (const k of [g, p.garage.find((x) => x.id === g.id)]) if (k) { k.impounded = false; k.cond = 100; }
      const out = yard && !p.car && this.outNow(p) < this.conf.carsOut && this.bayClear(o, p); if (out) this.beside(p, this.carOnRoad(p, g, o.b)); this.me(p); this.toast(p, out ? 'Your car is here' : 'Paid. Your car is in your garage again.', 'good');
    },
  },
};

