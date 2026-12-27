// The racks of a clothes shop: one card for each cut, with its colours, sorted by the place on the body.
import React, { useState } from 'react';
import { GOODS, WEAR } from '../../../shared/goods.js';
import { DYES, DYE_NAMES, canWear } from '../../../shared/clothes.js';
import { useStore } from '../store.js';
import { Money } from './parts.jsx';
import { Thing } from './Business.jsx';

export function Slots({ value, onChange }) { return <div className="choices">{Object.entries(WEAR).map(([k, t]) => <button key={k} aria-pressed={k === value} onClick={() => onChange(k)}>{t}</button>)}</div>; }
function Cut({ list, cash, onBuy }) {
  const [at, setAt] = useState(0), x = list[Math.min(at, list.length - 1)], G = GOODS[x.item], left = x.qty !== null && x.qty < 6 ? `${x.qty} left` : '';
  return <div className="cut"><Thing id={x.item} /><span>{GOODS[x.item].name}</span>
    <div className="dots">{list.length > 1 && list.map((y, i) => <button key={y.item} aria-pressed={i === at} aria-label={GOODS[y.item].dye === undefined ? 'As it comes' : DYE_NAMES[GOODS[y.item].dye]} title={GOODS[y.item].dye === undefined ? 'As it comes' : DYE_NAMES[GOODS[y.item].dye]} style={{ background: GOODS[y.item].dye === undefined ? 'conic-gradient(#d9d4c8 0 50%, #8d8a86 0)' : DYES[GOODS[y.item].dye] }} onClick={() => setAt(i)} />)}</div>
    <button className="btn small" disabled={cash < x.price} aria-label={`Buy ${G.name}`} onClick={() => onBuy(x)}>Buy <Money n={x.price} size={14} /></button>{left && <small>{left}</small>}</div>;
}
export function Racks({ g, s }) {
  const [slot, setSlot] = useState('t'), cash = useStore((x) => x.me.money), look = useStore((x) => x.you.look), cuts = {};
  for (const x of s.goods) { const G = GOODS[x.item]; if (x.qty !== 0 && G.wear === slot && canWear(x.item, look)) (cuts[G.cut] ||= []).push(x); }
  return <><Slots value={slot} onChange={setSlot} /><div className="racks">{Object.entries(cuts).map(([k, l]) => <Cut key={k} list={l} cash={cash} onBuy={(x) => g.net.send({ t: 'buy', id: s.id, item: x.item, n: 1, price: x.price })} />)}{!Object.keys(cuts).length && <p className="note">Nothing on this rack today.</p>}</div></>;
}
