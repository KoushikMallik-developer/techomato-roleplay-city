// Money only ever changes here, inside a database transaction, with a line in the ledger.
import { START_MONEY, RANKS } from '../shared/jobs.js';
import { FIRST } from '../shared/clothes.js';
import { wageFor, cutOf } from '../shared/government.js';
import { REFUND, priceOf, CARS, CAR_COLORS } from '../shared/catalog.js';

// Every transaction touches the citizen's row before the city's, so two of them can never wait on each other.
export class Refused extends Error {}
const whole = (n) => { if (!Number.isSafeInteger(n)) throw new Refused('Amounts are whole numbers'); return n; };

// A citizen carries cash (money) and has an account at City Bank (savings). What comes in goes to the account. What is paid comes out of the cash first,
// and the card pays the rest from the account. how: 'cash' or 'bank' touches only that one.
export async function change(t, id, delta, reason, how = null) {
  whole(delta);
  const [c] = await t.q('SELECT money, savings FROM citizens WHERE id = $1 FOR UPDATE', [id]); if (!c) throw new Refused('There is no citizen with that number');
  const has = { cash: Number(c.money), bank: Number(c.savings) }, part = how === 'bank' ? delta : how === 'cash' ? 0 : delta > 0 ? delta : Math.min(0, delta + has.cash);
  if (has.bank + part < 0 || has.cash + delta - part < 0) throw new Refused(how === 'bank' && has.cash + has.bank + delta >= 0 ? `There is only ${has.bank} in your bank account. Pay some cash in at a cash machine first.` : how === 'cash' && has.cash + has.bank + delta >= 0 ? `You carry only ${has.cash} in cash` : 'You do not have enough money');
  return put(t, id, delta, part, reason);
}
// from the wallet into the account, or back out of it
export async function move(t, id, amount, reason) {
  whole(amount); const [c] = await t.q('SELECT money, savings FROM citizens WHERE id = $1 FOR UPDATE', [id]);
  if (Number(c.money) < amount) throw new Refused('You do not carry that much'); if (Number(c.savings) < -amount) throw new Refused('There is not that much in your account'); return put(t, id, 0, amount, reason);
}
// delta: what the citizen has more or less in all. part: how much of it on the account
async function put(t, id, delta, part, reason) {
  const [r] = await t.q('UPDATE citizens SET money = money + $2, savings = savings + $3 WHERE id = $1 RETURNING money, savings', [id, delta - part, part]), money = Number(r.money), savings = Number(r.savings);
  const [l] = await t.q('INSERT INTO ledger (citizen_id, delta, bank, balance, reason) VALUES ($1, $2, $3, $4, $5) RETURNING id', [id, delta, part, money + savings, reason]);
  t.moved?.push({ id, money, savings, at: Number(l.id) }); // once this is all decided, the running city hears about it: see Purses
  return money;
}
// interest for one day, for everyone, in the city or not. Every citizen finds it in their statement
export async function interest(t, rate, cap) {
  const l = await t.q(`WITH o AS (SELECT id, floor(LEAST(savings, $2::bigint) * $1::numeric)::bigint AS n FROM citizens WHERE savings * $1::numeric >= 1 AND NOT closed ORDER BY id FOR UPDATE),
    u AS (UPDATE citizens c SET savings = c.savings + o.n FROM o WHERE c.id = o.id RETURNING c.id, c.money, c.savings, o.n),
    l AS (INSERT INTO ledger (citizen_id, delta, bank, balance, reason) SELECT id, n, n, money + savings, 'Interest from City Bank' FROM u RETURNING id AS at, citizen_id)
    SELECT u.id, u.money, u.savings, u.n, l.at FROM u JOIN l ON l.citizen_id = u.id`, [rate, cap]);
  for (const r of l) t.moved?.push({ id: r.id, money: Number(r.money), savings: Number(r.savings), at: Number(r.at) }); const sum = l.reduce((s, r) => s + Number(r.n), 0); if (sum) await treasury(t, -sum, 'bank'); return sum;
}
// The treasury is what the city really has. It never goes below zero: the state pays what is missing. Every change is counted by day and kind, for all citizens to read.
export async function treasury(t, delta, kind = 'other') {
  const [r] = await t.q('UPDATE city SET treasury = GREATEST(0, treasury + $1), grants = grants + GREATEST(0, -(treasury + $1)) WHERE id = 1 RETURNING treasury', [whole(delta)]);
  if (delta) await t.q('INSERT INTO cityledger (day, kind, amount) VALUES (current_date, $1, $2) ON CONFLICT (day, kind) DO UPDATE SET amount = cityledger.amount + $2', [kind, delta]);
  return r.treasury;
}

// What the running city knows about everyone's money. It is told by the records themselves, the moment a change is final, and never goes back to an
// older amount, however many payments of one citizen are on their way at once.
export class Purses {
  constructor(db) { this.m = new Map(); db.onMoved = (l) => { for (const c of l) this.set(c.id, c.money, c.savings, c.at); }; }
  set(id, money, savings, at) { const p = this.m.get(id); if (p && at >= p.at) Object.assign(p, { at, money, savings }); }
  async open(db, id) { if (!this.m.has(id)) this.m.set(id, { at: -1, money: 0, savings: 0 }); const [c] = await db.q('SELECT money, savings, (SELECT coalesce(max(id), 0) FROM ledger WHERE citizen_id = $1) AS at FROM citizens WHERE id = $1', [id]); if (c) this.set(id, Number(c.money), Number(c.savings), Number(c.at)); }
  of(id) { return this.m.get(id)?.money ?? 0; }
  bank(id) { return this.m.get(id)?.savings ?? 0; }
  close(id) { this.m.delete(id); }
}

// A new citizen: number and money in one step. A plot is bought later, at auction. The city row is locked, so numbers are handed out one by one, with no gaps.
export async function enrol(db, { username, pass, name, look, wear, email = null }) {
  return db.tx(async (t) => {
    const [c] = await t.q('SELECT next_citizen FROM city WHERE id = 1 FOR UPDATE');
    const [taken] = await t.q('SELECT id FROM citizens WHERE username_key = $1', [username.toLowerCase()]);
    if (taken) throw new Refused('That username is taken');
    const id = c.next_citizen;
    await t.q('INSERT INTO citizens (id, username, username_key, pass, name, look, money, email, wear, rules_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, now())', [id, username, username.toLowerCase(), pass, name, look, START_MONEY, email, JSON.stringify(wear || FIRST[look] || { t: 'tee', l: 'jeans', s: 'sneakers' })]);
    await t.q('INSERT INTO ledger (citizen_id, delta, balance, reason) VALUES ($1, $2, $2, $3)', [id, START_MONEY, 'Welcome grant']);
    await t.q('UPDATE city SET next_citizen = next_citizen + 1 WHERE id = 1');
    return { id };
  });
}
// rank: the one someone holds in an organisation. Without it finished jobs decide
export const wage = (db, id, dept, base, reason, policy, rank = null) => db.tx(async (t) => {
  const [s] = await t.q('INSERT INTO service (citizen_id, dept) VALUES ($1, $2) ON CONFLICT (citizen_id, dept) DO UPDATE SET done = service.done RETURNING done', [id, dept]);
  const [c] = await t.q('SELECT treasury FROM city WHERE id = 1'), { gross, tax, net } = wageFor(base, rank === null ? s.done : RANKS[rank], dept, policy, c.treasury);
  const money = await change(t, id, net, reason);
  await treasury(t, -gross, 'wages'); const left = await treasury(t, tax, 'tax');
  const [n] = await t.q('UPDATE service SET done = done + 1, earned = earned + $3 WHERE citizen_id = $1 AND dept = $2 RETURNING done', [id, dept, net]);
  return { money, net, tax, done: n.done, treasury: left, cut: cutOf(c.treasury) };
});
// for time on duty: taxed like a wage, but no job is counted
export const salary = (db, id, base, reason, policy) => db.tx(async (t) => {
  const [c] = await t.q('SELECT treasury FROM city WHERE id = 1'), k = cutOf(c.treasury), gross = Math.round(base * k), tax = Math.round((gross * policy.tax) / 100), net = gross - tax, money = await change(t, id, net, reason); await treasury(t, -gross, 'wages'); const left = await treasury(t, tax, 'tax'); return { money, net, tax, treasury: left, cut: k };
});
export const fee = (db, id, amount, reason, kind = 'fees') => db.tx(async (t) => { const money = await change(t, id, -amount, reason); await treasury(t, amount, kind); return money; });
// money from the city, for a race won
export const prize = (db, id, amount, reason) => db.tx(async (t) => { const money = await change(t, id, amount, reason); await treasury(t, -amount, 'events'); return money; });
// a fine or a hospital bill takes what is there, never more
export const feeUpTo = (db, id, amount, reason, kind = 'fines') => db.tx(async (t) => {
  const [c] = await t.q('SELECT money, money + savings AS has FROM citizens WHERE id = $1 FOR UPDATE', [id]);
  const a = Math.min(amount, Number(c.has));
  if (!a) return { money: c.money, paid: 0 };
  const money = await change(t, id, -a, reason); await treasury(t, a, kind);
  return { money, paid: a };
});
// The money everybody starts with is there to live on. A newcomer passes on only what they have on top of it, so nobody grows rich on citizens made for the purpose
export async function mayGive(t, id, amount, jobs) {
  if (!jobs) return; const [c] = await t.q("SELECT (SELECT coalesce(sum(done), 0)::int FROM service WHERE citizen_id = $1) AS done, money + savings - loan AS has, created < now() - interval '1 day' AS old FROM citizens WHERE id = $1", [id]);
  if ((c.done < jobs || !c.old) && Number(c.has) - amount < START_MONEY) throw new Refused(`On your first day in the city, and until you have finished ${jobs} jobs, you can only give away what you earned on top of the money you started with`);
}
export const send = (db, from, to, amount, jobs = 0) => db.tx(async (t) => {
  if (whole(amount) < 1) throw new Refused('Send at least 1');
  if (from === to) throw new Refused('That is you');
  // lock both rows in number order so two payments crossing each other cannot block
  const rows = await t.q('SELECT id, name FROM citizens WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE', [[from, to]]);
  const b = rows.find((r) => r.id === to), a = rows.find((r) => r.id === from);
  if (!b) throw new Refused('There is no citizen with that number');
  await mayGive(t, from, amount, jobs);
  const fromMoney = await change(t, from, -amount, `Paid to ${b.name} (#${to})`, 'bank');
  const toMoney = await change(t, to, amount, `Received from ${a.name} (#${from})`, 'bank');
  return { fromMoney, toMoney, toName: b.name };
});

const row = (r) => ({ id: r.id, t: r.t, x: r.x, z: r.z, l: r.l, r: r.r, c: r.c, w: r.w, d: r.d, paid: r.paid, ...(r.who && { who: r.who }) });
export const loadPieces = async (db, plot) => (await db.q('SELECT * FROM pieces WHERE plot = $1 ORDER BY id', [plot])).map(row);
const refund = (paid) => Math.floor(paid * REFUND);
// pays for the new pieces, refunds the ones they replace, stores the lot; all or nothing
// furniture bought in a shop is used first: it costs nothing here, and sells back for what the shop's wholesaler asked
export const buyPieces = (db, id, plot, list, replaced, reason, bag = {}, who = null) => db.tx(async (t) => {
  const left = { ...bag }, used = {}, paid = list.map((p) => { const k = `piece_${p.t}`; if (left[k] > 0) { left[k]--; used[k] = (used[k] || 0) + 1; return Math.floor(priceOf(p) * 0.5); } return priceOf(p); });
  for (const [k, n] of Object.entries(used)) { const [u] = await t.q('UPDATE items SET qty = qty - $3 WHERE citizen_id = $1 AND item = $2 AND qty >= $3 RETURNING qty', [id, k, n]); if (!u) throw new Refused('Your things have just changed, try again'); }
  let back = 0;
  if (replaced.length) { const gone = await t.q('DELETE FROM pieces WHERE plot = $1 AND id = ANY($2::bigint[]) RETURNING paid', [plot, replaced]); if (gone.length !== replaced.length) throw new Refused('Your plot has just changed, try again'); back = gone.reduce((s, g) => s + refund(g.paid), 0); }
  const free = { ...used }, cost = list.reduce((s, p) => (free[`piece_${p.t}`] > 0 ? (free[`piece_${p.t}`]--, s) : s + priceOf(p)), 0);
  const money = back === cost ? (await t.q('SELECT money FROM citizens WHERE id = $1', [id]))[0].money : await change(t, id, back - cost, reason);
  await treasury(t, cost - back, 'build');
  const out = [];
  for (let k = 0; k < list.length; k += 200) {
    const part = list.slice(k, k + 200), args = [], vals = part.map((p, i) => { const n = args.length; args.push(plot, p.t, p.x, p.z, p.l, p.r, p.c, p.w, p.d, paid[k + i], who); return `(${Array.from({ length: 11 }, (_, i) => `$${n + i + 1}`).join(',')})`; });
    out.push(...(await t.q(`INSERT INTO pieces (plot, t, x, z, l, r, c, w, d, paid, who) VALUES ${vals.join(',')} RETURNING *`, args)).map(row));
  }
  return { money, pieces: out, cost: cost - back, used: Object.keys(used).length };
});
export const sellPieces = (db, id, plot, ids, reason) => db.tx(async (t) => {
  const gone = await t.q('DELETE FROM pieces WHERE plot = $1 AND id = ANY($2::bigint[]) RETURNING id, paid', [plot, ids]);
  const back = gone.reduce((s, g) => s + refund(g.paid), 0);
  if (!gone.length) throw new Refused('That piece is already gone');
  const money = back ? await change(t, id, back, reason) : (await t.q('SELECT money FROM citizens WHERE id = $1', [id]))[0].money;
  await treasury(t, -back, 'build');
  return { money, ids: gone.map((g) => g.id), back };
});
export const buyCar = (db, id, type, color) => db.tx(async (t) => {
  const c = Object.hasOwn(CARS, type) && CARS[type];
  if (!c || !Number.isInteger(color) || !CAR_COLORS[color]) throw new Refused('That car is not for sale');
  await t.q('SELECT id FROM citizens WHERE id = $1 FOR UPDATE', [id]); const [n] = await t.q('SELECT count(*)::int AS n FROM cars WHERE citizen_id = $1', [id]);
  if (n.n >= 5) throw new Refused('Your garage is full: five cars at most');
  const money = await change(t, id, -c.price, `Bought a ${c.name}`); await treasury(t, c.price, 'build');
  const [r] = await t.q('INSERT INTO cars (citizen_id, type, color) VALUES ($1, $2, $3) RETURNING id, type, color, impounded', [id, type, color]);
  return { money, car: r };
});
