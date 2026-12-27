// Windows of the police and the hospital.
import React, { useEffect, useState } from 'react';
import { FEES } from '../../../shared/jobs.js';
import { plateOf } from '../../../shared/tablet.js';
import { MEDIKIT_MAX } from '../../../shared/care.js';
import { CARS, CAR_COLORS } from '../../../shared/catalog.js';
import { set, useStore } from '../store.js';
import { Panel, Icon, Money, Key, carPic } from './parts.jsx';

const close = () => set({ panel: null, target: null, case: null, cured: null });
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
// the time left counts down on screen between two messages from the server
function useLeft(jail) { const [s, setS] = useState(jail?.left || 0); useEffect(() => { setS(jail?.left || 0); const t = setInterval(() => setS((v) => Math.max(0, v - 1)), 1000); return () => clearInterval(t); }, [jail?.left]); return s; }

export function Custody({ g }) {
  const j = useStore((s) => s.me.jail), left = useLeft(j), cash = useStore((s) => s.me.funds); if (!j) return null;
  return <Panel title="In custody" sub={`${clock(left)} to go. The clock runs while you are in the city.`} onClose={close}><div className="ways"><button onClick={() => { g.net.send({ t: 'labour' }); close(); }}><b>Community work</b><span>Clean {j.spots} {j.spots === 1 ? 'spot' : 'spots'} around City Hall and the park. You leave the cell now.</span></button><button disabled={cash < j.bail} onClick={() => { g.net.send({ t: 'bail' }); close(); }}><b>Pay bail <Money n={j.bail} /></b><span>You leave at once. The money goes to the city.</span></button><button onClick={close}><b>Wait</b><span>Talk to your neighbours. You can change your mind.</span></button></div></Panel>;
}
// shown under the citizen card while something holds you
export function Bound({ g }) {
  const me = useStore((s) => s.me), left = useLeft(me.jail), who = useStore((s) => s.people[s.me.cuffed || s.me.escort]);
  if (me.jail) return <div className="card task"><small className="warm">In custody</small><b>{clock(left)}</b><button className="btn small" onClick={() => set({ panel: 'custody' })}>Your options <Key k="E" /></button></div>;
  if (me.labour) return <div className="card task"><small className="warm">Community work</small><b>{me.labour.left} {me.labour.left === 1 ? 'spot' : 'spots'} to clean</b><p>Follow the yellow line and hold E. Stay near Police Headquarters.</p></div>;
  if (me.cuffed) return <div className="card task"><small className="warm">In handcuffs</small><b>You follow Officer {who?.name}</b><p>You can still talk.</p></div>;
  if (me.escort) return <div className="card task"><small className="warm">In your custody</small><b>{who?.name}</b><p>Take them to Custody in Police Headquarters. They get into the back of your car with you.</p><button className="btn small ghost" onClick={() => g.net.send({ t: 'release' })}>Let them go</button></div>;
  return null;
}
export function Case({ g }) {
  const c = useStore((s) => s.case), r = useStore((s) => s.cured);
  if (r) return <Panel title={r.right ? 'Well done' : 'That was not it'} onClose={close} foot={r.book ? <><button className="btn ghost" onClick={close}>Close the book</button><button className="btn" onClick={() => { set({ cured: null }); setTimeout(() => g.net.send({ t: 'textbook' }), 60); }}>Next case</button></> : <button className="btn" onClick={close}>Back to work</button>}><p className="verdict"><Icon name={r.right ? 'check' : 'alert'} size={26} /> {r.name}. {r.right ? (r.book ? 'The book agrees with you.' : 'They feel better already.') : `What helps: ${r.cure.toLowerCase()}.${r.book ? '' : ' Examine them again.'}`}</p></Panel>;
  if (!c) return null; return <Panel title={c.who || 'Medical textbook'} sub="Read the signs, then choose what helps." onClose={close}><div className="sheet"><h3>{c.who ? 'What you found' : 'Case to study'}</h3><ul>{c.signs.map((x) => <li key={x}>{x}</li>)}</ul></div><div className="ways">{c.cures.map((x) => <button key={x} onClick={() => g.net.send({ t: 'cure', text: x })}><b>{x}</b></button>)}</div></Panel>;
}
export function Clinic({ g }) {
  const me = useStore((s) => s.me), bag = useStore((s) => s.bag) || {}, kit = useStore((s) => s.city?.medikit) || 120, docs = useStore((s) => s.city?.duty?.medical) || 0;
  return <Panel title="City Hospital" sub="Reception" onClose={close}><p>Your health is {me.hp} of 100.</p><div className="ways"><button disabled={!docs || me.hp >= 95} onClick={() => { g.net.send({ t: 'doctor' }); close(); }}><b>Ask for a doctor</b><span>{docs ? 'A citizen on duty examines and treats you. It is free.' : 'No doctor is on duty right now.'}</span></button><button disabled={me.funds < FEES.clinic || me.hp >= 95} onClick={() => { g.net.send({ t: 'clinicVisit' }); close(); }}><b>Treatment machine <Money n={FEES.clinic} /></b><span>Scans and patches you up in a moment, day and night.</span></button><button disabled={me.funds < kit || (bag.medikit || 0) >= MEDIKIT_MAX} onClick={() => g.net.send({ t: 'medikit' })}><b>Medikit <Money n={kit} /></b><span>Brings someone who is knocked out back to their feet. Only the hospital has it. You carry {bag.medikit || 0} of {MEDIKIT_MAX}.</span></button></div></Panel>;
}
export function Towed({ g }) { const cars = useStore((s) => s.me.cars).filter((c) => c.impounded); return <Panel title="Towed cars" sub="Police Headquarters" onClose={close}><ul className="calls">{cars.length ? cars.map((c) => <li key={c.id}><img src={carPic(c.type, c.color)} alt="" /><div><b>{CARS[c.type].name}</b><small>{plateOf(c.id)}</small></div><i className="sw" style={{ background: CAR_COLORS[c.color] }} /><button className="btn small" onClick={() => g.net.send({ t: 'impounded', id: c.id })}>Get it back <Money n={c.due} size={13} /></button></li>) : <li className="empty">None of your cars is here.</li>}</ul></Panel>; }
export const wardLine = (me, n) => (me.dept === 'medical' && n !== undefined ? `Medicine in the hospital: ${n} doses.` : '');
