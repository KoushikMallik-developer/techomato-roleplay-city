// Feeling ill, and the pharmacy that helps. Medicines have invented names, and nobody dies of anything here.
import React, { useEffect, useState } from 'react';
import { set, useStore } from '../store.js';
import { Icon, Money, Nothing, Panel, Wait, money } from './parts.jsx';
import { Glyph } from './glyphs.jsx';
import { Packet } from './gunart.jsx';

const close = () => set({ panel: null, target: null });
// a small sign under the bars. me.ill: { kind, name, until, tip }
export function IllSign({ g }) { const ill = useStore((s) => s.me.ill), [, tick] = useState(0); useEffect(() => { if (!ill) return undefined; const t = setInterval(() => tick((n) => n + 1), 5000); return () => clearInterval(t); }, [ill]); if (!ill) return null; const m = Math.max(1, Math.ceil((ill.until - g.net.now()) / 60000)); return <span className="illsign" title={ill.tip}><Glyph name="alert" /><b>{ill.name}</b><small>{m} min</small></span>; }
export function Pharmacy({ g }) {
  const d = useStore((s) => s.pharmacy), me = useStore((s) => s.me); useEffect(() => { g.net.send({ t: 'pharmacy' }); }, []);
  return <Panel title="Pharmacy" sub="City Hospital" onClose={close}>{!d ? <Wait>Looking at the shelves.</Wait> : <>{me.ill ? <p className="illnow"><Icon name="alert" /> <span>You have {me.ill.name.toLowerCase()}. {me.ill.tip}</span></p> : <p className="note">You are well. Medicine only helps somebody who is ill.</p>}
    {d.list.length ? <ul className="meds">{d.list.map((q) => { const paper = q.strong && !d.recipes?.some((r) => r.id === q.id), cost = me.cover ? q.covered ?? q.price : q.price, fits = me.ill && q.helps?.includes(me.ill.kind); return <li key={q.id} className={fits ? 'fits' : ''}><Packet c={q.color} /><div><b>{q.name}{fits && <em className="pill green">Helps you</em>}</b><small>{q.does}{paper ? ' Needs a prescription from a doctor.' : ''}</small></div><button className="btn small" disabled={paper || me.funds < cost || q.left === 0} aria-label={`Buy ${q.name} for ${money(cost)}`} onClick={() => g.net.send({ t: 'pillBuy', id: q.id })}>{q.left === 0 ? 'Sold out' : <>Buy <Money n={cost} /></>}</button></li>; })}</ul> : <Nothing icon="heart" title="The shelves are empty">New medicine comes with the next delivery for the hospital.</Nothing>}
    {me.cover ? <p className="note">Your insurance pays its part at once.</p> : <p className="note">With health insurance you pay a fifth of these prices. <button className="link" onClick={() => set({ panel: 'papers' })}>Look at the insurance</button></p>}</>}</Panel>;
}
