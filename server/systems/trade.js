// Trading face to face: both put things on the table, both say yes, and it all changes hands at once or not at all.
import { GOODS, carryOf } from '../../shared/goods.js';
import { CARS } from '../../shared/catalog.js';
import * as bank from '../bank.js';
import { give, take } from './goods.js';
import { need, dist, whole } from './util.js';

const count = (o) => Object.values(o).reduce((s, n) => s + n, 0), blank = () => ({ money: 0, items: {}, cars: [] });
const other = (g, p) => { const d = p.deal; need(d, 'You are not trading'); const q = g.players.get(d.a === p.id ? d.b : d.a); need(q && q.deal === d, 'They are gone'); return q; };
const methods = {
  showDeal(d) { for (const id of [d.a, d.b]) { const p = this.players.get(id), q = this.players.get(id === d.a ? d.b : d.a); if (p) this.send(p, { t: 'deal', on: true, v: d.v || 0, live: d.live, first: d.a === id, who: { id: q?.id, name: q?.name }, mine: d.offer[id], theirs: d.offer[q?.id], ok: d.ok[id], theirOk: d.ok[q?.id] }); } },
  endDeal(d, why) { for (const id of [d.a, d.b]) { const p = this.players.get(id); if (p?.deal === d) { p.deal = null; this.send(p, { t: 'deal', on: false }); if (why) this.toast(p, why); } } },
};
export default {
  methods,
  leave(g, p) { if (p.deal) g.endDeal(p.deal, `${p.name} left`); },
  tick(g) { if (g.tick % 10) return; for (const p of g.players.values()) { const d = p.deal; if (!d || d.a !== p.id) continue; const q = g.players.get(d.b); if (!q || dist(p, q) > 9 || p.downed || q.downed || p.jail > 0 !== q.jail > 0) g.endDeal(d, 'The trade ended: you are too far apart'); else if (!d.live && Date.now() - d.at > 30000) g.endDeal(d, 'No answer'); } },
  actions: {
    dealAsk(p, m) { const q = this.players.get(m.id); need(q && q !== p && dist(p, q) < 7, 'Get closer'); need(!p.deal, 'You are trading already'); need(!q.deal, `${q.name} is busy`); need(this.hears(q, p), `${q.name} does not want to trade`); need(!p.downed && !q.downed && !p.car && !q.car, 'Not right now'); const d = { a: p.id, b: q.id, live: false, at: Date.now(), offer: { [p.id]: blank(), [q.id]: blank() }, ok: {} }; p.deal = q.deal = d; this.showDeal(d); },
    dealYes(p) { const d = p.deal; need(d && !d.live && d.b === p.id, 'Nobody asked'); other(this, p); d.live = true; this.showDeal(d); },
    dealNo(p) { if (p.deal) this.endDeal(p.deal, p.deal.live ? 'The trade was called off' : `${p.name} said no`); },
    async dealOffer(p, m) {
      const d = p.deal; other(this, p); need(d.live, 'They have not said yes yet'); const o = m.offer; need(o && whole(o.money, 0, p.money), 'You do not carry that much cash'); const items = {}; for (const [k, n] of Object.entries(o.items && typeof o.items === 'object' ? o.items : {}).slice(0, 40)) { need(Object.hasOwn(GOODS, k) && whole(n, 1, p.bag[k] || 0), 'You do not have that'); items[k] = n; }
      const cars = [...new Set(Array.isArray(o.cars) ? o.cars : [])].slice(0, 5); for (const id of cars) { const c = p.garage.find((x) => x.id === id); need(c && !c.impounded, 'That is not your car'); } if (cars.length) { const full = await this.db.q('SELECT DISTINCT car FROM trunk WHERE car = ANY($1::bigint[])', [cars]); need(!full.length, `The trunk of the ${CARS[p.garage.find((x) => x.id === Number(full[0]?.car))?.type]?.name || 'car'} is not empty. Take your things out first.`); need(p.deal === d && d.live, 'The trade is over'); } d.offer[p.id] = { money: o.money, items, cars, view: cars.map((id) => { const c = p.garage.find((x) => x.id === id); return { id, type: c.type, color: c.color, cond: Math.round(c.cond ?? 100) }; }) }; d.ok = {}; d.v = (d.v || 0) + 1; this.showDeal(d);
    },
    async dealOk(p, m) {
      const d = p.deal, q = other(this, p); need(d.live, 'They have not said yes yet'); need(m.v === (d.v || 0), 'The offer just changed. Look again.'); d.ok[p.id] = true; if (!d.ok[q.id]) { this.showDeal(d); return; } if (d.busy) return; need(dist(p, q) < 9, 'Get closer'); need(!p.fetching && !q.fetching, 'One moment'); d.busy = true;
      const A = d.offer[p.id], B = d.offer[q.id]; for (const [w, out, inn] of [[p, A, B], [q, B, A]]) if (count(w.bag) - count(out.items) + count(inn.items) > carryOf(w.wear)) { d.ok = {}; d.busy = false; this.showDeal(d); need(false, `${w.name} cannot carry that much`); } for (const [w, out, inn] of [[p, A, B], [q, B, A]]) if (w.garage.length - out.cars.length + inn.cars.length > 5) { d.ok = {}; d.busy = false; this.showDeal(d); need(false, `${w.name} has no room for another car`); }
      try {
        const r = await this.db.tx(async (t) => {
          await t.q('SELECT id FROM citizens WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE', [[p.id, q.id]]); const cash = {};
          for (const [w, out] of [[p, A], [q, B]]) if (out.money || out.cars.length) await bank.mayGive(t, w.id, out.cars.length ? Infinity : out.money, this.conf.gifts);
          for (const [w, out, to] of [[p, A, q], [q, B, p]]) { if (out.money) { cash[w.id] = await bank.change(t, w.id, -out.money, `Trade with ${to.name} (#${to.id})`, 'cash'); cash[to.id] = await bank.change(t, to.id, out.money, `Trade with ${w.name} (#${w.id})`, 'cash'); } for (const [k, n] of Object.entries(out.items)) { await take(t, w.id, k, n); await give(t, to.id, k, n); } for (const id of out.cars) { const [c] = await t.q('UPDATE cars SET citizen_id = $2 WHERE id = $1 AND citizen_id = $3 AND NOT impounded RETURNING id', [id, to.id, w.id]); need(c, 'That car cannot be traded now'); const [f] = await t.q('SELECT 1 FROM trunk WHERE car = $1 LIMIT 1', [id]); need(!f, 'There are things in the trunk of that car. Empty it first.'); await t.q('DELETE FROM carkeys WHERE car = $1', [id]); } }
          for (const [w, inn] of [[p, B], [q, A]]) if (inn.cars.length) { const [n] = await t.q('SELECT count(*)::int AS n FROM cars WHERE citizen_id = $1', [w.id]); need(n.n <= 5, `${w.name} has no room for another car`); } return cash;
        });
        // someone may have left and come back while this was written down, so what counts is who is here now
        await Promise.all([p, q].map((w) => this.joining.get(w.id)?.catch(() => {}))); const now = [p, q].map((w) => this.players.get(w.id)).filter(Boolean); for (const w of now) if (r[w.id] !== undefined) w.money = r[w.id];
        for (const [w, out, to] of [[p, A, q], [q, B, p]]) for (const id of out.cars) { const W = this.players.get(w.id), T = this.players.get(to.id), c = [w, W].map((x) => x?.garage.find((y) => y.id === id)).find(Boolean); if (W) W.garage = W.garage.filter((x) => x.id !== id); if (c) c.keys = c.holders = []; for (const x of this.players.values()) if (x.lent?.delete(id) && x !== W && x !== T) this.me(x); if (T && c && !T.garage.some((x) => x.id === id)) T.garage.push(c); for (const v of this.cars.values()) if (v.garage === id) { v.owner = to.id; v.keys = null; v.left = T ? 0 : Date.now(); } }
        this.endDeal(d); for (const w of now) { this.me(w); await this.reloadBag(w); this.toast(w, 'Deal done', 'good'); }
      } catch (e) { d.ok = {}; d.busy = false; this.showDeal(d); throw e; }
    },
  },
};
