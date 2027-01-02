// Everything with a stamp: the licences in one wallet, showing them to somebody, and the health insurance.
import React, { useState } from 'react';
import { PLACES } from '../../../shared/city.js';
import { set, useStore } from '../store.js';
import { Icon, Money, Nothing, Panel, Portrait, Tabs } from './parts.jsx';

const close = () => set({ panel: null, target: null, papersOf: null }), way = (q) => q && set({ waypoint: { x: q.x, z: q.z }, panel: null });
// kind: name, icon, colour, what it lets you do
export const PAPERS = {
  driving: ['Driving licence', 'car', '#24476b', 'Cars and vans'], motorcycle: ['Motorcycle licence', 'gauge', '#6b3d1f', 'Scooters and motorcycles'], boat: ['Boat licence', 'flag', '#1f5f7a', 'Boats on the lake, the river and the sea'],
  air: ['Pilot licence', 'up', '#3d4a6b', 'Helicopters'], gun: ['Weapon licence', 'target', '#5a3a3a', 'Buying and carrying a gun'], trade: ['Trade licence', 'bag', '#1d5a44', 'Running a shop'],
};
const TONE = { active: ['Valid', 'green'], theory: ['Theory passed', 'gold'], asked: ['Waiting for an answer', 'gold'], suspended: ['Suspended', 'red'], gone: ['Taken away', 'red'] };
const day = (t) => new Date(t).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
function Paper({ q, who, children }) {
  const [name, icon, tone, does] = PAPERS[q.kind], [say, col] = TONE[q.state] || ['Not yet', '']; return <article className={`paper ${TONE[q.state] ? '' : 'none'}`} style={{ '--tone': tone }}>
    <header><i><Icon name={icon} size={24} /></i><div><h3>{name}</h3><small>{q.name || does}</small></div><em className={`pill ${col}`}>{say}</em></header>
    {who && <dl><div><dt>Name</dt><dd>{who.name}</dd></div><div><dt>Number</dt><dd>#{who.id}</dd></div>{q.points !== undefined && q.points !== null && <div><dt>Points</dt><dd>{q.points} of 12</dd></div>}{q.until && <div><dt>{q.state === 'suspended' ? 'Back on' : 'Valid until'}</dt><dd>{day(q.until)}</dd></div>}</dl>}
    {q.why && <p>{q.why}{q.by ? `, by ${q.by}` : ''}</p>}{children}</article>;
}
export function Papers({ g }) {
  const me = useStore((s) => s.me), you = useStore((s) => s.you), people = useStore((s) => s.people), [tab, setTab] = useState('papers'), [show, setShow] = useState(null), near = Object.values(people).filter((p) => p.id !== you.id && g.reach?.(p.id, 4)), have = me.papers || [], byKind = Object.fromEntries(have.map((q) => [q.kind, q]));
  const list = Object.keys(PAPERS).map((kind) => byKind[kind] || { kind }).filter((q) => q.state || me.tests?.[q.kind]).sort((a, b) => !!b.state - !!a.state);
  return <Panel wide title="Papers" sub="Your licences and your insurance" onClose={close}><Tabs list={[['papers', 'Licences'], ['cover', 'Insurance']]} value={tab} onChange={setTab} />
    {tab === 'cover' ? <Cover g={g} me={me} /> : !list.length ? <Nothing icon="briefcase" title="No papers yet">Licences you pass a test for are kept here.</Nothing> : <div className="papers">{list.map((q) => <Paper key={q.kind} q={q} who={q.state && you}>{show === q.kind ? <div className="showto"><b>Show it to</b>{near.length ? near.map((p) => <button key={p.id} className="btn small ghost" onClick={() => { g.net.send({ t: 'paperShow', to: p.id, kind: q.kind }); setShow(null); }}>{p.name}</button>) : <small>Nobody is close enough.</small>}<button className="link" onClick={() => setShow(null)}>Cancel</button></div>
      : <div className="rowbtns">{q.state && q.state !== 'asked' && <button className="btn small ghost" onClick={() => setShow(q.kind)}>Show</button>}{me.tests?.[q.kind] && q.state !== 'active' && q.state !== 'asked' && <Next g={g} q={q} test={me.tests[q.kind]} funds={me.funds} />}{q.state === 'suspended' && <button className="btn small ghost" onClick={() => way(PLACES.gov.licence)}>Complain at City Hall</button>}</div>}</Paper>)}</div>}
  </Panel>;
}
// what comes next for a licence: { step: 'theory' | 'ride', price, at: a place, here: true when you stand there }
function Next({ g, q, test, funds }) { const t = test.step === 'theory' ? 'Take the theory test' : 'Take the test'; return test.here ? <button className="btn small" disabled={funds < test.price} onClick={() => g.net.send({ t: 'testStart', kind: q.kind })}>{t} <Money n={test.price} /></button> : <button className="btn small ghost" onClick={() => way(test.at)}><Icon name="arrow" size={16} /> {test.step === 'theory' ? 'Way to the theory test' : 'Way to the test'}</button>; }
// somebody shows you theirs
export function PapersOf() { const d = useStore((s) => s.papersOf); if (!d) return <Panel title="Papers" onClose={close}><Nothing icon="user">Nobody is showing you anything.</Nothing></Panel>; return <Panel title={d.who.name} sub={`Citizen #${d.who.id} shows you this`} onClose={close}><div className="shown"><div className="mugshot"><Portrait look={d.who.look} /></div><div>{d.list.map((q) => <Paper key={q.kind} q={q} who={d.who} />)}</div></div></Panel>; }
// me.cover: null, or { since, paidTo, price, pays }. me.coverPrice: what a week costs now
function Cover({ g, me }) {
  const c = me.cover, price = c?.price ?? me.coverPrice ?? 60, pays = c?.pays ?? 80, [sure, setSure] = useState(false);
  return <div className="cover"><section className={c ? 'on' : ''}><i><Icon name="heart" size={30} /></i><div><h3>{c ? 'You are insured' : 'Health insurance'}</h3><p>{c ? `Since ${day(c.since)}. Paid until ${day(c.paidTo)}.` : 'For when a day in the city ends in hospital.'}</p></div><strong><Money n={price} /><small>a week</small></strong></section>
    <ul className="covers"><li><Icon name="check" /> Pays {pays}% of the hospital bill after you were knocked out</li><li><Icon name="check" /> Pays {pays}% of treatments and medicine</li><li><Icon name="check" /> Is taken from your bank account once a week</li><li><Icon name="check" /> Ends whenever you like, at the end of the paid week</li></ul>
    {c ? sure ? <p className="ask2">End it on {day(c.paidTo)}? <button className="btn small" onClick={() => { g.net.send({ t: 'insure', on: false }); setSure(false); }}>End it</button> <button className="btn small ghost" onClick={() => setSure(false)}>Keep it</button></p> : <div className="rowbtns"><button className="btn ghost" onClick={() => setSure(true)}>{c.ends ? 'Ends by itself soon' : 'End the insurance'}</button></div> : <div className="rowbtns"><button className="btn" disabled={me.savings < price} onClick={() => g.net.send({ t: 'insure', on: true })}>Insure me <Money n={price} /></button>{me.savings < price && <small>Your bank account does not hold enough.</small>}</div>}</div>;
}
