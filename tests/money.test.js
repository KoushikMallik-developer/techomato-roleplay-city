// Cash, the bank account, the card and its PIN
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { PLACES } from '../shared/city.js';
import { ATMS, ATM, CARD, pinFault } from '../shared/money.js';
import { openDb } from '../server/db.js';
import { MIGRATIONS } from '../server/migrations.js';
import * as bank from '../server/bank.js';
import { books, mirror } from './books.js';
import { bad, city, enter, put, until } from './helpers.js';

const c = await city({ strict: true }), g = c.game, G = (k) => g.players.get(k.id), at = (k, q) => put(c, k, q.x, q.z), row = async (k) => { const [r] = await c.db.q('SELECT * FROM citizens WHERE id = $1', [k.id]); return { cash: Number(r.money), bank: Number(r.savings), ...r }; }; after(() => c.app.close());
const B = PLACES.bank, me = (f) => (m) => m.t === 'me' && f(m), fine = async () => { assert.deepEqual((await books(c.db)).out, []); assert.deepEqual((await mirror(g)).out, []); };

test('what comes in goes to the account, what is paid takes the cash first and the account pays the rest', async () => {
  const a = await enter(c, 'anu', 'Anu Account'), p = G(a); assert.equal(p.money, 5000); assert.equal(p.savings, 0); const w = await g.pay(p, 'fire', 400, 'A fire'); assert.equal(p.money, 5000); assert.equal(p.savings, w.net); assert.equal(p.funds, 5000 + w.net);
  await bank.fee(c.db, a.id, 5050, 'Something dear'); assert.equal(p.money, 0); assert.equal(p.savings, w.net - 50); await assert.rejects(c.db.tx((t) => bank.change(t, a.id, -w.net, 'Too dear')), /enough money/); await assert.rejects(c.db.tx((t) => bank.change(t, a.id, -1, 'In coins', 'cash')), /only 0 in cash/); assert.equal((await row(a)).bank, w.net - 50);
  const l = await a.ask({ t: 'ledger' }, 'ledger'), last = l.list[0]; assert.equal(Number(last.delta), -5050); assert.equal(Number(last.bank), -50); assert.equal(Number(last.balance), w.net - 50); await fine(); await a.close();
});
test('a transfer goes from account to account, cash stays in the pocket', async () => {
  const a = await enter(c, 'bea', 'Bea Sends'), b = await enter(c, 'cai', 'Cai Gets'); assert.match((await a.ask({ t: 'pay', to: b.id, amount: 300 }, bad)).text, /only 0 in your bank account/); at(a, B.counter); await a.ask({ t: 'save', amount: 1000 }, me((m) => m.savings === 1000 && m.money === 4000 && m.funds === 5000)); const got = b.wait(me((m) => m.savings === 300)); await a.ask({ t: 'pay', to: b.id, amount: 300 }, me((m) => m.savings === 700)); await got; assert.equal(G(b).money, 5000);
  // forty at once: never below nothing
  await Promise.allSettled(Array.from({ length: 40 }, () => bank.send(c.db, a.id, b.id, 100))); const x = await row(a); assert.equal(x.bank, 0); assert.equal(x.cash, 4000); assert.equal((await row(b)).bank, 1000); await fine(); await a.close(); await b.close();
});
test('cash and account used in the same moment never pay twice', async () => {
  const a = await enter(c, 'gio', 'Gio Greedy'), b = await enter(c, 'hal', 'Hal Helper'), p = G(a); at(a, B.counter); await a.ask({ t: 'save', amount: 2500 }, me((m) => m.savings === 2500 && m.money === 2500));
  // sixty things at once: out, in, sent, bought from both, bought in coins only
  const work = Array.from({ length: 60 }, (_, i) => [() => bank.move(c.db, a.id, -400), () => bank.move(c.db, a.id, 400), () => bank.send(c.db, a.id, b.id, 300), () => bank.fee(c.db, a.id, 700, 'Something'), () => c.db.tx(async (t) => { await bank.change(t, a.id, -250, 'In coins', 'cash'); await bank.change(t, b.id, 250, 'In coins'); })][i % 5]); let out = 0, sent = 0;
  await Promise.all(work.map((f, i) => f().then(() => { if (i % 5 === 2) sent += 300; if (i % 5 === 3) out += 700; if (i % 5 === 4) sent += 250; }, () => {}))); const x = await row(a); assert.ok(x.cash >= 0 && x.bank >= 0); assert.equal(x.cash + x.bank, 5000 - out - sent, 'every coin is somewhere'); assert.equal((await row(b)).bank, sent); assert.ok(out + sent > 4000);
  await until(() => p.money === x.cash && p.savings === x.bank); await fine(); await a.close(); await b.close();
});
test('trades between people are cash, and nobody can hand over money that lies in the bank', async () => {
  const a = await enter(c, 'dia', 'Dia Deals'), b = await enter(c, 'eli', 'Eli Else'); at(a, B.counter); await a.ask({ t: 'save', amount: 4500 }, me((m) => m.money === 500)); at(b, B.counter); await a.ask({ t: 'dealAsk', id: b.id }, 'deal'); await b.ask({ t: 'dealYes' }, (m) => m.t === 'deal' && m.live); assert.match((await a.ask({ t: 'dealOffer', offer: { money: 501, items: {}, cars: [] } }, bad)).text, /cash/); const o = await a.ask({ t: 'dealOffer', offer: { money: 500, items: {}, cars: [] } }, (m) => m.t === 'deal' && m.mine.money === 500); await b.ask({ t: 'dealOk', v: o.v }, (m) => m.t === 'deal' && m.ok); await a.ask({ t: 'dealOk', v: o.v }, me((m) => m.money === 0)); await until(() => G(b).money === 5500); assert.equal(G(a).savings, 4500); await fine(); await a.close(); await b.close();
});
test('a cash machine wants card and PIN, once, and only while you stand there', async () => {
  const a = await enter(c, 'fay', 'Fay Four'), p = G(a), M = ATMS[0]; at(a, M); const try_ = (pin, i = 0) => a.ask({ t: 'atm', i, pin }, (m) => bad(m) || (m.t === 'atm' && m.i === 0)); assert.match((await try_('4711')).text, /no bank card/); assert.match((await a.ask({ t: 'cardPin', pin: '4711' }, bad)).text, /counter/);
  at(a, B.counter); for (const pin of ['1234', '0000', '9876', '12', '12345', 'abcd', 4711, null, { a: 1 }]) assert.ok((await a.ask({ t: 'cardPin', pin }, bad)).text, String(pin)); await a.ask({ t: 'cardPin', pin: '4711' }, me((m) => m.card === CARD.on)); assert.ok(!(await row(a)).pin.includes('4711')); assert.ok(!('pin' in a.me)); assert.match((await a.ask({ t: 'cardPin', pin: '4712' }, bad)).text, /moment/);
  await a.ask({ t: 'save', amount: 2000 }, me((m) => m.savings === 2000)); at(a, M); assert.match((await a.ask({ t: 'save', amount: -100 }, bad)).text, /PIN first/); assert.match((await a.ask({ t: 'atm', i: 0 }, bad)).text, /four digits/); assert.match((await a.ask({ t: 'atm', i: 7, pin: '4711' }, bad)).text, /in front/); assert.equal((await try_('4711')).i, 0); await a.ask({ t: 'save', amount: -500 }, me((m) => m.savings === 1500 && m.money === 3500)); for (const amount of [-1501, 3501, 0, 1.5, 'all', null]) await a.ask({ t: 'save', amount }, bad); assert.match((await a.ask({ t: 'loan', amount: 500 }, bad)).text, /counter/);
  put(c, a, M.x + 12, M.z + 30); await until(() => !p.atm); at(a, M); assert.match((await a.ask({ t: 'save', amount: -100 }, bad)).text, /PIN first/); await fine(); await a.close();
});
test('three wrong PINs keep the card out for a while, also after coming back, and a blocked card needs the bank', async () => {
  let a = await enter(c, 'gus', 'Gus Guess'); const M = ATMS[0], go = (k, pin) => k.ask({ t: 'atm', i: 0, pin }, (m) => bad(m) || (m.t === 'atm' && m.i === 0)); at(a, B.counter); await a.ask({ t: 'cardPin', pin: '8052' }, me((m) => m.card === CARD.on)); at(a, M); assert.match((await go(a, '1111')).text, /2 tries left/); assert.match((await go(a, '2222')).text, /1 try left/); assert.equal((await go(a, '8052')).i, 0); assert.equal((await row(a)).pin_bad, 0); a.send({ t: 'atmEnd' }); await until(() => !G(a).atm);
  for (const pin of ['3333', '4444']) await go(a, pin); assert.match((await go(a, '5555')).text, /keeps your card out/); assert.match((await go(a, '8052')).text, /Too many/); await a.close(); const { Client } = await import('./helpers.js'); const b = new Client(c.base, a.cookie); await b.wait('hello'); b.id = a.id; at(b, M); assert.match((await go(b, '8052')).text, /Too many/); await c.db.q("UPDATE citizens SET pin_until = now() - interval '1 second' WHERE id = $1", [a.id]); assert.equal((await go(b, '8052')).i, 0);
  await b.ask({ t: 'cardBlock' }, me((m) => m.card === CARD.blocked)); assert.equal(G(b).atm, null); assert.match((await go(b, '8052')).text, /blocked/); at(b, B.counter); await b.ask({ t: 'cardPin', pin: '7306' }, me((m) => m.card === CARD.on)); at(b, M); assert.match((await go(b, '8052')).text, /not your PIN/); assert.equal((await go(b, '7306')).i, 0); await b.close();
});
test('interest is in the statement of everyone, also of those who are away, and the books add up', async () => {
  const a = await enter(c, 'hob', 'Hob Here'), b = await enter(c, 'ida', 'Ida Away'); for (const k of [a, b]) { at(k, B.counter); await k.ask({ t: 'save', amount: 1010 }, me((m) => m.savings === 1010)); } await b.close(); await until(() => !g.players.has(b.id)); await g.setConf('interestDay', '2020-01-01'); await g.hook('newDay', 3); assert.equal(G(a).savings, 1020); assert.equal((await row(b)).bank, 1020); await fine(); await a.close();
});
test('an older city: savings become the account, not a coin changes', async () => {
  const dir = mkdtempSync('/tmp/money-'), keep = MIGRATIONS.splice(17); let db = await openDb({ url: '', dir }); await db.q("INSERT INTO citizens (id, username, username_key, pass, name, look, money, savings) VALUES (1, 'old', 'old', 'x', 'Old One', 'citizen_m1', 5150, 800), (2, 'two', 'two', 'x', 'Old Two', 'citizen_m1', 5000, 0)"); await db.q("INSERT INTO ledger (citizen_id, delta, balance, reason) VALUES (1, 5000, 5000, 'Welcome grant'), (1, 900, 5900, 'A fire'), (1, -750, 5150, 'Into savings'), (2, 5000, 5000, 'Welcome grant')"); await db.close(); MIGRATIONS.push(...keep);
  for (let k = 0; k < 2; k++) { db = await openDb({ url: '', dir }); assert.deepEqual(await db.q('SELECT money, savings, card FROM citizens ORDER BY id'), [{ money: 5150, savings: 800, card: 0 }, { money: 5000, savings: 0, card: 0 }]); const said = (await books(db)).out.filter((x) => /statement/.test(x)); assert.deepEqual(said, []); const n = await db.q('SELECT body FROM notices ORDER BY citizen_id'); assert.equal(n.length, 2); assert.match(n[0].body, /5150 in cash and your 800 of savings/); assert.match(n[1].body, /5000 in cash\. Wages/); await db.close(); }
});
test('PINs everybody would guess are refused', () => { for (const s of ['1111', '0123', '4321', '6789', '7890', '0987']) assert.ok(pinFault(s), s); for (const s of ['1357', '2580', '0042', '9021']) assert.equal(pinFault(s), null, s); assert.ok(ATM.tries < 5); });
