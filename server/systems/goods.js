// Things people carry, hunger and thirst, clothes, worn cars, and the shops of Market Row: the city's own, and the ones citizens rent.
import { PLACES, blockPlan, roomAt } from '../../shared/city.js';
import { GOODS, COOP, SHOP_KINDS, RENT, MAX_DAYS, SHELF_MAX, NEEDS, WEARS, WEAR, slowOf, carryOf, priceRange, goodsOf } from '../../shared/goods.js';
import { CAR_COLORS } from '../../shared/catalog.js';
import * as bank from '../bank.js';
import { need, dist, whole, pickOf, Refused } from './util.js';

const SHOPS = blockPlan(-1, -1).buildings.filter((b) => b.room === 'shop').map((b) => ({ till: { x: b.x + b.inside.spots.till[0], z: b.z + b.inside.spots.till[1] }, front: { x: b.x + b.inside.spots.duty[0], z: b.z + b.inside.spots.duty[1] } }));
const COOP_LIST = [['bread', 'cake', 'sandwich', 'coffee', 'water'], ['fruit', 'bread', 'curry', 'water', 'juice', 'bandage'], null, null, ['coffee', 'cake', 'sandwich', 'curry', 'juice'], null];
const isGood = (k) => typeof k === 'string' && Object.hasOwn(GOODS, k), count = (bag) => Object.values(bag).reduce((s, n) => s + n, 0), DAY = 86400e3;
// one citizen's things, inside a transaction
export const give = (t, id, item, n) => t.q('INSERT INTO items (citizen_id, item, qty) VALUES ($1, $2, $3) ON CONFLICT (citizen_id, item) DO UPDATE SET qty = items.qty + $3', [id, item, n]);
export async function take(t, id, item, n) { const [r] = await t.q('UPDATE items SET qty = qty - $3 WHERE citizen_id = $1 AND item = $2 AND qty >= $3 RETURNING qty', [id, item, n]); need(r, 'You do not have that any more'); return r.qty; }
export const bagOf = async (db, id) => Object.fromEntries((await db.q('SELECT item, qty FROM items WHERE citizen_id = $1 AND qty > 0', [id])).filter((r) => isGood(r.item)).map((r) => [r.item, r.qty]));

const methods = {
  async reloadBag(p) { p.bag = await bagOf(this.db, p.id); this.send(p, { t: 'bag', bag: p.bag, wear: p.wear, room: carryOf(p.wear) }); },
  roomFor(p, n) { need(count(p.bag) + n <= carryOf(p.wear), p.wear.b ? 'You cannot carry more' : 'You cannot carry more. A backpack helps.'); },
  async loadShops() { this.shops = (await this.db.q('SELECT s.id, s.owner, s.kind, s.name, s.until, c.name AS owner_name FROM shops s LEFT JOIN citizens c ON c.id = s.owner ORDER BY s.id')).map((r) => ({ id: r.id, owner: r.owner, ownerName: r.owner_name, kind: r.kind || COOP[r.id], name: r.name, until: r.until ? +new Date(r.until) : 0 })); },
  shopList() { return this.shops.map(({ id, owner, ownerName, kind, name }) => ({ id, owner, ownerName, kind, name })); },
  async shopsChanged() { await this.loadShops(); this.all({ t: 'shops', list: this.shopList() }); },
  async showShop(p, id) {
    const s = this.shops[id], mine = s.owner === p.id; let goods, extra = {};
    if (!s.owner) goods = (COOP_LIST[id] || goodsOf(s.kind)).map((k) => ({ item: k, price: GOODS[k].price, qty: null }));
    else { goods = (await this.db.q('SELECT item, price, qty FROM shopstock WHERE shop = $1 ORDER BY item', [id])).filter((g) => isGood(g.item)); if (mine) { const [t] = await this.db.q('SELECT till FROM shops WHERE id = $1', [id]); extra = { mine: { till: t.till, until: s.until, coming: await this.db.q('SELECT item, sum(qty)::int AS qty FROM freight WHERE shop = $1 GROUP BY item', [id]) } }; } }
    this.send(p, { t: 'shop', id, kind: s.kind, name: s.name, owner: s.owner, ownerName: s.ownerName, goods, rent: this.rentOf(p), ...extra });
  },
  rentOf(p) { return Math.round((RENT * this.policy.rent * (p?.diplomas?.has('trade') ? 0.9 : 1)) / 100); },
  // goods that arrive go on the shelf
  async stockUp(shop) { await this.db.tx(async (t) => { const l = await t.q('DELETE FROM freight WHERE shop = $1 RETURNING item, qty', [shop]); for (const f of l) await t.q('INSERT INTO shopstock (shop, item, qty, price) VALUES ($1, $2, $3, $4) ON CONFLICT (shop, item) DO UPDATE SET qty = shopstock.qty + $3', [shop, f.item, f.qty, GOODS[f.item].price]); }); const s = this.shops[shop], o = s.owner && this.players.get(s.owner); if (o) this.toast(o, `Goods arrived at ${s.name}`, 'good'); },
  async sale(t, shop, item, n, id) { // takes n off the shelf, puts the money in the till, and the tax aside
    await t.q('SELECT id FROM shops WHERE id = $1 FOR UPDATE', [shop]); // every deal locks the shop first, then the citizen, then the city
    const [g] = await t.q('UPDATE shopstock SET qty = qty - $3 WHERE shop = $1 AND item = $2 AND qty >= $3 RETURNING price', [shop, item, n]); need(g, 'That is sold out'); const cost = g.price * n, tax = Math.round((cost * this.policy.sales) / 100);
    const money = id ? await bank.change(t, id, -cost, `${this.shops[shop].name}: ${GOODS[item].name}${n > 1 ? ` x${n}` : ''}`) : 0; await t.q('UPDATE shops SET till = till + $2 WHERE id = $1', [shop, cost - tax]); if (tax) await bank.treasury(t, tax, 'sales'); return { money, cost };
  },
  async endRent(id, why) {
    const s = this.shops[id]; if (!s.owner) return; const back = await this.db.tx(async (t) => {
      const [r] = await t.q('SELECT owner, till FROM shops WHERE id = $1 FOR UPDATE', [id]); const l = [...(await t.q('DELETE FROM shopstock WHERE shop = $1 RETURNING item, qty', [id])), ...(await t.q('DELETE FROM freight WHERE shop = $1 RETURNING item, qty', [id]))]; const half = Math.floor(l.reduce((n, g) => n + (GOODS[g.item]?.cost || 0) * g.qty, 0) / 2), sum = r.till + half;
      const money = sum ? await bank.change(t, r.owner, sum, `Closed ${s.name}: till and half of the stock`) : null; if (half) await bank.treasury(t, -half, 'rent'); await t.q('UPDATE shops SET owner = NULL, kind = NULL, name = NULL, until = NULL, till = 0 WHERE id = $1', [id]); return { sum, money };
    });
    for (const [k, c] of this.calls) if (c.kind === 'freight' && c.shop === id) this.endCall(c, 'The shop closed'); const p = this.players.get(s.owner); if (p && back.money !== null) { p.money = back.money; this.me(p); } await this.tell(s.owner, `${s.name} is closed`, `${why} You got ${back.sum} for the till and half of what your stock cost.`); await this.shopsChanged();
  },
  strong(p) { return p.food > 15 && p.drink > 15; }, // only then wounds heal by themselves
  saveCar(v) { if (v.garage && v.cond !== undefined) return this.db.q('UPDATE cars SET cond = $2 WHERE id = $1', [v.garage, Math.max(0, v.cond)]); return null; },
  wearDown(v, n) { if (v.cond === undefined || !(n > 0)) return; const a = v.cond; v.cond = Math.max(0, a - n); if (Math.floor(a / 5) !== Math.floor(v.cond / 5)) { for (const id of v.seats) { const q = id && this.players.get(id); if (q) this.send(q, { t: 'cond', v: v.id, c: Math.round(v.cond) }); } const o = this.players.get(v.owner), g = o?.garage.find((x) => x.id === v.garage); if (g) { g.cond = v.cond; if (a >= 30 && v.cond < 30) this.toast(o, 'Your car needs a repair. It is getting slow.', 'bad'); } } },
};
const atShop = (p, id) => { need(whole(id, 0, 5), 'No such shop'); const r = roomAt(p.x, p.z); need((r && r.shop === id) || dist(p, SHOPS[id].front) < 6, 'Go into the shop'); };
const own = (g, p, id) => { atShop(p, id); need(g.shops[id].owner === p.id, 'That is not your shop'); };
export { SHOPS };
export default {
  methods,
  async start(g) { await g.loadShops(); g.passer = [0, 0, 0, 0, 0, 0].map((_, i) => Date.now() + i * 40000); },
  hello(g, p, o) { o.shops = g.shopList(); o.bag = p.bag; },
  async join(g, p, c) { p.food = c.food; p.drink = c.drink; p.wear = Object.fromEntries(Object.entries(c.wear || {}).filter(([k, v]) => WEAR[k] && isGood(v))); p.bag = await bagOf(g.db, p.id); for (const x of await g.db.q('SELECT id, cond FROM cars WHERE citizen_id = $1', [p.id])) { const v = p.garage.find((q) => q.id === x.id); if (v) v.cond = x.cond; } },
  me(g, p, m) { m.food = Math.round(p.food); m.drink = Math.round(p.drink); m.shop = g.shops.find((s) => s.owner === p.id)?.id ?? null; m.cars = p.garage.map((c) => ({ ...c, cond: Math.round(c.cond ?? 100) })); },
  card(g, p, c) { if (Object.keys(p.wear || {}).length) c.wear = p.wear; },
  holdCheck(g, p, c) { if (c.kind === 'freight' && c.step === 1) need(g.shops[c.shop].owner, 'That shop has closed'); },
  async stepDone(g, p, c) { if (c.kind === 'freight') { if (c.step === 0) g.toast(p, `Loaded. ${g.shops[c.shop].name} on Market Row is waiting.`, 'good'); else await g.stockUp(c.shop); } if (c.kind === 'breakdown') { const v = g.cars.get(c.car); if (v) { v.cond = Math.max(v.cond, 60); const o = g.players.get(v.owner), k = o?.garage.find((x) => x.id === v.garage); if (k) { k.cond = v.cond; g.me(o); g.toast(o, `${p.name} got your car going again`, 'good'); } await g.saveCar(v); } } },
  tick(g, now, dt) {
    if (g.tick % 10 === 0) for (const p of g.players.values()) {
      if (p.jail > 0 || now - p.seen > 300000) continue; const f = Math.ceil(p.food / 5) + Math.ceil(p.drink / 5) * 100; p.food = Math.max(0, p.food - NEEDS.food); p.drink = Math.max(0, p.drink - NEEDS.drink); if ((!p.food || !p.drink) && p.hp > 35 && !p.downed) p.hp = Math.max(35, p.hp - 0.4); // hunger makes weak, it never knocks anyone down
      if (Math.ceil(p.food / 5) + Math.ceil(p.drink / 5) * 100 !== f) { g.me(p); if (Math.min(p.food, p.drink) <= 15 && !p.hungry) { p.hungry = true; g.toast(p, p.food < p.drink ? 'You are hungry. Market Row sells food.' : 'You are thirsty. Market Row sells drinks.', 'bad'); } if (Math.min(p.food, p.drink) > 25) p.hungry = false; }
    }
    if (g.tick % 100 === 0 && !g.shopBusy) g.shopBusy = (async () => {
      for (const s of g.shops) {
        if (!s.owner) continue; if (s.until < now) { await g.endRent(s.id, 'The rent ran out.'); continue; }
        // passers-by buy a little too, while the city is awake
        if (now > g.passer[s.id] && g.players.size) { g.passer[s.id] = now + 200000 + Math.random() * 80000; const l = (await g.db.q('SELECT item, price FROM shopstock WHERE shop = $1 AND qty > 0', [s.id])).filter((x) => isGood(x.item) && x.price <= GOODS[x.item].price * (0.8 + Math.random() * 0.5) && x.price < 200); if (l.length) await g.db.tx((t) => g.sale(t, s.id, pickOf(l).item, 1, null)).catch((e) => { if (!(e instanceof Refused)) throw e; }); }
        const [f] = await g.db.q('SELECT min(at) AS at FROM freight WHERE shop = $1', [s.id]); if (f.at) { const age = now - +new Date(f.at), c = [...g.calls.values()].find((x) => x.kind === 'freight' && x.shop === s.id); if (!c && age < 540000) { const y = PLACES.courier.yard; g.addCall('freight', { x: y.x, z: y.z, shop: s.id, goal: { x: SHOPS[s.id].front.x, z: SHOPS[s.id].front.z }, place: s.name, note: 'Load at the Roads & Traffic Depot yard' }); } if ((!c || !c.taken) && age > (g.onDuty('courier').length ? 600000 : 150000)) { if (c) g.endCall(c, 'The wholesaler brought it'); await g.stockUp(s.id); } }
      }
    })().catch((e) => g.log('shops failed', e)).finally(() => { g.shopBusy = null; });
  },
  async stop(g) { await g.shopBusy; for (const v of g.cars.values()) await g.saveCar(v); },
  async leave(g, p) { for (const c of p.garage) if (c.cond !== undefined) g.db.q('UPDATE cars SET cond = $2 WHERE id = $1', [c.id, c.cond]).catch(() => {}); },
  holds: {
    repair(p, m) { const v = this.cars.get(m.id); need(v?.garage && v.cond !== undefined, 'That car does not need you'); need(v.cond < 95, 'This car is in good shape'); need(p.bag.repairkit > 0, 'You need a repair kit. Shops sell them.'); return { act: 'Repairing the car', s: 6, r: 4.5, spot: () => (this.cars.has(v.id) ? v : null), done: async () => { await this.db.tx((t) => take(t, p.id, 'repairkit', 1)); v.cond = 100; await this.saveCar(v); const o = this.players.get(v.owner), g = o?.garage.find((x) => x.id === v.garage); if (g) { g.cond = 100; this.me(o); if (o !== p) this.toast(o, `${p.name} repaired your car`, 'good'); } await this.reloadBag(p); this.toast(p, 'As good as new', 'good'); } }; },
  },
  actions: {
    async shop(p, m) { atShop(p, m.id); await this.showShop(p, m.id); },
    async buy(p, m) {
      atShop(p, m.id); need(isGood(m.item) && whole(m.n, 1, 20), 'Choose what to buy'); const s = this.shops[m.id], G = GOODS[m.item]; this.roomFor(p, m.n); let r;
      if (!s.owner) { need((COOP_LIST[s.id] || goodsOf(s.kind)).includes(m.item), 'This shop does not sell that'); r = await this.db.tx(async (t) => { const money = await bank.change(t, p.id, -G.price * m.n, `${G.name}${m.n > 1 ? ` x${m.n}` : ''}`); await bank.treasury(t, G.price * m.n, 'sales'); await give(t, p.id, m.item, m.n); return { money, cost: G.price * m.n }; }); }
      else r = await this.db.tx(async (t) => { const x = await this.sale(t, s.id, m.item, m.n, p.id); await give(t, p.id, m.item, m.n); return x; });
      p.money = r.money; this.me(p); await this.reloadBag(p); this.toast(p, `${G.name}${m.n > 1 ? ` x${m.n}` : ''} for ${r.cost}`, 'good'); await this.showShop(p, s.id);
    },
    async rent(p, m) {
      atShop(p, m.id); need(whole(m.days, 1, MAX_DAYS), `Rent for 1 to ${MAX_DAYS} days`); const s = this.shops[m.id], mine = s.owner === p.id; need(mine || !s.owner, 'Someone has this shop already'); need(p.trade?.state === 'active', 'You need a trade licence from City Hall first'); need(mine || Object.hasOwn(SHOP_KINDS, m.kind), 'Choose what you want to sell'); need(mine || !this.shops.some((x) => x.owner === p.id), 'You have a shop already');
      const from = mine ? s.until : Date.now(); need(from + m.days * DAY <= Date.now() + MAX_DAYS * DAY + 1000, `You can pay at most ${MAX_DAYS} days ahead`); const cost = this.rentOf(p) * m.days;
      p.money = await this.db.tx(async (t) => { await t.q('SELECT id FROM shops WHERE id = $1 FOR UPDATE', [m.id]); const c = await bank.change(t, p.id, -cost, `Shop rent, ${m.days} ${m.days === 1 ? 'day' : 'days'}`); await bank.treasury(t, cost, 'rent'); const [r] = await t.q('UPDATE shops SET owner = $2, kind = $3, name = $4, until = $5 WHERE id = $1 AND (owner IS NULL OR owner = $2) RETURNING id', [m.id, p.id, mine ? s.kind : m.kind, p.trade.name, new Date(from + m.days * DAY)]); need(r, 'Someone was faster'); return c; });
      await this.shopsChanged(); this.me(p); this.toast(p, mine ? 'Rent paid' : `${p.trade.name} is yours. Order your first goods.`, 'good'); await this.showShop(p, m.id);
    },
    async closeShop(p, m) { own(this, p, m.id); await this.endRent(m.id, 'You gave it back.'); this.me(p); },
    async order(p, m) {
      own(this, p, m.id); const s = this.shops[m.id]; need(isGood(m.item) && GOODS[m.item].kind === s.kind && whole(m.n, 1, SHELF_MAX), 'Your shop does not sell that'); const [q] = await this.db.q('SELECT (SELECT coalesce(sum(qty), 0)::int FROM shopstock WHERE shop = $1 AND item = $2) + (SELECT coalesce(sum(qty), 0)::int FROM freight WHERE shop = $1 AND item = $2) AS n', [m.id, m.item]); need(q.n + m.n <= SHELF_MAX, `There is room for ${SHELF_MAX} of each`); const cost = GOODS[m.item].cost * m.n;
      p.money = await this.db.tx(async (t) => { const c = await bank.change(t, p.id, -cost, `Wholesale: ${GOODS[m.item].name} x${m.n}`); await bank.treasury(t, cost, 'other'); await t.q('INSERT INTO freight (shop, item, qty) VALUES ($1, $2, $3)', [m.id, m.item, m.n]); return c; }); this.me(p); this.toast(p, this.onDuty('courier').length ? 'Ordered. A courier brings it.' : 'Ordered. It arrives in two or three minutes.', 'good'); await this.showShop(p, m.id);
    },
    async price(p, m) { own(this, p, m.id); need(isGood(m.item), 'Choose something you sell'); const [a, b] = priceRange(m.item); need(whole(m.price, a, b), `The price can be ${a} to ${b}`); await this.db.q('UPDATE shopstock SET price = $3 WHERE shop = $1 AND item = $2', [m.id, m.item, m.price]); await this.showShop(p, m.id); },
    async emptyTill(p, m) { own(this, p, m.id); p.money = await this.db.tx(async (t) => { const [r] = await t.q('SELECT till FROM shops WHERE id = $1 FOR UPDATE', [m.id]); need(r.till > 0, 'The till is empty'); await t.q('UPDATE shops SET till = 0 WHERE id = $1', [m.id]); return bank.change(t, p.id, r.till, `Takings of ${this.shops[m.id].name}`); }); this.me(p); await this.showShop(p, m.id); },
    async use(p, m) {
      need(isGood(m.item) && p.bag[m.item] > 0, 'You do not have that'); const G = GOODS[m.item];
      if (G.wear) { const slot = G.wear, old = p.wear[slot]; await this.db.tx(async (t) => { await take(t, p.id, m.item, 1); if (old) await give(t, p.id, old, 1); await t.q('UPDATE citizens SET wear = $2::jsonb WHERE id = $1', [p.id, JSON.stringify({ ...p.wear, [slot]: m.item })]); }); p.wear = { ...p.wear, [slot]: m.item }; this.all({ t: 'who', who: this.card(p) }); await this.reloadBag(p); return; }
      if (G.food || G.drink || G.hp) { const now = Date.now(); need(now - (p.ateAt || 0) > 1500, 'One at a time'); if (G.hp) { need(p.hp < 95, 'You are fine'); need(now - (p.aidAt || 0) > 30000, 'Give it a moment to work'); } else need((G.food && p.food < 97) || (G.drink && p.drink < 97), 'You have had enough'); await this.db.tx((t) => take(t, p.id, m.item, 1)); p.ateAt = now; if (G.hp) p.aidAt = now; p.food = Math.min(100, p.food + (G.food || 0)); p.drink = Math.min(100, p.drink + (G.drink || 0)); p.hp = Math.min(100, p.hp + (G.hp || 0)); this.me(p); await this.reloadBag(p); return; }
      if (m.item === 'polish') { const v = [...this.cars.values()].find((x) => x.owner === p.id && x.cond !== undefined && dist(p, x) < 6); need(v, 'Stand next to your own car'); need(v.cond < 95, 'This car is in good shape'); await this.db.tx((t) => take(t, p.id, 'polish', 1)); v.cond = Math.min(100, v.cond + 30); const g = p.garage.find((x) => x.id === v.garage); if (g) g.cond = v.cond; await this.saveCar(v); this.me(p); await this.reloadBag(p); this.toast(p, 'It runs better already', 'good'); return; }
      need(G.kind === 'furniture', m.item === 'repairkit' ? 'Stand next to a car and hold E' : 'Choose a colour for it'); this.toast(p, 'It is waiting in your building list, on your plot');
    },
    async takeOff(p, m) { need(Object.hasOwn(WEAR, m.slot) && p.wear[m.slot], 'You are not wearing that'); const rest = { ...p.wear }; delete rest[m.slot]; need(count(p.bag) + 1 <= carryOf(rest), 'Your hands are full: put something away first'); await this.db.tx(async (t) => { await give(t, p.id, p.wear[m.slot], 1); await t.q('UPDATE citizens SET wear = $2::jsonb WHERE id = $1', [p.id, JSON.stringify(rest)]); }); p.wear = rest; this.all({ t: 'who', who: this.card(p) }); await this.reloadBag(p); },
    async throwAway(p, m) { need(isGood(m.item) && p.bag[m.item] > 0, 'You do not have that'); await this.db.tx((t) => take(t, p.id, m.item, 1)); await this.reloadBag(p); },
    async paintCar(p, m) { need(p.bag.paint > 0, 'You need car paint. Shops sell it.'); need(whole(m.color, 0, CAR_COLORS.length - 1), 'Choose a colour'); const v = [...this.cars.values()].find((x) => x.owner === p.id && x.garage && dist(p, x) < 6); need(v && !v.seats.some(Boolean), 'Stand next to your own empty car'); await this.db.tx(async (t) => { await take(t, p.id, 'paint', 1); await t.q('UPDATE cars SET color = $2 WHERE id = $1', [v.garage, m.color]); }); const g = p.garage.find((x) => x.id === v.garage); if (g) g.color = m.color; const { x, z, h, cond } = v; this.cars.delete(v.id); this.addCar({ type: v.type, color: m.color, x, z, h, owner: p.id, garage: v.garage, cond }); this.me(p); await this.reloadBag(p); this.toast(p, 'A fresh coat of paint', 'good'); },
    bump(p, m) { const v = p.car && this.cars.get(p.car); if (!v || p.seat || typeof m.f !== 'number' || !(m.f > 3)) return; const now = Date.now(); if (now - (v.bumpAt || 0) < 700) return; v.bumpAt = now; this.wearDown(v, Math.min(25, (m.f - 3) * 1.1)); },
  },
};
export { WEARS, slowOf };
