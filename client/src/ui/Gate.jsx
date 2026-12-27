// The front door: become a citizen, sign in, or get a new password.
import React, { useEffect, useRef, useState } from 'react';
import { LOOKS } from '../../../shared/catalog.js';
import { Logo, Icon, Tabs, thumb, money } from './parts.jsx';
import { FIRST, START } from '../../../shared/clothes.js';
import { hasFile } from '../faces.js';
import { Mirror } from './Mirror.jsx';
import { post } from './Safety.jsx';

const LOST = 'The city cannot be reached. Is the server running?';
function Door({ onSubmit, children, label, foot }) {
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  return <form onSubmit={async (e) => { e.preventDefault(); setErr(''); setBusy(true); try { await onSubmit(); } catch (x) { setErr(/fetch/i.test(x.message) ? LOST : x.message); } setBusy(false); }}>{children}{err && <p className="err" role="alert"><Icon name="alert" /> {err}</p>}<button className="btn big" disabled={busy}>{busy ? 'One moment' : label} <Icon name="arrow" /></button>{foot}</form>;
}
// the clothes of a ready-made look, as far as everybody can have them at the start
const startOf = (look) => { const w = FIRST[look] || {}, sex = look[8] === 'f' || look[0] === 'f', one = (s, d) => (START[s].includes(w[s]) ? w[s] : d); return { t: one('t', sex ? 'kurta_1' : 'shirt'), l: one('l', 'jeans'), s: one('s', 'sneakers') }; };
// the mirror before there is a city: a studio of its own, with nothing else loaded. It goes away completely before the game starts
function FirstMirror({ look, wear, onDone, onClose }) {
  const cv = useRef(null), [booth, setBooth] = useState(null), [fail, setFail] = useState(false);
  useEffect(() => {
    let raf = 0, gone = false, r = null, P = null, b = null; const c = cv.current; Promise.all([import('three'), import('../engine/people.js'), import('../engine/booth.js')]).then(([THREE, { People }, { Booth }]) => {
      if (gone) return; const phone = globalThis.matchMedia?.('(pointer: coarse)').matches, size = () => { r.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, phone ? 1.6 : 2)); r.setSize(window.innerWidth, window.innerHeight, false); };
      r = new THREE.WebGLRenderer({ canvas: c, antialias: true, powerPreference: 'high-performance' }); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = !phone; r.shadowMap.type = THREE.PCFSoftShadowMap; size(); window.addEventListener('resize', size); P = new People({ renderer: r, tier: phone ? 'low' : 'high' }); b = new Booth({ renderer: r, people: P }); setBooth(b);
      let was = performance.now(); const go = (t) => { raf = requestAnimationFrame(go); const dt = Math.min(0.1, Math.max(0, (t - was) / 1000)); was = t; P.tick(); b.frame(dt, window.innerWidth, window.innerHeight); }; raf = requestAnimationFrame(go); c.off = () => window.removeEventListener('resize', size);
    }).catch((e) => { console.error(e); if (!gone) setFail(true); });
    return () => { gone = true; cancelAnimationFrame(raf); c?.off?.(); b?.dispose(); P?.dispose(); r?.dispose(); try { r?.forceContextLoss(); } catch { /* it goes by itself, a little later */ } };
  }, []); useEffect(() => { const esc = (e) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', esc); return () => window.removeEventListener('keydown', esc); }, [onClose]);
  return <div className="gateglass"><canvas ref={cv} className="world" aria-hidden="true" /><Mirror booth={booth} look={look} wear={wear} first sub={fail ? 'Your browser could not start 3D graphics. Choose one of the ready-made looks.' : 'You can change it later, in a clothes shop, at City Hall or in your room.'} onClose={onClose} foot={(code, w) => <button type="button" className="btn" disabled={!booth} onClick={async () => { let pic = null; try { pic = await Promise.race([booth.portrait(), new Promise((ok) => { setTimeout(ok, 2500); })]); } catch { /* then without a picture */ } onDone(code, w, pic || null); }}><Icon name="check" /> That is me</button>} /></div>;
}
export default function Gate({ city, onIn, link }) {
  const [tab, setTab] = useState(link ? link.kind : 'join'), [f, setF] = useState({ username: '', password: '', name: '', email: '', look: LOOKS[0], agree: false }), [msg, setMsg] = useState(''), [rules, setRules] = useState(false), put = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }), join = tab === 'join', [glass, setGlass] = useState(false), [pic, setPic] = useState(null);
  useEffect(() => { if (link?.kind === 'verify') post('/api/verify', { token: link.token }).then(() => setMsg('Your email is confirmed. You can sign in.'), (e) => setMsg(e.message)).then(() => setTab('in')); }, []);
  const pass = <label>{tab === 'reset' ? 'New password' : 'Password'}<input type="password" value={f.password} onChange={put('password')} minLength={tab === 'in' ? 1 : 8} maxLength={200} required autoComplete={tab === 'in' ? 'current-password' : 'new-password'} />{tab !== 'in' && <small>At least 8 characters</small>}</label>;
  return <main className="gate"><section className="hero" inert={glass}><Logo size={36} /><div><h1>A city run by its citizens.</h1><p>Get your citizen number, work for the hospital, the police, City Hall or the roads, and buy a plot to build your own home on.</p><ul><li><Icon name="user" /> Your number is {city ? <b>#{city.pop + 1}</b> : 'waiting'} if you join now</li><li><Icon name="coin" /> You start with <b>{money(5000)}</b></li><li><Icon name="home" /> A hotel room is free until you have a home</li></ul></div><small>{city ? `${money(city.pop)} ${city.pop === 1 ? 'citizen' : 'citizens'}, ${city.online} in the city now` : ''}</small></section>
    <section className="door" inert={glass}><div>{msg && <p className="said" role="status">{msg}</p>}
      {(join || tab === 'in') && <Tabs list={[['join', 'New citizen'], ['in', 'Sign in']]} value={tab} onChange={(t) => { setTab(t); setMsg(''); }} />}
      {join && <Door key="join" label="Become a citizen" onSubmit={async () => onIn((await post('/api/register', f)).id)}>
        <label>Name in the city<input value={f.name} onChange={put('name')} placeholder="First and last name" maxLength={24} required autoComplete="off" /><small>Everyone sees this. Make one up, do not use your real name.</small></label>
        <fieldset><legend>How you look</legend><div className="mylook"><img src={hasFile(f.look) ? thumb(`look_${f.look}`) : pic || thumb('look_citizen_m1')} alt="" /><div><button type="button" className="btn ghost" onClick={() => setGlass(true)}><Icon name="user" /> Make it your own</button><small>Face, hair, body and first clothes. Or take one of these as they are.</small></div></div><div className="looks">{LOOKS.map((l, i) => <button type="button" key={l} aria-pressed={f.look === l} aria-label={`Look ${i + 1}`} onClick={() => setF({ ...f, look: l, wear: undefined })}><img src={thumb(`look_${l}`)} alt="" loading="lazy" /></button>)}</div></fieldset>
        <label>Username<input value={f.username} onChange={put('username')} maxLength={20} required autoComplete="username" spellCheck={false} /></label>{pass}
        {city?.mail && <label>Email, if you like<input type="email" value={f.email} onChange={put('email')} maxLength={200} autoComplete="email" /><small>Only used to send you a new password when you forget yours.</small></label>}
        <label className="agree"><input type="checkbox" checked={f.agree} onChange={put('agree')} required /><span>I am {city?.minAge || 18} or older and I accept the <button type="button" className="link" onClick={() => setRules(!rules)}>city rules</button>.</span></label>{rules && <ol className="cityrules">{(city?.rules || []).map((r) => <li key={r}>{r}</li>)}</ol>}</Door>}
      {tab === 'in' && <Door key="in" label="Enter the city" onSubmit={async () => onIn((await post('/api/login', f)).id)} foot={<button type="button" className="link" onClick={() => { setMsg(''); setTab('forgot'); }}>I forgot my password</button>}><label>Username<input value={f.username} onChange={put('username')} maxLength={20} required autoComplete="username" spellCheck={false} /></label>{pass}</Door>}
      {tab === 'forgot' && (city?.mail ? <Door key="forgot" label="Send me a link" onSubmit={async () => { await post('/api/forgot', { who: f.username }); setTab('in'); setMsg('If that citizen has a confirmed email, a link is on its way. It works for one hour.'); }} foot={<button type="button" className="link" onClick={() => setTab('in')}>Back</button>}><h2>New password</h2><label>Username or email<input value={f.username} onChange={put('username')} maxLength={200} required autoComplete="username" /></label></Door> : <div className="stack"><h2>New password</h2><p>This city sends no mail yet. Ask the city owner for a password link.</p><button className="link" onClick={() => setTab('in')}>Back</button></div>)}
      {tab === 'reset' && <Door key="reset" label="Save my password" onSubmit={async () => { await post('/api/reset', { token: link.token, password: f.password }); setF({ ...f, password: '' }); setTab('in'); setMsg('Your new password is saved. Sign in with it.'); }}><h2>Choose a new password</h2>{pass}</Door>}
    </div></section>{glass && join && <FirstMirror look={f.look} wear={f.wear || startOf(f.look)} onClose={() => setGlass(false)} onDone={(look, wear, p) => { setF({ ...f, look, wear }); setPic(p); setGlass(false); }} />}</main>;
}
