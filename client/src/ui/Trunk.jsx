// The trunk of a vehicle beside the bag, and what the police do before they look into one.
import React, { useEffect, useState } from 'react';
import { GOODS, carryOf } from '../../../shared/goods.js';
import { SEARCH, SEARCH_RANK } from '../../../shared/trunk.js';
import { CARS } from '../../../shared/catalog.js';
import { set, useStore } from '../store.js';
import { Icon, Nothing, Panel, Wait } from './parts.jsx';
import { Thing } from './Business.jsx';

const close = () => set({ panel: null, target: null }), many = (o) => Object.values(o).reduce((s, n) => s + n, 0);
const STEPS = [[1, 'One'], [5, 'Five'], [Infinity, 'All of it']];
// one side of the window. A thing goes over with a press, or is dragged there
function Side({ title, items, max, to, step, onMove, hint }) {
  const [over, setOver] = useState(false), n = many(items), list = Object.entries(items), can = !!to; const drop = (e) => { e.preventDefault(); setOver(false); try { const d = JSON.parse(e.dataTransfer.getData('text/plain')); if (d.from !== title && d.item) onMove(d.item, d.has, d.to); } catch { /* something else was dropped */ } };
  return <section className={`stow ${over ? 'over' : ''}`} aria-label={title} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}><h3>{title}</h3><div className={`load ${n >= max ? 'full' : ''}`}><span>{n} of {max}</span><i><u style={{ width: `${Math.min(100, max ? (n / max) * 100 : 100)}%` }} /></i></div>
    {list.length ? <div className="squares">{list.map(([k, q]) => <button key={k} className="square" disabled={!can} draggable={can} onDragStart={(e) => e.dataTransfer.setData('text/plain', JSON.stringify({ item: k, has: q, from: title, to }))} aria-label={`${GOODS[k].name}, ${q}. ${can ? hint : ''}`} onClick={() => onMove(k, q, to)}><Thing id={k} />{q > 1 && <b>{q}</b>}<span>{GOODS[k].name}</span></button>)}</div> : <p className="note">Nothing in here.</p>}</section>;
}
const ago = (at) => { const m = Math.round((Date.now() - at) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`; };
export function Trunk({ g }) {
  const t = useStore((s) => s.trunk), aim = useStore((s) => s.target), bag = useStore((s) => s.bag) || {}, wear = useStore((s) => s.wear) || {}, [step, setStep] = useState(1);
  useEffect(() => { if (aim && (aim.v || aim.car)) g.net.send({ t: 'trunk', ...(aim.car ? { car: aim.car } : { v: aim.v }) }); return () => { set({ trunk: null }); g.net.send({ t: 'trunkEnd' }); }; }, []);
  if (!t) return <Panel wide title="Trunk" onClose={close}><Wait>The trunk opens.</Wait></Panel>;
  const free = Math.max(0, t.space - many(t.items)), room = Math.max(0, carryOf(wear) - many(bag)), move = (item, has, to) => { const n = Math.min(step, has, to === 'in' ? free : room); g.net.send({ t: 'trunkMove', key: t.key, item, n: Math.max(1, n), to }); };
  if (t.search) return <Panel wide title={t.name} sub={SEARCH[t.search]} onClose={close}><Side title="In the trunk" items={t.items} max={t.space} to={null} onMove={() => {}} /><p className="note">You can only look. The owner is told that you opened it, and it is written down.</p></Panel>;
  return <Panel wide title={t.name} sub={t.org ? 'Everybody in your team shares it, in all your vehicles.' : 'Your things stay in this car, wherever it is.'} onClose={close}>
    <div className="choices" role="group" aria-label="How many at once">{STEPS.map(([n, x]) => <button key={x} aria-pressed={n === step} onClick={() => setStep(n)}>{x}</button>)}</div>
    <div className="stows"><Side title="Your bag" items={bag} max={carryOf(wear)} to={t.puts ? 'in' : null} hint="Put it into the trunk" onMove={move} /><Side title="Trunk" items={t.items} max={t.space} to={t.takes ? 'out' : null} hint="Take it out" onMove={move} /></div>
    {t.org && !t.takes && <p className="note">Trainees put things in. Taking them out needs the next rank.</p>}
    {t.log?.length > 0 && <><h3>Last changes</h3><ul className="ledger">{t.log.map((l, i) => <li key={i}><span>{GOODS[l.item].name}<small>{l.name} (#{l.id}), {ago(l.at)}</small></span><b className={l.n > 0 ? 'plus' : 'minus'}>{l.n > 0 ? `${l.n} in` : `${-l.n} out`}</b></li>)}</ul></>}</Panel>;
}
// the police at the back of somebody's car
export function Search({ g }) {
  const aim = useStore((s) => s.target), me = useStore((s) => s.me), type = useStore((s) => s.target?.type); const go = (o) => { g.net.send({ t: 'trunkSearch', v: aim?.v, ...o }); close(); };
  if (!aim?.v) return <Panel title="Look into the trunk" onClose={close}><Nothing icon="car" title="No car here">Stand at the back of a car.</Nothing></Panel>;
  return <Panel title="Look into the trunk" sub={CARS[type]?.name} onClose={close} foot={<><button className="btn ghost" onClick={close}>Leave it</button><button className="btn" onClick={() => go({})}><Icon name="search" /> Look inside</button></>}><p>You need a reason: its driver or owner is wanted, or somebody with a key says yes. Whoever stands near with a key is asked.</p><p className="note">The owner always reads that you did it, and the search is written down.</p>{me.rank >= SEARCH_RANK && <button className="btn ghost" onClick={() => go({ order: true })}><Icon name="shield" /> Order it as a senior officer</button>}</Panel>;
}
// an officer asks somebody with a key
export function PleaAsk({ g }) {
  const p = useStore((s) => s.plea), end = () => set({ plea: null }); useEffect(() => { if (!p) return undefined; const t = setTimeout(end, Math.max(0, p.left)); return () => clearTimeout(t); }, [p]); if (!p) return null; const say = (ok) => { g.net.send({ t: 'trunkLet', v: p.v, ok }); end(); };
  return <div className="ask" role="dialog" aria-label="The police ask"><b>Officer {p.name} (#{p.by}) asks to look into the trunk of the {p.car}</b><div><button className="btn small" onClick={() => say(true)}>Yes, look</button><button className="btn small ghost" onClick={() => say(false)}>No</button></div></div>;
}
