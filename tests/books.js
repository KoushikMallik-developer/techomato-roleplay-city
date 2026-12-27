// The city's books: does all money and every thing add up, and does the running city remember the same as its records?
import { START_MONEY } from '../shared/jobs.js';
import { WEAR } from '../shared/goods.js';

const sum = (l, f) => l.reduce((s, x) => s + Number(f(x)), 0);
// every coin there is, and where it came from. Money is made in three places only: the welcome grant, the state's help, and the city office (the staff)
export async function books(db) {
  const one = async (q) => Number(Object.values((await db.q(q))[0])[0] || 0), out = [];
  const [c] = await db.q('SELECT treasury, grants FROM city WHERE id = 1'), people = await db.q('SELECT id, money, savings, loan FROM citizens ORDER BY id'), born = await one("SELECT count(*) FROM ledger WHERE reason = 'Welcome grant'"), kinds = await db.q('SELECT kind, sum(amount)::bigint AS n FROM cityledger GROUP BY kind');
  const held = sum(people, (p) => Number(p.money) + Number(p.savings)) + await one('SELECT coalesce(sum(till), 0) FROM shops') + await one("SELECT coalesce(sum(bid), 0) FROM auctions WHERE state = 'open'"), city = Number(c.treasury) - Number(c.grants);
  const made = born * START_MONEY + 1000000 + sum(kinds.filter((k) => k.kind === 'state'), (k) => k.n) + await one("SELECT coalesce(sum(delta), 0) FROM ledger WHERE reason IN ('From the city office', 'Taken back by the city office')");
  if (held + city !== made) out.push(`money does not add up: ${held + city - made > 0 ? 'too much' : 'missing'} ${Math.abs(held + city - made)}`);
  if (city !== 1000000 + sum(kinds, (k) => k.n)) out.push(`the city's own books are off by ${city - 1000000 - sum(kinds, (k) => k.n)}`);
  for (const r of await db.q('SELECT c.id, c.money, c.savings, coalesce(sum(l.delta - l.bank), 0)::bigint AS n, coalesce(sum(l.bank), 0)::bigint AS b FROM citizens c LEFT JOIN ledger l ON l.citizen_id = c.id GROUP BY c.id HAVING coalesce(sum(l.delta - l.bank), 0) <> c.money OR coalesce(sum(l.bank), 0) <> c.savings')) out.push(`citizen ${r.id} has ${r.money} in cash and ${r.savings} in the bank, but their statement says ${r.n} and ${r.b}`);
  for (const [what, q] of [['a home more than allowed', "SELECT c.id, n FROM (SELECT id, (SELECT count(*) FROM (SELECT idx FROM plots WHERE citizen_id = c.id UNION SELECT plot FROM leases WHERE tenant = c.id AND state = 'open' UNION SELECT plot FROM auctions WHERE bidder = c.id AND state = 'open') h) AS n FROM citizens c) c WHERE n > 4"], ['a sixth car', "SELECT citizen_id AS id, count(*) AS n FROM cars c GROUP BY 1 HAVING count(*) > 5 + (SELECT count(*) FROM modlog WHERE about = c.citizen_id AND action = 'car')"], ['two pieces of a home in one place', "SELECT plot AS id, count(*) AS n FROM pieces WHERE t LIKE 'floor%' OR t LIKE 'wall%' GROUP BY plot, l, x, z, r, left(t, 4) HAVING count(*) > 1"]]) for (const r of await db.q(q)) out.push(`${what}: ${r.id} (${r.n})`);
  for (const r of await db.q("SELECT coalesce(t.k, l.k) AS k, coalesce(t.item, l.item) AS item, coalesce(t.n, 0)::int AS has, coalesce(l.n, 0)::int AS moved FROM (SELECT 'car ' || car AS k, item, qty AS n FROM trunk UNION ALL SELECT 'org ' || org, item, qty FROM orgtrunk) t FULL JOIN (SELECT coalesce('car ' || car, 'org ' || org) AS k, item, sum(n) AS n FROM trunklog GROUP BY 1, 2) l ON l.k = t.k AND l.item = t.item WHERE coalesce(t.n, 0) <> coalesce(l.n, 0)")) out.push(`the trunk of ${r.k} holds ${r.has} ${r.item}, but ${r.moved} went in`);
  return { out, held, city, made };
}
// what the running city thinks, against its records
export async function mirror(g) {
  const out = [], db = g.db;
  for (const p of g.players.values()) {
    const [c] = await db.q('SELECT money, savings, loan, bill, wear, home, role, look, name FROM citizens WHERE id = $1', [p.id]), say = (k, a, b) => { const A = JSON.stringify(a), B = JSON.stringify(b); if (A !== B) out.push(`#${p.id} ${k}: the city says ${A.slice(0, 160)}, the records say ${B.slice(0, 160)}`); };
    for (const k of ['money', 'savings', 'loan', 'bill']) say(k, p[k], Number(c[k])); if (p.money !== Number(c.money)) out.push(`   #${p.id} last lines: ${(await db.q('SELECT delta, balance, reason FROM ledger WHERE citizen_id = $1 ORDER BY id DESC LIMIT 5', [p.id])).map((l) => `${l.delta} ${l.balance} ${l.reason}`).join(' / ')}`); say('wear', Object.entries(p.wear).filter(([k]) => WEAR[k]).sort(), Object.entries(c.wear).sort()); say('look', p.look, c.look); say('name', p.name, c.name);
    const order = (o) => Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)); say('things', order(p.bag), order(Object.fromEntries((await db.q('SELECT item, qty FROM items WHERE citizen_id = $1 AND qty > 0', [p.id])).map((r) => [r.item, r.qty]))));
    for (const c of p.garage) { const n = [...g.cars.values()].filter((v) => v.garage === c.id).length; if (n > 1 || (n && c.impounded)) out.push(`car ${c.id} stands in the city ${n} times${c.impounded ? ', though it was towed' : ''}`); }
    say('cars', p.garage.map((x) => [Number(x.id), x.color, !!x.impounded]).sort((a, b) => a[0] - b[0]), (await db.q('SELECT id, color, impounded FROM cars WHERE citizen_id = $1 ORDER BY id', [p.id])).map((x) => [Number(x.id), x.color, x.impounded]));
    say('homes', [...p.plots].sort((a, b) => a - b), (await db.q('SELECT idx FROM plots WHERE citizen_id = $1 ORDER BY idx', [p.id])).map((x) => x.idx));
    const [m] = await db.q('SELECT org, rank FROM members WHERE citizen_id = $1', [p.id]); say('team', p.org && [p.org.id, p.org.rank], m ? [m.org, m.rank] : null);
    for (const k of ['x', 'y', 'z', 'h', 'hp', 'food', 'drink']) if (!Number.isFinite(p[k])) out.push(`#${p.id} ${k} is ${p[k]}`);
  }
  for (const d of g.plots.values()) { if (typeof d?.then === 'function') continue; const [o] = await db.q('SELECT citizen_id, locked, name FROM plots WHERE idx = $1', [d.idx]); if (!o) { if (d.pieces.length) out.push(`home ${d.idx} has things but no record`); continue; } if (o.citizen_id !== d.owner || o.locked !== d.locked || o.name !== d.name) out.push(`home ${d.idx}: the city says ${d.owner} ${d.locked} ${d.name}, the records say ${o.citizen_id} ${o.locked} ${o.name}`); const have = (await db.q('SELECT id, x, z, r, l FROM pieces WHERE plot = $1', [d.idx])).map((q) => `${q.id} ${q.x} ${q.z} ${q.r} ${q.l}`).sort().join(), mem = d.pieces.map((q) => `${q.id} ${q.x} ${q.z} ${q.r} ${q.l}`).sort().join(); if (have !== mem) out.push(`home ${d.idx}: ${d.pieces.length} things in the city, ${have ? have.split(',').length : 0} in the records`); }
  for (const s of g.shops) { const [o] = await db.q('SELECT owner FROM shops WHERE id = $1', [s.id]); if (o.owner !== s.owner) out.push(`shop ${s.id}: owner ${s.owner} against ${o.owner}`); }
  for (const l of g.leases?.values() || []) { const [o] = await db.q("SELECT owner, tenant, paid_to FROM leases WHERE id = $1 AND state = 'open'", [l.id]); if (!o || o.owner !== l.owner || o.tenant !== l.tenant || +new Date(o.paid_to) !== l.paidTo) out.push(`lease ${l.id} differs from its record`); }
  const [c] = await db.q('SELECT treasury FROM city WHERE id = 1'); return { out, treasury: Number(c.treasury) };
}
