// Police work between players: robbing a till, arrest, custody, bail or community work, towed cars, and the records.
import { PLACES, MARKET, onRoad, someStreet, pavementAt, tooDeep } from '../../shared/city.js';
import { CRIMES, FEES, LABOUR, bailFor } from '../../shared/jobs.js';
import { CARS, CAR_SPEC } from '../../shared/catalog.js';
import { bayAt, bayNear } from '../../shared/parking.js';
import { isLaw } from '../../shared/orgs.js';
import { CUFF, FRISK, TERM, minsFor, starsOf } from '../../shared/law.js';
import { GOODS } from '../../shared/goods.js';
import { placeName } from '../../shared/city.js';
import { take as takeItem } from './goods.js';
import * as bank from '../bank.js';
import { need, dist, between, whole } from './util.js';

// what a towed car costs its owner: a share of its price
export const dueFor = (type) => Math.max(FEES.impound, Math.round(((CARS[type]?.price || 0) * FEES.impoundShare) / 100));
const { book, impound, free } = PLACES.police, { van } = PLACES.prison;
export const TILLS = MARKET.map((m) => m.till);
// g and right: what the rank has to allow as well
const cop = (p, g, right) => { need(isLaw(p.dept), 'Only police can do that'); need(!right || g.may(p, right), 'Your rank may not do that'); };
const jailTime = (p) => p.wanted.reduce((s, w) => s + (w.jail || 0), 0);
const WORK_AREA = 330; // metres from Police Headquarters in which community work is done
// something to pick up on the pavements around it
const spotToClean = () => { for (let n = 0; ; n++) { const q = pavementAt(someStreet(free, 220)); if (n > 20 || (dist(q, free) < WORK_AREA - 60 && !tooDeep(q.x, q.z))) return { x: q.x, y: q.y, z: q.z }; } };

const methods = {
  record(id, what, outcome, officer = null) { return this.db.q('INSERT INTO offences (citizen_id, what, outcome, officer) VALUES ($1, $2, $3, $4)', [id, what, outcome, officer]); },
  // the handcuffs come off. Whoever has been sentenced already goes to the prison without the officer
  release(p) {
    const c = p.cuffed && this.players.get(p.cuffed); if (c) { c.escort = null; this.send(p, { t: 'frisk', off: true }); } if (p.escort) { const q = this.players.get(p.escort); p.escort = null; if (q) { this.send(q, { t: 'frisk', off: true }); q.cuffed = null; q.stay = null; const v = q.verdict; q.verdict = null; if (v) { this.lockUp(q, v.secs, v); this.toast(q, 'The van of the city brought you to the prison'); } else { this.toast(q, 'You are free to go', 'good'); this.me(q); } } } p.cuffed = null; p.stay = null;
  },
  // what somebody in handcuffs carries: the officer and they themselves see the same list
  friskSee(p, q) {
    const list = Object.entries(q.bag).filter(([k, n]) => n > 0 && GOODS[k]).map(([item, qty]) => ({ item, qty, name: GOODS[item].name, bad: !!GOODS[item].illegal, fixed: true })).sort((a, b) => b.bad - a.bad); if (q.loot) list.unshift({ item: 'cash', qty: 1, name: `Stolen money, ₹${q.loot.amount}`, bad: true, fixed: true });
    const see = (to, who, side) => this.send(to, { t: 'frisk', open: true, side, who: { id: who.id, name: who.name, look: who.look }, cash: q.money, list }); see(p, q, 'police'); see(q, p, 'me');
  },
  setFree(p, text) { const out = this.termOver(p); p.labour = 0; p.litter = null; this.place(p, out.x, out.z, out.h); this.me(p); this.toast(p, text, 'good'); },
  nextLitter(p) { p.litter = spotToClean(); this.me(p); },
};

export default {
  methods,
  start(g) { g.tills = TILLS.map(() => 0); },
  join(g, p, c) { p.jail = c.jail; p.labour = c.labour; p.cuffed = null; p.escort = null; p.pen = null; p.litter = null; p.robAt = 0; p.loot = null; p.stay = null; p.verdict = null; },
  entered(g, p) { if (!(p.jail > 0) && p.labour > 0) { g.nextLitter(p); g.toast(p, `Community work: ${p.labour} spots to go`); } },
  leave(g, p) { if (p.cuffed && (p.verdict || jailTime(p))) { const c = g.players.get(p.cuffed); p.jail = Math.max(60, p.verdict?.secs || Math.min(TERM.most * 60, jailTime(p))); p.wanted = p.wanted.filter((w) => !w.jail); p.verdict = null; if (c) { c.escort = null; g.toast(c, `${p.name} left while in handcuffs and will wake up in a cell`, 'good'); g.me(c); } } else if (p.cuffed) { const c = g.players.get(p.cuffed); if (c) { c.escort = null; g.me(c); } p.cuffed = null; } if (p.escort) g.release(p); },
  offDuty(g, p) { if (p.escort) g.release(p); },
  me(g, p, m) { m.jail = p.jail > 0 ? { left: Math.ceil(p.jail), bail: bailFor(p.jail), spots: Math.ceil(p.jail / LABOUR) } : null; m.labour = p.labour > 0 ? { left: p.labour, at: p.litter } : null; m.cuffed = p.cuffed; m.stay = p.stay ? 1 : 0; const q = p.escort && g.players.get(p.escort); m.escort = p.escort; m.captive = q ? { stay: !!q.stay, drive: !!q.verdict, wanted: jailTime(q) > 0, until: p.escortAt + (q.verdict ? CUFF.drive : CUFF.hold) } : null; },
  card(g, p, c) { if (p.labour > 0) c.vest = 1; if (jailTime(p)) c.wanted = starsOf(p.wanted); },
  before(g, p, m) {
    if (p.cuffed) need(['chat', 'plots', 'report', 'block', 'dm', 'dmOpen', 'phone', 'friend', 'dmFriends', 'voice', 'vsig', 'hold', 'ledger', 'mapSee', 'askSay', 'modOpen'].includes(m.t) && !(m.t === 'hold' && m.on), 'You are in handcuffs');
    if (p.jail > 0) need(['chat', 'plots', 'report', 'block', 'ledger', 'bail', 'labour', 'emote', 'mapSee', 'askSay', 'voice', 'vsig', 'prison', 'prisonMeal', 'prisonCall', 'visitYes', 'visitEnd', 'complain', 'oops'].includes(m.t) || (m.t === 'hold' && (!m.on || m.k === 'chore')) || (p.line > Date.now() && ['dm', 'dmOpen', 'phone', 'friend', 'dmFriends'].includes(m.t)) || m.t.startsWith('mod') || m.t.startsWith('adm'), 'You are in custody');
    if (p.labour > 0) need(!['taxi', 'duty', 'enter', 'carOut', 'carIn', 'carMove', 'busTo', 'homeVisit', 'eventGo', 'joinMatch', 'lap', 'callTaxi'].includes(m.t), 'Finish your community work first');
  },
  tick(g, now, dt) {
    for (const p of g.players.values()) {
      if (p.escort) {
        const q = g.players.get(p.escort), v = p.car && g.cars.get(p.car); if (!q || p.downed) { g.release(p); g.me(p); continue; }
        if (q.stay && !q.car && dist(p, q) > CUFF.far) { g.toast(p, `You went too far away. ${q.name} is ${q.verdict ? 'on the way to the prison' : 'free'}.`, 'bad'); g.release(p); g.me(p); continue; }
        if (now - p.escortAt > (q.verdict ? CUFF.drive : CUFF.hold)) { g.toast(p, q.verdict ? `That took long. The van of the city brought ${q.name} to the prison.` : `You took too long. ${q.name} had to be released.`, 'bad'); g.release(p); g.me(p); continue; }
        if (v && q.car !== v.id) { q.stay = null; const back = v.type === 'police_van' ? 2 : 1; let s = v.seats.findIndex((x, i) => i >= back && !x); if (s < 0) s = v.seats.findIndex((x, i) => i && !x); if (s > 0) { if (q.car) g.getOut(q); v.seats[s] = q.id; q.car = v.id; q.seat = s; g.send(q, { t: 'in', v: v.id, seat: s, x: v.x, y: v.y, z: v.z, h: v.h, type: v.type }); } } else if (!v && q.car) g.getOut(q);
        if (q.stay && !q.car) { q.x = q.stay.x; q.z = q.stay.z; q.y = q.stay.y; q.a = 'idle'; q.sp = 0; } else if (!q.car) { q.x = p.x - Math.sin(p.h) * 1.1 + Math.cos(p.h) * 0.4; q.z = p.z - Math.cos(p.h) * 1.1 - Math.sin(p.h) * 0.4; q.y = p.y; q.h = p.h; q.a = Math.abs(p.sp) > 3.2 ? 'run' : Math.abs(p.sp) > 0.25 ? 'walk' : 'idle'; q.budget = 5; } else { q.x = v.x; q.y = v.y; q.z = v.z; }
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
    // handcuffs: for somebody wanted for more than a fine, or for whoever puts their hands up
    arrest(p, m) {
      cop(p, this, 'arrest'); const q = this.players.get(m.id), may = () => jailTime(q) > 0 || q.a === 'handsup'; need(q && q !== p, 'Nobody is there'); need(!q.car || Math.abs(this.cars.get(q.car)?.v || 0) < 2, 'The car has to stop first'); need(!p.escort, 'You already have someone in handcuffs'); need(!q.cuffed && !(q.jail > 0) && !q.downed && !q.staffOn && !q.in && !p.in, `You cannot arrest ${q.name} now`); need(!isLaw(q.dept), 'They are on duty with the police'); need(may(), `${q.name} is not wanted for anything that needs an arrest. They would have to put their hands up.`);
      this.toast(q, `Officer ${p.name} is putting handcuffs on you`, 'bad'); return { act: `Handcuffs on ${q.name}`, s: CUFF.secs, r: CUFF.r, spot: () => (this.players.has(q.id) ? q : null), done: () => { need(!q.cuffed && !p.escort && !(q.jail > 0) && !q.downed, 'Too late'); need(may(), 'They put their hands down'); if (q.car) this.getOut(q); q.hold = null; q.stay = null; q.verdict = null; q.cuffed = p.id; p.escort = q.id; p.escortAt = Date.now(); this.me(q); this.me(p); this.toast(p, jailTime(q) ? `${q.name} is in handcuffs. Take them to Custody in Police Headquarters.` : `${q.name} is in handcuffs. Without a charge you can keep them for five minutes.`, 'good'); this.send(p, { t: 'mark', x: PLACES.police.drop.x, z: PLACES.police.drop.z, text: 'Custody' }); } };
    },
    // both know what is found. Only forbidden and stolen things can be taken
    frisk(p) { cop(p, this, 'arrest'); const q = p.escort && this.players.get(p.escort); need(q, 'You have nobody with you'); need(!q.car, 'Get them out of the car first'); this.toast(q, `Officer ${p.name} is searching you`); return { act: `Searching ${q.name}`, s: FRISK.secs, r: FRISK.r, spot: () => (p.escort === q.id ? q : null), done: () => { need(p.escort === q.id, 'They are gone'); p.frisked = q.id; this.friskSee(p, q); } }; },
    // list: seconds for each entry, by the moment it happened. drive: the officer takes them to the prison
    book(p, m) {
      cop(p, this, 'jail'); need(p.escort, 'You have nobody with you'); const list = m.list && typeof m.list === 'object' ? m.list : {}; return { act: 'Booking into custody', s: 2, r: 4, spot: () => book, done: async () => {
        const q = this.players.get(p.escort); need(q && !q.verdict, 'They have left the city'); const hold = q.wanted.filter((w) => w.jail); need(hold.length, 'Nothing to hold them for'); let secs = 0; for (const w of hold) { const n = Object.hasOwn(list, w.at) ? list[w.at] : null, [a, b] = minsFor(w); need(n === null || whole(n, a * 60, b * 60), `${w.what}: between ${a} and ${b} minutes`); secs += n ?? w.jail; } secs = Math.min(TERM.most * 60, secs);
        const what = q.wanted.map((w) => w.what).join(', '), fines = q.wanted.reduce((n, w) => n + (w.fine || 0), 0); q.wanted = []; let back = 0, paid = 0; if (q.loot) { const r = await bank.feeUpTo(this.db, q.id, q.loot.amount, 'Stolen money taken back'); q.money = r.money; back = r.paid; q.loot = null; } if (fines) { const r = await bank.feeUpTo(this.db, q.id, fines, `Fines: ${what}`.slice(0, 120), 'fines'); q.money = r.money; paid = r.paid; }
        const t = `${Math.ceil(secs / 60)} minutes in custody`, far = secs > TERM.cells * 60, o = { by: p.id, what }; await this.record(q.id, what, t, p.id); need(this.players.get(q.id) === q && p.escort === q.id, 'They have left the city'); if (far && m.drive === true) { q.verdict = { secs, ...o }; p.escortAt = Date.now(); this.me(p); this.me(q); this.send(p, { t: 'mark', x: van.x, z: van.z, text: 'Van gate of the prison' }); this.toast(p, `Take ${q.name} to the van gate of the prison`, 'good'); } else { this.lockUp(q, secs, o); this.me(p); }
        this.notice(q, 'You are in custody', `${what}: ${t}.${far ? ' You serve it in Neem Valley Prison, where work makes it shorter.' : ' You can wait, pay bail, or clean the streets instead.'}${back ? ` The ${back} you took went back.` : ''}${paid ? ` Fines of ${paid} are paid.` : ''}`); await this.pay(p, p.dept, 260, `Arrested ${q.name}`);
      } };
    },
    // at the prison, after the drive
    deliver(p) { cop(p); const q = p.escort && this.players.get(p.escort); need(q?.verdict, 'You bring nobody'); return { act: 'Handing them over', s: 2, r: 7, spot: () => van, done: async () => { need(p.escort === q.id && q.verdict && dist(p, van) < 9, 'They are gone'); const v = q.verdict; q.verdict = null; q.cuffed = null; q.stay = null; p.escort = null; this.lockUp(q, v.secs, v); this.me(p); await this.pay(p, p.dept, CUFF.bonus, `Brought ${q.name} to the prison`, CUFF.secs); } }; },
    tow(p, m) {
      cop(p); const v = this.cars.get(m.id); need(v && v.garage && !v.recall, 'Only a citizen\'s car can be towed'); need(!CAR_SPEC[v.type].for, 'Boats and helicopters cannot be towed'); need(!v.seats.some(Boolean), 'Someone is sitting in it'); const o = this.players.get(v.owner); need(onRoad(v.x, v.z) || (bayNear(v, 9) && !bayAt(v)) || (o && o.wanted.some((w) => w.jail)), 'It is parked well. Only cars left on the road, or of someone wanted, can be towed.'); need(Date.now() - v.used > 60000 || (o && o.wanted.some((w) => w.jail)), 'Give the owner a minute to come back');
      return { act: 'Towing the car', s: 4, r: 4, spot: () => (this.cars.has(v.id) ? v : null), done: async () => { need(this.cars.has(v.id) && !v.recall && !v.seats.some(Boolean), 'The car is gone'); const [c] = await this.db.q('UPDATE cars SET impounded = true WHERE id = $1 AND NOT impounded RETURNING citizen_id', [v.garage]); if (this.cars.get(v.id) === v) this.emptyCar(v); this.cars.delete(v.id); this.outs.delete(v.garage); need(c, 'Already towed'); { const q = await this.nowHere(c.citizen_id), g = q?.garage.find((x) => x.id === v.garage); if (g) { g.impounded = true; this.me(q); } } await this.tell(c.citizen_id, 'Your car was towed', `Officer ${p.name} had it taken away. You can pay for it at the desk in Police Headquarters.`); await this.pay(p, p.dept, 80, 'Car towed'); } };
    },
    litter(p) { need(p.labour > 0 && p.litter, 'You have no community work'); const at = p.litter; return { act: 'Cleaning up', s: 2.5, r: 2.6, spot: () => (p.litter === at ? at : null), done: () => { p.labour--; if (!p.labour) { p.litter = null; this.me(p); this.all({ t: 'who', who: this.card(p) }); this.toast(p, 'Done. The city thanks you, and you are free.', 'good'); } else this.nextLitter(p); } }; },
  },
  actions: {
    async bail(p) { need(p.jail > 0, 'You are not in custody'); need(p.term?.place !== 'prison', 'Bail is only for the cells of the police, not for the prison'); const cost = bailFor(p.jail); p.money = await bank.fee(this.db, p.id, cost, 'Bail', 'fines'); this.setFree(p, `Bail paid: ${cost}`); },
    labour(p) { need(p.jail > 0, 'You are not in custody'); need(p.term?.place !== 'prison', 'That is only for the cells of the police, not for the prison'); const n = Math.ceil(p.jail / LABOUR); this.setFree(p, `Clean ${n} spots in the streets around Police Headquarters. Go further away and you are back in a cell.`); p.labour = n; this.nextLitter(p); this.all({ t: 'who', who: this.card(p) }); },
    async release(p, m) { cop(p); need(p.escort, 'You have nobody with you'); this.release(p); this.me(p); },
    // they stand where they are, or come along again
    lead(p, m) { cop(p); const q = p.escort && this.players.get(p.escort); need(q, 'You have nobody with you'); need(!q.car, 'They sit in the car'); q.stay = m.on === true ? null : { x: q.x, y: q.y, z: q.z }; this.me(p); this.me(q); },
    // the charge sheet at the desk. Times in seconds
    async bookSee(p) {
      cop(p, this, 'jail'); const q = p.escort && this.players.get(p.escort); need(q, 'You have nobody with you'); need(!q.verdict, 'They have been sentenced already'); need(dist(p, book) < 6, 'Go to Custody in Police Headquarters');
      const kept = (await this.db.q("SELECT item, sum(qty)::int AS qty FROM evidence WHERE citizen_id = $1 AND at > now() - interval '1 hour' GROUP BY item ORDER BY item LIMIT 20", [q.id])).map((e) => ({ item: e.item === 'money' ? 'cash' : e.item, qty: e.item === 'money' ? 1 : e.qty, name: e.item === 'money' ? `Stolen money, ₹${e.qty}` : GOODS[e.item]?.name || e.item })); need(p.escort === q.id, 'They are gone');
      this.send(p, { t: 'booking', open: true, who: { id: q.id, name: q.name, look: q.look }, limit: TERM.most * 60, cells: TERM.cells * 60, bonus: CUFF.bonus, kept, fines: q.wanted.reduce((n, w) => n + (w.fine || 0), 0), list: q.wanted.filter((w) => w.jail).map((w) => { const [x, y] = minsFor(w); return { id: w.at, name: w.what, min: x * 60, max: y * 60, n: Math.min(y * 60, Math.max(x * 60, Math.round(w.jail / 60) * 60)), seen: true }; }) });
    },
    // forbidden or stolen things, from somebody who has just been searched
    async friskKeep(p, m) {
      cop(p, this, 'arrest'); const q = p.escort && this.players.get(p.escort); need(q, 'You have nobody with you'); need(p.frisked === q.id, 'Search them first'); need(dist(p, q) < FRISK.r + 1, 'Get closer'); const list = Array.isArray(m.list) ? [...new Set(m.list)].slice(0, 40) : []; if (!list.length) { p.frisked = null; return; }
      for (const item of list) need(item === 'cash' ? q.loot : typeof item === 'string' && Object.hasOwn(GOODS, item) && GOODS[item].illegal, item === 'cash' ? 'There is no stolen money' : 'That is not forbidden. They keep it.');
      const at = placeName(q.x, q.z), note = (t, item, n) => t.q('INSERT INTO evidence (citizen_id, officer, org, item, qty, place) VALUES ($1, $2, $3, $4, $5, $6)', [q.id, p.id, p.dept, item, n, at]), took = [];
      if (list.includes('cash')) { const n = q.loot.amount; q.loot = null; const r = await bank.feeUpTo(this.db, q.id, n, 'Stolen money taken back'); q.money = r.money; await this.db.tx((t) => note(t, 'money', r.paid)); took.push(`the stolen ₹${r.paid}`); }
      for (const item of list) if (item !== 'cash') { const n = q.bag[item] || 0; if (!n) continue; await this.db.tx(async (t) => { await takeItem(t, q.id, item, n); await note(t, item, n); }); took.push(`${n} x ${GOODS[item].name}`); }
      await this.reloadBag(q); this.me(q); p.frisked = null; if (took.length) { this.toast(q, `Officer ${p.name} took ${took.join(', ')}`, 'bad'); this.toast(p, `Kept as evidence: ${took.join(', ')}`, 'good'); }
    },
    // at the desk it goes into the garage; in a free bay of the impound lot it comes out right there
    async impounded(p, m) {
      const o = bayNear(p), yard = o?.k.kind === 'impound'; need(yard || dist(p, impound) < 6, 'Go to the desk in Police Headquarters'); const g = p.garage.find((c) => c.id === m.id && c.impounded); need(g, 'That car is not here'); const a = dueFor(g.type);
      p.money = await this.db.tx(async (t) => { const [r] = await t.q('UPDATE cars SET impounded = false, cond = 100 WHERE id = $1 AND citizen_id = $2 AND impounded RETURNING id', [g.id, p.id]); need(r, 'That car is not here'); const c = await bank.change(t, p.id, -a, 'Towed car'); await bank.treasury(t, a, 'fines'); return c; }); for (const k of [g, p.garage.find((x) => x.id === g.id)]) if (k) { k.impounded = false; k.cond = 100; }
      const out = yard && !p.car && this.outNow(p) < this.conf.carsOut && this.bayClear(o, p); if (out) this.beside(p, this.carOnRoad(p, g, o.b)); this.me(p); this.toast(p, out ? 'Your car is here' : 'Paid. Your car is in your garage again.', 'good');
    },
  },
};

