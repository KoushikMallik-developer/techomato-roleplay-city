// What a thumb needs on a phone or tablet: a stick, a few round buttons, and one menu in place of the column of keys.
import React, { useEffect, useRef, useState } from 'react';
import { CAR_SPEC, ITEM } from '../../../shared/catalog.js';
import { state, set, useStore } from '../store.js';
import { Icon, Panel } from './parts.jsx';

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
  const how = useStore((s) => s.how), near = useStore((s) => s.near), car = useStore((s) => s.car), voice = useStore((s) => s.voice), panel = useStore((s) => s.panel), hold = useStore((s) => s.hold), typing = useStore((s) => s.typing), down = useStore((s) => !!s.me?.downed); if (how !== 'touch' || panel || typing || down) return null;
  const drive = car?.seat === 0, spec = car && CAR_SPEC[car.type], pedal = (v) => ({ on: () => { g.stick.gas = v; }, off: () => { g.stick.gas = null; } });
  return <div className="touchpad"><Stick g={g} key={drive ? 'car' : 'walk'} />
    <div className="thumbs">
      {(near?.e || hold) && <span className="does">{near?.e && <em>{near.e.hold ? 'Hold: ' : ''}{near.e.label}</em>}<K g={g} code="KeyE" cls="main" label={near?.e?.label || 'Work'}><Icon name={near?.e?.hold || hold ? 'check' : 'arrow'} size={30} /></K></span>}
      <div className="side2">
        {voice.on && !voice.open && <K g={g} code="KeyT" cls={voice.live ? 'live' : ''} label="Hold to talk"><Icon name="mic" size={22} /></K>}
        {drive && (spec.siren || spec.beacon) && <K g={g} code="KeyG" cls={car.siren ? 'live' : ''} label="Siren and lights"><Icon name="horn" size={22} /></K>}
        {(car || near?.car) && <span className="does">{!car && <em>{near.car.label}</em>}<K g={g} code="KeyF" label={car ? 'Get out' : near.car.label}><Icon name={car ? 'logout' : 'car'} size={24} /></K></span>}
        {!car && <K g={g} code="Space" label="Jump"><Icon name="up" size={24} /></K>}
      </div>
      {drive && <div className="pedals"><K g={g} code="Space" label="Handbrake" cls="pedal"><small>Hand brake</small></K><Hold {...pedal(-1)} cls="pedal" label="Brake or reverse"><small>Brake</small></Hold><Hold {...pedal(1)} cls="pedal gas" label="Go"><small>Go</small></Hold></div>}
    </div></div>;
}
// two buttons for a piece that waits where you tapped
export function PlaceBar({ g }) { const how = useStore((s) => s.how), b = useStore((s) => s.build); if (how !== 'touch' || !b || !(b.moving || (b.tool && ['prop', 'stairs'].includes(ITEM[b.tool].kind)))) return null; return <div className="placebar">{b.pinned ? <button className="btn" disabled={!!b.why} onClick={() => { g.build.update(g.cam); g.build.commit(); }}><Icon name="check" /> Place here</button> : <span>Tap where it should stand</span>}<button className="btn ghost" onClick={() => g.build.key('KeyR')}><Icon name="turn" /> Turn</button><button className="btn ghost" onClick={() => g.build.key('Escape')} aria-label="Cancel"><Icon name="close" /></button></div>; }
const ALL = [['jobs', 'briefcase', 'Jobs'], ['map', 'map', 'Map and taxi'], ['build', 'home', 'Build'], ['wallet', 'coin', 'Wallet'], ['bag', 'bag', 'Bag'], ['phone', 'phone', 'Phone'], ['garage', 'car', 'Cars'], ['city', 'flag', 'City'], ['people', 'users', 'Citizens'], ['emotes', 'smile', 'Emotes'], ['chat', 'chat', 'Chat'], ['help', 'help', 'Help'], ['settings', 'gear', 'Settings']];
export function Menu({ g, onClose }) {
  const role = useStore((s) => s.me.role), fresh = useStore((s) => (s.me.unread || 0) + (s.me.asks || 0)), n = useStore((s) => s.me.reports), how = useStore((s) => s.how), full = document.documentElement.requestFullscreen && !document.fullscreenElement && how === 'touch';
  const go = (id) => { if (id === 'build') { set({ panel: null }); g.openBuild(); } else if (id === 'chat') set({ panel: null, typing: true }); else set({ panel: id, target: null }); };
  return <Panel title="Menu" onClose={onClose}><div className="menu">{ALL.map(([id, i, t]) => <button key={id} onClick={() => go(id)}><Icon name={i} size={24} /><span>{id === 'jobs' && state.me?.dept ? 'Tablet' : t}</span>{id === 'phone' && fresh > 0 && <kbd className="hot">{fresh}</kbd>}</button>)}{role && role !== 'citizen' && <button onClick={() => go('mod')}><Icon name="shield" size={24} /><span>Admin</span>{n > 0 && <kbd className="hot">{n}</kbd>}</button>}{full && <button onClick={() => { document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); onClose(); }}><Icon name="move" size={24} /><span>Full screen</span></button>}</div></Panel>;
}
export const MenuButton = () => { const how = useStore((s) => s.how), panel = useStore((s) => s.panel), fresh = useStore((s) => (s.me.unread || 0) + (s.me.asks || 0) + (s.me.reports || 0)), build = useStore((s) => s.build); if (how === 'keys' || build || panel) return null; return <button className="menubtn" aria-label="Menu" onClick={() => set({ panel: state.panel === 'menu' ? null : 'menu', target: null })}><Icon name="menu" size={24} />{fresh > 0 && <kbd className="hot">{fresh}</kbd>}</button>; };
