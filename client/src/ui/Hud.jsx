// Everything on screen while you play. Bottom left: map, body, place, money, time. Top left: chat and work. Top right: who you are and the keys. Bottom right: news and the car.
import React, { useEffect, useRef, useState } from 'react';
import { DEPTS, TASKS } from '../../../shared/jobs.js';
import { CAR_SPEC, isTwo } from '../../../shared/catalog.js';
import { limitAt } from '../../../shared/limits.js';
import { craftOf } from '../../../shared/craft.js';
import { heightAt } from '../../../shared/ground.js';
import { roadNear, districtAt } from '../../../shared/world.js';
import { safely } from './Safe.jsx';
import { state, set, useStore } from '../store.js';
import { MiniMap } from './Map.jsx';
import { Bound, Stars } from './Law.jsx';
import { starsOf } from '../../../shared/law.js';
import { TestCard } from './Government.jsx';
import { Deal } from './Business.jsx';
import { LessonCard, PlayCards } from './Life.jsx';
import Touch, { MenuButton } from './Touch.jsx';
import { Icon, Money, Key, Mark, money } from './parts.jsx';
import { Glyph } from './glyphs.jsx';
import { Vitals } from './Vitals.jsx';
import { Steps } from './Steps.jsx';
import { ArmyCards } from './Army.jsx';
import { AimDot, GunSign, GunWheel } from './Arms.jsx';
import { HeldSign, HeistCard } from './Crime.jsx';
import { CraftDial } from './Craft.jsx';
import { nearestCall, openCalls } from '../work.js';

const clock = (h) => { const m = Math.floor((h % 1) * 60 / 5) * 5, H = Math.floor(h) % 24; return `${H % 12 || 12}:${String(m).padStart(2, '0')} ${H < 12 ? 'AM' : 'PM'}`; };
// short news stands at the bottom right, above the car. On a small screen, beside an open window or while building it comes to the top, where nothing hides it
export const newsLow = (s) => !s.slim && !s.panel && !s.build && !s.deal?.live;
// every part stands in a fence of its own (Safe.jsx): when one breaks, the others stay
export default function Hud({ g }) {
  const build = useStore((s) => s.build), me = useStore((s) => s.me), car = useStore((s) => !!s.car), aims = useStore((s) => !!s.range), low = useStore(newsLow), says = useStore((s) => s.typing), words = useStore((s) => s.chat.length > 0 || !!s.me?.task), away = useStore((s) => s.panel === 'mirror'), held = useStore((s) => !!(s.me?.held || s.me?.aims)), heist = useStore((s) => !!s.heist), craft = useStore((s) => !!s.craft), armed = useStore((s) => !!s.me?.gun), choosing = useStore((s) => !!s.wheel); if (!me) return null;
  return <div className={`hud ${build ? 'building' : ''} ${car ? 'riding' : ''} ${says ? 'talking' : ''} ${away ? 'away' : ''} ${aims ? 'aiming' : ''} ${held ? 'held' : ''} ${heist ? 'heisting' : ''} ${craft ? 'steering' : ''} ${armed ? 'armed' : ''} ${choosing ? 'choosing' : ''}`}>{safely([['readout', <Readout />]])}{!build && <><i className="shade top" />{words && <i className="shade left" />}<i className="shade low" />
    <div className="corner tl">{safely([['chat', <Chat g={g} />], ['task', <Task g={g} />], ['robbery', <HeistCard g={g} />], ['first steps', <Steps />], ['bound', <Bound g={g} />], ['driving test', <TestCard g={g} />]])}</div>
    <div className="corner tr">{safely([['city', <Who />], ['keys', <Keys g={g} />], ['lesson', <LessonCard g={g} />]])}</div>
    <div className="corner bl"><div className="mapcol">{safely([['small map', <MiniMap g={g} />], ['health', <Vitals g={g} />]])}</div>{safely([['place and money', <Self g={g} />]])}</div>
    <div className="corner br">{safely([...(low ? [['toasts', <Toasts />]] : []), ['speed', <Speed g={g} />], ['boat or helicopter', <CraftDial />], ['gun', <GunSign g={g} />]])}</div>
    {safely([['match', <PlayCards g={g} />], ['army', <ArmyCards g={g} />], ['held', <HeldSign g={g} />], ['aim', <AimDot />], ['which gun', <GunWheel g={g} />], ['prompt', <Prompt />], ['hold', <Hold />], ['touch', <Touch g={g} />], ['hit', <Hit />]])}</>}
    {safely([...(build ? [['purse', <Purse />]] : []), ['menu', <MenuButton g={g} />], ['paid', <Paid />], ['trade', <Deal g={g} />]])}</div>;
}
// frame rate and the slowest frame of the last ten seconds, for whoever wants to send us real numbers
function Readout() { const on = useStore((s) => s.readout), fps = useStore((s) => s.fps), worst = useStore((s) => s.slowest), work = useStore((s) => s.work), q = useStore((s) => s.quality), step = useStore((s) => s.step); if (!on) return null; return <div className="readout">{fps} frames a second, slowest {worst} ms{work ? ` (game ${Math.round(work.game)}, drawing ${Math.round(work.draw)})` : ''}, {q}{step ? ` minus ${step}` : ''}</div>; }

/* ---------- top right ---------- */
function Who() { const you = useStore((s) => s.you), n = useStore((s) => Object.keys(s.people).length); return <div className="whoami"><div className="city"><b>Techomato Citizens</b><Mark size={30} /></div><div className="ids"><span className="idtag">ID {you.id}</span><span className="online"><i className="dot" />{money(n)} online</span></div></div>; }
// calls that wait for someone of your service
function Keys({ g }) {
  const on = useStore((s) => s.keysShown && s.panel !== 'phone'), how = useStore((s) => s.how), fresh = useStore((s) => (s.me.unread || 0) + (s.me.asks || 0)), work = useStore((s) => s.me.dept), car = useStore((s) => s.car), open0 = useStore(openCalls), reports = useStore((s) => (s.me.role && s.me.role !== 'citizen' ? s.me.reports : 0)); if (!on) return null;
  const open = (panel) => () => set({ panel, target: null }), siren = car?.seat === 0 && (CAR_SPEC[car.type].siren || CAR_SPEC[car.type].beacon);
  const pad = how === 'pad', list = [...(car ? [['F', 'Get out', () => g.use('F')]] : []), ...(siren ? [['G', car.siren ? 'Lights off' : 'Lights on', () => { g.key('KeyG', true); g.key('KeyG', false); }]] : []), ['J', work ? 'Tablet' : 'Jobs', open('jobs'), open0], ['L', 'Phone', open('phone'), fresh], ['I', 'Inventory', open('bag')], ['M', 'Map', open('map')], ['Tab', 'Menu', open('menu'), reports]];
  return <nav className="keysline" aria-label="Menus">{list.filter(([k]) => !pad || k !== 'L').map(([k, t, go, n]) => <button key={t} onClick={go}>{n > 0 && <em className="count">{n}</em>}<span>{t}</span><Key k={k} /></button>)}</nav>;
}

/* ---------- bottom left ---------- */
function Self({ g }) {
  const me = useStore((s) => s.me), p = useStore((s) => s.place), h = useStore((s) => s.hour), dim = useStore((s) => s.dim), up = useStore((s) => s.moneyUp), w = g.drive || g.walk;
  const a = w && roadNear(w.x, w.z, 60)?.r.name, b = w && districtAt(w.x, w.z), near = !a || p === a ? b : a, wanted = me.wanted?.at(-1);
  return <div className="self"><div className="place"><b>{p}</b>{near && !dim && <small>{near}</small>}</div>
    <div className="purses"><span className="purse"><Glyph name="wallet" /><span>₹{money(me.money)}</span>{up && <em key={up.k} className={up.v > 0 ? 'plus' : 'minus'}>{up.v > 0 ? '+' : '−'}₹{money(Math.abs(up.v))}</em>}</span><span className="purse"><Glyph name="bank" /><span>₹{money(me.savings)}</span></span></div>
    <div className="when"><span><Glyph name={h > 6 && h < 19 ? 'sun' : 'moon'} /><b>{clock(h)}</b></span>{wanted ? starsOf(me.wanted) ? <Stars n={starsOf(me.wanted)} /> : <em className="tab red"><Glyph name="alert" />Wanted</em> : me.dept ? <em className="duty" style={{ '--c': DEPTS[me.dept].color }} title={`On duty: ${DEPTS[me.dept].name}`}><Glyph name="shield" /></em> : dim ? <em className="tab green"><Glyph name="shield" />Private room</em> : null}<Voice /><Cab /></div>
    {wanted && <small className="whywant">{wanted.what}: police may {me.wanted.some((x) => x.jail) ? 'arrest' : 'fine'} you</small>}</div>;
}
function Voice() { const v = useStore((s) => s.voice); if (!v.on) return null; return <span className={`mic0 ${v.live ? 'live' : ''}`} title={v.open ? 'Your microphone is open' : 'Hold T to talk'}><Glyph name="mic" /><b>{v.live ? 'On air' : v.talkers.length ? `${v.talkers.length} near` : ''}</b></span>; }
function Cab() { const c = useStore((s) => s.me.cab), car = useStore((s) => s.car); if (!c || car?.type === 'taxi') return null; return <button className="cab0" title={c.driver ? `${c.driver} is on the way with your taxi` : 'Looking for a taxi driver'} onClick={() => set({ panel: 'phone', target: { tab: 'taxi' } })}><Glyph name="car" />{c.driver ? 'Taxi is coming' : 'Finding a taxi'}</button>; }
// while building only the money stays
function Purse() { const me = useStore((s) => s.me); return <div className="buildpurse"><Money n={me.funds} /></div>; }

/* ---------- top left ---------- */
// the open call that is nearest to you: one press takes it. A new one shows itself for a while and then leaves the screen free; the key works all the time
function Offer({ g, color }) {
  const n = useStore(openCalls), busy = useStore((s) => !!(s.me.escort || s.me.downed || s.me.jail || s.course || s.range || s.panel || s.dim)), [o, setO] = useState(null), seen = useRef({ id: null, at: 0 });
  useEffect(() => { if (!n) { setO(null); return undefined; } const f = () => { const a = nearestCall(state, g.drive || g.walk), now = performance.now(); if (!a) { setO(null); return; } if (seen.current.id !== a.q.id) seen.current = { id: a.q.id, at: now }; setO(now - seen.current.at < 14000 ? { ...a, d: Math.round(a.d) } : null); }; f(); const t = setInterval(f, 1000); return () => clearInterval(t); }, [n]);
  if (!o || busy) return null; const T = TASKS[o.q.kind];
  return <div className="task offer"><span className="tab" style={{ '--c': color }}>Nearest call</span><b>{T.title}</b><div className="taskrow"><span className="dist"><Icon name="arrow" size={16} />{o.d >= 1000 ? `${(o.d / 1000).toFixed(1)} km` : `${o.d} m`}</span><span>₹{money(T.pay + (o.q.bonus || 0))}</span><button className="btn small" onClick={() => g.takeNearest()}><Key k="N" />Take it</button></div></div>;
}
export function Task({ g }) {
  const me = useStore((s) => s.me), calls = useStore((s) => s.calls); const c = calls[me.task], [d, setD] = useState(0); useEffect(() => { if (!c) return; const f = () => { const q = g.callSpot(c), w = g.drive || g.walk; setD(Math.round(Math.hypot(q.x - w.x, q.z - w.z))); }; f(); const t = setInterval(f, 400); return () => clearInterval(t); }, [c]);
  if (!me.dept || me.escort) return null; const D = DEPTS[me.dept], tag = (t) => <span className="tab" style={{ '--c': D.color }}>{t}</span>;
  if (!c) return <Offer g={g} color={D.color} />;
  const T = TASKS[c.kind], s = T.steps[c.step], of = c.legs && !c.step ? [c.leg + 1, c.legs, 'Stop'] : [c.step + 1, T.steps.length, 'Step']; return <div className="task">{tag(T.title)}<b>{s.act}</b>{c.place && <p>{c.place}</p>}<div className="taskrow"><span className="dist"><Icon name="arrow" size={16} />{d >= 1000 ? `${(d / 1000).toFixed(1)} km` : `${d} m`}</span>{of[1] > 1 && <span>{of[2]} {of[0]} of {of[1]}</span>}{c.pay > 0 && <span>₹{money(c.pay)}</span>}</div></div>;
}
const CH = { near: 'Near', city: 'City', dept: 'Team', org: 'Gang' };
export function Line({ m }) { return <p className={m.ch}>{m.ch !== 'near' && <em>{CH[m.ch]}</em>}{m.me ? <i>{m.name} {m.text}</i> : <><b>{m.name}</b> <s>{m.id}</s> {m.text}</>}</p>; }
function Chat({ g }) {
  const list = useStore((s) => s.chat), dept = useStore((s) => s.me.dept), gang = useStore((s) => !!s.me.org?.gang), down = useStore((s) => !!s.me.downed), open = useStore((s) => s.typing) && !down, [ch, setCh] = useState('near'), [t, setT] = useState(''), box = useRef(null), log = useRef(null), chans = ['near', 'city', ...(dept ? ['dept'] : []), ...(gang ? ['org'] : [])], cur = chans.includes(ch) ? ch : 'near';
  useEffect(() => { if (open) box.current?.focus(); }, [open]); useEffect(() => { if (log.current) log.current.scrollTop = 1e6; }, [list, open]); const shut = () => { setT(''); set({ typing: false }); }, next = () => setCh(chans[(chans.indexOf(cur) + 1) % chans.length]);
  return <div className={`chat ${open ? 'open' : ''}`}><div className="log" ref={log} onClick={() => state.slim && !state.typing && set({ typing: true })}>{list.slice(open ? -40 : -6).map((m) => <Line key={m.k} m={m} />)}</div>
    {open && <form onSubmit={(e) => { e.preventDefault(); if (t.trim()) g.net.send({ t: 'chat', ch: cur, text: t.trim() }); shut(); }}><input ref={box} value={t} maxLength={200} onChange={(e) => setT(e.target.value)} onBlur={() => setTimeout(() => document.activeElement?.closest?.('.chat') || shut(), 0)} onKeyDown={(e) => { if (e.key === 'Escape') shut(); if (e.key === 'Tab') { e.preventDefault(); next(); } }} placeholder="Say something. /me waves shows an action" aria-label="Chat message" /><button aria-label="Send"><Icon name="arrow" /></button></form>}
    {!down && <div className="chans">{chans.map((c) => <button type="button" key={c} aria-pressed={c === cur} onMouseDown={(e) => open && e.preventDefault()} onClick={() => { setCh(c); if (!open) set({ typing: true }); }}>{CH[c]}</button>)}<span>{open ? <Key k="Tab" /> : <Key k="Enter" />}</span></div>}</div>;
}

/* ---------- bottom right ---------- */
export function Toasts() { const l = useStore((s) => s.toasts); return <div className="toasts" role="status">{l.map((t) => <div key={t.id} className={t.kind}><i><Glyph name={{ good: 'check', bad: 'alert', call: 'work' }[t.kind] || 'bell'} /></i><span>{t.text}</span></div>)}</div>; }
// the dial: 240 degrees, white up to the speed limit and red above it
const R = 84, polar = (a, r = R) => { const q = ((a - 210) * Math.PI) / 180; return [100 + Math.cos(q) * r, 100 + Math.sin(q) * r].map((v) => +v.toFixed(2)); }, arc = (a, b, r = R) => { const [x, y] = polar(a, r), [u, v] = polar(b, r); return `M${x} ${y}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${u} ${v}`; };
// how the car is: a slim bar like your own. On a small screen only when it matters, or just after a hit
const beltText = (car) => (isTwo(car.type) ? (car.belt ? 'Helmet on' : 'No helmet') : car.belt ? 'Seat belt fastened' : 'Seat belt open');
function Body({ car }) {
  const slim = useStore((s) => s.slim), c = Math.round(car.cond ?? 100), was = useRef(c), [hit, setHit] = useState(false); useEffect(() => { const less = c < was.current; was.current = c; if (!less) return; setHit(true); const t = setTimeout(() => setHit(false), 6000); return () => clearTimeout(t); }, [c]);
  if (slim && c >= 70 && !hit) return null; return <span className={`tank ${c < 40 ? 'bad' : c < 70 ? 'warn' : ''}`} title={`Condition of the car: ${c}%`}><Glyph name={c < 40 ? 'alert' : 'car'} /><i><u style={{ width: `${c}%` }} /></i>{c < 40 && <b>{c}%</b>}</span>;
}
function Speed({ g }) {
  const set = useStore((s) => s.city?.policy.limit) || 70, limit = craftOf(useStore((s) => s.car)?.type) ? 999 : g.drive ? limitAt(g.drive.x, g.drive.z, set) : set, v = useStore((s) => s.kmh), car = useStore((s) => s.car), craft = useStore((s) => !!s.craft); if (craft || v === null || v === undefined || !car || !CAR_SPEC[car.type]) return null;
  const top = Math.ceil((CAR_SPEC[car.type].vmax * 3.6 * 1.05) / 20) * 20, at = (k) => (Math.min(k, top) / top) * 240, over = v > limit + 3, d = g.drive, gear = !d || d.craft ? '' : d.vl < -0.5 ? 'R' : v < 1 ? 'N' : d.gear;
  return <div className={`speed ${over ? 'over' : ''}`} role="img" aria-label={`${v} kilometres an hour${limit < 999 ? `, limit ${limit}` : ''}`}><svg viewBox="0 0 200 152"><path className="rail" d={arc(0, 240)} />{Array.from({ length: top / 20 + 1 }, (_, i) => { const a = at(i * 20), [x, y] = polar(a, 73), [u, w] = polar(a, 67); return <path key={i} className="tick" d={`M${x} ${y}L${u} ${w}`} />; })}{v > 0 && <path className="run" d={arc(0, Math.max(0.5, at(Math.min(v, limit))))} />}{v > limit && <path className="run hot" d={arc(at(limit), at(v))} />}{limit < 999 && <path className="limit" d={`M${polar(at(limit), 94).join(' ')}L${polar(at(limit), 74).join(' ')}`} />}</svg>
    <div className="digits"><b>{v}</b><small>km/h</small></div><div className="lamps">{limit < 999 ? <span className="limitsign" title="Speed limit">{limit}</span> : d?.craft === 'air' && <span className="gear" title="Height above the ground">{Math.max(0, Math.round(d.y - heightAt(d.x, d.z, d.y + 0.5)))} m</span>}{gear !== '' && <span className="gear" title="Gear">{gear}</span>}<Body car={car} />{car.fuel !== undefined && <span className={`tank ${car.fuel < 15 ? 'bad' : ''}`} title={`${CAR_SPEC[car.type].fuel === 'electric' ? 'Battery' : 'Fuel'}: ${Math.round(car.fuel)}%`}><Glyph name={car.fuel < 15 ? 'alert' : CAR_SPEC[car.type].fuel === 'electric' ? 'slow' : 'fuel'} /><i><u style={{ width: `${car.fuel}%` }} /></i></span>}</div><div className="lamps up">{car.siren && <span className="lit" title="Siren and lights"><Glyph name="siren" /></span>}{car.belt !== undefined && <span className={`beltsign ${car.belt ? '' : 'off'}`} role="img" aria-label={beltText(car)} title={beltText(car)}><Icon name="belt" size={18} />{!car.belt && <Key k="U" />}</span>}</div></div>;
}

/* ---------- middle ---------- */
function Prompt() { const n = useStore((s) => s.near), h = useStore((s) => s.hold), car = useStore((s) => s.car); if (h) return null; const l = []; if (n?.e) l.push(['E', n.e.label, n.e.hold]); if (n?.car && !car) l.push(['F', n.car.label]); if (n?.part && !car) l.push(['Y', n.part.label]); return l.length ? <div className="prompt">{l.map(([k, t, hold]) => <span key={k}><Key k={k} />{t}{hold && <small>Hold</small>}</span>)}</div> : null; }
function Hold() { const h = useStore((s) => s.hold); if (!h) return null; return <div className="hold" key={h.t}><span className="ring"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="28" /><circle className="go" cx="32" cy="32" r="28" pathLength="100" style={{ animationDuration: `${h.s}s` }} /></svg><Key k="E" /></span><b>{h.act}</b><small>Keep holding</small></div>; }
function Paid() { const p = useStore((s) => s.paid), [on, setOn] = useState(false); useEffect(() => { if (!p) return; setOn(true); const t = setTimeout(() => setOn(false), 3800); return () => clearTimeout(t); }, [p]); return on ? <div className="paid" key={p.k}><small>{p.title}</small><b>+₹{money(p.net)}</b><span>₹{money(p.tax)} tax paid to the city{p.cut && `. The treasury is low, so wages are at ${p.cut * 100}%`}</span></div> : null; }
function Hit() { const h = useStore((s) => s.hitAt); return h ? <div className="hit" key={h} /> : null; }
