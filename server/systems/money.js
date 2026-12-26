// City Bank: savings, interest, loans paid back out of wages. And the bill for water and power at home.
import { PLACES } from '../../shared/city.js';
import { BANK, BILL, billFor, loanLimit } from '../../shared/goods.js';
import * as bank from '../bank.js';
import { need, dist, whole } from './util.js';

const B = PLACES.bank, atBank = (p) => dist(p, B.counter) < 7, atAtm = (p) => dist(p, B.atm) < 5 || atBank(p);
const jobs = (p) => Object.values(p.done).reduce((s, n) => s + n, 0);
const methods = {
  // part of every wage goes back to the bank while a loan is open
  async payBack(p, net) { const a = Math.min(p.loan, Math.ceil(net * BANK.back)); if (a < 1) return; const r = await this.db.tx(async (t) => { const money = await bank.change(t, p.id, -a, 'Loan paid back from wages'), [l] = await t.q('UPDATE citizens SET loan = loan - $2 WHERE id = $1 RETURNING loan', [p.id, a]); await bank.treasury(t, a, 'bank'); return { money, loan: l.loan }; }); p.money = r.money; p.loan = r.loan; this.me(p); if (!p.loan) this.toast(p, 'Your loan is paid back', 'good'); },
  async payBill(p) { if (!p.bill) return; const a = p.bill; p.money = await this.db.tx(async (t) => { const c = await bank.change(t, p.id, -a, 'Water and power'); await t.q('UPDATE citizens SET bill = 0 WHERE id = $1', [p.id]); await bank.treasury(t, a, 'bills'); return c; }); p.bill = 0; this.setDark(p); this.me(p); },
  // an unpaid home sits in the dark
  setDark(p) { const on = p.bill >= BILL.off, wrong = [...p.lives].filter((i) => this.dark.has(i) !== on); if (!wrong.length) return; for (const i of wrong) this.dark[on ? 'add' : 'delete'](i); this.all({ t: 'dark', plots: [...this.dark] }); this.notice(p, on ? 'Your power is cut off' : 'The lights are back on', on ? `You owe ${p.bill} for water and power. Pay it under Wallet and the lights come back on.` : 'Your bill is paid.'); },
};
export default {
  methods,
  async start(g) { g.dark = new Set((await g.db.q('SELECT p.idx FROM plots p LEFT JOIN leases l ON l.plot = p.idx AND l.state = \'open\' JOIN citizens c ON c.id = coalesce(l.tenant, p.citizen_id) WHERE c.bill >= $1', [BILL.off])).map((r) => r.idx)); },
  hello(g, p, o) { o.dark = [...g.dark]; },
  join(g, p, c) { Object.assign(p, { savings: c.savings, loan: c.loan, bill: c.bill, autopay: c.autopay }); },
  me(g, p, m) { Object.assign(m, { savings: p.savings, loan: p.loan, loanMax: loanLimit(jobs(p)), bill: p.bill, autopay: p.autopay }); },
  async newDay(g) {
    // interest once each real day, for everyone, in the city or not
    const day = new Date().toISOString().slice(0, 10); if (g.conf.interestDay !== day) { const first = !g.conf.interestDay; await g.setConf('interestDay', day); if (!first) { const [r] = await g.db.q('WITH u AS (UPDATE citizens SET savings = savings + floor(LEAST(savings, $2::bigint) * $1::numeric)::bigint WHERE savings >= 100 AND NOT closed RETURNING floor(LEAST(savings, $2::bigint) * $1::numeric)::bigint AS n) SELECT coalesce(sum(n), 0)::bigint AS n FROM u', [BANK.rate, BANK.cap]); if (r.n) await g.db.tx((t) => bank.treasury(t, -r.n, 'bank')); for (const p of g.players.values()) { const [c] = await g.db.q('SELECT savings FROM citizens WHERE id = $1', [p.id]); p.savings = c.savings; g.me(p); } } }
    for (const p of g.players.values()) g.later(p, async () => { const [n] = await g.db.q('SELECT count(*)::int AS n FROM pieces WHERE plot = ANY($1::int[])', [[...p.lives]]), b = billFor(n.n); if (!b) return; p.bill += b; await g.db.q('UPDATE citizens SET bill = $2 WHERE id = $1', [p.id, p.bill]); if (p.autopay && p.money >= p.bill) await g.payBill(p); else { g.setDark(p); g.me(p); } }, 'bill');
  },
  actions: {
    async save(p, m) { need(atAtm(p), 'Go to City Bank'); const a = m.amount; need(Number.isSafeInteger(a) && a !== 0, 'Enter a whole amount'); need(a > 0 || p.savings >= -a, 'You do not have that much in savings'); need(p.savings + a <= 1e9, 'The bank has no room for more'); const r = await this.db.tx(async (t) => { const money = await bank.change(t, p.id, -a, a > 0 ? 'Into savings' : 'Out of savings'), [s] = await t.q('UPDATE citizens SET savings = savings + $2 WHERE id = $1 AND savings + $2 >= 0 RETURNING savings', [p.id, a]); need(s, 'You do not have that much in savings'); return { money, savings: s.savings }; }); p.money = r.money; p.savings = r.savings; this.me(p); },
    async loan(p, m) { need(atBank(p), 'Talk to the bank at the counter'); const max = loanLimit(jobs(p)); need(!p.loan, 'Pay back your loan first'); need(whole(m.amount, 100, max), `You can borrow 100 to ${max}`); const owed = Math.round(m.amount * (1 + BANK.loanFee)); const r = await this.db.tx(async (t) => { const [c] = await t.q('UPDATE citizens SET loan = $2 WHERE id = $1 AND loan = 0 RETURNING loan', [p.id, owed]); need(c, 'Pay back your loan first'); const [s] = await t.q('SELECT treasury FROM city WHERE id = 1 FOR UPDATE'); need(s.treasury > m.amount * 2, 'The bank has too little money right now. Ask for less.'); const money = await bank.change(t, p.id, m.amount, 'Loan from City Bank'); await bank.treasury(t, -m.amount, 'bank'); return money; }); p.money = r; p.loan = owed; this.me(p); this.toast(p, `You borrowed ${m.amount} and owe ${owed}. A fifth of your wages goes to the bank until it is paid.`, 'good'); },
    async repay(p, m) { need(atAtm(p), 'Go to City Bank'); need(p.loan > 0, 'You owe nothing'); const a = Math.min(p.loan, m.amount); need(whole(a, 1, p.loan), 'Enter a whole amount'); const r = await this.db.tx(async (t) => { const money = await bank.change(t, p.id, -a, 'Loan paid back'), [l] = await t.q('UPDATE citizens SET loan = loan - $2 WHERE id = $1 RETURNING loan', [p.id, a]); await bank.treasury(t, a, 'bank'); return { money, loan: l.loan }; }); p.money = r.money; p.loan = r.loan; this.me(p); },
    async payBill(p) { need(p.bill > 0, 'There is nothing to pay'); await this.payBill(p); this.toast(p, 'Bill paid', 'good'); },
    async autopay(p, m) { p.autopay = !!m.on; await this.db.q('UPDATE citizens SET autopay = $2 WHERE id = $1', [p.id, p.autopay]); this.me(p); },
  },
};
