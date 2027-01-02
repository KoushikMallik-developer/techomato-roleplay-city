// What the play screen shows while the law holds somebody, the stars of the wanted, and visits at the prison. The windows stand in Crime.jsx.
import React, { useEffect, useState } from 'react';
import { CHORES } from '../../../shared/law.js';
import { set, useStore } from '../store.js';
import { Key, Nothing, Panel, Portrait, Wait } from './parts.jsx';

const close = () => set({ panel: null, target: null });
export const clock = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
// the time left counts down on screen between two messages from the server
export function useLeft(from) { const [s, setS] = useState(from || 0); useEffect(() => { setS(from || 0); const t = setInterval(() => setS((v) => Math.max(0, v - 1)), 1000); return () => clearInterval(t); }, [from]); return s; }
const until = (t) => Math.max(0, Math.ceil((t - Date.now()) / 1000));
export const Stars = ({ n }) => <span className="stars" role="img" aria-label={`Wanted: ${n} of 5 stars`}>{[1, 2, 3, 4, 5].map((i) => <svg key={i} viewBox="0 0 24 24" className={i <= n ? 'on' : ''} aria-hidden="true"><path d="M12 2.2l3 6.5 7 .8-5.200 4.800 1.400 7L12 17.800 5.800 21.300l1.400-7L2 9.500l7-.8z" /></svg>)}</span>;

// at the reception of the prison
export function Visits({ g }) {
  const l = useStore((s) => s.inmates), ask = () => g.net.send({ t: 'visitList' }); useEffect(() => { set({ inmates: null }); ask(); const t = setInterval(ask, 6000); return () => clearInterval(t); }, []);
  return <Panel title="Visit somebody" sub="You talk to each other at the glass, for five minutes." onClose={close}>{!l ? <Wait /> : l.length ? <ul className="calls">{l.map((q) => <li key={q.id}><Portrait className="face" look={q.look} /><div><b>{q.name} <s>#{q.id}</s></b><small>{q.busy ? 'Has a visitor right now' : `${clock(q.left)} to go`}</small></div><button className="btn small" disabled={q.busy} onClick={() => { g.net.send({ t: 'visitAsk', id: q.id }); close(); }}>Ask for them</button></li>)}</ul> : <Nothing icon="users" title="Nobody is here">Nobody serves time in the prison right now.</Nothing>}</Panel>;
}
// shown on the play screen while something holds you, or while you hold somebody
export function Bound({ g }) {
  const me = useStore((s) => s.me), who = useStore((s) => s.people[s.me.cuffed || s.me.escort]), left = useLeft(me.jail?.left), held = useLeft(me.captive ? until(me.captive.until) : 0), talk = useLeft(me.visit ? until(me.visit.until) : 0);
  if (me.visit) return <div className="card task"><small className="warm">At the glass</small><b>{me.visit.name}</b><p>{clock(talk)} to talk.</p><button className="btn small ghost" onClick={() => g.net.send({ t: 'visitEnd' })}>End the visit</button></div>;
  if (me.jail && me.term?.place === 'prison') return <div className="card task"><small className="warm">In prison</small><b>{clock(left)}</b><p>{me.term.chore ? `${CHORES[me.term.chore.k].do}: follow the yellow line.` : 'You did all the work that counts.'}</p><button className="btn small" onClick={() => set({ panel: 'inmate' })}>Your day</button></div>;
  if (me.jail) return <div className="card task"><small className="warm">In custody</small><b>{clock(left)}</b><button className="btn small" onClick={() => set({ panel: 'custody' })}>Your options <Key k="E" /></button></div>;
  if (me.labour) return <div className="card task"><small className="warm">Community work</small><b>{me.labour.left} {me.labour.left === 1 ? 'spot' : 'spots'} to clean</b><p>Follow the yellow line and hold E. Stay near Police Headquarters.</p></div>;
  if (me.cuffed) return <div className="card task"><small className="warm">In handcuffs</small><b>{me.stay ? 'Wait here' : `You follow Officer ${who?.name}`}</b><p>You can still talk.</p></div>;
  if (me.escort && me.captive) return <div className="card task"><small className="warm">In your custody, {clock(held)}</small><b>{who?.name}</b><p>{me.captive.drive ? 'Take them to the van gate of the prison.' : me.captive.wanted ? 'Take them to Custody in Police Headquarters. They get into the back of your car with you.' : 'There is no charge against them yet.'}</p><div className="rowbtns">{!me.car && <button className="btn small" onClick={() => g.net.send({ t: 'hold', on: true, k: 'frisk' })}>Search</button>}<button className="btn small ghost" onClick={() => g.net.send({ t: 'lead', on: me.captive.stay })}>{me.captive.stay ? 'Come along' : 'Wait here'}</button><button className="btn small ghost" onClick={() => g.net.send({ t: 'release' })}>{me.captive.drive ? 'Leave it to the city' : 'Let them go'}</button></div></div>;
  return null;
}
