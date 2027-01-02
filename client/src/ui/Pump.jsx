// The window at a petrol pump or a charging post: how full the car is, how much to fill in, and the bill.
import React, { useEffect, useState } from 'react';
import { STATIONS, costs } from '../../../shared/pumps.js';
import { set, useStore } from '../store.js';
import { Panel, Icon, Money, Wait, Nothing, thumb } from './parts.jsx';
import { Glyph } from './glyphs.jsx';

const close = () => set({ panel: null, target: null, pumpDone: null });
const unit = (kind) => (kind === 'electric' ? 'kWh' : 'litres');
const say = (n) => (Math.round(n * 10) / 10).toFixed(1);
export function Pump({ g }) {
  const at = useStore((s) => s.target), a = useStore((s) => s.pumpAt), o = useStore((s) => s.pump), done = useStore((s) => s.pumpDone), me = useStore((s) => s.me), [want, setWant] = useState(0), [wait, setWait] = useState(false), idle = !o && !done, see = () => at && g.net.send({ t: 'pumpSee', st: at.st, bay: at.bay });
  useEffect(() => { set({ pumpAt: null, pumpDone: null }); see(); }, [at?.st, at?.bay]); useEffect(() => { if (!idle || o?.on) return undefined; const t = setInterval(see, 2500); return () => clearInterval(t); }, [idle, at?.st, at?.bay]); useEffect(() => { setWait(false); }, [a, o, done]);
  if (!at || !STATIONS[at.st]) return <Panel title="Station" onClose={close}><Nothing icon="search" title="No pump here">Stand next to a pump, with the car beside it.</Nothing></Panel>; if (!a) return <Panel title={STATIONS[at.st].name} onClose={close}><Wait /></Panel>;
  const el = a.kind === 'electric', u = el ? 'kWh' : 'l', c = a.car, tank = o?.tank ?? c?.tank ?? 0, room = c ? ((100 - tank) / 100) * c.cap : 0, l = Math.min(want || room, room), price = o ? o.price : a.price, free = o ? o.free : c?.free, sum = free ? 0 : costs(l, price), to = o || !c ? tank : Math.min(100, tank + (l / c.cap) * 100), do_ = (m) => { setWait(true); g.net.send(m); setTimeout(() => setWait(false), 2500); };
  const why = !a.open ? 'The pumps are switched off at the moment' : !c ? null : c.driver ? 'Somebody sits at the wheel' : c.busy ? 'Somebody is filling it already' : room < 0.05 ? (el ? 'The battery is full' : 'The tank is full') : !free && me.funds < price ? 'You do not have enough money' : null, cash = me.funds - (me.savings || 0);
  const foot = done ? <button className="btn" onClick={close}>Done</button> : o?.on ? <button className="btn" onClick={() => do_({ t: 'fuelStop' })} disabled={wait}><Icon name="close" /> Stop</button>
    : o ? <div className="paybar"><span><b>To pay: <Money n={o.sum} /></b><small>{say(o.l)} {u} at ₹{price} each</small></span>{cash < o.sum && (me.savings || 0) < o.sum ? <button className="btn" disabled={wait} onClick={() => do_({ t: 'fuelPay', how: 'both', total: o.sum })}>Pay with cash and card</button> : <><button className="btn ghost" disabled={wait || cash < o.sum} onClick={() => do_({ t: 'fuelPay', how: 'cash', total: o.sum })}>Cash</button><button className="btn" disabled={wait || (me.savings || 0) < o.sum} onClick={() => do_({ t: 'fuelPay', how: 'bank', total: o.sum })}>Card</button></>}</div>
    : c?.fits ? <div className="paybar"><span><b>{free ? 'The city pays' : <>About <Money n={sum} /></>}</b><small>{why || `${say(l)} ${u}${free ? '' : `, ₹${price} each`}`}</small></span><button className="btn" disabled={!!why || wait} onClick={() => do_({ t: 'fuelStart', st: a.st, bay: a.bay, want: want && want < room ? want : 0 })}>{el ? 'Start charging' : 'Fill up'}</button></div> : null;
  return <Panel title={a.name} sub={el ? `Charging, ₹${a.price} for a kWh` : `Petrol, ₹${a.price} a litre`} onClose={close} foot={foot} kind="pump">
    {done ? <div className="pumped"><Icon name="check" size={40} /><h3>{done.sum ? <>Paid <Money n={done.sum} /></> : 'Ready'}</h3><p>{say(done.l)} {unit(done.kind)} {el ? 'are in the battery' : 'are in the tank'}. Have a good trip.</p></div>
      : !c && !o ? <Nothing icon="car" title={el ? 'No car at this post' : 'No car at this pump'}>Park close beside it and get out. The car shows up here by itself.</Nothing>
      : c && !c.fits && !o ? <Nothing icon="car" title={c.name}>{c.burns === 'none' ? 'It runs on its own, with no fuel.' : el ? 'This one takes petrol. The pumps are at the petrol stations on your map.' : 'This one is electric. Charging places are on your map, many of them in car parks.'}</Nothing>
      : <>{c && <div className="fuelcar"><img src={thumb(`car_${c.type}`)} alt="" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} /><div><h3>{c.name}</h3><small>{el ? 'Battery' : 'Tank'} for {c.cap} {unit(a.kind)}</small></div><p><b><Money n={o ? o.price : a.price} /></b> a {el ? 'kWh' : 'litre'}</p></div>}
        <div className={`tankbar ${el ? 'el' : ''}`} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(tank)} aria-label={el ? 'Battery' : 'Tank'}><Glyph name={el ? 'plug' : 'fuel'} /><span><u style={{ width: `${to}%` }} /><b style={{ width: `${tank}%` }} /></span><em>{Math.round(tank)}%</em></div>
        {o ? <div className="flow"><div><strong>{say(o.l)}</strong><small>{unit(o.kind)}</small></div><div><strong>{o.free ? 'Free' : <Money n={o.sum} />}</strong><small>{o.on ? (el ? 'Charging' : 'Filling') : o.why || 'To pay'}</small></div></div> : <div className="choices big" role="group" aria-label="How much">{[5, 10, 20].filter((n) => n < room).map((n) => <button key={n} aria-pressed={want === n} onClick={() => setWant(n)}>{n} {u}</button>)}<button aria-pressed={want === 0 || want >= room} onClick={() => setWant(0)}>Full</button></div>}</>}
  </Panel>;
}
