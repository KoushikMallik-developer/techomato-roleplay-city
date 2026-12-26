// Knocked out: the city goes grey, the time runs, and you see who is on the way.
import React, { useEffect, useState } from 'react';
import { set } from '../store.js';
import { Icon, Key, Money } from './parts.jsx';

const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
export function Down({ g, d }) {
  const [, tick] = useState(0); useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 250); return () => clearInterval(t); }, []);
  const since = d.at ? (performance.now() - d.at) / 1000 : 0, left = Math.max(0, Math.ceil(d.left - (d.by ? 0 : Math.min(since, 1.5)))), help = d.by ? `${d.by} is helping you. The time stands still.` : d.medic ? `${d.medic.name} is on the way, ${d.medic.d} m from you.` : d.called ? (d.medics ? `${d.medics} ${d.medics === 1 ? 'medic is' : 'medics are'} on duty and can see where you are.` : 'Nobody from the hospital is on duty right now. Anyone with a medikit can help you.') : 'Medics find you when you call. Anyone with a medikit can help too.';
  return <div className={`knock ${d.by ? 'helped' : ''} ${left <= 10 && !d.by ? 'last' : ''}`} role="alertdialog" aria-label="You are knocked out"><section>
    <h2>You are knocked out</h2><p className="why">{d.why}</p>
    <div className="count" role="timer" aria-live="off">{clock(left)}</div><i className="run"><b style={{ width: `${Math.min(100, (left / d.all) * 100)}%` }} /></i>
    <p className="help">{d.medic || d.by ? <Icon name="heart" size={18} /> : null}{help}</p>
    <div className="rowbtns"><button className="btn big" disabled={d.called} onClick={() => g.net.send({ t: 'callMedic' })}>{d.called ? <><Icon name="check" /> Medics called</> : <><Icon name="phone" /> Call the medical staff <Key k="E" /></>}</button><button className="btn ghost big" onClick={() => set({ typing: true })}><Icon name="chat" /> Talk</button><button className="btn ghost big" onClick={() => set({ panel: 'phone', target: null })}><Icon name="phone" /> Phone</button></div>
    <small>When the time is over you wake up in City Hospital{d.bill > 0 && <>. The treatment costs up to <Money n={d.bill} size={13} /></>}.</small></section></div>;
}
