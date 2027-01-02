// What a thumb needs on a phone or tablet: a stick, a few round buttons, and one menu in place of the column of keys.
import React, { useEffect, useRef, useState } from 'react';
import { CAR_SPEC, ITEM, isTwo } from '../../../shared/catalog.js';
import { set, useStore } from '../store.js';
import { DEPTS } from '../../../shared/jobs.js';
import { workLine } from './Orgs.jsx';
import { Icon, Panel, Money, thumb, Portrait } from './parts.jsx';
import { openCalls } from '../work.js';

const R = 52, grab = (e) => { try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* the finger is already gone */ } };
function Stick({ g }) {
  const id = useRef(null), base = useRef(null), [k, setK] = useState(null);
  const at = (e) => { const x = e.clientX - base.current.x, y = e.clientY - base.current.y, d = Math.hypot(x, y) || 1, m = Math.min(1, d / R); g.stick.x = (x / d) * m; g.stick.y = (-y / d) * m; setK({ ...base.current, dx: (x / d) * m * R, dy: (y / d) * m * R, full: m > 0.96 }); };
  const end = (e) => { if (e.pointerId !== id.current) return; id.current = null; g.stick.x = g.stick.y = 0; setK(null); }; useEffect(() => () => { g.stick.x = g.stick.y = 0; }, []);
  return <div className="stickzone" onPointerDown={(e) => { if (id.current !== null) return; g.sound.start(); id.current = e.pointerId; grab(e); base.current = { x: e.clientX, y: e.clientY }; at(e); }} onPointerMove={(e) => e.pointerId === id.current && at(e)} onPointerUp={end} onPointerCancel={end}>
    <i className={`stick ${k ? 'on' : ''} ${k?.full ? 'full' : ''}`} style={k ? { left: k.x, top: k.y, bottom: 'auto' } : undefined}><b style={k ? { transform: `translate(${k.dx}px, ${k.dy}px)` } : undefined} /></i></div>;
}
// a button that is held down for as long as the thumb stays on it
export function Hold({ on, off, cls = '', label, children }) {
  const down = useRef(false), up = () => { if (!down.current) return; down.current = false; off?.(); }, last = useRef(up); last.current = up; useEffect(() => () => last.current(), []); // a button that goes away lets go
  return <button className={`tb ${cls}`} aria-label={label} onContextMenu={(e) => e.preventDefault()} onPointerDown={(e) => { e.preventDefault(); grab(e); down.current = true; on(); }} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up}>{children}</button>;
}
const K = ({ g, code, ...o }) => <Hold on={() => g.key(code, true)} off={() => g.key(code, false)} {...o} />;
export default function Touch({ g }) {
  const how = useStore((s) => s.how), near = useStore((s) => s.near), car = useStore((s) => s.car), voice = useStore((s) => s.voice), panel = useStore((s) => s.panel), hold = useStore((s) => s.hold), typing = useStore((s) => s.typing), down = useStore((s) => !!s.me?.downed || !!s.range || !!s.wheel), gun = useStore((s) => s.me?.gun), asked = useStore((s) => !!s.deal && !s.deal.live); if (how !== 'touch' || panel || typing || down) return null;
  const drive = car?.seat === 0, spec = car && CAR_SPEC[car.type], pedal = (v) => ({ on: () => { g.stick.gas = v; }, off: () => { g.stick.gas = null; } });
  return <div className="touchpad"><Stick g={g} key={drive ? 'car' : 'walk'} />
    <div className="thumbs">
      {(near?.e || hold) && !asked && <span className="does">{near?.e && <em>{near.e.hold ? 'Hold: ' : ''}{near.e.label}</em>}<K g={g} code="KeyE" cls="main" label={near?.e?.label || 'Work'}><Icon name={near?.e?.hold || hold ? 'check' : 'arrow'} size={30} /></K></span>}
      <div className="side2">
        {voice.on && !voice.open && <K g={g} code="KeyT" cls={voice.live ? 'live' : ''} label="Hold to talk"><Icon name="mic" size={22} /></K>}
        {drive && (spec.siren || spec.beacon) && <K g={g} code="KeyG" cls={car.siren ? 'live' : ''} label="Siren and lights"><Icon name="horn" size={22} /></K>}
        {(car || near?.car) && <span className="does">{!car && <em>{near.car.label}</em>}<K g={g} code="KeyF" label={car ? 'Get out' : near.car.label}><Icon name={car ? 'logout' : 'car'} size={24} /></K></span>}
        {!car && near?.part && <span className="does"><em>{near.part.label}</em><K g={g} code="KeyY" label={near.part.label}><Icon name="cardoor" size={22} /></K></span>}
        {car && <K g={g} code="KeyU" cls={car.belt ? 'live' : 'warn'} label={isTwo(car.type) ? (car.belt ? 'Take the helmet off' : 'Put the helmet on') : car.belt ? 'Take the belt off' : 'Fasten the belt'}><Icon name="belt" size={22} /></K>}
        {!car && gun && <><K g={g} code="KeyQ" label="Choose what to hold"><Icon name="list" size={22} /></K>{gun.mag < gun.size && gun.spare > 0 && <K g={g} code="KeyR" cls={gun.mag ? '' : 'warn'} label="Load"><Icon name="turn" size={22} /></K>}<K g={g} code="Fire" cls="main" label="Shoot"><Icon name="target" size={30} /></K></>}
        {!car && <K g={g} code="Space" label="Jump"><Icon name="up" size={24} /></K>}
      </div>
      {drive && spec.for === 'air' ? <div className="pedals"><Hold {...pedal(-1)} cls="pedal" label="Down"><small>Down</small></Hold><Hold {...pedal(1)} cls="pedal gas" label="Up"><small>Up</small></Hold></div> : drive && <div className="pedals"><K g={g} code="Space" label="Handbrake" cls="pedal"><small>Hand brake</small></K><Hold {...pedal(-1)} cls="pedal" label="Brake or reverse"><small>Brake</small></Hold><Hold {...pedal(1)} cls="pedal gas" label="Go"><small>Go</small></Hold></div>}
    </div></div>;
}
// two buttons for a piece that waits where you tapped
export function PlaceBar({ g }) { const how = useStore((s) => s.how), b = useStore((s) => s.build); if (how !== 'touch' || !b || !(b.moving || (b.tool && ['prop', 'stairs'].includes(ITEM[b.tool].kind)))) return null; return <div className="placebar">{b.pinned ? <button className="btn" disabled={!!b.why} onClick={() => { g.build.update(g.cam); g.build.commit(); }}><Icon name="check" /> Place here</button> : <span>Tap where it should stand</span>}<button className="btn ghost" onClick={() => g.build.key('KeyR')}><Icon name="turn" /> Turn</button><button className="btn ghost" onClick={() => g.build.key('Escape')} aria-label="Cancel"><Icon name="close" /></button></div>; }
const ALL = [['You', [['bag', 'bag', 'Inventory', 'I'], ['phone', 'phone', 'Phone', 'L'], ['wallet', 'coin', 'Wallet', 'K'], ['garage', 'car', 'Cars', 'V'], ['build', 'home', 'Homes', 'B'], ['emotes', 'smile', 'Emotes', 'X']]], ['The city', [['jobs', 'briefcase', 'Work', 'J'], ['map', 'map', 'Map', 'M'], ['city', 'flag', 'City Hall', 'C'], ['people', 'users', 'Citizens', 'P'], ['chat', 'chat', 'Chat', 'Enter']]], ['The game', [['help', 'help', 'Help', 'H'], ['settings', 'gear', 'Settings'], ['rules', 'shield', 'City rules']]]];
export function Menu({ g, onClose }) {
  const me = useStore((s) => s.me), you = useStore((s) => s.you), role = me.role, how = useStore((s) => s.how), full = document.documentElement.requestFullscreen && !document.fullscreenElement && how === 'touch', count = { phone: (me.unread || 0) + (me.asks || 0), mod: me.reports };
  const mine = [...(me.papers ? [['papers', 'briefcase', 'Papers']] : []), ...(me.gang ? [['gang', 'map', 'Hideout']] : []), ...(me.jail ? [[me.term?.place === 'prison' ? 'inmate' : 'custody', 'lock', 'My sentence']] : [])], go = (id) => { if (id === 'build') { set({ panel: null }); g.openBuild(); } else if (id === 'chat') set({ panel: null, typing: true }); else if (id === 'full') { document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); onClose(); } else set({ panel: id, target: id === 'org' ? me.org.id : null }); };
  const work = workLine(me);
  return <Panel wide title="Menu" onClose={onClose}><div className="mehead"><Portrait look={you.look} /><div><h3>{you.name} <s>#{you.id}</s></h3><small>{work}</small></div><dl><div><dt>Cash</dt><dd><Money n={me.money} /></dd></div><div><dt>Bank</dt><dd><Money n={me.savings} /></dd></div></dl></div>
    {ALL.map(([t, l]) => <React.Fragment key={t}><h3>{t}</h3><div className="menu">{[...l, ...(t === 'You' ? mine : []), ...(t === 'You' && me.org ? [['org', 'users', me.org.gang ? 'Your gang' : 'Your team']] : []), ...(t === 'The game' ? [...(role && role !== 'citizen' ? [['mod', 'shield', 'Admin', 'F2']] : []), ...(full ? [['full', 'move', 'Full screen']] : [])] : [])].map(([id, i, n, k]) => <button key={id} onClick={() => go(id)}><Icon name={i} size={24} /><span>{id === 'jobs' && me.dept ? 'Tablet' : n}</span>{count[id] > 0 && <em className="count">{count[id]}</em>}{k && how === 'keys' && <kbd>{k}</kbd>}</button>)}</div></React.Fragment>)}</Panel>;
}
// top right on a phone: the four things you open all the time. A controller has a button for the menu
export function MenuButton() {
  const slim = useStore((s) => s.slim), panel = useStore((s) => s.panel), news = useStore((s) => (s.me.unread || 0) + (s.me.asks || 0)), reports = useStore((s) => (s.me.role && s.me.role !== 'citizen' ? s.me.reports : 0)), work = useStore((s) => s.me.dept), calls = useStore(openCalls), build = useStore((s) => s.build), typing = useStore((s) => s.typing), down = useStore((s) => !!s.me.downed); if (!slim || build || panel || typing || down) return null; const open = (p) => () => set({ panel: p, target: null });
  return <nav className="quick" aria-label="Menus">{[...(work ? [['briefcase', 'Tablet', open('jobs'), calls]] : []), ['phone', 'Phone', open('phone'), news], ['bag', 'Inventory', open('bag')], ['chat', 'Chat', () => set({ typing: true })], ['menu', 'Menu', open('menu'), reports]].map(([i, t, go, n]) => <button key={t} aria-label={t} onClick={go}><Icon name={i} size={22} />{n > 0 && <em className="count">{n}</em>}</button>)}</nav>;
}
