// The reception of an office: who is there, what they can do for you, who is on duty, and a message for the leader.
import React, { useEffect, useState } from 'react';
import { DEPTS } from '../../../shared/jobs.js';
import { isOrg } from '../../../shared/orgs.js';
import { RECEPTIONS, RING, atReception } from '../../../shared/reception.js';
import { PLACES } from '../../../shared/city.js';
import { set, useStore } from '../store.js';
import { Panel, Icon, thumb } from './parts.jsx';

const close = () => set({ panel: null, target: null });
export function Reception({ g }) {
  const id = useStore((s) => s.target), r = RECEPTIONS[id], d = useStore((s) => s.reception), me = useStore((s) => s.me), [page, setPage] = useState('main'), [text, setText] = useState(''), [hi] = useState(() => r?.hello[Math.floor(Math.random() * r.hello.length)]);
  useEffect(() => { setPage('main'); set({ reception: null }); g.net.send({ t: 'recAsk', id }); const t = setInterval(() => { if (!atReception(id, g.walk)) close(); }, 700); return () => clearInterval(t); }, [id]); if (!r) return null;
  const now = d?.id === id ? d : null, org = r.org, D = DEPTS[org], back = <button className="btn ghost" onClick={() => setPage('main')}><Icon name="back" /> Back</button>;
  const go = (q) => { if (q.call) { g.net.send({ t: q.call, dept: org }); close(); } else if (q.way) { const w = PLACES[q.way].door; set({ waypoint: { x: w.x, z: w.z }, panel: null, target: null }); } else if (q.page) setPage(q.page); else set({ panel: q.panel, target: q.target ?? null }); };
  const say = page === 'wanted' ? (me.wanted.length ? 'Let me look. Yes, there is something.' : 'Let me look. Nothing at all, you are fine.') : page === 'note' ? 'Write it down, I make sure it is read.' : page === 'about' ? r.about : hi;
  const others = now?.duty.length || 0, work = org && (isOrg(org) ? (me.org?.id === org ? ['Start work', `You belong to ${D.full}.`, 'duty'] : ['How to join', 'The team chooses its people itself. See who is on duty and how it works.', 'org']) : ['Work here', D.role ? `Become ${/^[aeiou]/i.test(D.role) ? 'an' : 'a'} ${D.role.toLowerCase()}. ${r.about}` : r.about, 'duty']);
  return <Panel kind="clerkp" title={r.title} sub="Reception" onClose={close} foot={page === 'main' ? <button className="btn ghost" onClick={close}>Goodbye</button> : back}>
    <div className="clerk"><img src={thumb(`clerk_${r.id}`)} alt="" /><div><b>{r.name}</b><p>{say}</p></div></div>
    {page === 'wanted' && me.wanted.length > 0 && <><ul className="calls">{me.wanted.map((w, i) => <li key={i}><div><b>{w.what}</b><small>{w.jail ? 'An officer may arrest you for this' : `An officer may fine you ${w.fine}`}</small></div></li>)}</ul><p className="note">Only an officer can settle it. Ask for one here, and it is over sooner.</p></>}
    {page === 'note' && <form className="form2" onSubmit={(e) => { e.preventDefault(); g.net.send({ t: 'recNote', id, body: text }); setText(''); setPage('main'); }}><label className="field">{now?.lead ? `For ${now.lead}, who leads ${r.title}` : `For the team of ${r.title}`}<textarea rows={4} maxLength={RING.note} value={text} onChange={(e) => setText(e.target.value)} /></label><button className="btn" disabled={text.trim().length < 10}>Hand it over</button></form>}
    {page === 'main' && <div className="ways">{r.ask.map((q) => <button key={q.label} onClick={() => go(q)}><b>{q.label}</b><span>{q.note}</span></button>)}
      {work && !me.dept && <button onClick={() => set({ panel: work[2], target: org })}><b>{work[0]}</b><span>{work[1]}</span></button>}
      {org && me.dept !== org && <button disabled={!others || now.rung > 0} onClick={() => g.net.send({ t: 'recCall', id })}><b>Call someone from the team</b><span>{!now ? 'One moment.' : !others ? 'Nobody is on duty right now.' : now.rung > 0 ? 'They have heard you and know where you are.' : `${now.duty.slice(0, 3).map((q) => `${q.name}, ${q.rank}`).join('; ')}${others > 3 ? ` and ${others - 3} more` : ''} on duty.`}</span></button>}
      {org && <button onClick={() => setPage('note')}><b>Leave a message</b><span>{now?.lead ? `${now.lead} reads it, also later.` : 'The team reads it.'}</span></button>}</div>}</Panel>;
}
