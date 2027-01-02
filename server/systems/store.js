// The general store of the city: always open, nobody can rent it. Things go into a basket and are paid together at the self checkout.
import { PLACES } from '../../shared/city.js';
import { GOODS, STORE, BASKET } from '../../shared/goods.js';
import * as bank from '../bank.js';
import { give } from './goods.js';
import { need, dist, whole } from './util.js';

const inStore = (p) => need(!p.dim && !p.car && [PLACES.store.till, ...PLACES.store.shelves, PLACES.mall.till, ...PLACES.mall.shelves].some((q) => dist(p, q) < 3.6), 'Go into the general store, or into the mall');
export default {
  methods: {
    // a little dearer than the shops, so that renting one stays worthwhile
    storePrice(k) { return Math.max(1, Math.ceil((GOODS[k].price * this.conf.store) / 100)); },
    storeList() { const off = new Set(this.conf.storeOff || []); return Object.keys(STORE).flatMap((s) => STORE[s]).filter((k) => !off.has(k)); },
    showStore(p) { this.send(p, { t: 'store', goods: this.storeList().map((k) => [k, this.storePrice(k)]) }); },
  },
  actions: {
    store(p) { inStore(p); this.showStore(p); },
    async storeBuy(p, m) {
      inStore(p); need(m.list && typeof m.list === 'object' && !Array.isArray(m.list), 'Your basket is empty'); const list = Object.entries(m.list); need(list.length > 0 && list.length <= BASKET, 'Your basket is empty'); const sold = new Set(this.storeList()); let n = 0, sum = 0;
      for (const [k, q] of list) { need(sold.has(k), 'The store does not sell that'); need(whole(q, 1, BASKET), 'Choose how many'); n += q; sum += q * this.storePrice(k); }
      if (m.total !== sum) { this.showStore(p); need(false, `The prices have just changed. Now it is ${sum}.`); } this.roomFor(p, n);
      await this.db.tx(async (t) => { await bank.change(t, p.id, -sum, n === 1 ? `General store: ${GOODS[list[0][0]].name}` : `General store: ${n} things`); await bank.treasury(t, sum, 'sales'); for (const [k, q] of list.sort(([a], [b]) => (a < b ? -1 : 1))) await give(t, p.id, k, q); });
      this.me(p); await this.reloadBag(p); this.send(p, { t: 'storeDone', n, sum });
    },
  },
};
