// The admin panel: help and correct people, move money, things and cars, name leaders, and run the city. Every tool needs a rank, and every use is written down.
import { SEND_TO, GIVE_MAX, ITEM_MAX, CARS_MAX } from '../../shared/safety.js';
import { STAFF_CONF, above, level } from '../../shared/ranks.js';
import { PLACES } from '../../shared/city.js';
import { DEPTS } from '../../shared/jobs.js';
import { GOODS, STORE, STORE_CONF } from '../../shared/goods.js';
import { CARS, CAR_COLORS, CAR_SPEC } from '../../shared/catalog.js';
import * as bank from '../bank.js';
import { HOME_CONF, homeInfo, homeGate, houseDim } from '../../shared/homes.js';
import { CARE_CONF } from '../../shared/care.js';
import { roleOf } from '../auth.js';
import { carRow } from './parking.js';
import { CAR_CONF } from '../../shared/parking.js';
import { asText, readText } from '../../shared/coords.js';
import { hold } from '../../shared/edge.js';
import { inCell, plotAt } from '../../shared/city.js';
import { heightAt, surface } from '../../shared/ground.js';
import { footing, walled } from './steps.js';
import { give } from './goods.js';
import { MORE } from './powers.js';
import { act, staff, log, lines, notAbove, reason, targetOf, used, within } from './staff.js';
import { need, line, whole, dist } from './util.js';

const isGood = (k) => typeof k === 'string' && Object.hasOwn(GOODS, k), here = (g, c) => { const q = g.players.get(c.id); need(q, `${c.name} is not in the city now`); return q; };
const beside = (g, p, q) => { if (q.in) g.join2(p, q); else g.place(p, q.x + 1.6, q.z + 1.2, q.h); };
const known = (g, d) => { const o = typeof d === 'string' && Object.hasOwn(g.orgs, d) && g.orgs[d]; need(o, 'Choose an organisation'); return o; };
const word = (g, q, p, text, kind = 'good') => { if (q && q !== p) g.toast(q, text, kind); };
const placeOf = (g, p) => { if (p.in) return p.in.name.replace(/^Your/, 'Their'); const near = Object.keys(SEND_TO).filter((k) => PLACES[k]?.door).map((k) => [dist(p, PLACES[k].door), k]).sort((a, b) => a[0] - b[0])[0]; return near && near[0] < 60 ? SEND_TO[near[1]] : p.plot !== null && (p.dim === houseDim(p.plot) || dist(p, homeGate(p.plot)) < 40) ? 'At home' : p.dim ? 'In a home' : 'In the streets'; };
// each returns what goes into the log, and how much it was worth. p: who does it, c: about whom
const DO = {
  goto(p, c) { beside(this, p, here(this, c)); return ''; },
  bring(p, c) { const q = here(this, c); need(!(q.jail > 0), 'They are in custody'); beside(this, q, p); word(this, q, p, `${p.name} from the city staff brought you here`, 'info'); return ''; },
  send(p, c, m) { const q = here(this, c); need(!(q.jail > 0), 'They are in custody'); need(typeof m.to === 'string' && Object.hasOwn(SEND_TO, m.to), 'Choose a place'); const to = m.to === 'home' ? this.homeGate(q) : PLACES[m.to].door; this.place(q, to.x, to.z); word(this, q, p, `${p.name} from the city staff moved you`, 'info'); return SEND_TO[m.to]; },
  heal(p, c) { const q = here(this, c); q.hp = 100; q.downed = 0; q.weak = 0; q.food = 100; q.drink = 100; this.me(q); this.all({ t: 'who', who: this.card(q) }); word(this, q, p, 'You feel well again'); return ''; },
  async jail(p, c, m) { need(whole(m.mins, 1, 180), 'Choose for how long'); const why = line(m.note, 300); need(why.length > 2, 'Say why. They will see it.'); await notAbove(this, p, c.id, 'jail', 3); await this.either(c.id, (q) => { q.downed = 0; q.hp = Math.max(q.hp, 40); this.lockUp(q, m.mins * 60); }, () => this.db.q('UPDATE citizens SET jail = $2, labour = 0 WHERE id = $1', [c.id, m.mins * 60])); await this.tell(c.id, `In custody for ${m.mins} minutes`, why); return `${m.mins} minutes. ${why}`; },
  async unjail(p, c) { await notAbove(this, p, c.id, 'jail', 3); const was = await this.nowHere(c.id); need(!was || was.jail > 0 || was.labour > 0 || was.cuffed, 'They are free already'); await this.either(c.id, (q) => { if (q.cuffed) this.release(this.players.get(q.cuffed) || q); if (q.jail > 0 || q.labour > 0) this.setFree(q, 'The city staff let you go'); this.me(q); this.all({ t: 'who', who: this.card(q) }); }, () => this.db.q('UPDATE citizens SET jail = 0, labour = 0 WHERE id = $1', [c.id])); return ''; },
  async kick(p, c, m) { const q = here(this, c), why = line(m.note, 300); need(q !== p, 'That is you'); need(why.length > 2, 'Say why. They will see it.'); await this.remove(q, `The city staff closed your visit: ${why} You can come back in.`); return why; },
  async money(p, c, m) {
    need(whole(m.n, -GIVE_MAX, GIVE_MAX) && m.n, `Between 1 and ${GIVE_MAX.toLocaleString('en-IN')}`); await within(this, p, Math.abs(m.n)); let n = m.n, left; if (n > 0) left = await this.db.tx((t) => bank.change(t, c.id, n, 'From the city office', 'cash')); else { const r = await this.db.tx(async (t) => { const [h] = await t.q('SELECT money + savings AS has FROM citizens WHERE id = $1 FOR UPDATE', [c.id]), off = Math.min(Number(h.has), -n); need(off > 0, `${c.name} has no money`); return { off, money: await bank.change(t, c.id, -off, 'Taken back by the city office') }; }); n = -r.off; left = r.money; }
    const q = await this.nowHere(c.id); if (q) { q.money = left; this.me(q); word(this, q, p, n > 0 ? `The city office gave you ${n}` : `The city office took back ${-n}`, n > 0 ? 'good' : 'bad'); } return [`${n > 0 ? '+' : ''}${n}, now ${left}`, Math.abs(n)];
  },
  async item(p, c, m) {
    need(isGood(m.item), 'Choose a thing'); need(whole(m.n, -ITEM_MAX, ITEM_MAX) && m.n, `Between 1 and ${ITEM_MAX}`); let n = m.n; const price = GOODS[m.item].price || GOODS[m.item].cost || 0; await within(this, p, Math.abs(n) * price);
    if (n > 0) await give(this.db, c.id, m.item, n); else { n = await this.db.tx(async (t) => { const [h] = await t.q('SELECT qty FROM items WHERE citizen_id = $1 AND item = $2 AND qty > 0 FOR UPDATE', [c.id, m.item]); need(h, `${c.name} does not have that`); const k = Math.min(h.qty, -n); await t.q('UPDATE items SET qty = qty - $3 WHERE citizen_id = $1 AND item = $2', [c.id, m.item, k]); return -k; }); }
    const q = await this.nowHere(c.id); if (q) { await this.reloadBag(q); word(this, q, p, `${n > 0 ? 'The city office gave you' : 'The city office took back'} ${GOODS[m.item].name}${Math.abs(n) > 1 ? ` x${Math.abs(n)}` : ''}`, n > 0 ? 'good' : 'bad'); } return [`${n > 0 ? '+' : ''}${n} ${GOODS[m.item].name}`, Math.abs(n) * price];
  },
  async car(p, c, m) {
    need(typeof m.type === 'string' && Object.hasOwn(CARS, m.type), 'Choose a car'); need(whole(m.color, 0, CAR_COLORS.length - 1), 'Choose a colour'); await within(this, p, CARS[m.type].price || 0); const [k] = await this.db.q('SELECT count(*)::int AS n FROM cars WHERE citizen_id = $1', [c.id]); need(k.n < CARS_MAX, 'They have enough cars');
    const [r] = await this.db.q('INSERT INTO cars (citizen_id, type, color) VALUES ($1, $2, $3) RETURNING *', [c.id, m.type, m.color]), q = await this.nowHere(c.id), g = carRow(r); if (q) { if (!q.garage.some((x) => x.id === g.id)) q.garage.push(g); this.me(q); word(this, q, p, `The city office gave you a ${CARS[m.type].name}. It is in your garage: take it out at any car park.`); } return [CARS[m.type].name, CARS[m.type].price || 0];
  },
  async carGone(p, c, m) { need(whole(m.car, 1, 2147483647), 'Choose a car'); const [o] = await this.db.q('SELECT type FROM cars WHERE id = $1 AND citizen_id = $2', [m.car, c.id]); need(o, 'That car is gone already'); await within(this, p, CARS[o.type]?.price || 0); const load = (await this.db.q('SELECT item, qty FROM trunk WHERE car = $1', [m.car])).map((x) => `${GOODS[x.item]?.name || x.item} x${x.qty}`), [r] = await this.db.q('DELETE FROM cars WHERE id = $1 AND citizen_id = $2 RETURNING type', [m.car, c.id]); need(r, 'That car is gone already'); for (const [k, v] of this.cars) if (v.garage === m.car) { this.emptyCar(v); this.cars.delete(k); } const q = await this.nowHere(c.id); if (q) { q.garage = q.garage.filter((x) => x.id !== m.car); this.me(q); word(this, q, p, `The city office took back your ${CARS[r.type]?.name || 'car'}`, 'bad'); } return [`${CARS[r.type]?.name || r.type}${load.length ? `, with ${load.join(', ')} in the trunk`.slice(0, 200) : ''}`, CARS[r.type]?.price || 0]; },
  async carFix(p, c, m) { need(whole(m.car, 1, 2147483647), 'Choose a car'); const [r] = await this.db.q('UPDATE cars SET cond = 100, impounded = false WHERE id = $1 AND citizen_id = $2 RETURNING type', [m.car, c.id]); need(r, 'That car is gone'); for (const v of this.cars.values()) if (v.garage === m.car) this.makeWhole(v); const q = await this.nowHere(c.id); if (q) { const g = q.garage.find((x) => x.id === m.car); if (g) { g.cond = 100; g.impounded = false; } this.me(q); } return CARS[r.type]?.name || r.type; },
  async licence(p, c, m) { const on = !!m.on; if (on) await this.db.q("INSERT INTO licences (citizen_id, kind, state, points) VALUES ($1, 'driving', 'active', 0) ON CONFLICT (citizen_id, kind) DO UPDATE SET state = 'active', points = 0, at = now()", [c.id]); else await this.db.q("DELETE FROM licences WHERE citizen_id = $1 AND kind = 'driving'", [c.id]); const q = await this.nowHere(c.id); if (q) { q.driving = on ? { state: 'active', points: 0 } : null; this.me(q); word(this, q, p, on ? 'You have a driving licence now' : 'The city office took your driving licence', on ? 'good' : 'bad'); } return on ? 'driving licence given' : 'driving licence taken'; },
  async wanted(p, c) { await this.either(c.id, (q) => { q.wanted = []; q.loot = null; this.me(q); this.all({ t: 'who', who: this.card(q) }); word(this, q, p, 'The police are no longer looking for you'); }, () => this.db.q("UPDATE citizens SET wanted = '[]' WHERE id = $1", [c.id])); return ''; },
  async job(p, c, m) { const o = known(this, m.org), r = whole(m.rank, 0, o.ranks.length - 1) ? o.ranks[m.rank] : null; need(r, 'Choose a rank'); need(o.lead?.id !== c.id, 'They lead it'); await this.welcome(c.id, o.id, p, m.rank); word(this, await this.nowHere(c.id), p, `You are ${r.name} at ${o.full} now`); return `${r.name}, ${o.name}`; },
  async jobOut(p, c) { const [h] = await this.db.q('SELECT org FROM members WHERE citizen_id = $1', [c.id]), o = this.orgs[h?.org]; need(o, 'They belong to no organisation'); need(o.lead?.id !== c.id, `They lead ${o.name}. Name somebody else first, or let the whole team go.`); await this.dismiss(c.id, o.id, `${c.name} was let go by the city staff`, p.id); await this.tell(c.id, `You left ${o.full}`, 'The city staff ended your place in the team.'); return o.name; },
  async plot(p, c) { const idx = await this.givePlot(c.id, true), at = homeInfo(idx).address; await this.tell(c.id, 'The city gave you a plot', `${at} is yours. Press B there to build.`); return at; },
  async lead(p, c, m) { const o = known(this, m.org); await this.appoint(c.id, o.id, p); return `${o.head}, ${o.name}`; },
};
Object.assign(DO, MORE);
const limit = async (g, k, m) => { const [a, b] = STAFF_CONF[k]; need(whole(m.n, a, b), `Between ${a} and ${b.toLocaleString('en-IN')}`); await g.setConf(k, m.n); return [`${m.n}`]; };
const CITY = {
  async treasury(p, m) { need(whole(m.n, -1e7, 1e7) && m.n, 'Enter an amount'); const [c] = await this.db.q('UPDATE city SET treasury = GREATEST(0, treasury + $1) WHERE id = 1 RETURNING treasury', [m.n]); this.treasury = c.treasury; return [`${m.n > 0 ? '+' : ''}${m.n}, now ${c.treasury}`, null, Math.abs(m.n)]; },
  async prices(p, m) { need(whole(m.n, 50, 200), 'Between 50 and 200 percent'); await this.setConf('prices', m.n); return [`${m.n}%`]; },
  async store(p, m) { const [a, b] = STORE_CONF.store; need(whole(m.n, a, b), `Between ${a} and ${b} percent`); await this.setConf('store', m.n); return [`${m.n}%`]; },
  async storeOff(p, m) { need(typeof m.item === 'string' && Object.values(STORE).flat().includes(m.item), 'The store does not know that'); const off = new Set(this.conf.storeOff); if (m.on) off.delete(m.item); else off.add(m.item); await this.setConf('storeOff', [...off].sort()); return [`${GOODS[m.item].name} ${m.on ? 'back on the shelf' : 'off the shelf'}`]; },
  async hour(p, m) { need(m.n === null || whole(m.n, 0, 23), 'Choose an hour'); await this.setConf('hour', m.n); return [m.n === null ? 'the city clock' : `${m.n}:00`]; },
  async boost(p, m) { if (!m.mins) { await this.setConf('boost', null); return ['ended']; } need([1.5, 2, 3].includes(m.pay) && whole(m.mins, 10, 1440), 'Choose the bonus and how long'); await this.setConf('boost', { pay: m.pay, until: Date.now() + m.mins * 60000 }); this.all({ t: 'announce', from: 'City Hall', text: `Bonus time: every job pays ${m.pay === 1.5 ? 'half as much again' : m.pay === 2 ? 'double' : 'three times as much'} for ${m.mins < 60 ? `${m.mins} minutes` : m.mins === 60 ? 'an hour' : `${Math.round(m.mins / 60)} hours`}.` }); return [`x${m.pay} for ${m.mins} minutes`]; },
  async care(p, m) { need(typeof m.k === 'string' && Object.hasOwn(CARE_CONF, m.k), 'No such setting'); const [a, b] = CARE_CONF[m.k]; need(whole(m.n, a, b), `Between ${a} and ${b}`); await this.setConf(m.k, m.n); this.dutyChanged(); return [`${m.k}: ${m.n}`]; },
  async homes(p, m) { need(typeof m.k === 'string' && Object.hasOwn(HOME_CONF, m.k), 'No such setting'); const [a, b] = HOME_CONF[m.k]; need(whole(m.n, a, b), `Between ${a} and ${b}`); await this.setConf(m.k, m.n); await this.openLots(); return [`${m.k}: ${m.n}`]; },
  // the head goes, and with the head the whole team
  async noLead(p, m) { const o = known(this, m.org); need(o.n || o.lead, 'Nobody is in it'); const l = o.lead, n = await this.dissolve(o.id, p); return [`${o.name}, ${n} ${n === 1 ? 'person' : 'people'} let go`, l?.id ?? null]; },
  async gang(p, m) { const d = await this.foundGang(p, m); return [this.orgs[d].name]; },
  async gangSet(p, m) { const o = known(this, m.org); return [`${o.name}: ${await this.gangSet(o.id, m)}`]; },
  async gangEnd(p, m) { const o = known(this, m.org); need(o.gang, 'That is no gang'); const n = await this.dissolve(o.id, p, true); return [`${o.name}, ${n} ${n === 1 ? 'person' : 'people'} let go`]; },
  async slot(p, m) { const s = await this.slotNew(p, m); this.slotHome(s); return [`${this.orgs[s.org].name}: ${CAR_SPEC[s.type].name}${s.label ? `, ${s.label}` : ''}`]; },
  async slotSet(p, m) { const s = await this.slotSet(p, m); return [`${this.orgs[s.org].name}: ${CAR_SPEC[s.type].name}${s.label ? `, ${s.label}` : ''}`]; },
  async slotEnd(p, m) { const s = await this.slotEnd(m); return [`${this.orgs[s.org].name}: ${CAR_SPEC[s.type].name}${s.label ? `, ${s.label}` : ''}`]; },
  async cars(p, m) { need(typeof m.k === 'string' && Object.hasOwn(CAR_CONF, m.k), 'No such setting'); const [a, b] = CAR_CONF[m.k]; need(whole(m.n, a, b), `Between ${a} and ${b}`); await this.setConf(m.k, m.n); return [`${m.k}: ${m.n}`]; },
  async gifts(p, m) { need(whole(m.n, 0, 1000), 'Between 0 and 1000 jobs'); await this.setConf('gifts', m.n); return [`${m.n} jobs`]; },
  async staffDay(p, m) { return limit(this, 'staffDay', m); },
  async tellOwner(p, m) { return limit(this, 'tellOwner', m); },
};
const LIST = 'SELECT id, name, username_key, look, role, money, seen, created, muted_until, banned_until, jail FROM citizens WHERE NOT closed';
// about someone of the same rank or above, only what everyone can see
const row = (g, p, c) => { const q = g.players.get(c.id), role = roleOf(c), open = c.id === p.id || above(p.role, role); return { id: c.id, name: c.name, look: q?.look || c.look, role, money: !open ? null : q ? q.money : c.money, here: !!q, frozen: q?.frozen > Date.now(), dept: q?.dept || null, org: q?.org?.id || null, place: q && open ? placeOf(g, q) : '', seen: +new Date(c.seen), jail: (q ? q.jail : c.jail) > 0, muted: !!c.muted_until && new Date(c.muted_until) > new Date(), banned: !!c.banned_until && new Date(c.banned_until) > new Date() }; };
const PAGE = 40, FILTERS = { here: 'In the city', all: 'Everyone', new: 'Newest', rich: 'Richest', staff: 'Staff', out: 'Removed or muted' };
const methods = {
  async admList(p, m) {
    const s = line(m.q, 40), n = /^#?\d{1,9}$/.test(s) ? Number(s.replace('#', '')) : 0, by = Object.hasOwn(FILTERS, m.by) ? m.by : 'here', skip = whole(m.skip, 0, 1e6) ? m.skip : 0; let rows;
    if (n) rows = await this.db.q(`${LIST} AND id = $1`, [n]); else if (s) rows = await this.db.q(`${LIST} AND name ILIKE '%' || $1 || '%' ORDER BY id LIMIT ${PAGE} OFFSET ${skip}`, [s.replace(/[\\%_]/g, '\\$&')]);
    else if (by === 'here') { const ids = [...this.players.keys()].sort((a, b) => a - b).slice(skip, skip + PAGE); rows = ids.length ? await this.db.q(`${LIST} AND id = ANY($1::int[]) ORDER BY id`, [ids]) : []; }
    else rows = await this.db.q(`${LIST} ${{ staff: "AND (role <> 'citizen' OR id = 1 OR username_key = $1)", out: 'AND (banned_until > now() OR muted_until > now())' }[by] || ''} ORDER BY ${{ rich: 'money + savings DESC, id', new: 'id DESC' }[by] || 'id'} LIMIT ${PAGE} OFFSET ${skip}`, by === 'staff' ? [String(process.env.OWNER || '').trim().toLowerCase()] : []);
    this.send(p, { t: 'admList', q: s, by, skip, more: rows.length === PAGE, list: rows.map((c) => row(this, p, c)).filter((c) => by !== 'staff' || s || c.role !== 'citizen') });
  },
  async admSee(p, id) {
    const [c] = await this.db.q('SELECT id, name, username_key, look, role, money, savings, loan, bill, seen, created, muted_until, banned_until, ban_reason, jail, labour, wanted, hp, food, drink FROM citizens WHERE id = $1 AND NOT closed', [id]); need(c, 'There is no citizen with that number'); const q = this.players.get(id), may = above(p.role, roleOf(c)) || (id === p.id && p.role === 'owner'), see = lines(p, 2);
    if (!may && id !== p.id) { this.send(p, { t: 'admSee', c: { ...row(this, p, c), created: +new Date(c.created), shut: true, may: false, mine: false, bag: [], cars: [], homes: [], org: null, service: [], licences: [], offences: [], history: [], ledger: [], wanted: [] } }); return; }
    const [bag, cars, plot, member, service, licences, offences, hist, mail] = await Promise.all([this.db.q('SELECT item, qty FROM items WHERE citizen_id = $1 AND qty > 0 ORDER BY item', [id]), this.db.q("SELECT id, type, color, cond, impounded, (SELECT json_object_agg(t.item, t.qty) FROM trunk t WHERE t.car = cars.id) AS trunk FROM cars WHERE citizen_id = $1 ORDER BY id", [id]), this.db.q('SELECT p.idx, p.name, p.locked, (SELECT count(*)::int FROM pieces x WHERE x.plot = p.idx) AS pieces FROM plots p WHERE p.citizen_id = $1', [id]), this.db.q('SELECT org, rank FROM members WHERE citizen_id = $1', [id]), this.db.q('SELECT dept, done FROM service WHERE citizen_id = $1 AND done > 0 ORDER BY done DESC', [id]), this.db.q('SELECT kind, state, points FROM licences WHERE citizen_id = $1', [id]), this.db.q('SELECT what, outcome, at FROM offences WHERE citizen_id = $1 ORDER BY id DESC LIMIT 10', [id]), this.db.q(`SELECT l.action, l.note, l.at, a.name AS by_name FROM modlog l LEFT JOIN citizens a ON a.id = l.by_id WHERE l.about = $1 AND ${see.sql} ORDER BY l.id DESC LIMIT 15`, [id, ...see.args]), this.db.q("SELECT delta, balance, reason, at FROM ledger WHERE citizen_id = $1 ORDER BY id DESC LIMIT 12", [id])]);
    const at = (l) => l.map((x) => ({ ...x, at: +new Date(x.at) })), me = member[0] || null;
    this.send(p, { t: 'admSee', c: { ...row(this, p, c), day: await used(this, p), created: +new Date(c.created), savings: c.savings, loan: q ? q.loan : c.loan, frozen: q?.frozen > Date.now(), hp: Math.round(q ? q.hp : c.hp), food: Math.round(q ? q.food : c.food), drink: Math.round(q ? q.drink : c.drink), downed: !!q?.downed, jailLeft: Math.ceil(q ? q.jail || 0 : c.jail), wanted: (q ? q.wanted : c.wanted || []).map((w) => w.what), mutedUntil: c.muted_until ? +new Date(c.muted_until) : 0, ban: c.banned_until && new Date(c.banned_until) > new Date() ? { until: +new Date(c.banned_until), why: c.ban_reason } : null, bag: bag.filter((b) => isGood(b.item)), cars, dim: q?.dim || 0, homes: plot.map((x) => ({ ...x, address: homeInfo(x.idx).address })), org: me && this.orgs[me.org] ? { ...me, lead: this.orgs[me.org].lead?.id === id, name: this.orgs[me.org].full, title: this.orgs[me.org].lead?.id === id ? this.orgs[me.org].head : this.orgs[me.org].ranks[me.rank]?.name || '' } : null, service, licences, offences: at(offences), history: at(hist), ledger: at(mail), mine: id === p.id, may } });
  },
  async admStaff(p) {
    const list = await this.db.q("SELECT id, name, username_key, look, role, seen, (SELECT coalesce(sum(worth), 0)::bigint FROM modlog l WHERE l.by_id = c.id AND l.at > now() - interval '24 hours') AS day, (SELECT count(*)::int FROM modlog l WHERE l.by_id = c.id AND l.at > now() - interval '7 days') AS acts FROM citizens c WHERE NOT closed AND (role <> 'citizen' OR id = 1 OR username_key = $1) ORDER BY id LIMIT 500", [String(process.env.OWNER || '').trim().toLowerCase()]);
    this.send(p, { t: 'admStaff', list: list.map((c) => ({ id: c.id, name: c.name, look: this.players.get(c.id)?.look || c.look, role: roleOf(c), here: this.players.has(c.id), seen: +new Date(c.seen), day: Number(c.day), acts: c.acts })).filter((c) => c.role !== 'citizen').sort((a, b) => level(b.role) - level(a.role) || a.id - b.id), conf: { staffDay: this.conf.staffDay, tellOwner: this.conf.tellOwner } });
  },
  async admHome(p) {
    const [[n], [s]] = await Promise.all([this.db.q("SELECT count(*)::int AS all, count(*) FILTER (WHERE created > now() - interval '1 day')::int AS fresh, count(*) FILTER (WHERE seen > now() - interval '7 days')::int AS week, coalesce(sum(money + savings), 0)::bigint AS money, coalesce(sum(loan), 0)::bigint AS loans FROM citizens WHERE NOT closed"), this.db.q('SELECT (SELECT count(*)::int FROM pieces) AS pieces, (SELECT count(*)::int FROM cars) AS cars, (SELECT count(*)::int FROM shops WHERE owner IS NOT NULL) AS shops')]);
    this.send(p, { t: 'admHome', at: Date.now(), up: Math.round(process.uptime()), mem: Math.round(process.memoryUsage().rss / 1048576), online: this.players.size, seen: this.seenOnline, duty: Object.fromEntries(Object.keys(DEPTS).map((d) => [d, this.onDuty(d).length])), calls: this.calls.size, carsOut: this.cars.size, busy: this.stepMs === undefined ? null : Math.round(this.stepMs * 10) / 10, all: n.all, fresh: n.fresh, week: n.week, money: Number(n.money), loans: Number(n.loans), ...s, treasury: this.treasury, plots: this.plotCount, reports: this.waitingFor(p), mayor: this.mayor && { id: this.mayor.id, name: this.mayor.name }, orgs: Object.values(this.orgs).map((o) => ({ id: o.id, name: o.name, full: o.full, color: o.color, gang: o.gang, base: o.base, head: o.head, lead: o.lead, n: o.n, ranks: o.ranks.map((r) => r.name), ...(!o.gang && { cars: this.fleetList(o.id).map(({ id, type, name, state, place }) => ({ id, type, name, label: this.slots.get(id).label, state, place })) }) })), lots: [...this.lots.values()].map((a) => ({ address: a.address, bid: a.bid, start: a.start, ends: a.ends, seller: a.sellerName })), conf: { store: this.conf.store, storeOff: this.conf.storeOff, homes: Object.fromEntries(Object.keys(HOME_CONF).map((k) => [k, this.conf[k]])), cars: Object.fromEntries(Object.keys(CAR_CONF).map((k) => [k, this.conf[k]])), care: Object.fromEntries(Object.keys(CARE_CONF).map((k) => [k, this.conf[k]])), gifts: this.conf.gifts, prices: this.conf.prices, hour: this.conf.hour, boost: this.bonus() > 1 ? this.conf.boost : null } });
  },
};
export const TOOLKIT = { DO, CITY };
export default {
  methods,
  start(g) { g.seenOnline = []; g.stepMs = 0; },
  tick(g, now) { if (g.tick % 600 === 1) { g.seenOnline.push([now, g.players.size]); if (g.seenOnline.length > 1440) g.seenOnline.shift(); } if (g.tick % 50 === 7 && g.conf.boost && g.conf.boost.until < now) { g.conf.boost = null; g.setConf('boost', null).catch((e) => g.log('bonus failed', e)); g.dutyChanged(); } },
  actions: {
    async admHome(p) { await staff(this, p, 'see'); await this.admHome(p); },
    async admList(p, m) { await staff(this, p, 'see'); await this.admList(p, m); },
    async admSee(p, m) { need(whole(m.id, 1, 2147483647), 'Choose a citizen'); await staff(this, p, 'see'); await this.admSee(p, m.id); },
    async admStaff(p) { await staff(this, p, 'staff'); await this.admStaff(p); },
    // the owner may use the tools on their own citizen, to try things out. Nobody else can.
    async admDo(p, m) {
      need(typeof m.what === 'string' && Object.hasOwn(DO, m.what), 'No such tool');
      await act(this, p, m.what, async () => {
        const self = m.id === p.id && p.role === 'owner' && !['kick', 'goto', 'bring', 'freeze', 'unfreeze', 'down'].includes(m.what), c = self ? { id: p.id, name: p.name, role: p.role } : await targetOf(this, p, m.id), why = reason(m.what, m.why), done = await DO[m.what].call(this, p, c, m), [note, worth = 0] = Array.isArray(done) ? done : [done];
        await log(this, p, c.id, m.what, [note, why].filter(Boolean).join('. Reason: '), worth);
      }); if (this.players.get(p.id) !== p) return; this.toast(p, 'Done', 'good'); if (m.what !== 'goto') await this.act(p, { t: 'admSee', id: m.id });
    },
    async admCity(p, m) {
      need(typeof m.what === 'string' && Object.hasOwn(CITY, m.what), 'No such setting');
      await act(this, p, `city:${m.what}`, async () => { const [note, about = null, worth = 0] = await CITY[m.what].call(this, p, m); await log(this, p, about, `city: ${m.what}`, note, worth); });
      this.dutyChanged(); this.toast(p, 'Done', 'good'); if (m.what in STAFF_CONF) await this.act(p, { t: 'admStaff' }); else await this.admHome(p);
    },
    // to a position that was typed or pasted in: on the ground, a bridge or a floor there, never into a wall or a room
    async admJump(p, m) {
      await act(this, p, 'jump', async () => {
        const q = readText(m.at); need(q, 'Write it like this: 812.4, -305.2, 14.6, 90'); need(!p.downed && !p.cuffed && !(p.jail > 0), 'Not right now'); const [hx, hz] = hold(q.x, q.z, this.rings); need(!inCell(q.x, q.z) && Math.hypot(hx - q.x, hz - q.z) < 0.6, 'That is outside of the city'); const idx = plotAt(q.x, q.z); if (idx >= 0) await this.plotData(idx); const f = footing(this, q.x, q.z, (q.y ?? heightAt(q.x, q.z)) + 0.6), y = Number.isFinite(f) ? f : heightAt(q.x, q.z, q.y); need(!walled(this, q.x, q.z, y), 'There is a wall right there. Try a metre beside it.'); const w = surface(q.x, q.z, y + 0.5, {}).water; need(!(w > y + 0.6), 'That is under water');
        this.place(p, q.x, q.z, q.h ?? p.h, y); await log(this, p, null, 'jump', asText({ x: q.x, y, z: q.z, h: q.h ?? p.h }));
      }); if (this.players.get(p.id) === p) this.toast(p, 'You are there', 'good');
    },
    // read only. Nothing in the game changes or removes a line.
    async admLog(p, m) {
      await staff(this, p, 'log'); const who = whole(m.who, 1, 2147483647) ? m.who : 0, before = Number.isSafeInteger(m.before) && m.before > 0 ? m.before : 0, see = lines(p, 3); const l = await this.db.q(`SELECT l.id, l.by_id, l.action, l.note, l.at, l.about, l.rank, a.name AS by_name, b.name AS about_name FROM modlog l LEFT JOIN citizens a ON a.id = l.by_id LEFT JOIN citizens b ON b.id = l.about WHERE ($1::int = 0 OR l.by_id = $1 OR l.about = $1) AND ($2::bigint = 0 OR l.id < $2) AND ${see.sql} ORDER BY l.id DESC LIMIT 50`, [who, before, ...see.args]);
      this.send(p, { t: 'admLog', who, before, more: l.length === 50, list: l.map((x) => ({ ...x, id: Number(x.id), at: +new Date(x.at) })) });
    },
  },
};
