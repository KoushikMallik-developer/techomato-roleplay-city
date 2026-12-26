// Who owns which plot, and the auctions where plots change hands. The city always keeps a few empty plots on offer, and the city grows as they are sold.
import { plotInfo, plotGate, ringOfPlot } from '../../shared/city.js';
import { LOT, PLOTS_MAX, HOTEL, startPrice, nextBid } from '../../shared/homes.js';
import * as bank from '../bank.js';
import { need, dist, whole } from './util.js';

const view = (a) => ({ id: a.id, plot: a.plot, address: a.address, ring: a.ring, start: a.start, bid: a.bid, bidder: a.bidder, bidderName: a.bidderName, bids: a.bids, ends: a.ends, seller: a.seller, sellerName: a.sellerName, pieces: a.pieces, next: nextBid(a) });
const SQL = 'SELECT a.*, s.name AS seller_name, b.name AS bidder_name, (SELECT count(*)::int FROM pieces x WHERE x.plot = a.plot) AS pieces FROM auctions a LEFT JOIN citizens s ON s.id = a.seller LEFT JOIN citizens b ON b.id = a.bidder';
const keep = (r) => ({ id: Number(r.id), plot: r.plot, address: plotInfo(r.plot).address, ring: ringOfPlot(r.plot), seller: r.seller, sellerName: r.seller_name, start: Number(r.start), bid: r.bid === null ? null : Number(r.bid), bidder: r.bidder, bidderName: r.bidder_name, bids: r.bids, ends: r.ends ? +new Date(r.ends) : null, pieces: r.pieces });
const methods = {
  lotOn(idx) { for (const a of this.lots.values()) if (a.plot === idx) return a; return null; },
  lotFor(idx) { const a = this.lotOn(idx); return a ? { bid: a.bid, start: a.start } : null; },
  // the ones already known stay the same objects: what is in memory is never older than what was just read
  async loadLots() { const old = this.lots, rows = await this.db.q(`${SQL} WHERE a.state = 'open' ORDER BY a.id`); this.lots = new Map(rows.map((r) => [Number(r.id), old?.get(Number(r.id)) || keep(r)])); },
  lotList() { return [...this.lots.values()].slice(0, LOT.list).map(view); },
  lotsChanged() { this.all({ t: 'lots', list: this.lotList() }); },
  // the city opens the next plots, in the city's own order, until enough of them wait for a bidder
  async openLots() {
    let n = 0; for (;;) {
      const empty = [...this.lots.values()].filter((a) => !a.seller && !a.bidder).length; if (empty >= this.conf.lots || n >= 60) break;
      const idx = await this.db.tx(async (t) => { const [c] = await t.q('SELECT next_plot FROM city WHERE id = 1 FOR UPDATE'); if (c.next_plot >= PLOTS_MAX) return null; const start = startPrice(c.next_plot, this.conf.plotPrice); await t.q('UPDATE city SET next_plot = next_plot + 1 WHERE id = 1'); await t.q('INSERT INTO plots (idx) VALUES ($1)', [c.next_plot]); await t.q('INSERT INTO auctions (plot, start) VALUES ($1, $2)', [c.next_plot, start]); return c.next_plot; });
      if (idx === null) break; this.plots.delete(idx); await this.loadLots(); n++;
    }
    if (n) { await this.countCity(); this.lotsChanged(); } return n;
  },
  // homes and leading bids together: nobody can win more than they may have
  homesOf(p) { return p.plots.size + [...this.lots.values()].filter((a) => a.bidder === p.id).length; },
  async ownHomes(p) {
    const rows = await this.db.q('SELECT idx FROM plots WHERE citizen_id = $1 ORDER BY idx', [p.id]), [c] = await this.db.q('SELECT home FROM citizens WHERE id = $1', [p.id]); p.plots = new Set(rows.map((r) => r.idx)); let home = p.plots.has(c.home) ? c.home : (rows[0]?.idx ?? null);
    if (home !== c.home) await this.db.q('UPDATE citizens SET home = $2 WHERE id = $1', [p.id, home]); p.plot = home;
  },
  // after a plot changed hands: everyone sees the new sign, and the old and new owner their lists
  async handed(idx, ...people) {
    const old = this.plots.get(idx); if (old && typeof old.then !== 'function' && old.mates) for (const m of old.mates) { const q = this.players.get(m.id); if (q?.keys.delete(idx)) this.me(q); } this.plots.delete(idx); const [r] = await this.db.q('SELECT citizen_id FROM plots WHERE idx = $1', [idx]); if (r?.citizen_id) this.owned.add(idx); else this.owned.delete(idx);
    for (const id of people) { const q = id && this.players.get(id); if (!q) continue; await this.ownHomes(q); this.me(q); this.all({ t: 'who', who: this.card(q) }); this.setDark(q); await this.hook('homeChanged', q); } const d = await this.plotData(idx); if (d) { this.tellPlot(d); for (const q of this.players.values()) if (dist(q, plotInfo(idx)) < 260) this.send(q, { t: 'plot', d: this.plotFor(q, d) }); }
  },
  // gives the next free plot without an auction. For the staff
  async givePlot(id) {
    const idx = await this.db.tx(async (t) => { const [c] = await t.q('SELECT next_plot FROM city WHERE id = 1 FOR UPDATE'); need(c.next_plot < PLOTS_MAX, 'The city has no room for another plot'); await t.q('UPDATE city SET next_plot = next_plot + 1 WHERE id = 1'); await t.q('INSERT INTO plots (idx, citizen_id) VALUES ($1, $2)', [c.next_plot, id]); await t.q('UPDATE citizens SET home = coalesce(home, $2) WHERE id = $1', [id, c.next_plot]); return c.next_plot; });
    await this.countCity(); await this.handed(idx, id); return idx;
  },
  async myHome(p, m = {}) { const idx = Number.isInteger(m.plot) ? m.plot : p.plot; need(idx !== null && p.plots.has(idx), p.plots.size ? 'That is not your home' : 'You have no home yet'); return this.plotData(idx); },
  homeGate(p, idx) { const at = Number.isInteger(idx) && p.plots.has(idx) ? idx : p.plot; return at === null ? HOTEL.door : plotGate(at); },
  // the hammer falls. The row is closed first, so an auction can never be settled twice, not even by a restart in the middle
  async settle(a) {
    const r = await this.db.tx(async (t) => {
      const [x] = await t.q("UPDATE auctions SET state = 'sold' WHERE id = $1 AND state = 'open' AND bidder IS NOT NULL AND ends <= $2 RETURNING plot, bid, bidder, seller", [a.id, new Date()]); if (!x) return null; const bid = Number(x.bid), fee = x.seller ? Math.round(bid * LOT.fee) : 0;
      await t.q('UPDATE plots SET citizen_id = $2, name = NULL, locked = false WHERE idx = $1', [x.plot, x.bidder]); await t.q('DELETE FROM homekeys WHERE plot = $1', [x.plot]); if (x.seller) await t.q('UPDATE citizens SET home = (SELECT min(idx) FROM plots WHERE citizen_id = $1) WHERE id = $1 AND home = $2', [x.seller, x.plot]); await t.q('UPDATE citizens SET home = coalesce(home, $2) WHERE id = $1', [x.bidder, x.plot]);
      let left = null; if (x.seller) left = await bank.change(t, x.seller, bid - fee, `Sold ${a.address}`); const treasury = await bank.treasury(t, x.seller ? fee : bid, 'plots'); return { ...x, bid, fee, left, treasury };
    });
    if (!r) { await this.loadLots(); return; } this.lots.delete(a.id); this.treasury = r.treasury; const s = r.seller && this.players.get(r.seller); if (s) s.money = r.left;
    await this.handed(r.plot, r.bidder, r.seller); const first = (await this.db.q('SELECT count(*)::int AS n FROM plots WHERE citizen_id = $1', [r.bidder]))[0].n === 1;
    await this.tell(r.bidder, `${a.address} is yours`, `You won the auction with ${r.bid.toLocaleString('en-US')}. ${a.pieces ? 'Everything that stands there is yours too.' : 'Press B on the plot to build.'}${first ? ' This is your home now, so your hotel room is free for the next guest.' : ''}`); if (r.seller) await this.tell(r.seller, `${a.address} is sold`, `${a.bidderName} bought it for ${r.bid.toLocaleString('en-US')}. You got ${(r.bid - r.fee).toLocaleString('en-US')} after the fee of ${r.fee}.`);
    if (!(await this.openLots())) this.lotsChanged();
  },
  async sendHomes(p) {
    const rows = await this.db.q('SELECT p.idx, p.name, p.locked, count(x.id)::int AS pieces, coalesce(sum(x.paid), 0)::bigint AS worth, (SELECT count(*)::int FROM homekeys k WHERE k.plot = p.idx) AS mates FROM plots p LEFT JOIN pieces x ON x.plot = p.idx WHERE p.citizen_id = $1 GROUP BY p.idx ORDER BY p.idx', [p.id]);
    this.send(p, { t: 'homes', max: this.conf.homes, used: this.homesOf(p), list: rows.map((r) => ({ ...r, worth: Number(r.worth), address: plotInfo(r.idx).address, main: r.idx === p.plot, lot: this.lotOn(r.idx)?.id || null })) });
  },
};
export default {
  methods,
  whenDown: ['homes'],
  async start(g) { g.owned = new Set((await g.db.q('SELECT idx FROM plots WHERE citizen_id IS NOT NULL')).map((r) => r.idx)); await g.loadLots(); await g.openLots(); },
  async join(g, p) { await g.ownHomes(p); },
  hello(g, p, o) { o.lots = g.lotList(); },
  me(g, p, m) { m.plot = p.plot; m.plots = [...p.plots].map((idx) => ({ idx, address: plotInfo(idx).address })); m.homesMax = g.conf.homes; },
  tick(g, now) { if (g.tick % 5) return; for (const a of g.lots.values()) if (a.bidder && a.ends <= now && !a.busy) { a.busy = true; g.settling = g.settle(a).catch((e) => { a.busy = false; g.log('auction failed', e); }); } },
  async stop(g) { await g.settling; },
  actions: {
    async homes(p) { await this.sendHomes(p); },
    async bid(p, m) {
      const a = this.lots.get(m.id); need(a && !a.busy, 'That auction is over'); need(a.seller !== p.id, 'This is your own home'); need(!(p.jail > 0), 'You are in custody'); const n = nextBid(a); need(whole(m.amount, 1, 1e9), 'Enter a whole amount'); need(m.amount >= n, `The next bid is ${n} or more`);
      const mine = a.bidder === p.id; need(mine || this.homesOf(p) < this.conf.homes, `A citizen can have ${this.conf.homes} homes, and a leading bid counts as one`);
      // the bid is paid now and kept by the city. Whoever led before gets every coin back in the same moment
      const r = await this.db.tx(async (t) => {
        const [x] = await t.q("SELECT bid, bidder, ends FROM auctions WHERE id = $1 AND state = 'open' FOR UPDATE", [a.id]), now = Date.now(); need(x && (!x.ends || +new Date(x.ends) > now), 'That auction is over'); const was = x.bid === null ? 0 : Number(x.bid); need(!was || m.amount >= nextBid({ start: a.start, bid: was }), 'Someone was faster. Look at the new bid.'); need((x.bidder === p.id) === mine, 'Someone was faster. Look at the new bid.');
        const why = `Bid for ${a.address}`; let money, back = null; const charge = async () => { money = await bank.change(t, p.id, -(m.amount - (mine ? was : 0)), why); }, refund = async () => { back = await bank.change(t, x.bidder, was, `Outbid at ${a.address}`); };
        if (!x.bidder || mine) await charge(); else for (const f of x.bidder < p.id ? [refund, charge] : [charge, refund]) await f(); // always the lower citizen number first, so two bids cannot wait on each other
        const ends = Math.max(x.ends ? +new Date(x.ends) : now + this.conf.lotMins * 60000, now + LOT.late * 1000); await t.q('UPDATE auctions SET bid = $2, bidder = $3, bids = bids + 1, ends = $4 WHERE id = $1', [a.id, m.amount, p.id, new Date(ends)]); await t.q('INSERT INTO bids (auction, citizen_id, amount) VALUES ($1, $2, $3)', [a.id, p.id, m.amount]); return { money, back, ends, out: mine ? null : x.bidder, was };
      });
      Object.assign(a, { bid: m.amount, bidder: p.id, bidderName: p.name, bids: a.bids + 1, ends: r.ends }); p.money = r.money; this.me(p); this.toast(p, mine ? `Your bid is ${m.amount} now` : `You lead with ${m.amount.toLocaleString('en-US')}. If someone bids more, you get it all back.`, 'good');
      if (r.out) { const q = this.players.get(r.out); if (q) { q.money = r.back; this.me(q); this.toast(q, `${p.name} bid more for ${a.address}. Your ${r.was} is back in your wallet.`, 'call'); } else await this.tell(r.out, `Outbid at ${a.address}`, `Your bid of ${r.was} came back to your wallet.`); }
      if (a.seller) { const s = this.players.get(a.seller); if (s) this.toast(s, `${p.name} bid ${m.amount} for ${a.address}`, 'call'); } const d = await this.plotData(a.plot); if (d) this.tellPlot(d); if (!(await this.openLots())) this.lotsChanged();
    },
    // a citizen sells a home at auction, with everything that stands on it
    async lotOpen(p, m) {
      const d = await this.myHome(p, m); need(!this.lotOn(d.idx), 'It is up for auction already'); need(whole(m.start, LOT.sellMin, LOT.sellMax), `The first price can be ${LOT.sellMin} to ${LOT.sellMax}`); need(this.lots.size < LOT.list, 'The auction hall is full right now'); await this.hook('mayLetGo', p, d);
      await this.db.q('INSERT INTO auctions (plot, seller, start) VALUES ($1, $2, $3)', [d.idx, p.id, m.start]); await this.loadLots(); this.tellPlot(d); this.lotsChanged(); await this.sendHomes(p); this.toast(p, 'Your home is up for auction. It is sold when the time after the first bid runs out.', 'good');
    },
    async lotClose(p, m) { const a = this.lots.get(m.id); need(a && a.seller === p.id, 'That is not your auction'); const [x] = await this.db.q("UPDATE auctions SET state = 'taken back' WHERE id = $1 AND state = 'open' AND bidder IS NULL RETURNING id", [a.id]); need(x, 'Someone has bid already, so the auction runs to its end'); this.lots.delete(a.id); const d = await this.plotData(a.plot); this.tellPlot(d); this.lotsChanged(); await this.sendHomes(p); this.toast(p, 'Your home is no longer for sale', 'good'); },
    async mainHome(p, m) { const d = await this.myHome(p, m); await this.db.q('UPDATE citizens SET home = $2 WHERE id = $1', [p.id, d.idx]); p.plot = d.idx; this.me(p); this.all({ t: 'who', who: this.card(p) }); await this.sendHomes(p); this.toast(p, `${d.name || plotInfo(d.idx).address} is your main home now`, 'good'); },
  },
};
