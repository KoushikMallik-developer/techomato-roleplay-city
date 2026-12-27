// Two stores side by side: your inventory and another one. A thing goes over with a press or a click, with A on the controller, or is dragged there with the mouse. Used by the trunk; any other store can use it too.
import React, { useState } from 'react';
import { GOODS } from '../../../shared/goods.js';
import { useStore } from '../store.js';
import { Icon } from './parts.jsx';
import { Thing } from './Business.jsx';

export const many = (o) => Object.values(o).reduce((s, n) => s + n, 0);
const STEPS = [[1, 'One'], [5, 'Five'], [Infinity, 'All of it']];
// max: how much fits. to: where a pressed thing goes, null when it has to stay. room: how much still fits over there
function Side({ title, icon, items, max, to, room, full, step, onMove, other }) {
  const [over, setOver] = useState(false), n = many(items), list = Object.entries(items).filter(([, q]) => q > 0), can = !!to && room > 0, blank = Math.max(0, Math.min(12, max || 0) - list.length);
  const drop = (e) => { e.preventDefault(); setOver(false); try { const d = JSON.parse(e.dataTransfer.getData('text/plain')); if (d.from !== title && GOODS[d.item] && d.to) onMove(d.item, d.has, d.to); } catch { /* something else was dropped */ } };
  return <section className={`stow ${over ? 'over' : ''}`} aria-label={title} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
    <h3><Icon name={icon} size={20} />{title}</h3><div className={`load ${n >= max ? 'full' : ''}`}><span>{n} of {max}</span><i><u style={{ width: `${Math.min(100, max ? (n / max) * 100 : 100)}%` }} /></i></div>
    <div className="squares">{list.map(([k, q]) => <button key={k} className="square" disabled={!can} draggable={can} onDragStart={(e) => e.dataTransfer.setData('text/plain', JSON.stringify({ item: k, has: q, from: title, to }))} aria-label={`${GOODS[k].name}, ${q}. ${can ? `Move ${Math.min(step, q, room)} to ${other}` : ''}`} onClick={() => onMove(k, q, to)}><Thing id={k} />{q > 1 && <b>{q}</b>}<span>{GOODS[k].name}</span></button>)}{Array.from({ length: blank }, (_, i) => <i key={i} className="square" />)}</div>
    {to && room <= 0 && list.length > 0 && <p className="note">{full}</p>}</section>;
}
// a, b: { title, icon, items, max, to } ; onMove(item, how many, to)
export function Stores({ a, b, onMove }) {
  const [step, setStep] = useState(1), how = useStore((s) => s.how), left = (q) => Math.max(0, q.max - many(q.items)), move = (item, has, to) => { const n = Math.min(step, has, to === a.to ? left(b) : left(a)); if (n > 0) onMove(item, n, to); };
  return <div className="stores">{(a.to || b.to) && <div className="stepper"><div className="choices" role="group" aria-label="How many at once">{STEPS.map(([n, x]) => <button key={x} aria-pressed={n === step} onClick={() => setStep(n)}>{x}</button>)}</div><p className="note">{how === 'touch' ? 'Tap a thing to move it to the other side.' : how === 'pad' ? 'Press A on a thing to move it to the other side.' : 'Click a thing to move it to the other side, or drag it there.'}</p></div>}
    <div className="stows"><Side {...a} room={left(b)} full={`No room left: ${b.title.toLowerCase()} is full.`} other={b.title} step={step} onMove={move} /><Side {...b} room={left(a)} full="No room left in your inventory." other={a.title} step={step} onMove={move} /></div></div>;
}
