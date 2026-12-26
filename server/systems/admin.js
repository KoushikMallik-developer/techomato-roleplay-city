// The admin panel: help and correct people, move money, things and cars, name leaders, and run the city. Every tool needs a rank, and every use is written down.
import { ROLES, ROLE_NAMES, TOOLS, SEND_TO, GIVE_MAX, ITEM_MAX, CARS_MAX } from '../../shared/safety.js';
import { PLACES, plotGate, plotInfo } from '../../shared/city.js';
import { DEPTS } from '../../shared/jobs.js';
import { isOrg, TOP, titleOf } from '../../shared/orgs.js';
import { GOODS } from '../../shared/goods.js';
import { CARS, CAR_COLORS } from '../../shared/catalog.js';
import * as bank from '../bank.js';
import { HOME_CONF } from '../../shared/homes.js';
import { CARE_CONF } from '../../shared/care.js';
import { roleOf } from '../auth.js';
import { give } from './goods.js';
import { staff, log, targetOf } from './safety.js';
import { need, line, whole, dist } from './util.js';

const isGood = (k) => typeof k === 'string' && Object.hasOwn(GOODS, k), here = (g, c) => { const q = g.players.get(c.id); need(q, `${c.name} is not in the city now`); return q; };
const beside = (g, p, q) => { if (q.in) g.join2(p, q); else g.place(p, q.x + 1.6, q.z + 1.2, q.h); };
const word = (g, q, p, text, kind = 'good') => { if (q && q !== p) g.toast(q, text, kind); };
const placeOf = (g, p) => { if (p.in) return `${p.in.name}, dimension ${p.dim}`; const near = Object.keys(SEND_TO).filter((k) => PLACES[k]?.door).map((k) => [dist(p, PLACES[k].door), k]).sort((a, b) => a[0] - b[0])[0]; return near && near[0] < 60 ? SEND_TO[near[1]] : p.plot !== null && dist(p, plotGate(p.plot)) < 40 ? 'At home' : 'In the streets'; };
// each returns what goes into the log. p: who does it, c: about whom
const DO = {
  goto(p, c) { beside(this, p, here(this, c)); return ''; },
  bring(p, c) { const q = here(this, c); need(!(q.jail > 0), 'They are in custody'); beside(this, q, p); word(this, q, p, `${p.name} from the city staff brought you here`, 'info'); return ''; },
  send(p, c, m) { const q = here(this, c); need(!(q.jail > 0), 'They are in custody'); need(typeof m.to === 'string' && Object.hasOwn(SEND_TO, m.to), 'Choose a place'); const to = m.to === 'home' ? this.homeGate(q) : PLACES[m.to].door; this.place(q, to.x, to.z); word(this, q, p, `${p.name} from the city staff moved you`, 'info'); return SEND_TO[m.to]; },
  heal(p, c) { const q = here(this, c); q.hp = 100; q.downed = 0; q.weak = 0; q.food = 100; q.drink = 100; this.me(q); this.all({ t: 'who', who: this.card(q) }); word(this, q, p, 'You feel well again'); return ''; },
  async jail(p, c, m) { need(whole(m.mins, 1, 180), 'Choose for how long'); const why = line(m.note, 300); need(why.length > 2, 'Say why. They will see it.'); const q = this.players.get(c.id); if (q) { q.downed = 0; q.hp = Math.max(q.hp, 40); this.lockUp(q, m.mins * 60); } else await this.db.q('UPDATE citizens SET jail = $2, labour = 0 WHERE id = $1', [c.id, m.mins * 60]); await this.tell(c.id, `In custody for ${m.mins} minutes`, why); return `${m.mins} minutes. ${why}`; },
  async unjail(p, c) { const q = this.players.get(c.id); if (q) { need(q.jail > 0 || q.labour > 0 || q.cuffed, 'They are free already'); if (q.cuffed) this.release(this.players.get(q.cuffed) || q); if (q.jail > 0 || q.labour > 0) this.setFree(q, 'The city staff let you go'); this.me(q); this.all({ t: 'who', who: this.card(q) }); } else await this.db.q('UPDATE citizens SET jail = 0, labour = 0 WHERE id = $1', [c.id]); return ''; },
  async kick(p, c, m) { const q = here(this, c), why = line(m.note, 300); need(q !== p, 'That is you'); need(why.length > 2, 'Say why. They will see it.'); await this.remove(q, `The city staff closed your visit: ${why} You can come back in.`); return why; },
  async money(p, c, m) {
    need(whole(m.n, -GIVE_MAX, GIVE_MAX) && m.n, `Between 1 and ${GIVE_MAX.toLocaleString('en-IN')}`); let n = m.n, left; if (n > 0) left = await this.db.tx((t) => bank.change(t, c.id, n, 'From the city office')); else { const r = await this.db.tx(async (t) => { const [h] = await t.q('SELECT money FROM citizens WHERE id = $1 FOR UPDATE', [c.id]), off = Math.min(Number(h.money), -n); need(off > 0, `${c.name} has no money in the wallet`); return { off, money: await bank.change(t, c.id, -off, 'Taken back by the city office') }; }); n = -r.off; left = r.money; }
    const q = this.players.get(c.id); if (q) { q.money = left; this.me(q); word(this, q, p, n > 0 ? `The city office gave you ${n}` : `The city office took back ${-n}`, n > 0 ? 'good' : 'bad'); } return `${n > 0 ? '+' : ''}${n}, now ${left}`;
  },
  async item(p, c, m) {
    need(isGood(m.item), 'Choose a thing'); need(whole(m.n, -ITEM_MAX, ITEM_MAX) && m.n, `Between 1 and ${ITEM_MAX}`); let n = m.n;
    if (n > 0) await give(this.db, c.id, m.item, n); else { const [r] = await this.db.q('UPDATE items SET qty = GREATEST(0, qty + $3) WHERE citizen_id = $1 AND item = $2 AND qty > 0 RETURNING qty', [c.id, m.item, n]); need(r, `${c.name} does not have that`); }
    const q = this.players.get(c.id); if (q) { await this.reloadBag(q); word(this, q, p, `${n > 0 ? 'The city office gave you' : 'The city office took back'} ${GOODS[m.item].name}${Math.abs(n) > 1 ? ` x${Math.abs(n)}` : ''}`, n > 0 ? 'good' : 'bad'); } return `${n > 0 ? '+' : ''}${n} ${GOODS[m.item].name}`;
  },
  async car(p, c, m) {
    need(typeof m.type === 'string' && Object.hasOwn(CARS, m.type), 'Choose a car'); need(whole(m.color, 0, CAR_COLORS.length - 1), 'Choose a colour'); const [k] = await this.db.q('SELECT count(*)::int AS n FROM cars WHERE citizen_id = $1', [c.id]); need(k.n < CARS_MAX, 'They have enough cars');
    const [r] = await this.db.q('INSERT INTO cars (citizen_id, type, color) VALUES ($1, $2, $3) RETURNING id, type, color, impounded, cond', [c.id, m.type, m.color]), q = this.players.get(c.id); if (q) { q.garage.push(r); this.me(q); word(this, q, p, `The city office gave you a ${CARS[m.type].name}. Call it from Your cars.`); } return CARS[m.type].name;
  },
  async carGone(p, c, m) { need(Number.isInteger(m.car), 'Choose a car'); const [r] = await this.db.q('DELETE FROM cars WHERE id = $1 AND citizen_id = $2 RETURNING type', [m.car, c.id]); need(r, 'That car is gone already'); for (const [k, v] of this.cars) if (v.garage === m.car) { this.emptyCar(v); this.cars.delete(k); } const q = this.players.get(c.id); if (q) { q.garage = q.garage.filter((x) => x.id !== m.car); this.me(q); word(this, q, p, `The city office took back your ${CARS[r.type]?.name || 'car'}`, 'bad'); } return CARS[r.type]?.name || r.type; },
  async carFix(p, c, m) { need(Number.isInteger(m.car), 'Choose a car'); const [r] = await this.db.q('UPDATE cars SET cond = 100, impounded = false WHERE id = $1 AND citizen_id = $2 RETURNING type', [m.car, c.id]); need(r, 'That car is gone'); for (const v of this.cars.values()) if (v.garage === m.car) v.cond = 100; const q = this.players.get(c.id); if (q) { const g = q.garage.find((x) => x.id === m.car); if (g) { g.cond = 100; g.impounded = false; } this.me(q); } return CARS[r.type]?.name || r.type; },
  async licence(p, c, m) { const on = !!m.on; if (on) await this.db.q("INSERT INTO licences (citizen_id, kind, state, points) VALUES ($1, 'driving', 'active', 0) ON CONFLICT (citizen_id, kind) DO UPDATE SET state = 'active', points = 0, at = now()", [c.id]); else await this.db.q("DELETE FROM licences WHERE citizen_id = $1 AND kind = 'driving'", [c.id]); const q = this.players.get(c.id); if (q) { q.driving = on ? { state: 'active', points: 0 } : null; this.me(q); word(this, q, p, on ? 'You have a driving licence now' : 'The city office took your driving licence', on ? 'good' : 'bad'); } return on ? 'driving licence given' : 'driving licence taken'; },
  async wanted(p, c) { const q = this.players.get(c.id); if (q) { q.wanted = []; q.loot = null; this.me(q); this.all({ t: 'who', who: this.card(q) }); word(this, q, p, 'The police are no longer looking for you'); } else await this.db.q("UPDATE citizens SET wanted = '[]' WHERE id = $1", [c.id]); return ''; },
  async job(p, c, m) {
    need(isOrg(m.org), 'Choose an organisation'); need(whole(m.rank, 0, TOP), 'Choose a rank'); const [l] = await this.db.q('SELECT org FROM orgs WHERE lead = $1', [c.id]); need(!l || l.org === m.org, `They lead ${DEPTS[l?.org || m.org].full}. End that first.`); const [h] = await this.db.q('SELECT org FROM members WHERE citizen_id = $1', [c.id]);
    if (h?.org !== m.org) await this.welcome(c.id, m.org, p); await this.setRank(c.id, m.org, m.rank); const r = DEPTS[m.org].ranks[m.rank]; await this.orgLog(m.org, p.id, `${c.name} is now ${r}, set by the city staff`); word(this, this.players.get(c.id), p, `You are ${r} at ${DEPTS[m.org].full} now`); return `${r}, ${DEPTS[m.org].name}`;
  },
  async jobOut(p, c) { const [h] = await this.db.q('SELECT org FROM members WHERE citizen_id = $1', [c.id]); need(h, 'They belong to no organisation'); if (this.orgs[h.org]?.lead?.id === c.id) await this.setLead(h.org, null, `${p.name} ended the lead of ${c.name}`, p.id); await this.dismiss(c.id, h.org, 'out', p.id); await this.tell(c.id, `You left ${DEPTS[h.org].full}`, 'The city staff ended your place in the team.'); return DEPTS[h.org].name; },
  async plot(p, c) { const [n] = await this.db.q('SELECT count(*)::int AS n FROM plots WHERE citizen_id = $1', [c.id]); need(n.n < this.conf.homes, `A citizen can have ${this.conf.homes} homes`); const idx = await this.givePlot(c.id), at = plotInfo(idx).address; await this.tell(c.id, 'The city gave you a plot', `${at} is yours. Press B there to build.`); return at; },
  async lead(p, c, m) { need(isOrg(m.org), 'Choose an organisation'); await this.appoint(c.id, m.org, p); return titleOf(m.org, TOP, true); },
};
const CITY = {
  async treasury(p, m) { need(whole(m.n, -1e7, 1e7) && m.n, 'Enter an amount'); const [c] = await this.db.q('UPDATE city SET treasury = GREATEST(0, treasury + $1) WHERE id = 1 RETURNING treasury', [m.n]); this.treasury = c.treasury; return [`${m.n > 0 ? '+' : ''}${m.n}, now ${c.treasury}`]; },
  async prices(p, m) { need(whole(m.n, 50, 200), 'Between 50 and 200 percent'); await this.setConf('prices', m.n); return [`${m.n}%`]; },
  async hour(p, m) { need(m.n === null || whole(m.n, 0, 23), 'Choose an hour'); await this.setConf('hour', m.n); return [m.n === null ? 'the city clock' : `${m.n}:00`]; },
  async boost(p, m) { if (!m.mins) { await this.setConf('boost', null); return ['ended']; } need([1.5, 2, 3].includes(m.pay) && whole(m.mins, 10, 1440), 'Choose the bonus and how long'); await this.setConf('boost', { pay: m.pay, until: Date.now() + m.mins * 60000 }); this.all({ t: 'announce', from: 'City Hall', text: `Bonus time: every job pays ${m.pay === 1.5 ? 'half as much again' : m.pay === 2 ? 'double' : 'three times as much'} for ${m.mins < 60 ? `${m.mins} minutes` : m.mins === 60 ? 'an hour' : `${Math.round(m.mins / 60)} hours`}.` }); return [`x${m.pay} for ${m.mins} minutes`]; },
  async care(p, m) { need(typeof m.k === 'string' && Object.hasOwn(CARE_CONF, m.k), 'No such setting'); const [a, b] = CARE_CONF[m.k]; need(whole(m.n, a, b), `Between ${a} and ${b}`); await this.setConf(m.k, m.n); this.dutyChanged(); return [`${m.k}: ${m.n}`]; },
  async homes(p, m) { need(typeof m.k === 'string' && Object.hasOwn(HOME_CONF, m.k), 'No such setting'); const [a, b] = HOME_CONF[m.k]; need(whole(m.n, a, b), `Between ${a} and ${b}`); await this.setConf(m.k, m.n); await this.openLots(); return [`${m.k}: ${m.n}`]; },
  async noLead(p, m) { need(p.role === 'admin', 'Only the city owner can do that'); need(isOrg(m.org) && this.orgs[m.org].lead, 'Nobody leads it'); const l = this.orgs[m.org].lead; await this.setLead(m.org, null, `${p.name} ended the lead of ${l.name}`, p.id); await this.tell(l.id, `You no longer lead ${DEPTS[m.org].full}`, 'The city owner ended your lead. You keep your rank.'); return [DEPTS[m.org].name, l.id]; },
};
const LIST = 'SELECT id, name, username_key, look, role, money, seen, created, muted_until, banned_until, jail FROM citizens WHERE NOT closed';
const row = (g, c) => { const q = g.players.get(c.id), role = roleOf(c); return { id: c.id, name: c.name, look: q?.look || c.look, role, money: q ? q.money : c.money, here: !!q, dept: q?.dept || null, org: q?.org?.id || null, place: q ? placeOf(g, q) : '', seen: +new Date(c.seen), jail: (q ? q.jail : c.jail) > 0, muted: !!c.muted_until && new Date(c.muted_until) > new Date(), banned: !!c.banned_until && new Date(c.banned_until) > new Date() }; };
const PAGE = 40, FILTERS = { here: 'In the city', all: 'Everyone', new: 'Newest', rich: 'Richest', staff: 'Staff', out: 'Removed or muted' };
const methods = {
  async admList(p, m) {
    const s = line(m.q, 40), n = /^#?\d{1,9}$/.test(s) ? Number(s.replace('#', '')) : 0, by = Object.hasOwn(FILTERS, m.by) ? m.by : 'here', skip = whole(m.skip, 0, 1e6) ? m.skip : 0; let rows;
    if (n) rows = await this.db.q(`${LIST} AND id = $1`, [n]); else if (s) rows = await this.db.q(`${LIST} AND name ILIKE '%' || $1 || '%' ORDER BY id LIMIT ${PAGE} OFFSET ${skip}`, [s.replace(/[\\%_]/g, '\\$&')]);
    else if (by === 'here') { const ids = [...this.players.keys()].sort((a, b) => a - b).slice(skip, skip + PAGE); rows = ids.length ? await this.db.q(`${LIST} AND id = ANY($1::int[]) ORDER BY id`, [ids]) : []; }
    else rows = await this.db.q(`${LIST} ${{ staff: "AND (role <> 'citizen' OR id = 1)", out: 'AND (banned_until > now() OR muted_until > now())' }[by] || ''} ORDER BY ${{ rich: 'money + savings DESC, id', new: 'id DESC' }[by] || 'id'} LIMIT ${PAGE} OFFSET ${skip}`);
    this.send(p, { t: 'admList', q: s, by, skip, more: rows.length === PAGE, list: rows.map((c) => row(this, c)).filter((c) => by !== 'staff' || s || c.role !== 'citizen') });
  },
  async admSee(p, id) {
    const [c] = await this.db.q('SELECT id, name, username_key, look, role, money, savings, loan, bill, seen, created, muted_until, banned_until, ban_reason, jail, labour, wanted, hp, food, drink FROM citizens WHERE id = $1 AND NOT closed', [id]); need(c, 'There is no citizen with that number'); const q = this.players.get(id);
    const [bag, cars, plot, member, service, licences, offences, hist, mail] = await Promise.all([this.db.q('SELECT item, qty FROM items WHERE citizen_id = $1 AND qty > 0 ORDER BY item', [id]), this.db.q('SELECT id, type, color, cond, impounded FROM cars WHERE citizen_id = $1 ORDER BY id', [id]), this.db.q('SELECT p.idx, p.name, p.locked, (SELECT count(*)::int FROM pieces x WHERE x.plot = p.idx) AS pieces FROM plots p WHERE p.citizen_id = $1', [id]), this.db.q('SELECT org, rank FROM members WHERE citizen_id = $1', [id]), this.db.q('SELECT dept, done FROM service WHERE citizen_id = $1 AND done > 0 ORDER BY done DESC', [id]), this.db.q('SELECT kind, state, points FROM licences WHERE citizen_id = $1', [id]), this.db.q('SELECT what, outcome, at FROM offences WHERE citizen_id = $1 ORDER BY id DESC LIMIT 10', [id]), this.db.q('SELECT l.action, l.note, l.at, a.name AS by_name FROM modlog l LEFT JOIN citizens a ON a.id = l.by_id WHERE l.about = $1 ORDER BY l.id DESC LIMIT 15', [id]), this.db.q("SELECT delta, balance, reason, at FROM ledger WHERE citizen_id = $1 ORDER BY id DESC LIMIT 12", [id])]);
    const at = (l) => l.map((x) => ({ ...x, at: +new Date(x.at) })), me = member[0] || null;
    this.send(p, { t: 'admSee', c: { ...row(this, c), created: +new Date(c.created), savings: c.savings, loan: q ? q.loan : c.loan, hp: Math.round(q ? q.hp : c.hp), food: Math.round(q ? q.food : c.food), drink: Math.round(q ? q.drink : c.drink), downed: !!q?.downed, jailLeft: Math.ceil(q ? q.jail || 0 : c.jail), wanted: (q ? q.wanted : c.wanted || []).map((w) => w.what), mutedUntil: c.muted_until ? +new Date(c.muted_until) : 0, ban: c.banned_until && new Date(c.banned_until) > new Date() ? { until: +new Date(c.banned_until), why: c.ban_reason } : null, bag: bag.filter((b) => isGood(b.item)), cars, dim: q?.dim || 0, homes: plot.map((x) => ({ ...x, address: plotInfo(x.idx).address })), org: me && { ...me, lead: this.orgs[me.org]?.lead?.id === id }, service, licences, offences: at(offences), history: at(hist), ledger: at(mail), mine: id === p.id, may: ROLES[p.role] > ROLES[roleOf(c)] || (id === p.id && p.role === 'admin') } });
  },
  async admHome(p) {
    const [[n], [s], reports] = await Promise.all([this.db.q("SELECT count(*)::int AS all, count(*) FILTER (WHERE created > now() - interval '1 day')::int AS fresh, count(*) FILTER (WHERE seen > now() - interval '7 days')::int AS week, coalesce(sum(money + savings), 0)::bigint AS money, coalesce(sum(loan), 0)::bigint AS loans FROM citizens WHERE NOT closed"), this.db.q('SELECT (SELECT count(*)::int FROM pieces) AS pieces, (SELECT count(*)::int FROM cars) AS cars, (SELECT count(*)::int FROM shops WHERE owner IS NOT NULL) AS shops'), this.db.q("SELECT count(*)::int AS n FROM reports WHERE status = 'open'")]);
    this.send(p, { t: 'admHome', at: Date.now(), up: Math.round(process.uptime()), mem: Math.round(process.memoryUsage().rss / 1048576), online: this.players.size, seen: this.seenOnline, duty: Object.fromEntries(Object.keys(DEPTS).map((d) => [d, this.onDuty(d).length])), calls: this.calls.size, carsOut: this.cars.size, busy: this.stepMs === undefined ? null : Math.round(this.stepMs * 10) / 10, all: n.all, fresh: n.fresh, week: n.week, money: Number(n.money), loans: Number(n.loans), ...s, treasury: this.treasury, plots: this.plotCount, blocks: this.rings * 2 + 1, reports: reports[0].n, mayor: this.mayor && { id: this.mayor.id, name: this.mayor.name }, orgs: this.orgList(), lots: [...this.lots.values()].map((a) => ({ address: a.address, bid: a.bid, start: a.start, ends: a.ends, seller: a.sellerName })), conf: { homes: Object.fromEntries(Object.keys(HOME_CONF).map((k) => [k, this.conf[k]])), care: Object.fromEntries(Object.keys(CARE_CONF).map((k) => [k, this.conf[k]])), prices: this.conf.prices, hour: this.conf.hour, boost: this.bonus() > 1 ? this.conf.boost : null } });
  },
};
const guard = (p, k) => { need(Object.hasOwn(TOOLS, k), 'No such tool'); need(ROLES[p.role] >= TOOLS[k], `That needs ${TOOLS[k] === 3 ? 'the city owner' : `the rank of ${ROLE_NAMES.senior.toLowerCase()}`}`); };
export default {
  methods,
  whenDown: ['admHome', 'admList', 'admSee', 'admDo', 'admCity', 'admLog'],
  start(g) { g.seenOnline = []; g.stepMs = 0; },
  tick(g, now) { if (g.tick % 600 === 1) { g.seenOnline.push([now, g.players.size]); if (g.seenOnline.length > 1440) g.seenOnline.shift(); } if (g.tick % 50 === 7 && g.conf.boost && g.conf.boost.until < now) { g.conf.boost = null; g.setConf('boost', null).catch((e) => g.log('bonus failed', e)); g.dutyChanged(); } },
  actions: {
    async admHome(p) { staff(p); await this.admHome(p); },
    async admList(p, m) { staff(p); await this.admList(p, m); },
    async admSee(p, m) { staff(p); need(Number.isInteger(m.id), 'Choose a citizen'); await this.admSee(p, m.id); },
    // the owner may use the tools on their own citizen, to try things out. Nobody else can.
    async admDo(p, m) {
      staff(p); guard(p, m.what); const self = m.id === p.id && p.role === 'admin' && !['kick', 'goto', 'bring'].includes(m.what), c = self ? { id: p.id, name: p.name, role: p.role } : await targetOf(this, p, m.id), note = await DO[m.what].call(this, p, c, m);
      await log(this, p, c.id, m.what, note || ''); if (this.players.get(p.id) !== p) return; this.toast(p, 'Done', 'good'); if (m.what !== 'goto') await this.admSee(p, c.id);
    },
    async admCity(p, m) { staff(p, 'senior'); need(typeof m.what === 'string' && Object.hasOwn(CITY, m.what), 'No such setting'); need(m.what !== 'treasury' || p.role === 'admin', 'Only the city owner can do that'); const [note, about = null] = await CITY[m.what].call(this, p, m); await log(this, p, about, `city: ${m.what}`, note); this.dutyChanged(); this.toast(p, 'Done', 'good'); await this.admHome(p); },
    // read only, for everyone on the staff. Nothing in the game changes or removes a line.
    async admLog(p, m) {
      staff(p); const who = Number.isInteger(m.who) ? m.who : 0, before = Number.isSafeInteger(m.before) ? m.before : 0; const l = await this.db.q('SELECT l.id, l.by_id, l.action, l.note, l.at, l.about, a.name AS by_name, b.name AS about_name FROM modlog l LEFT JOIN citizens a ON a.id = l.by_id LEFT JOIN citizens b ON b.id = l.about WHERE ($1 = 0 OR l.by_id = $1 OR l.about = $1) AND ($2 = 0 OR l.id < $2) ORDER BY l.id DESC LIMIT 50', [who, before]);
      this.send(p, { t: 'admLog', who, before, more: l.length === 50, list: l.map((x) => ({ ...x, id: Number(x.id), at: +new Date(x.at) })) });
    },
  },
};
