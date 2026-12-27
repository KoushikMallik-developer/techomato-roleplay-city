// The trunk of every vehicle. What lies in one belongs to the car in the records, not to the car in the street, so it stays through storing, recalling, repairs,
// towing and restarts. Every piece moves in one step of the database, and who may reach into which trunk is looked at again for every single piece.
import { CARS } from '../../shared/catalog.js';
import { GOODS, carryOf } from '../../shared/goods.js';
import { GAR, SETS, isGarage } from '../../shared/homes.js';
import { DEPTS } from '../../shared/jobs.js';
import { plateOf } from '../../shared/tablet.js';
import { ASK_TIME, LOG_DAYS, ORG_SPACE, REACH, SEARCH, SEARCH_RANK, SEARCH_TIME, TAKE_RANK, besideCar, rearOf, spaceOf } from '../../shared/trunk.js';
import { give, take } from './goods.js';
import { need, dist, whole } from './util.js';

const isGood = (k) => typeof k === 'string' && Object.hasOwn(GOODS, k), keyOf = (o) => (o.org ? `org ${o.org}` : `car ${o.car}`), nameOf = (v) => CARS[v.type]?.name || 'car';
const free = (p) => { need(!p.car, 'Get out first'); need(!p.downed && !p.cuffed && !p.escort && !(p.jail > 0), 'Not right now'); };
const jail = (q) => q?.wanted?.some((w) => w.jail);
const methods = {
  // behind a vehicle that stands still. A house, a room or a street apart does not count
  behind(p, v) { need(v && !p.dim && dist(p, rearOf(v)) < REACH && Math.abs(p.y - (v.y || 0)) < 2.5, 'Go to the back of the vehicle'); need(Math.abs(v.v) < 0.5 && !v.free, 'It has to stand still'); },
  // may this person reach into the trunk they opened, at this moment? Says what it is, or why not
  trunkNow(p) {
    const o = p.trunk; need(o, 'Open a trunk first'); free(p);
    if (o.org) { const v = this.cars.get(o.v); need(v?.dept === o.org, 'The vehicle is gone'); this.behind(p, v); need(p.dept === o.org && p.org?.id === o.org, 'Only for the team, on duty'); return { org: o.org, space: ORG_SPACE, puts: true, takes: this.rankIn(p, o.org) >= TAKE_RANK || this.isLead(p, o.org) }; }
    if (isGarage(p.in?.set)) { const own = this.players.get(p.in.owner), i = own ? own.garage.findIndex((c) => c.id === o.car) : -1, c = own?.garage[i], s = SETS[p.in.set]; need(c && !c.impounded && !this.outCar(c.id) && Math.floor(i / GAR.page) === (p.in.level || 0), 'That car does not stand here'); const b = s.bays[i % GAR.page]; need(besideCar({ type: c.type, x: s.x + b.x, z: s.z + b.z, h: b.h }, p) < REACH, 'Go to the car'); need(own === p || p.lent?.has(c.id), 'You have no key to it'); return { car: c.id, type: c.type, owner: own.id, space: spaceOf(c.type, this.conf.trunk), puts: true, takes: true }; }
    const v = this.outCar(o.car); need(v, 'The car is not here any more'); this.behind(p, v); const mine = v.owner === p.id || !!v.keys?.has(p.id); if (o.search) need(p.dept === 'police' && Date.now() < o.until, 'The search is over'); else need(mine, 'The trunk is locked');
    return { car: v.garage, type: v.type, owner: v.owner, space: spaceOf(v.type, this.conf.trunk), puts: !o.search, takes: !o.search };
  },
  async trunkShow(p, open = false) {
    const o = p.trunk, a = this.trunkNow(p), items = Object.fromEntries((await (a.org ? this.db.q('SELECT item, qty FROM orgtrunk WHERE org = $1 ORDER BY item', [a.org]) : this.db.q('SELECT item, qty FROM trunk WHERE car = $1 ORDER BY item', [a.car]))).filter((r) => isGood(r.item)).map((r) => [r.item, r.qty])), see = a.org ? a.takes : a.owner === p.id, there = a.org ? this.cars.get(o.v) : this.outCar(a.car), sum = Object.values(items).reduce((s, n) => s + n, 0);
    if (there) this.bootLook(there, sum ? 1 + Math.floor((2.99 * sum) / Math.max(1, a.space)) : 0); // everyone sees how full it is, nobody what it is
    const log = see ? (await this.db.q(`SELECT l.item, l.n, l.at, c.name, l.citizen_id AS id FROM trunklog l JOIN citizens c ON c.id = l.citizen_id WHERE ${a.org ? 'l.org' : 'l.car'} = $1 ORDER BY l.id DESC LIMIT 12`, [a.org || a.car])).filter((r) => isGood(r.item)).map((r) => ({ ...r, at: +new Date(r.at) })) : null;
    if (p.trunk !== o) return;
    this.send(p, { t: 'trunk', key: keyOf(a), org: a.org || null, name: a.org ? `Store of ${DEPTS[a.org].full}` : `${CARS[a.type]?.name || 'Car'}, ${plateOf(a.car)}`, items, space: a.space, puts: a.puts, takes: a.takes, search: o.search || null, log, ...(open && { open }) });
  },
  trunkShut(p, text = null) { if (!p.trunk) return; p.trunk = null; this.send(p, { t: 'trunk', shut: true }); if (text) this.toast(p, text); },
  // everybody who looks into the same trunk sees the same things
  async trunkTell(key) { for (const q of [...this.players.values()]) if (q.trunk && keyOf(q.trunk) === key) await this.trunkShow(q).catch((e) => this.trunkShut(q, e.constructor.name === 'Refused' ? e.message : null)); },
  async search(p, v, why) {
    const plate = plateOf(v.garage), name = nameOf(v); await this.lookedUp(p, v.owner, `Trunk ${plate}: ${SEARCH[why]}`); need(this.players.get(p.id) === p && this.cars.get(v.id) === v, 'The car is not here any more'); p.trunk = { car: v.garage, search: why, until: Date.now() + SEARCH_TIME }; await this.trunkShow(p, true);
    await this.tell(v.owner, `The police looked into the trunk of your ${name}`, `Officer ${p.name} (#${p.id}) opened ${plate}. Reason: ${SEARCH[why]}.`);
  },
};
export default {
  methods,
  leave(g, p) { p.trunk = null; },
  // whoever walks away, or whose car is called home, closes it
  tick(g) { if (g.tick % 5 === 2) for (const p of g.players.values()) if (p.trunk) { try { g.trunkNow(p); } catch (e) { if (e.constructor.name !== 'Refused') throw e; g.trunkShut(p); } } },
  async newDay(g) { await g.db.q("DELETE FROM trunklog WHERE at < now() - $1 * interval '1 day'", [LOG_DAYS]); },
  actions: {
    // v: a vehicle in the street, or car: one's own car (or a friend's) in the garage
    async trunk(p, m) {
      free(p); p.trunk = null; if (m.car !== undefined) { need(whole(m.car, 1, 2147483647), 'Choose a car'); need(isGarage(p.in?.set), 'Go to your garage first'); p.trunk = { car: m.car }; } else { const v = whole(m.v, 1, 2 ** 31) ? this.cars.get(m.v) : null; need(v, 'Go to the back of the vehicle'); if (v.garage) p.trunk = { car: v.garage }; else { need(v.dept && v.dept === p.org?.id, 'This trunk is for the team of that service'); p.trunk = { org: v.dept, v: v.id }; } }
      try { this.trunkNow(p); await this.trunkShow(p); } catch (e) { p.trunk = null; this.send(p, { t: 'trunk', shut: true }); throw e; }
    },
    trunkEnd(p) { p.trunk = null; },
    // to: 'in' from the bag into the trunk, 'out' from the trunk into the bag
    async trunkMove(p, m) {
      const a = this.trunkNow(p); need(m.key === keyOf(a), 'Open that trunk first'); need(isGood(m.item) && whole(m.n, 1, 500) && (m.to === 'in' || m.to === 'out'), 'Choose a thing'); const into = m.to === 'in'; need(a.puts, 'The police only look'); need(into || a.takes, 'Trainees put things in. Taking them out needs the next rank.');
      const [T, K, id] = a.org ? ['orgtrunk', 'org', a.org] : ['trunk', 'car', a.car]; await this.db.tx(async (t) => {
        // the citizen first and then the car, like a trade does
        await t.q('SELECT id FROM citizens WHERE id = $1 FOR UPDATE', [p.id]); if (a.org) { await t.q('SELECT pg_advisory_xact_lock(hashtext($1))', [`trunk ${a.org}`]); } else { const [c] = await t.q('SELECT citizen_id AS owner, impounded FROM cars WHERE id = $1 FOR UPDATE', [a.car]); need(c && c.owner === a.owner && !c.impounded, 'The car is not here any more'); }
        this.trunkNow(p);
        if (into) { const [s] = await t.q(`SELECT coalesce(sum(qty), 0)::int AS n FROM ${T} WHERE ${K} = $1`, [id]); need(s.n + m.n <= a.space, s.n >= a.space ? 'The trunk is full' : `Only ${a.space - s.n} more fit in`); await take(t, p.id, m.item, m.n); await t.q(`INSERT INTO ${T} (${K}, item, qty) VALUES ($1, $2, $3) ON CONFLICT (${K}, item) DO UPDATE SET qty = ${T}.qty + $3`, [id, m.item, m.n]); }
        else {
          const [b] = await t.q('SELECT coalesce(sum(qty), 0)::int AS n FROM items WHERE citizen_id = $1', [p.id]), max = carryOf(p.wear); need(b.n + m.n <= max, b.n >= max ? 'You cannot carry more' : `You can carry only ${max - b.n} more`); const [r] = await t.q(`SELECT qty FROM ${T} WHERE ${K} = $1 AND item = $2 FOR UPDATE`, [id, m.item]); need(r && r.qty >= m.n, 'Someone was faster');
          if (r.qty === m.n) await t.q(`DELETE FROM ${T} WHERE ${K} = $1 AND item = $2`, [id, m.item]); else await t.q(`UPDATE ${T} SET qty = qty - $3 WHERE ${K} = $1 AND item = $2`, [id, m.item, m.n]); await give(t, p.id, m.item, m.n);
        }
        await t.q('INSERT INTO trunklog (car, org, citizen_id, item, n) VALUES ($1, $2, $3, $4, $5)', [a.car ?? null, a.org ?? null, p.id, m.item, into ? m.n : -m.n]);
      });
      await this.reloadBag(p); await this.trunkTell(keyOf(a));
    },
    // the police: only with a reason the city can check itself, or because somebody with a key says yes
    async trunkSearch(p, m) {
      free(p); need(p.dept === 'police', 'Only the police can do that'); const v = whole(m.v, 1, 2 ** 31) ? this.cars.get(m.v) : null; need(v?.garage, 'This is not the car of a citizen'); this.behind(p, v); need(v.owner !== p.id, 'That is your own car'); const who = [this.players.get(v.owner), ...v.seats.map((id) => id && this.players.get(id)), this.players.get(v.last)];
      if (who.some(jail)) return this.search(p, v, 'wanted'); if (m.order) { need(this.rankIn(p, 'police') >= SEARCH_RANK, 'That needs a higher rank'); return this.search(p, v, 'order'); }
      const near = [...this.players.values()].filter((q) => q !== p && !q.dim && dist(q, p) < 15 && (q.id === v.owner || v.keys?.has(q.id)) && !q.downed); need(near.length, this.rankIn(p, 'police') >= SEARCH_RANK ? 'Nobody with a key is near. You can give the order yourself.' : 'Nobody with a key is near, and nobody who used it is wanted. A senior officer can give the order.'); need(!(v.plea?.until > Date.now()), 'You have asked. Give them a moment.');
      v.plea = { by: p.id, until: Date.now() + ASK_TIME }; for (const q of near) this.send(q, { t: 'plea', v: v.id, by: p.id, name: p.name, car: nameOf(v), ms: ASK_TIME }); this.toast(p, `You ask to look into the trunk`, 'call'); return undefined;
    },
    async trunkLet(p, m) { const v = whole(m.v, 1, 2 ** 31) ? this.cars.get(m.v) : null, a = v?.plea, q = a && this.players.get(a.by); need(a && a.until > Date.now() && q, 'Nobody is asking to look into this trunk any more'); need(v.owner === p.id || v.keys?.has(p.id), 'That is not your car'); v.plea = null; if (m.ok !== true) { this.toast(q, `${p.name} does not want you to look into the trunk`, 'bad'); return; } free(q); need(q.dept === 'police', 'They are not on duty any more'); this.behind(q, v); await this.search(q, v, 'yes'); },
  },
};
