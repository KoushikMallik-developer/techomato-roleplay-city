// City Bank: the account, its card and PIN, interest, loans paid back out of wages. And the bill for water and power at home.
import { PLACES } from '../../shared/city.js';
import { ATMS, ATM, CARD, pinFault } from '../../shared/money.js';
import { hashPass, checkPass } from '../auth.js';
import { BANK, BILL, billFor, loanLimit } from '../../shared/goods.js';
import * as bank from '../bank.js';
import { need, dist, whole } from './util.js';

const B = PLACES.bank, atBank = (p) => dist(p, B.counter) < 7;
// at the counter they know you; a cash machine wants the PIN once, for as long as you stand there
const session = (p) => { const s = p.atm; if (!s || Date.now() - s.at > ATM.idle * 1000 || dist(p, ATMS[s.i]) > ATM.r + 1.5) return false; s.at = Date.now(); return true; };
const atAtm = (g, p) => { if (atBank(p) || session(p)) return; const near = ATMS.some((a) => dist(p, a) < ATM.r + 1.5); g.leaveAtm(p); need(false, near ? 'Enter your PIN first' : 'Go to a cash machine or to City Bank'); };
const jobs = (p) => Object.values(p.done).reduce((s, n) => s + n, 0);
const methods = {
  leaveAtm(p) { if (!p.atm) return; p.atm = null; this.send(p, { t: 'atm', i: null }); },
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
  join(g, p, c) { Object.assign(p, { loan: c.loan, bill: c.bill, autopay: c.autopay, card_: c.card, atm: null }); },
  me(g, p, m) { Object.assign(m, { savings: p.savings, funds: p.funds, card: p.card_, loan: p.loan, loanMax: loanLimit(jobs(p)), bill: p.bill, autopay: p.autopay }); },
  tick(g) { if (g.tick % 10 === 5) for (const p of g.players.values()) if (p.atm && (dist(p, ATMS[p.atm.i]) > ATM.r + 1.5 || p.downed)) g.leaveAtm(p); },
  async newDay(g) {
    // interest once each real day
    const day = new Date().toISOString().slice(0, 10); if (g.conf.interestDay !== day) { const first = !g.conf.interestDay; await g.setConf('interestDay', day); if (!first) { await g.db.tx((t) => bank.interest(t, BANK.rate, BANK.cap)); for (const p of g.players.values()) g.me(p); } }
    for (const p of g.players.values()) g.later(p, async () => { const [n] = await g.db.q('SELECT count(*)::int AS n FROM pieces WHERE plot = ANY($1::int[])', [[...p.lives]]), b = billFor(n.n); if (!b) return; p.bill += b; await g.db.q('UPDATE citizens SET bill = $2 WHERE id = $1', [p.id, p.bill]); if (p.autopay && p.funds >= p.bill) await g.payBill(p); else { g.setDark(p); g.me(p); } }, 'bill');
  },
  actions: {
    // a cash machine: the right PIN opens it. Three wrong ones, and the card waits, also for someone who leaves and comes back
    async atm(p, m) {
      need(whole(m.i, 0, ATMS.length - 1) && dist(p, ATMS[m.i]) < ATM.r, 'Stand in front of the cash machine'); need(p.card_ !== CARD.none, 'You have no bank card yet. City Bank gives you one, it is free.'); need(p.card_ === CARD.on, 'Your card is blocked. City Bank gives you a new PIN.'); need(typeof m.pin === 'string' && /^\d{4}$/.test(m.pin), 'A PIN has four digits');
      const [c] = await this.db.q('SELECT pin, pin_bad, pin_until FROM citizens WHERE id = $1', [p.id]), wait = c.pin_until ? +new Date(c.pin_until) - Date.now() : 0; need(wait <= 0, `Too many wrong PINs. Try again in ${Math.ceil(wait / 60000)} minutes, or ask at City Bank.`);
      if (!(await checkPass(m.pin, c.pin))) { const n = c.pin_bad + 1, shut = n >= ATM.tries; await this.db.q("UPDATE citizens SET pin_bad = $2, pin_until = CASE WHEN $3 THEN now() + $4 * interval '1 minute' END WHERE id = $1", [p.id, shut ? 0 : n, shut, ATM.block]); this.send(p, { t: 'atm', i: null, bad: true }); need(false, shut ? `Wrong again. The machine keeps your card out for ${ATM.block} minutes.` : `That is not your PIN. ${ATM.tries - n} ${ATM.tries - n === 1 ? 'try' : 'tries'} left.`); }
      if (c.pin_bad) await this.db.q('UPDATE citizens SET pin_bad = 0 WHERE id = $1', [p.id]); p.atm = { i: m.i, at: Date.now() }; this.send(p, { t: 'atm', i: m.i });
    },
    atmEnd(p) { this.leaveAtm(p); },
    async cardPin(p, m) { need(atBank(p), 'Cards come from the counter of City Bank'); const f = pinFault(m.pin); need(!f, f); need(Date.now() - (p.pinAt || 0) > 3000, 'One moment'); p.pinAt = Date.now(); const first = p.card_ === CARD.none, pin = await hashPass(m.pin); await this.db.q('UPDATE citizens SET pin = $2, card = $3, pin_bad = 0, pin_until = NULL WHERE id = $1', [p.id, pin, CARD.on]); p.card_ = CARD.on; this.leaveAtm(p); this.me(p); this.toast(p, first ? 'Here is your bank card. Keep the PIN to yourself.' : 'Your card has a new PIN', 'good'); },
    async cardBlock(p) { need(p.card_ === CARD.on, 'You have no working card'); await this.db.q('UPDATE citizens SET card = $2 WHERE id = $1', [p.id, CARD.blocked]); p.card_ = CARD.blocked; this.leaveAtm(p); this.me(p); this.toast(p, 'Your card is blocked at every cash machine. A new PIN at City Bank opens it again.', 'good'); },
    async save(p, m) { atAtm(this, p); const a = m.amount; need(Number.isSafeInteger(a) && a !== 0, 'Enter a whole amount'); need(p.savings + a <= 1e9, 'The bank has no room for more'); await this.db.tx((t) => bank.move(t, p.id, a, a > 0 ? 'Cash paid in' : 'Cash taken out')); this.me(p); },
    async loan(p, m) { need(atBank(p), 'Talk to the bank at the counter'); const max = loanLimit(jobs(p)); need(!p.loan, 'Pay back your loan first'); need(whole(m.amount, 100, max), `You can borrow 100 to ${max}`); const owed = Math.round(m.amount * (1 + BANK.loanFee)); const r = await this.db.tx(async (t) => { const [c] = await t.q('UPDATE citizens SET loan = $2 WHERE id = $1 AND loan = 0 RETURNING loan', [p.id, owed]); need(c, 'Pay back your loan first'); const [s] = await t.q('SELECT treasury FROM city WHERE id = 1 FOR UPDATE'); need(s.treasury > m.amount * 2, 'The bank has too little money right now. Ask for less.'); const money = await bank.change(t, p.id, m.amount, 'Loan from City Bank'); await bank.treasury(t, -m.amount, 'bank'); return money; }); p.money = r; p.loan = owed; this.me(p); this.toast(p, `You borrowed ${m.amount} and owe ${owed}. A fifth of your wages goes to the bank until it is paid.`, 'good'); },
    async repay(p, m) { atAtm(this, p); need(p.loan > 0, 'You owe nothing'); const a = Math.min(p.loan, m.amount); need(whole(a, 1, p.loan), 'Enter a whole amount'); const r = await this.db.tx(async (t) => { const money = await bank.change(t, p.id, -a, 'Loan paid back'), [l] = await t.q('UPDATE citizens SET loan = loan - $2 WHERE id = $1 RETURNING loan', [p.id, a]); await bank.treasury(t, a, 'bank'); return { money, loan: l.loan }; }); p.money = r.money; p.loan = r.loan; this.me(p); },
    async payBill(p) { need(p.bill > 0, 'There is nothing to pay'); await this.payBill(p); this.toast(p, 'Bill paid', 'good'); },
    async autopay(p, m) { p.autopay = !!m.on; await this.db.q('UPDATE citizens SET autopay = $2 WHERE id = $1', [p.id, p.autopay]); this.me(p); },
  },
};
