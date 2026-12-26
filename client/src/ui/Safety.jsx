// Reporting, blocking, the moderators' window, and the account settings.
import React, { useEffect, useState } from 'react';
import { REPORTS, MUTES, BANS } from '../../../shared/safety.js';
import { ROLE_NAMES, ROLE_TEXT, above, can, level, mayGive } from '../../../shared/ranks.js';
import { state, set, toast, useStore } from '../store.js';
import { Panel, Icon, Tabs } from './parts.jsx';

const close = () => set({ panel: null, target: null });
const when = (t) => new Date(t).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
export const post = async (url, body) => { const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), b = await r.json(); if (!r.ok) throw new Error(b.error); return b; };

export function Report({ g }) {
  const id = useStore((s) => s.target), who = useStore((s) => s.people[s.target]), [kind, setKind] = useState('insult'), [text, setText] = useState('');
  return <Panel title={`Report ${who?.name || `citizen #${id}`}`} sub="A moderator reads every report. What you both said near you in the last half hour goes with it." onClose={close} foot={<button className="btn" disabled={text.trim().length < 5} onClick={() => { g.net.send({ t: 'report', id, kind, text }); close(); }}>Send report</button>}>
    <div className="choices">{Object.entries(REPORTS).map(([k, t]) => <button key={k} aria-pressed={k === kind} onClick={() => setKind(k)}>{t}</button>)}</div>
    <label className="field">What happened?<textarea rows={4} maxLength={600} value={text} onChange={(e) => setText(e.target.value)} /></label>
    {kind === 'danger' && <p className="note">If someone is in real danger, call the emergency number where you live first. Moderators are players and cannot send help.</p>}
  </Panel>;
}
export function SafetyButtons({ g, id, name }) {
  const on = useStore((s) => s.me.blocks?.includes(id)), role = useStore((s) => s.me.role);
  return <div className="rowbtns"><button className="btn small ghost" onClick={() => g.net.send({ t: 'block', id, on: !on })}><Icon name="mute" /> {on ? 'Unblock' : 'Block'}</button><button className="btn small ghost" onClick={() => set({ panel: 'report', target: id })}><Icon name="flag" /> Report</button>{level(role) > 0 && <button className="btn small ghost" onClick={() => set({ panel: 'mod', target: { see: id } })}><Icon name="shield" /> Admin</button>}</div>;
}
export function Tools({ g, c }) {
  const role = useStore((s) => s.me.role), link = useStore((s) => s.resetLink), [note, setNote] = useState(''), [mute, setMute] = useState(60), [ban, setBan] = useState(1440), [name, setName] = useState(''), [rank, setRank] = useState(c.role), [sure, setSure] = useState(false), act = (what, o) => { setSure(false); g.net.send({ t: 'modAct', what, id: c.id, note, see: 'one', ...o }); }, said = note.trim().length > 2;
  if (!above(role, c.role)) return <p className="note">You cannot act on someone with the rank {ROLE_NAMES[c.role].toLowerCase()}.</p>;
  return <div className="tools"><label className="field">Reason. They see it when you warn, mute or remove them.<input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} /></label>
    <div className="line"><button className="btn small ghost" disabled={note.trim().length < 3} onClick={() => act('warn')}>Warn</button><button className="btn small ghost" onClick={() => act('renameHome')}>Remove home name</button></div>
    <div className="line"><select aria-label="Mute for" value={mute} onChange={(e) => setMute(+e.target.value)}>{MUTES.map(([m, t]) => <option key={m} value={m}>{t}</option>)}</select><button className="btn small ghost" onClick={() => act('mute', { mins: mute })}>Mute</button>{c.muted > 0 && <button className="btn small ghost" onClick={() => act('unmute')}>Unmute</button>}</div>
    <div className="line"><select aria-label="Remove for" value={ban} onChange={(e) => setBan(+e.target.value)}>{BANS.filter(([m]) => m || can(role, 'banForever')).map(([m, t]) => <option key={m} value={m}>{t}</option>)}</select><button className="btn small" disabled={note.trim().length < 3} onClick={() => act('ban', { mins: ban })}>Remove from the city</button>{c.banned && <button className="btn small ghost" onClick={() => act('unban')}>Let back in</button>}</div>
    <div className="line"><input aria-label="New name" placeholder="New name" maxLength={24} value={name} onChange={(e) => setName(e.target.value)} /><button className="btn small ghost" disabled={name.trim().length < 3} onClick={() => act('rename', { name })}>Rename</button></div>
    {can(role, 'role') && <><h4>Rank on the city staff</h4><div className="line"><select aria-label="Rank" value={rank} onChange={(e) => { setRank(e.target.value); setSure(false); }}>{mayGive(role).reverse().map((r) => <option key={r} value={r}>{r === 'citizen' ? 'Not on the staff' : ROLE_NAMES[r]}</option>)}</select>{sure ? <span className="sure">Sure?<button className="btn small" onClick={() => act('role', { role: rank })}>Yes</button><button className="btn small ghost" onClick={() => setSure(false)}>No</button></span> : <button className="btn small" disabled={rank === c.role || !said} onClick={() => setSure(true)}>Give this rank</button>}</div><p className="note">{rank === 'citizen' ? 'They lose every tool at once.' : ROLE_TEXT[rank]}{!said && ' Write a reason above first.'}</p></>}
    {can(role, 'link') && <div className="line"><button className="btn small ghost" disabled={!said} onClick={() => act('link')}>Make a password link</button></div>}
    {link && <p className="note">Send this to {link.name} yourself. It works once, for one day, and lets whoever opens it choose the password.<code className="copy">{location.origin}{link.path}</code></p>}
  </div>;
}
export function CityRules({ g, conf }) {
  const [f, setF] = useState({ rules: conf.rules.join('\n'), words: conf.words.join(', '), minAge: conf.minAge }), [say, setSay] = useState(''), put = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return <div className="tools"><label className="field">City rules, one on each line<textarea rows={8} value={f.rules} onChange={put('rules')} /></label><label className="field">Words nobody may use, with commas between them<textarea rows={2} value={f.words} onChange={put('words')} /></label><div className="line"><label className="field">Lowest age<input type="number" min={13} max={21} value={f.minAge} onChange={put('minAge')} /></label><button className="btn small" onClick={() => g.net.send({ t: 'cityRules', rules: f.rules.split('\n'), words: f.words.split(','), minAge: Number(f.minAge) })}>Save the rules</button></div>
    <h3>Tell everyone</h3><div className="line"><input aria-label="Announcement" maxLength={240} value={say} onChange={(e) => setSay(e.target.value)} placeholder="The city restarts in five minutes" /><button className="btn small" disabled={say.trim().length < 3} onClick={() => { g.net.send({ t: 'announce', text: say }); setSay(''); }}>Announce</button></div></div>;
}
export function Account() {
  const a = useStore((s) => s.account) || {}, [what, setWhat] = useState(null), [f, setF] = useState({}), [err, setErr] = useState(''), put = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const go = async (e) => { e.preventDefault(); setErr(''); try { const r = await post('/api/account', { what, ...f }); if (r.closed) { location.reload(); return; } if ('email' in r) set({ account: { ...a, email: r.email, ok: false } }); toast(r.text, 'good'); setWhat(null); setF({}); } catch (x) { setErr(x.message); } };
  const field = (k, t, o) => <label className="field">{t}<input value={f[k] || ''} onChange={put(k)} {...o} /></label>;
  return <><h3>Account</h3><p className="note">{a.email ? `Email: ${a.email}${a.ok ? '' : a.mail ? ', not confirmed yet' : ''}` : 'No email on your account.'} {a.mail ? 'A confirmed email lets you get a new password when you forget yours.' : 'This city sends no mail yet, so ask the city owner for a link if you forget your password.'}</p>
    <div className="rowbtns">{[['password', 'Change password'], ['email', a.email ? 'Change email' : 'Add email'], ['close', 'Close account']].map(([k, t]) => <button key={k} className="btn small ghost" aria-pressed={what === k} onClick={() => { setWhat(what === k ? null : k); setErr(''); setF({}); }}>{t}</button>)}</div>
    {what && <form className="tools" onSubmit={go}>{what === 'email' && field('email', 'Email address', { type: 'email', autoComplete: 'email', maxLength: 200 })}{what === 'close' && <p className="note">Your name, username and email are erased and you can never come back to this citizen. Your number stays used and your home stays on its plot without a name.</p>}{field('password', what === 'password' ? 'Password now' : 'Your password', { type: 'password', autoComplete: 'current-password', required: true })}{what === 'password' && field('next', 'New password, at least 8 characters', { type: 'password', autoComplete: 'new-password', minLength: 8, required: true })}{err && <p className="minus" role="alert">{err}</p>}<button className="btn small">{{ password: 'Change it', email: 'Save', close: 'Close my account for good' }[what]}</button></form>}</>;
}
// a message that has to be read: warnings, answers, news about you
export function Notices() { const l = useStore((s) => s.notices); if (!l?.length) return null; const n = l[0]; return <div className="veil top"><section className="panel" role="alertdialog" aria-label={n.title}><header><div><h2>{n.title}</h2></div></header><div className="body"><p>{n.text}</p></div><footer><button className="btn" autoFocus onClick={() => set((s) => ({ notices: s.notices.slice(1) }))}>{l.length > 1 ? `Next (${l.length - 1})` : 'I have read this'}</button></footer></section></div>; }
export function Announce() { const a = useStore((s) => s.announce); useEffect(() => { if (!a) return; const t = setTimeout(() => set({ announce: null }), 12000); return () => clearTimeout(t); }, [a]); return a ? <div className="announce" role="status"><Icon name="horn" /> <span>{a.text}</span></div> : null; }
