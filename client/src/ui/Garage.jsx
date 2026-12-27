// Your cars: where each one stands, how to get there, and taking it out or having it brought to another car park.
import React, { useEffect, useState } from 'react';
import { CARS, CAR_COLORS } from '../../../shared/catalog.js';
import { PLACES } from '../../../shared/city.js';
import { PARKINGS, PARKED, homePark, moveCost, nearestPark, parkAt, parkInfo } from '../../../shared/parking.js';
import { state, set, useStore } from '../store.js';
import { Panel, Icon, Money, carPic } from './parts.jsx';

const close = () => set({ panel: null, target: null });
const Left = ({ at }) => { const [, tick] = useState(0); useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(t); }, []); const s = Math.max(0, Math.round((at - Date.now()) / 1000)); return <>{Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}</>; };
export function Garage({ g }) {
  const me = useStore((s) => s.me), fee = useStore((s) => s.city?.parkMove ?? 40), [move, setMove] = useState(null), [to, setTo] = useState(''), q = g.drive || g.walk, lives = (me.plots || []).map((x) => x.idx), here = !g.inside && q ? parkAt(q, lives) : null, send = (m, shut) => { g.net.send(m); if (shut) close(); };
  const list = [...lives.map(homePark), ...PARKINGS].map((k) => ({ ...k, d: q ? Math.hypot(k.x - q.x, k.z - q.z) : 0 })).sort((a, b) => a.d - b.d), start = (c) => { setMove(c.id); setTo(list.find((k) => k.id !== c.place)?.id || ''); };
  return <Panel wide title="Your cars" sub={here ? `You are at a car park: ${here.name}.` : 'A car comes out only at the car park where it stands.'} onClose={close} foot={<><button className="btn ghost" onClick={() => { const k = list.find((x) => !x.home && x.home !== 0) || nearestPark(q); set({ waypoint: { x: k.x, z: k.z }, panel: null }); }}>Nearest car park</button><button className="btn ghost" onClick={() => send({ t: 'help', dept: 'roads' }, true)}>My car broke down</button><button className="btn ghost" onClick={() => set({ waypoint: { ...PLACES.dealer.duty }, panel: null })}>Way to Motor House</button></>}>
    {me.cars.length ? <ul className="garage">{me.cars.map((c) => {
      const at = c.place && parkInfo(c.place), mine = here && c.place === here.id && !c.ready, T = to && parkInfo(to), from = at || (c.out && [...g.cars.values()].find((v) => v.garage === c.id)?.o.root.position) || q, cost = T ? moveCost(fee, from, T) + (c.out ? PARKED.tow : 0) + (c.bill || 0) : 0;
      return <li key={c.id} className={mine ? 'here' : ''}><img src={carPic(c.type, c.color)} alt="" /><div><h3>{CARS[c.type]?.name || 'Car'} <i className="sw" style={{ background: CAR_COLORS[c.color] }} /></h3>
        <p>{c.impounded ? 'Towed by the police. Pay for it at Police Headquarters.' : c.ready ? <>On its way to {at.name}, <Left at={c.ready} /></> : c.out ? 'Out in the city' : at.name}</p><small>Condition {c.cond}%{c.bill > 0 && <>, parking so far <Money n={c.bill} size={12} /></>}</small>
        {!c.impounded && move !== c.id && <div className="rowbtns">{mine && <button className="btn small" disabled={!!state.car} onClick={() => send({ t: 'carOut', id: c.id }, true)}>Take it out</button>}{c.out && here && <button className="btn small ghost" onClick={() => send({ t: 'carIn', id: c.id })}>Park it here</button>}{!mine && !c.ready && <button className="btn small ghost" onClick={() => send({ t: 'carWhere', id: c.id }, true)}><Icon name="arrow" size={14} /> Show the way</button>}{!c.ready && <button className="btn small ghost" onClick={() => start(c)}>Have it brought</button>}</div>}
        {move === c.id && <div className="line"><select aria-label="Car park" value={to} onChange={(e) => setTo(e.target.value)}>{list.filter((k) => k.id !== c.place).map((k) => <option key={k.id} value={k.id}>{k.name}, {Math.round(k.d)} m from you</option>)}</select><button className="btn small" disabled={!T || me.money < cost} onClick={() => { send({ t: 'carMove', id: c.id, to }); setMove(null); }}>Bring it <Money n={cost} size={13} /></button><button className="btn small ghost" onClick={() => setMove(null)}>Cancel</button></div>}</div></li>;
    })}</ul> : <p>You do not own a car yet. Motor House sells them, from <Money n={Math.min(...Object.values(CARS).map((c) => c.price))} />.</p>}
    <p className="note">Parking at home is free, and so is every car park in your first days. A car that nobody uses for half an hour goes to the nearest car park by itself.</p></Panel>;
}
