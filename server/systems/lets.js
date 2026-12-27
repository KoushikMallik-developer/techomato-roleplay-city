// Flats and renting: the lift, the hallway and the doors of the tower, flats sold by the city, and homes that owners let to other citizens through the agency.
import { PLACES, FLAT_FLOORS } from '../../shared/city.js';
import { SETS, LET, FLAT0, WINGS, PER_WING, TOWER, isFlat, flatOf, flatIdx, flatPrice, hallDim, flatDim, wingsFor, homeInfo, homeGate, noticeEnd, dayMs } from '../../shared/homes.js';
import { GOODS } from '../../shared/goods.js';
import { priceOf } from '../../shared/catalog.js';
import * as bank from '../bank.js';
import { give } from './goods.js';
import { need, dist, far, whole, line } from './util.js';

const F = PLACES.flats, A = PLACES.agency, BIG = 5000; // rents from here on are written into the staff's log
const ms = (t) => (t ? +new Date(t) : null);
const keep = (r) => ({ id: Number(r.id), plot: r.plot, owner: r.owner, ownerName: r.owner_name, tenant: r.tenant, tenantName: r.tenant_name, rent: r.rent, days: r.days, paidTo: ms(r.paid_to), late: ms(r.late), ends: ms(r.ends), why: r.why, nextRent: r.next_rent, nextAt: ms(r.next_at), offer: r.offer === null ? null : Number(r.offer) });
const SQL = 'SELECT l.*, a.name AS owner_name, b.name AS tenant_name FROM leases l JOIN citizens a ON a.id = l.owner JOIN citizens b ON b.id = l.tenant';
const LIST = 'SELECT t.*, p.citizen_id AS owner, p.name, c.name AS owner_name, (SELECT count(*)::int FROM pieces x WHERE x.plot = t.plot) AS pieces FROM tolet t JOIN plots p ON p.idx = t.plot JOIN citizens c ON c.id = p.citizen_id';
const listing = (r) => ({ plot: r.plot, rent: r.rent, days: r.days, note: r.note, owner: r.owner, ownerName: r.owner_name, name: r.name, pieces: r.pieces, at: ms(r.at) });
const date = (t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const n2 = (n) => n.toLocaleString('en-IN');
const atAgency = (p) => !p.in && (dist(p, A.desk) < 7 || dist(p, A.board) < 7 || dist(p, A.door) < 5);
// a citizen's homes and leading bids, counted in the database while their row is locked
export async function room(t, g, id, but = -1) {
  await t.q('SELECT id FROM citizens WHERE id = $1 FOR UPDATE', [id]); // a home somebody rents and bids for is one home
  const [n] = await t.q("SELECT count(*) AS n FROM (SELECT idx AS plot FROM plots WHERE citizen_id = $1 UNION SELECT plot FROM leases WHERE tenant = $1 AND state = 'open' UNION SELECT plot FROM auctions WHERE bidder = $1 AND state = 'open') h WHERE plot <> $2", [id, but]); return Number(n.n) < g.conf.homes;
}
const methods = {
  leaseOn(plot) { return this.leases.get(plot) || null; },
  async loadLease(id) { const [r] = await this.db.q(`${SQL} WHERE l.id = $1`, [id]); return r; },
  // who a home belongs to day by day: its tenant, or its owner
  livesIn(d) { return this.leaseOn(d.idx)?.tenant ?? d.owner; },
  /* ---------- the tower ---------- */
  wings() { return wingsFor(this.owned); },
  intoHall(p, wing, floor, door = -1) {
    const L = String.fromCharCode(65 + wing), o = SETS.hall.spots; this.intoRoom(p, { dim: hallDim(wing, floor), set: 'hall', name: `${TOWER}, ${L} ${floor}`, owner: null, back: F.lift, wing, floor }); if (door >= 0) { const q = o.doors[door]; this.put(p, SETS.hall.x + q.x, SETS.hall.z + q.z + 0.4, 0); }
  },
  async intoFlat(p, idx) { const d = await this.plotData(idx), f = flatOf(idx); this.intoRoom(p, { dim: flatDim(idx), set: 'flat', name: d.name || `Flat ${f.no}`, owner: this.livesIn(d), back: F.lift, home: idx, wing: f.wing, floor: f.floor, door: f.door }); this.sendPlot(p, d); },
  // whoever has no business in a flat any more stands in the hallway
  clearFlat(d, text) { if (!isFlat(d.idx)) return; for (const q of this.inside(flatDim(d.idx))) if (!this.mayEnter(q, d)) { const f = flatOf(d.idx); this.intoHall(q, f.wing, f.floor, f.door); this.toast(q, text); } },
  /* ---------- leases ---------- */
  async letsChanged(plot, ...people) { const d = await this.plotData(plot); if (d) { if (isFlat(plot)) this.clearFlat(d, 'The home has changed hands'); else this.clearHouse(d, 'The home has changed hands'); this.tellPlot(d); } for (const id of new Set(people)) { const q = id && this.players.get(id); if (!q) continue; await this.ownHomes(q); this.me(q); this.all({ t: 'who', who: this.card(q) }); this.setDark(q); await this.sendHomes(q); await this.hook('homeChanged', q); } },
  // the keys of whoever lived there before are worth nothing now
  async dropKeys(plot) { await this.db.q('DELETE FROM homekeys WHERE plot = $1', [plot]); const d = await this.plotData(plot); if (!d) return; for (const m of d.mates || []) { const q = this.players.get(m.id); if (q?.keys.delete(plot)) this.me(q); } d.mates = []; for (const id of d.guests || []) for (const [by, i] of this.players.get(id)?.invites || []) if (i.plot === plot) this.players.get(id).invites.delete(by); d.guests = undefined; },
  async endLease(l, why, texts = {}) {
    const back = await this.db.tx(async (t) => {
      const [x] = await t.q("UPDATE leases SET state = 'ended', why = $2, ended = now() WHERE id = $1 AND state = 'open' RETURNING id", [l.id, why]); if (!x) return null;
      // the tenant's own furniture goes with the tenant: into their bag, or as money where no shop deals in it
      const gone = await t.q('DELETE FROM pieces WHERE plot = $1 AND who IS NOT NULL RETURNING t, paid', [l.plot]); let money = 0; const things = {}; for (const q of gone) { const k = `piece_${q.t}`; if (GOODS[k]) things[k] = (things[k] || 0) + 1; else money += Math.floor(q.paid * 0.7); }
      for (const [k, n] of Object.entries(things)) await give(t, l.tenant, k, n); let left = null; if (money) { left = await bank.change(t, l.tenant, money, 'Furniture sold when moving out'); await bank.treasury(t, -money, 'build'); } return { n: gone.length, left };
    });
    if (!back) return; this.leases.delete(l.plot); const q = this.players.get(l.tenant); if (q) { if (back.left !== null) q.money = back.left; await this.reloadBag(q); } this.plots.delete(l.plot); await this.dropKeys(l.plot);
    const at = homeInfo(l.plot).address, mine = back.n ? ' Your own furniture is in your inventory, or paid out.' : ''; if (texts.tenant !== null) await this.tell(l.tenant, 'Your lease has ended', `${texts.tenant || `You moved out of ${at}.`}${mine}`); if (texts.owner !== null) await this.tell(l.owner, 'Your home is free again', texts.owner || `${l.tenantName} moved out of ${at}. You can let it again at the agency.`);
    const spot = homeInfo(l.plot); if (q && !isFlat(l.plot) && !q.in && Math.hypot(q.x - spot.x, q.z - spot.z) < 22) { const s = homeGate(l.plot); this.place(q, s.x, s.z); } const d = await this.plotData(l.plot); if (d) for (const w of this.players.values()) if (!isFlat(l.plot) && far(w, spot) < 260) this.sendPlot(w, d); await this.letsChanged(l.plot, l.tenant, l.owner);
  },
  // moves the rent for every stretch that has begun. Each stretch can be paid once only: the row says up to when it is paid
  async rentDue(l, now = Date.now()) {
    for (let k = 0; k < 60; k++) {
      if (l.ends && l.ends <= now) { await this.endLease(l, l.why || 'ended', l.why === 'late' ? { tenant: `The rent for ${homeInfo(l.plot).address} was not paid, so the lease has ended.` } : {}); return; } if (l.paidTo > now) return;
      const rise = l.nextRent && l.nextAt <= l.paidTo, rent = rise ? l.nextRent : l.rent, sum = rent * l.days, to = l.paidTo + l.days * dayMs, at = homeInfo(l.plot).address;
      const r = await this.db.tx(async (t) => {
        const [x] = await t.q("SELECT id FROM leases WHERE id = $1 AND state = 'open' AND paid_to = $2 FOR UPDATE", [l.id, new Date(l.paidTo)]); if (!x) return { stale: true }; const rows = await t.q('SELECT id, money + savings AS has, closed FROM citizens WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE', [[l.owner, l.tenant]]), a = rows.find((q) => q.id === l.tenant), o = rows.find((q) => q.id === l.owner);
        if (Number(a.has) < sum) return { poor: true }; const mine = await bank.change(t, l.tenant, -sum, `Rent for ${at}`); let theirs = null; if (o.closed) await bank.treasury(t, sum, 'fees'); else theirs = await bank.change(t, l.owner, sum, `Rent from ${l.tenantName} for ${at}`);
        await t.q(`UPDATE leases SET paid_to = $2, rent = $3, late = NULL${rise ? ', next_rent = NULL, next_at = NULL' : ''}${l.why === 'late' ? ', ends = NULL, why = NULL' : ''} WHERE id = $1`, [l.id, new Date(to), rent]); if (sum >= BIG) await t.q("INSERT INTO modlog (by_id, about, action, note) VALUES ($1, $2, 'rent', $3)", [l.tenant, l.owner, `${sum} for ${at}`]); return { mine, theirs };
      });
      if (r.stale) { const x = await this.loadLease(l.id); if (x?.state === 'open') Object.assign(l, keep(x)); else this.leases.delete(l.plot); return; }
      const q = this.players.get(l.tenant), o = this.players.get(l.owner);
      if (r.poor) {
        l.tryAt = now + 600000; if (!l.late) { l.late = now; await this.db.q('UPDATE leases SET late = $2 WHERE id = $1', [l.id, new Date(now)]); await this.tell(l.tenant, 'Your rent is due', `${n2(sum)} for ${at} could not be paid. Have it ready, in cash or on your bank account, by ${date(now + this.conf.letGrace * dayMs)}, and it is paid by itself.`); await this.tell(l.owner, 'A rent is late', `${l.tenantName} could not pay ${n2(sum)} for ${at}. They have ${this.conf.letGrace} days.`); }
        else if (!l.ends && now - l.late >= this.conf.letGrace * dayMs) { l.ends = now + this.conf.letNotice * dayMs; l.why = 'late'; await this.db.q("UPDATE leases SET ends = $2, why = 'late' WHERE id = $1", [l.id, new Date(l.ends)]); await this.tell(l.tenant, 'Your lease is ending', `The rent for ${at} is still open. The lease ends on ${date(l.ends)}. If you pay before then, it goes on.`); await this.tell(l.owner, 'A lease is ending', `${l.tenantName} has not paid for ${at}. The lease ends on ${date(l.ends)}.`); }
        for (const w of [q, o]) if (w) await this.sendHomes(w); return;
      }
      if (l.why === 'late') { l.ends = null; l.why = null; } Object.assign(l, { paidTo: to, rent, late: null }); if (rise) Object.assign(l, { nextRent: null, nextAt: null });
      if (q) { q.money = r.mine; this.me(q); this.toast(q, `Rent paid: ${n2(sum)} for ${at}`); await this.sendHomes(q); } if (o && r.theirs !== null) { o.money = r.theirs; this.me(o); this.toast(o, `${l.tenantName} paid ${n2(sum)} rent for ${at}`, 'good'); await this.sendHomes(o); }
    }
  },
  // someone closed their account: they move out, and their tenants get notice
  async lettingClosed(id) { for (const l of [...this.leases.values()]) { if (l.tenant === id) await this.endLease(l, 'closed', { tenant: null }); else if (l.owner === id && !l.ends) { l.ends = noticeEnd(l, 'owner', Date.now(), this.conf.letNotice); l.why = 'owner'; await this.db.q("UPDATE leases SET ends = $2, why = 'owner' WHERE id = $1", [l.id, new Date(l.ends)]); await this.tell(l.tenant, 'Your lease is ending', `The owner of ${homeInfo(l.plot).address} left the city for good. You can stay until ${date(l.ends)}.`); } } for (const x of [...this.tolet.values()]) if (x.owner === id) await this.offLet(x.plot); await this.db.q('DELETE FROM letasks WHERE citizen_id = $1', [id]); },
  async offLet(plot) { if (!this.tolet.delete(plot)) return; await this.db.q('DELETE FROM tolet WHERE plot = $1', [plot]); await this.db.q('DELETE FROM letasks WHERE plot = $1', [plot]); const d = await this.plotData(plot); if (d) this.tellPlot(d); },
  // a home was sold: its tenant stays, and pays the new owner
  async letSold(plot, to) { await this.offLet(plot); const l = this.leaseOn(plot); if (!l) return; if (l.tenant === to) { await this.db.q('UPDATE pieces SET who = NULL WHERE plot = $1', [plot]); await this.db.q("UPDATE leases SET state = 'ended', why = 'bought', ended = now() WHERE id = $1", [l.id]); this.leases.delete(plot); return; } await this.db.q('UPDATE leases SET owner = $2, offer = NULL WHERE id = $1', [l.id, to]); Object.assign(l, keep(await this.loadLease(l.id))); await this.tell(l.tenant, 'Your home has a new owner', `${homeInfo(plot).address} belongs to ${l.ownerName} now. Your lease goes on as it is.`); },
  leaseView(l) { const { tryAt, busy, ...o } = l; return { ...o, address: homeInfo(l.plot).address }; },
  // a small drawing of a home from above, for the agency's screen
  async planOf(plot) { const d = await this.plotData(plot); return d ? d.pieces.filter((q) => q.l === 0).slice(0, 320).map((q) => [q.t, q.x, q.z, q.r, q.c]) : []; },
  async sendAgency(p, m = {}) {
    const kind = m.kind === 'flats' ? 'flats' : 'let', page = whole(m.page, 0, 999) ? m.page : 0; let list; if (kind === 'flats') { list = []; for (let k = 0; k < this.wings() * PER_WING; k++) if (!this.owned.has(FLAT0 + k)) list.push(FLAT0 + k); } else list = [...this.tolet.values()].sort((a, b) => a.rent - b.rent);
    const pages = Math.max(1, Math.ceil(list.length / LET.page)), at = Math.min(page, pages - 1), part = list.slice(at * LET.page, (at + 1) * LET.page); let out;
    if (kind === 'flats') out = part.map((idx) => ({ plot: idx, ...flatOf(idx), price: flatPrice(idx, this.conf.flatPrice) })); else { const asked = new Set((await this.db.q('SELECT plot FROM letasks WHERE citizen_id = $1', [p.id])).map((r) => r.plot)); out = await Promise.all(part.map(async (x) => ({ ...x, flat: isFlat(x.plot), address: homeInfo(x.plot).address, asked: asked.has(x.plot), plan: await this.planOf(x.plot) }))); }
    this.send(p, { t: 'agency', kind, page: at, pages, total: list.length, used: this.homesOf(p), max: this.conf.homes, list: out });
  },
  myLease(p, id, as) { const l = [...this.leases.values()].find((x) => x.id === id); need(l && l[as] === p.id, 'That is not your lease'); return l; },
};
export default {
  methods,
  async start(g) { g.leases = new Map((await g.db.q(`${SQL} WHERE l.state = 'open'`)).map((r) => [r.plot, keep(r)])); g.tolet = new Map((await g.db.q(LIST)).map((r) => [r.plot, listing(r)])); },
  tick(g, now) { if (g.tick % 50) return; for (const l of g.leases.values()) if (!l.busy && (l.paidTo <= now || (l.ends && l.ends <= now)) && !(l.tryAt > now)) { l.busy = true; g.renting = g.rentDue(l, now).catch((e) => { l.tryAt = Date.now() + 60000; g.log('rent failed', e); }).finally(() => { l.busy = false; }); } },
  async stop(g) { await g.renting; },
  me(g, p, m) { m.wings = g.wings(); m.calls = [...p.invites.values()].filter((i) => isFlat(i.plot)).map((i) => ({ plot: i.plot, name: i.name })); },
  async mayLetGo(g, p, d) { await g.offLet(d.idx); },
  leave(g, p) { if (p.in?.set !== 'flat') return; const d = g.plots.get(p.in.home); if (d && typeof d.then !== 'function' && g.livesIn(d) === p.id) { d.guests?.clear(); g.clearFlat({ ...d, locked: true }, `${p.name} left the city`); } },
  actions: {
    // floor 0 is the lobby
    lift(p, m) {
      const hall = p.in?.set === 'hall', s = SETS.hall; need(hall ? Math.hypot(p.x - s.x - s.spots.lift.x, p.z - s.z - s.spots.lift.z) < 3 : !p.in && dist(p, F.lift) < 5, 'Go to the lift');
      if (m.floor === 0) { need(hall, 'You are in the lobby'); this.leaveRoom(p); return; } need(whole(m.wing, 0, this.wings() - 1) && whole(m.floor, 1, FLAT_FLOORS), 'The lift does not go there'); if (!hall) this.calm(p); this.intoHall(p, m.wing, m.floor);
    },
    async flatIn(p, m) {
      need(p.in?.set === 'hall' && (m.door === 0 || m.door === 1), 'Go to the door'); const s = SETS.hall, o = s.spots.doors[m.door], idx = flatIdx(p.in.wing, p.in.floor, m.door); need(Math.hypot(p.x - s.x - o.x, p.z - s.z - o.z) < 2.1, 'Go to the door'); const d = await this.plotData(idx);
      if (this.mayEnter(p, d)) { need(this.inside(flatDim(idx)).length < 12, 'It is full in there'); await this.intoFlat(p, idx); return; }
      // the bell
      need(!(p.rang > Date.now()), 'Wait a moment before you ring again'); p.rang = Date.now() + 8000; const home = this.livesIn(d), who = [...new Set([...this.inside(flatDim(idx)), this.players.get(home)].filter(Boolean))].filter((q) => this.hears(q, p)); for (const q of who) this.toast(q, `${p.name} (#${p.id}) rings at Flat ${flatOf(idx).no}`, 'call'); this.toast(p, who.length ? 'You rang the bell' : 'You rang the bell, but nobody is in');
    },
    agency(p, m) { need(atAgency(p), 'Go to the estate agency'); return this.sendAgency(p, m); },
    async flatBuy(p, m) {
      const idx = m.plot; need(isFlat(idx) && idx < FLAT0 + this.wings() * PER_WING && idx < FLAT0 + WINGS * PER_WING, 'That flat is not for sale'); need(atAgency(p) || p.in?.home === idx, 'Go to the estate agency'); need(!this.owned.has(idx), 'Someone was faster. That flat is sold.'); need(!(p.jail > 0), 'You are in custody'); const cost = flatPrice(idx, this.conf.flatPrice), at = homeInfo(idx).address;
      p.money = await this.db.tx(async (t) => { need(await room(t, this, p.id), `A citizen can have ${this.conf.homes} homes, rented ones and leading bids counted`); const [x] = await t.q('INSERT INTO plots (idx, citizen_id, locked) VALUES ($1, $2, true) ON CONFLICT (idx) DO UPDATE SET citizen_id = $2, name = NULL, locked = true WHERE plots.citizen_id IS NULL RETURNING idx', [idx, p.id]); need(x, 'Someone was faster. That flat is sold.'); const c = await bank.change(t, p.id, -cost, at); await bank.treasury(t, cost, 'plots'); return c; });
      await this.handed(idx, p.id); this.clearFlat(await this.plotData(idx), 'This flat has just been sold'); this.toast(p, `${at} is yours. Press B in there to furnish it.`, 'good'); await this.sendHomes(p); if (atAgency(p)) await this.sendAgency(p, { kind: 'flats', page: m.page });
    },
    // a look at a home before you decide
    async visit(p, m) {
      need(atAgency(p), 'Go to the estate agency'); this.calm(p); need(Number.isInteger(m.plot), 'No such home'); const free = isFlat(m.plot) && !this.owned.has(m.plot) && m.plot < FLAT0 + this.wings() * PER_WING; need(free || this.tolet.has(m.plot), 'That home is taken now'); if (p.dept) this.goOff(p);
      if (isFlat(m.plot)) await this.intoFlat(p, m.plot); else { const q = homeGate(m.plot); this.place(p, q.x, q.z); this.toast(p, `This is ${homeInfo(m.plot).address}. The doors are open for visitors.`); }
    },
    async letAsk(p, m) {
      const x = this.tolet.get(m.plot); need(x, 'That home is not to let any more'); const spot = homeInfo(x.plot); need(atAgency(p) || p.in?.home === x.plot || (!isFlat(x.plot) && far(p, spot) < 40), 'Go to the estate agency, or to the home'); need(x.owner !== p.id, 'This is your own home');
      if (m.on === false) await this.db.q('DELETE FROM letasks WHERE plot = $1 AND citizen_id = $2', [x.plot, p.id]); else {
        need(this.homesOf(p) < this.conf.homes, `A citizen can have ${this.conf.homes} homes, rented ones and leading bids counted`); need(p.funds >= x.rent * x.days, `You need ${n2(x.rent * x.days)} for the first ${x.days === 1 ? 'day' : `${x.days} days`}`); const o = await this.citizen(x.owner); need(o.away || this.hears(o, p), 'The owner cannot be reached'); const [n] = await this.db.q('SELECT count(*)::int AS n FROM letasks WHERE plot = $1', [x.plot]); need(n.n < LET.asks, 'Many people have asked already'); const note = this.mask(line(m.note, LET.note));
        const [r] = await this.db.q('INSERT INTO letasks (plot, citizen_id, note) VALUES ($1, $2, $3) ON CONFLICT (plot, citizen_id) DO UPDATE SET note = $3 RETURNING (xmax = 0) AS fresh', [x.plot, p.id, note]); if (r.fresh) await this.tell(x.owner, 'Someone wants to rent your home', `${p.name} (#${p.id}) asks for ${spot.address}. Choose under Homes.`); const q = this.players.get(x.owner); if (q) await this.sendHomes(q); this.toast(p, `The owner has your question. If they say yes, the first ${n2(x.rent * x.days)} are paid and you can move in.`, 'good');
      } if (atAgency(p)) await this.sendAgency(p, { kind: 'let', page: m.page });
    },
    /* for owners */
    async letOpen(p, m) {
      const d = await this.plotData(m.plot); need(d && p.plots.has(m.plot), 'That is not your home'); need(!this.leaseOn(m.plot), 'Someone rents it already'); need(!this.lotOn(m.plot), 'It is up for auction'); need(m.plot !== p.plot, p.plots.size + p.lets.size > 1 ? 'This is your main home. Make another one your main home first.' : 'This is where you live. You can let a home when you have another one.'); need(isFlat(m.plot) || d.pieces.length >= LET.least, 'Build a home there first'); need(LET.days.includes(m.days), 'Choose 1, 3 or 7 days'); need(whole(m.rent, LET.min, this.conf.rentMax), `The rent for a day can be ${LET.min} to ${this.conf.rentMax}`);
      const note = this.mask(line(m.note, LET.note)); await this.db.tx(async (t) => { await t.q('INSERT INTO tolet (plot, rent, days, note) VALUES ($1, $2, $3, $4) ON CONFLICT (plot) DO UPDATE SET rent = $2, days = $3, note = $4', [m.plot, m.rent, m.days, note]); await t.q('DELETE FROM letasks WHERE plot = $1', [m.plot]); }); const [r] = await this.db.q(`${LIST} WHERE t.plot = $1`, [m.plot]); this.tolet.set(m.plot, listing(r)); this.tellPlot(d); await this.sendHomes(p); this.toast(p, 'Your home is on the agency\u2019s screen now. Until someone moves in, visitors can look at it.', 'good');
    },
    async letClose(p, m) { need(this.tolet.get(m.plot)?.owner === p.id, 'That is not on the screen'); await this.offLet(m.plot); await this.sendHomes(p); this.toast(p, 'Your home is off the agency\u2019s screen', 'good'); },
    async letPick(p, m) {
      const x = this.tolet.get(m.plot); need(x && x.owner === p.id, 'That home is not to let any more'); const q = await this.citizen(m.id); need(q.id !== p.id, 'That is you'); const sum = x.rent * x.days, at = homeInfo(x.plot).address;
      const r = await this.db.tx(async (t) => {
        const [a] = await t.q('DELETE FROM letasks WHERE plot = $1 AND citizen_id = $2 RETURNING plot', [x.plot, q.id]); need(a, 'They do not ask for it any more'); for (const id of [p.id, q.id].sort((u, v) => u - v)) await t.q('SELECT id FROM citizens WHERE id = $1 FOR UPDATE', [id]); need(await room(t, this, q.id), `${q.name} has as many homes as a citizen can have`); const [c] = await t.q('SELECT money + savings AS has FROM citizens WHERE id = $1', [q.id]); need(Number(c.has) >= sum, `${q.name} does not have ${n2(sum)} right now`);
        const theirs = await bank.change(t, q.id, -sum, `Rent for ${at}`), mine = await bank.change(t, p.id, sum, `Rent from ${q.name} for ${at}`); const [l] = await t.q("INSERT INTO leases (plot, owner, tenant, rent, days, paid_to) VALUES ($1, $2, $3, $4, $5, now() + $6 * interval '1 day') RETURNING id", [x.plot, p.id, q.id, x.rent, x.days, x.days]); await t.q('DELETE FROM tolet WHERE plot = $1', [x.plot]); await t.q('DELETE FROM letasks WHERE plot = $1', [x.plot]); await t.q('UPDATE plots SET locked = true WHERE idx = $1', [x.plot]); await t.q('UPDATE citizens SET home = $2 WHERE id = $1 AND home IS NULL', [q.id, x.plot]); if (sum >= BIG) await t.q("INSERT INTO modlog (by_id, about, action, note) VALUES ($1, $2, 'rent', $3)", [q.id, p.id, `${sum} for ${at}`]); return { theirs, mine, id: l.id };
      });
      p.money = r.mine; const on = this.players.get(q.id); if (on) on.money = r.theirs; this.tolet.delete(x.plot); this.leases.set(x.plot, keep(await this.loadLease(r.id))); const d = await this.plotData(x.plot); if (d) d.locked = true; await this.dropKeys(x.plot); await this.tell(q.id, 'You have a home to rent', `${p.name} said yes. ${at} is yours to live in, and the first ${n2(sum)} are paid. The rent is paid by itself every ${x.days === 1 ? 'day' : `${x.days} days`}.`); this.toast(p, `${q.name} lives at ${at} now`, 'good'); await this.letsChanged(x.plot, q.id, p.id);
    },
    async letNo(p, m) { const x = this.tolet.get(m.plot); need(x && x.owner === p.id, 'That home is not to let any more'); const [r] = await this.db.q('DELETE FROM letasks WHERE plot = $1 AND citizen_id = $2 RETURNING citizen_id', [m.plot, Number.isInteger(m.id) ? m.id : 0]); if (r) await this.tell(r.citizen_id, 'The owner said no', `${homeInfo(m.plot).address} goes to someone else.`); await this.sendHomes(p); },
    /* for both sides */
    async letNotice(p, m) {
      const l = [...this.leases.values()].find((x) => x.id === m.id && (x.owner === p.id || x.tenant === p.id)); need(l, 'That is not your lease'); const by = l.owner === p.id ? 'owner' : 'tenant', at = homeInfo(l.plot).address, other = by === 'owner' ? l.tenant : l.owner;
      if (m.on === false) { need(l.ends && l.why === by, 'There is nothing to take back'); await this.db.q('UPDATE leases SET ends = NULL, why = NULL WHERE id = $1', [l.id]); l.ends = null; l.why = null; await this.tell(other, 'The lease goes on', `${p.name} took back the notice for ${at}.`); }
      else { need(!l.ends || (by === 'tenant' && l.why !== 'tenant'), 'The lease is ending already'); l.ends = l.late && by === 'tenant' ? Date.now() : noticeEnd(l, by, Date.now(), this.conf.letNotice); l.why = by; await this.db.q('UPDATE leases SET ends = $2, why = $3 WHERE id = $1', [l.id, new Date(l.ends), by]); await this.tell(other, by === 'owner' ? 'You have notice' : 'Your tenant is moving out', by === 'owner' ? `${p.name} wants ${at} back. You can stay until ${date(l.ends)}.` : `${p.name} leaves ${at} on ${date(l.ends)}.`); this.toast(p, `The lease ends on ${date(l.ends)}`, 'good'); }
      for (const id of [l.owner, l.tenant]) { const q = this.players.get(id); if (q) await this.sendHomes(q); }
    },
    async letRent(p, m) { const l = this.myLease(p, m.id, 'owner'); need(!l.ends, 'The lease is ending'); need(whole(m.rent, LET.min, this.conf.rentMax), `The rent for a day can be ${LET.min} to ${this.conf.rentMax}`); need(m.rent !== l.rent, 'That is the rent already'); const at = noticeEnd(l, 'owner', Date.now(), this.conf.letNotice); await this.db.q('UPDATE leases SET next_rent = $2, next_at = $3 WHERE id = $1', [l.id, m.rent, new Date(at)]); Object.assign(l, { nextRent: m.rent, nextAt: at }); await this.tell(l.tenant, 'Your rent changes', `From ${date(at)} ${homeInfo(l.plot).address} costs ${m.rent} a day instead of ${l.rent}. You can give notice before then.`); await this.sendHomes(p); const q = this.players.get(l.tenant); if (q) await this.sendHomes(q); this.toast(p, `The new rent starts on ${date(at)}`, 'good'); },
    async letPay(p, m) { const l = this.myLease(p, m.id, 'tenant'); need(l.late, 'Your rent is paid'); need(p.funds >= l.rent * l.days, `You need ${n2(l.rent * l.days)}`); need(!l.busy, 'One moment'); l.busy = true; try { await this.rentDue(l); } finally { l.busy = false; } },
    // the owner offers the home to whoever lives there
    async letOffer(p, m) { const l = this.myLease(p, m.id, 'owner'); need(!this.lotOn(l.plot), 'It is up for auction'); const on = m.on !== false; if (on) need(whole(m.price, 500, 5000000), 'A price can be 500 to 5,000,000'); l.offer = on ? m.price : null; await this.db.q('UPDATE leases SET offer = $2 WHERE id = $1', [l.id, l.offer]); if (on) await this.tell(l.tenant, 'You can buy your home', `${p.name} offers you ${homeInfo(l.plot).address} for ${n2(m.price)}. Look under Homes.`); await this.sendHomes(p); const q = this.players.get(l.tenant); if (q) await this.sendHomes(q); },
    async letBuy(p, m) {
      const l = this.myLease(p, m.id, 'tenant'), price = l.offer, at = homeInfo(l.plot).address; need(price && m.price === price, 'The offer has just changed. Look again.'); need(!this.lotOn(l.plot), 'It is up for auction');
      const r = await this.db.tx(async (t) => { const [x] = await t.q("UPDATE leases SET state = 'ended', why = 'bought', ended = now() WHERE id = $1 AND state = 'open' AND offer = $2 RETURNING id", [l.id, price]); need(x, 'The offer has just changed. Look again.'); await t.q('SELECT id FROM citizens WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE', [[l.owner, p.id]]); const mine = await bank.change(t, p.id, -price, `Bought ${at}`), theirs = await bank.change(t, l.owner, price, `Sold ${at}`); await t.q('UPDATE plots SET citizen_id = $2 WHERE idx = $1', [l.plot, p.id]); await t.q('UPDATE pieces SET who = NULL WHERE plot = $1', [l.plot]); if (price >= BIG) await t.q("INSERT INTO modlog (by_id, about, action, note) VALUES ($1, $2, 'home sold', $3)", [p.id, l.owner, `${price} for ${at}`]); return { mine, theirs }; });
      p.money = r.mine; const o = this.players.get(l.owner); if (o) o.money = r.theirs; this.leases.delete(l.plot); await this.tell(l.owner, `${at} is sold`, `${p.name} bought it for ${n2(price)}.`); await this.handed(l.plot, p.id, l.owner); this.toast(p, `${at} is yours now`, 'good'); await this.sendHomes(p); if (o) await this.sendHomes(o);
    },
  },
};
