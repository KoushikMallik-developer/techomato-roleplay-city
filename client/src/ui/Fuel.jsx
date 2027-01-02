// At the pump: how much, the bar while it runs, and paying. What the server sends as `fuel` is in docs/handover/UI_CONTRACT.md
import React, { useEffect, useState } from 'react';
import { CARS } from '../../../shared/catalog.js';
import { set, useStore } from '../store.js';
import { Icon, Money, Panel, carPic, money } from './parts.jsx';
import { Glyph } from './glyphs.jsx';

const close = () => set({ panel: null, target: null, fuel: null });
const num = (v, d = 1) => Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: d });
export function Fuel({ g }) {
  const f = useStore((s) => s.fuel), me = useStore((s) => s.me), [want, setWant] = useState(null), post = f?.kind === 'charge', c = f?.car; useEffect(() => { setWant(null); }, [c?.id]);
  if (!f) return <Panel title="Fuel" onClose={close}><p className="note">One moment.</p></Panel>;
  const unit = post ? 'units' : 'litres', one = post ? 'unit' : 'litre', room = c ? Math.max(0, c.size * (1 - c.tank / 100)) : 0, most = Math.min(room, f.free ? room : me.funds / f.price), n = Math.min(most, want ?? most), run = f.run, got = run ? run.got : 0, after = c ? Math.min(100, c.tank + ((run ? 0 : n) / c.size) * 100) : 0, send = (t, q) => g.net.send({ t, ...q });
  const picks = [['Full', most], ...[10, 20, 40].filter((k) => k < most).map((k) => [`${k} ${unit}`, k])], sums = f.free ? [] : [100, 250].map((r) => [r, r / f.price]).filter(([, k]) => k < most);
  if (f.owe > 0 && !run) return <Panel title="Pay for your fuel" sub={f.name} onClose={close} foot={<><button className="btn ghost" disabled={me.money < f.owe} onClick={() => send('fuelPay', { how: 'cash' })}><Icon name="coin" /> Cash</button><button className="btn" disabled={me.card !== 1 || me.savings < f.owe} onClick={() => send('fuelPay', { how: 'bank' })}><Icon name="bag" /> Card</button></>}>
    <div className="bill"><div><small>{num(f.took)} {unit} at ₹{f.price.toFixed(2)}</small><strong><Money n={f.owe} /></strong></div><dl className="facts"><div><dt>Cash with you</dt><dd><Money n={me.money} /></dd></div><div><dt>Bank account</dt><dd><Money n={me.savings} /></dd></div></dl></div>{me.funds < f.owe && <p className="ask2">You have less than this. What is missing goes on a bill, and you can drive on.</p>}<p className="note">Driving off without paying is a matter for the police.</p></Panel>;
  return <Panel title={post ? 'Charging post' : 'Fuel'} sub={f.name} onClose={close} foot={run ? <button className="btn" onClick={() => send('fuelStop')}>Stop</button> : c && room > 0.5 && <button className="btn big" disabled={n < 0.1} onClick={() => send('fuelStart', { station: f.id, bay: f.bay, want: Math.round(n * 10) / 10 })}>{post ? 'Start charging' : 'Fill up'} {!f.free && <Money n={Math.ceil(n * f.price)} />}</button>}>
    {!c ? <div className="nothing"><Icon name="car" size={34} /><h3>No vehicle in this bay</h3><p>Park here, switch the engine off and step to the {post ? 'post' : 'pump'}.</p></div> : <>
      <div className="fuelcar"><img src={carPic(c.type, c.color)} alt="" /><div><h3>{CARS[c.type]?.name || c.name}</h3><code className="plate">{c.plate}</code></div>{!f.free && <p><b>₹{f.price.toFixed(2)}</b> a {one}</p>}</div>
      <div className={`tankbar ${run ? 'runs' : ''}`} role="meter" aria-valuenow={Math.round(c.tank)} aria-valuemin="0" aria-valuemax="100" aria-label={post ? 'Battery' : 'Tank'}><Glyph name={post ? 'plug' : 'fuel'} /><span><u style={{ width: `${after}%` }} /><b style={{ width: `${c.tank}%` }} /></span><em>{Math.round(c.tank)}%</em></div>
      {run ? <div className="flow"><div><strong>{num(got)}</strong><small>of {num(run.want)} {unit}</small></div>{!f.free && <div><strong><Money n={Math.ceil(got * f.price)} /></strong><small>so far</small></div>}<div><strong>{Math.ceil(run.left)}</strong><small>seconds left</small></div></div>
        : room <= 0.5 ? <p className="verdict"><Icon name="check" /> {post ? 'The battery is full.' : 'The tank is full.'}</p> : <><div className="choices" role="group" aria-label="How much">{[...picks, ...sums.map(([r, k]) => [`₹${r}`, k])].map(([t, k]) => <button key={t} aria-pressed={Math.abs(n - k) < 0.05} onClick={() => setWant(k)}>{t}</button>)}</div>
          <label className="slide"><span>{num(n)} {unit}</span><input type="range" min="0" max={Math.max(0.1, most)} step="0.1" value={n} onChange={(e) => setWant(Number(e.target.value))} aria-label={`${unit} to take`} /></label></>}
      <p className="note">{run ? 'Stay beside the vehicle until it is done.' : f.free ? 'Vehicles of your organisation fill up free of charge.' : most < room - 0.1 ? `Your money is enough for ${num(most)} ${unit}.` : `₹${money(Math.round(f.price * 0.1 * n))} of this goes to the city.`}</p></>}
  </Panel>;
}
