// Windows of the police and the hospital.
import React, { useEffect, useState } from 'react';
import { FEES } from '../../../shared/jobs.js';
import { CARS, CAR_COLORS } from '../../../shared/catalog.js';
import { set, useStore } from '../store.js';
import { Panel, Icon, Money, Key, thumb } from './parts.jsx';

const close = () => set({ panel: null, target: null, case: null, cured: null });
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
// the time left counts down on screen between two messages from the server
function useLeft(jail) { const [s, setS] = useState(jail?.left || 0); useEffect(() => { setS(jail?.left || 0); const t = setInterval(() => setS((v) => Math.max(0, v - 1)), 1000); return () => clearInterval(t); }, [jail?.left]); return s; }

export function Custody({ g }) {
  const j = useStore((s) => s.me.jail), left = useLeft(j), cash = useStore((s) => s.me.money); if (!j) return null;
  return <Panel title="In custody" sub={`${clock(left)} to go. The clock runs while you are in the city.`} onClose={close}><div className="ways"><button onClick={() => { g.net.send({ t: 'labour' }); close(); }}><b>Community work</b><span>Clean {j.spots} {j.spots === 1 ? 'spot' : 'spots'} around City Hall and the park. You leave the cell now.</span></button><button disabled={cash < j.bail} onClick={() => { g.net.send({ t: 'bail' }); close(); }}><b>Pay bail <Money n={j.bail} /></b><span>You leave at once. The money goes to the city.</span></button><button onClick={close}><b>Wait</b><span>Talk to your neighbours. You can change your mind.</span></button></div></Panel>;
}
// shown under the citizen card while something holds you
export function Bound({ g }) {
  const me = useStore((s) => s.me), left = useLeft(me.jail), who = useStore((s) => s.people[s.me.cuffed || s.me.escort]);
  if (me.jail) return <div className="card task"><small className="warm">In custody</small><b>{clock(left)}</b><button className="btn small" onClick={() => set({ panel: 'custody' })}>Your options <Key k="E" /></button></div>;
  if (me.labour) return <div className="card task"><small className="warm">Community work</small><b>{me.labour.left} {me.labour.left === 1 ? 'spot' : 'spots'} to clean</b><p>Follow the yellow line and hold E. Stay in the centre.</p></div>;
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
  const me = useStore((s) => s.me), docs = useStore((s) => s.city?.duty?.medical) || 0;
  return <Panel title="City Hospital" sub="Reception" onClose={close}><p>Your health is {me.hp} of 100.</p><div className="ways"><button disabled={!docs || me.hp >= 95} onClick={() => { g.net.send({ t: 'doctor' }); close(); }}><b>Ask for a doctor</b><span>{docs ? 'A citizen on duty examines and treats you. It is free.' : 'No doctor is on duty right now.'}</span></button><button disabled={me.money < FEES.clinic || me.hp >= 95} onClick={() => { g.net.send({ t: 'clinicVisit' }); close(); }}><b>Treatment machine <Money n={FEES.clinic} /></b><span>Scans and patches you up in a moment, day and night.</span></button></div></Panel>;
}
export function Towed({ g }) { const cars = useStore((s) => s.me.cars).filter((c) => c.impounded); return <Panel title="Towed cars" sub="Police Headquarters" onClose={close}><ul className="calls">{cars.length ? cars.map((c) => <li key={c.id}><img src={thumb(`car_${c.type}`)} alt="" /><div><b>{CARS[c.type].name}</b><small>{CARS[c.type].kind}</small></div><i className="sw" style={{ background: CAR_COLORS[c.color] }} /><button className="btn small" onClick={() => g.net.send({ t: 'impounded', id: c.id })}>Get it back <Money n={FEES.impound} size={13} /></button></li>) : <li className="empty">None of your cars is here.</li>}</ul></Panel>; }
export function Computer({ g }) {
  const r = useStore((s) => s.record), people = useStore((s) => s.people), first = useStore((s) => s.target), [id, setId] = useState(first || ''), look = (n) => { setId(n); g.net.send({ t: 'police', id: Number(n) }); }, wanted = Object.values(people).filter((p) => p.wanted); useEffect(() => { set({ record: null }); if (first) look(first); }, []);
  return <Panel wide title="Police computer" sub="Records are for police work only." onClose={close}><form className="pay" onSubmit={(e) => { e.preventDefault(); look(id); }}><label>Citizen number<input inputMode="numeric" value={id} onChange={(e) => setId(e.target.value.replace(/\D/g, ''))} /></label><button className="btn" disabled={!id}>Look up</button></form>
    {wanted.length > 0 && <div className="rowbtns">{wanted.map((p) => <button key={p.id} className="btn small ghost" onClick={() => look(p.id)}><Icon name="alert" size={15} /> Wanted: {p.name} (#{p.id})</button>)}</div>}
    {r && <div className="sheet"><h3>{r.name} <s>#{r.id}</s></h3><p>{r.online ? 'In the city now' : 'Not in the city'}</p>{r.wanted.length > 0 && <ul>{r.wanted.map((w, i) => <li key={i}><b>{w.what}</b>: {w.jail ? 'arrest' : <>fine of <Money n={w.fine} size={13} /></>}</li>)}</ul>}{r.licence !== undefined && <p>{r.licence}</p>}<h3>Record</h3>{r.list.length ? <ul>{r.list.map((x, i) => <li key={i}>{x.what}: {x.outcome} <small>{new Date(x.at).toLocaleDateString()}</small></li>)}</ul> : <p>Nothing on file.</p>}</div>}</Panel>;
}
export const wardLine = (me, n) => (me.dept === 'medical' && n !== undefined ? `Medicine in the hospital: ${n} doses.` : '');
