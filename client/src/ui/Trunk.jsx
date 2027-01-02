// The trunk of a vehicle beside the bag, and what the police do before they look into one.
import React, { useEffect } from 'react';
import { GOODS, carryOf } from '../../../shared/goods.js';
import { SEARCH } from '../../../shared/trunk.js';
import { CARS } from '../../../shared/catalog.js';
import { set, useStore } from '../store.js';
import { Icon, Nothing, Panel, Wait } from './parts.jsx';
import { Thing } from './Business.jsx';
import { Stores, many } from './Stores.jsx';

const close = () => set({ panel: null, target: null });
// what the police see: only to look at
const Look = ({ items, max }) => <div className="stow"><div className="load"><span>{many(items)} of {max}</span><i><u style={{ width: `${Math.min(100, (many(items) / max) * 100)}%` }} /></i></div>{Object.keys(items).length ? <div className="squares">{Object.entries(items).map(([k, q]) => <button key={k} className="square" disabled aria-label={`${GOODS[k].name}, ${q}`}><Thing id={k} />{q > 1 && <b>{q}</b>}<span>{GOODS[k].name}</span></button>)}</div> : <p className="note">Nothing in here.</p>}</div>;
const ago = (at) => { const m = Math.round((Date.now() - at) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`; };
export function Trunk({ g }) {
  const t = useStore((s) => s.trunk), aim = useStore((s) => s.target), bag = useStore((s) => s.bag) || {}, wear = useStore((s) => s.wear) || {};
  useEffect(() => { if (aim && (aim.v || aim.car)) g.net.send({ t: 'trunk', ...(aim.car ? { car: aim.car } : { v: aim.v }) }); return () => { set({ trunk: null }); g.net.send({ t: 'trunkEnd' }); }; }, []);
  if (!t) return <Panel wide title="Trunk" onClose={close}><Wait>The trunk opens.</Wait></Panel>;
  if (t.search) return <Panel wide title={t.name} sub={SEARCH[t.search]} onClose={close}><Look items={t.items} max={t.space} /><p className="note">You can only look. The owner is told that you opened it, and it is written down.</p></Panel>;
  return <Panel wide title={t.name} sub={t.org ? 'Everybody in your team shares it, in all your vehicles.' : 'Your things stay in this car, wherever it is.'} onClose={close}>
    <Stores a={{ title: 'Your inventory', icon: 'bag', items: bag, max: carryOf(wear), to: t.puts ? 'in' : null }} b={{ title: t.org ? 'Shared store' : 'Trunk', icon: 'car', items: t.items, max: t.space, to: t.takes ? 'out' : null }} onMove={(item, n, to) => g.net.send({ t: 'trunkMove', key: t.key, item, n, to })} />
    {t.org && !t.takes && <p className="note">Your rank puts things in. Taking them out is for ranks that may use the team store.</p>}
    {t.log?.length > 0 && <><h3>Last changes</h3><ul className="ledger">{t.log.map((l, i) => <li key={i}><span>{GOODS[l.item].name}<small>{l.name} (#{l.id}), {ago(l.at)}</small></span><b className={l.n > 0 ? 'plus' : 'minus'}>{l.n > 0 ? `${l.n} in` : `${-l.n} out`}</b></li>)}</ul></>}</Panel>;
}
// the police at the back of somebody's car
export function Search({ g }) {
  const aim = useStore((s) => s.target), me = useStore((s) => s.me), type = useStore((s) => s.target?.type); const go = (o) => { g.net.send({ t: 'trunkSearch', v: aim?.v, ...o }); close(); };
  if (!aim?.v) return <Panel title="Look into the trunk" onClose={close}><Nothing icon="car" title="No car here">Stand at the back of a car.</Nothing></Panel>;
  return <Panel title="Look into the trunk" sub={CARS[type]?.name} onClose={close} foot={<><button className="btn ghost" onClick={close}>Leave it</button><button className="btn" onClick={() => go({})}><Icon name="search" /> Look inside</button></>}><p>You need a reason: its driver or owner is wanted, or somebody with a key says yes. Whoever stands near with a key is asked.</p><p className="note">The owner always reads that you did it, and the search is written down.</p>{me.org?.rights.includes('order') && <button className="btn ghost" onClick={() => go({ order: true })}><Icon name="shield" /> Order it as a senior officer</button>}</Panel>;
}
// an officer asks somebody with a key
export function PleaAsk({ g }) {
  const p = useStore((s) => s.plea), end = () => set({ plea: null }); useEffect(() => { if (!p) return undefined; const t = setTimeout(end, Math.max(0, p.left)); return () => clearTimeout(t); }, [p]); if (!p) return null; const say = (ok) => { g.net.send({ t: 'trunkLet', v: p.v, ok }); end(); };
  return <div className="ask" role="dialog" aria-label="The police ask"><b>Officer {p.name} (#{p.by}) asks to look into the trunk of the {p.car}</b><div><button className="btn small" onClick={() => say(true)}>Yes, look</button><button className="btn small ghost" onClick={() => say(false)}>No</button></div></div>;
}
