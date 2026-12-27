// The general store: shelves, a basket, and the self checkout.
import React, { useEffect, useState } from 'react';
import { BASKET, GOODS, STORE, carryOf } from '../../../shared/goods.js';
import { set, useStore } from '../store.js';
import { Panel, Icon, Money, Wait, Nothing } from './parts.jsx';
import { Thing } from './Business.jsx';

const close = () => set({ panel: null, target: null });
export const does = (G) => [G.food && `Food +${G.food}`, G.drink && `Drink +${G.drink}`, G.hp && `Health +${G.hp}`, G.wear === 'b' && 'Room for 16 more things', G.wear && G.wear !== 'b' && 'To wear', G.kind === 'repair' && 'For your car'].filter(Boolean).join(', ');
export function Store({ g }) {
  const s = useStore((x) => x.store), bag = useStore((x) => x.bag) || {}, wear = useStore((x) => x.wear) || {}, funds = useStore((x) => x.me.funds), paid = useStore((x) => x.storeDone), [cart, setCart] = useState({}), [wait, setWait] = useState(false);
  useEffect(() => { set({ storeDone: null }); g.net.send({ t: 'store' }); }, []); useEffect(() => { if (paid) { setCart({}); setWait(false); } }, [paid]); useEffect(() => { setWait(false); }, [s]); if (!s) return <Panel title="General store" onClose={close}><Wait /></Panel>;
  const price = Object.fromEntries(s.goods), list = Object.entries(cart).filter(([k, n]) => n > 0 && price[k]), n = list.reduce((a, [, q]) => a + q, 0), sum = list.reduce((a, [k, q]) => a + q * price[k], 0), room = carryOf(wear) - Object.values(bag).reduce((a, q) => a + q, 0), put = (k, d) => { set({ storeDone: null }); setCart((c) => ({ ...c, [k]: Math.max(0, Math.min(BASKET, (c[k] || 0) + d)) })); }, why = n > room ? `You can carry ${Math.max(0, room)} more things` : sum > funds ? `You need ${sum - funds} more` : n > BASKET ? `${BASKET} things fit in the basket` : null;
  const pay = () => { setWait(true); g.net.send({ t: 'storeBuy', list: Object.fromEntries(list), total: sum }); setTimeout(() => setWait(false), 4000); };
  return <Panel wide kind="storep" title="Chandni General Store" sub="Always open. Put things into the basket and pay at the self checkout." onClose={close} foot={<div className="paybar"><span><b>{n === 0 ? (paid ? `Paid. ${paid.n === 1 ? 'It is' : `${paid.n} things are`} in your inventory.` : 'Your basket is empty') : `${n} ${n === 1 ? 'thing' : 'things'}`}</b>{why && n > 0 ? <small className="warm">{why}</small> : n > 0 && <small>{list.map(([k, q]) => `${GOODS[k].name}${q > 1 ? ` x${q}` : ''}`).join(', ')}</small>}</span>{n > 0 && <button className="btn ghost" onClick={() => setCart({})}>Empty it</button>}<button className="btn" disabled={!n || !!why || wait} onClick={pay}>Pay <Money n={sum} /></button></div>}>
    {!s.goods.length && <Nothing icon="bag" title="The shelves are empty">Come back a little later.</Nothing>}
    {Object.entries(STORE).map(([name, all]) => { const here = all.filter((k) => price[k]); return here.length ? <section key={name} className="aisle"><h3>{name}</h3><div className="goods">{here.map((k) => <div key={k} className={`ware1 ${cart[k] ? 'in' : ''}`}><Thing id={k} /><span>{GOODS[k].name}</span><small>{does(GOODS[k])}</small><div className="tally"><Money n={price[k]} />{cart[k] > 0 && <button aria-label={`One ${GOODS[k].name} less`} onClick={() => put(k, -1)}>−</button>}{cart[k] > 0 && <b>{cart[k]}</b>}<button aria-label={`${GOODS[k].name} into the basket`} onClick={() => put(k, 1)}>+</button></div></div>)}</div></section> : null; })}</Panel>;
}
