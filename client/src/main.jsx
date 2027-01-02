import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/bricolage-grotesque/700.css'; import '@fontsource/bricolage-grotesque/800.css'; // the signs in the city are drawn with this one
import './look/base.css'; import './look/ui.css'; import './look/hud.css'; import './look/screens.css';
import { Game } from './game.js';
import { state, set, useStore } from './store.js';
import { oops } from './oops.js';
import { Safe, safely } from './ui/Safe.jsx';
import { opening, askSite } from './opening.js';
import { begin } from './ui/Steps.jsx';
import { watch, lostLine } from './update.js';
import { Pad, touch, how, slim, coarse, comfort } from './input.js';
import Gate from './ui/Gate.jsx'; import Hud, { newsLow, Toasts } from './ui/Hud.jsx'; import { DealAsk } from './ui/Business.jsx'; import { PleaAsk } from './ui/Trunk.jsx'; import { Asked } from './ui/Orgs.jsx'; import Panels from './ui/Panels.jsx'; import Build from './ui/Build.jsx'; import { Logo } from './ui/parts.jsx'; import { Notices, Announce } from './ui/Safety.jsx'; import { CoordsLine } from './ui/Coords.jsx';

const MENU = { KeyJ: 'jobs', KeyM: 'map', KeyK: 'wallet', KeyV: 'garage', KeyC: 'city', KeyI: 'bag', KeyP: 'people', KeyX: 'emotes', KeyH: 'help', KeyL: 'phone' };
// a word to read while the city opens. Only things that are true for everybody
const TIPS = ['A room in the hotel is yours, free of charge, until you have a home.', 'A car that stands somewhere in the city can be called back at any car park.', 'Eat and drink now and then. Food and water keep you well.', 'A medikit brings someone who is knocked out back to their feet. City Hospital sells it.', 'Press a place on the map to see who is on duty there and what a taxi costs.', 'Put your own pins on the map and give them names.', 'What does not fit into your inventory goes into the trunk of your car.', 'You can own or rent up to four homes.', 'Money on your bank account grows a little every day.', 'Friends can show each other where they are on the map. You decide who sees you.'], first = Math.floor(Math.random() * TIPS.length);
// the opening screen: the picture, how far it is, and in plain words why it does not go on
function Opening({ g, fail, load, link }) {
  const [t, tick] = useState(0), [fails, setFails] = useState(0), [site, setSite] = useState(null), began = useRef(performance.now()), stuck = link === 'lost' && fails > 1;
  useEffect(() => { const i = setInterval(() => { tick((n) => n + 1); setFails(g?.net?.tries || 0); }, 500); return () => clearInterval(i); }, [g]);
  useEffect(() => { if (!stuck) { setSite(null); return; } let on = true; const ask = () => askSite().then((v) => on && setSite(v)); ask(); const i = setInterval(ask, 8000); return () => { on = false; clearInterval(i); }; }, [stuck]);
  const o = fail ? { bad: true, text: fail } : opening({ link, load, fails, site, secs: (performance.now() - began.current) / 1000 });
  const tip = TIPS[(first + Math.floor(t / 14)) % TIPS.length];
  return <div className={`loading ${o.bad ? 'bad' : 'go'}`} role="status"><div className="brand"><Logo size={44} /></div>{!o.bad && <div className="tipline" aria-hidden="true" key={tip}><b>Good to know</b><p>{tip}</p></div>}{!o.bad && <div className="meter"><b style={{ width: `${Math.max(6, load)}%` }} /></div>}<p className={o.bad ? 'why' : 'now'}>{o.text}</p>{o.more && <p>{o.more}</p>}{o.act && <button className="btn" onClick={() => (o.act === 'door' ? location.reload() : (setSite(null), g?.net?.again()))}>{o.act === 'door' ? 'Go to sign in' : 'Try now'}</button>}</div>;
}
// the connection is gone: why, in one calm line
function Lost() { const restart = useStore((s) => s.restart), [t, tick] = useState(0); useEffect(() => { const i = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(i); }, []); return t < 1 ? null : <div className="lost" role="status"><i className="spin" />{lostLine(restart, t)}</div>; }
// a new version waits until nothing gets lost, or until someone asks for it
function Fresh() { const on = useStore((s) => s.fresh && s.link === 'on'), build = useStore((s) => s.build); return on && !build ? <div className="fresh" role="status"><span>A new version<i> of the city</i> is ready.</span><button className="btn small" onClick={() => location.reload()}>Load it now</button></div> : null; }
// everything that comes by itself stands here, one below the other, so nothing ever lies on top of something else
function Topline({ g, link }) { const low = useStore(newsLow), over = useStore((s) => !!s.panel || !!s.deal?.live), car = useStore((s) => !!s.car), work = useStore((s) => !!s.me?.task), says = useStore((s) => s.typing), build = useStore((s) => !!s.build); return <div className={`topline ${build ? 'building' : ''} ${says ? 'talking' : ''} ${over ? 'over' : ''} ${car ? 'riding' : ''} ${work ? 'busy' : ''}`}>{safely([...(g ? [['coordinates', <CoordsLine g={g} />], ['announcement', <Announce />]] : []), ...(link === 'lost' ? [['connection', <Lost />]] : []), ['new version', <Fresh />], ...(g ? [['trade question', <DealAsk g={g} />], ['police question', <PleaAsk g={g} />], ['question', <Asked g={g} />]] : []), ...(low ? [] : [['toasts', <Toasts />]])])}</div>; }
function City() {
  const cv = useRef(null), [g, setG] = useState(null), [fail, setFail] = useState(''), load = useStore((s) => s.loading), link = useStore((s) => s.link), build = useStore((s) => s.build), panel = useStore((s) => s.panel), ready = load >= 100;
  useEffect(() => {
    let game; try { game = new Game({ canvas: cv.current }); } catch (e) { console.error(e); setFail('Your browser could not start 3D graphics. Turn on hardware acceleration in its settings, or try another browser.'); return; }
    const c = cv.current, size = () => { game.resize(window.innerWidth, window.innerHeight); slim(); }, locked = () => document.pointerLockElement === c, typing = (e) => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== 'checkbox'; let turn = false; size(); game.pad = new Pad(game); if (coarse()) how('touch'); const fingers = touch(game, c); game.start(); setG(game); const unwatch = watch(game);
    const down = (e) => { if (typing(e)) return; how('keys'); if (e.code === 'Tab' && !state.panel) { e.preventDefault(); if (!e.repeat && !game.build && !game.down) { document.exitPointerLock?.(); game.keys = {}; set({ panel: 'menu', target: null }); } return; } if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) { if (e.code === 'Space') e.preventDefault(); return; } if (e.code === 'Escape' && state.panel) { set({ panel: null, target: null, desk: null, deskDone: null }); return; } if (!state.panel && !game.build && !game.down && e.code === 'Enter') { e.preventDefault(); game.keys = {}; set({ typing: true }); return; } if (!game.build && MENU[e.code] && !game.down) { const p = MENU[e.code]; if (locked()) document.exitPointerLock(); game.keys = {}; set({ panel: state.panel === p ? null : p, target: null }); return; } if (state.panel) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown'].includes(e.code) && e.target.tagName !== 'BUTTON') e.preventDefault(); if (e.target.tagName === 'BUTTON') e.target.blur(); game.key(e.code, true); };
    const up = (e) => game.key(e.code, false), blur = () => { for (const k of Object.keys(game.keys)) if (game.keys[k]) game.key(k, false); };
    const press = (e) => { if (state.how === 'touch') return; how('keys'); game.sound.start(); if (game.build) { game.build.mouse.set((e.clientX / game.w) * 2 - 1, 1 - (e.clientY / game.h) * 2); if (e.button === 0) { game.build.update(game.cam); game.build.down(game.cam); } else turn = true; } else if (locked() && game.army.aim) { if (e.button === 0) game.army.fire(); } else if (locked() && state.match?.state === 'play' && state.me?.team && e.button === 0) game.kick(); else if (!locked()) { const r = c.requestPointerLock?.(); r?.catch?.(() => {}); turn = true; } };
    const move = (e) => { if (game.build) { game.build.over = e.target === c; game.build.mouse.set((e.clientX / game.w) * 2 - 1, 1 - (e.clientY / game.h) * 2); if (turn) game.look(e.movementX, e.movementY); } else if (locked() || turn) game.look(e.movementX, e.movementY); };
    const release = (e) => { turn = false; if (e.button === 0) game.build?.up(); }, wheel = (e) => { e.preventDefault(); game.wheel(e.deltaY); }, menu = (e) => e.preventDefault(), sound = () => game.sound.start();
    const on = [[window, 'keydown', down], [window, 'keyup', up], [window, 'blur', blur], [window, 'resize', size], [window, 'orientationchange', size], [c, 'mousedown', press], [window, 'mousemove', move], [window, 'mouseup', release], [c, 'wheel', wheel, { passive: false }], [c, 'contextmenu', menu], [window, 'keydown', sound, { once: true }]]; for (const [t, n, f, o] of on) t.addEventListener(n, f, o);
    return () => { for (const [t, n, f, o] of on) t.removeEventListener(n, f, o); fingers(); unwatch(); game.stop(); };
  }, []);
  useEffect(() => { if (ready && state.help) { begin(); set({ panel: 'help', target: 'first', help: false }); } }, [ready]);
  return <><canvas ref={cv} className="world" />{g && ready && <><Hud g={g} />{build ? <Safe name="building"><Build g={g} /></Safe> : <Safe name={`window ${panel}`} window><Panels g={g} /></Safe>}<Safe name="notices"><Notices /></Safe></>}
    {!ready && link !== 'moved' && <Opening g={g} fail={fail} load={load} link={link} />}
    {ready && <Topline g={g} link={link} />}{link === 'moved' && <div className="loading"><Logo size={44} /><p>{state.bye}</p><button className="btn" onClick={() => location.reload()}>{/else/.test(state.bye) ? 'Play here instead' : 'Back to the door'}</button></div>}</>;
}
comfort();
const linked = (() => { const m = /^#(reset|verify)=([\w-]{20,100})$/.exec(location.hash); if (m) history.replaceState(null, '', '/'); return m && { kind: m[1], token: m[2] }; })();
function App() { const [s, setS] = useState(null); useEffect(() => { if (coarse()) how('touch'); slim(); window.addEventListener('resize', slim); return () => window.removeEventListener('resize', slim); }, []); useEffect(() => { const fonts = Promise.all(['700 40px "Barlow Condensed"', '800 40px "Bricolage Grotesque"', '700 40px "Bricolage Grotesque"'].map((f) => document.fonts?.load(f))).catch(() => {}); /* street signs are drawn with these */ Promise.all([fetch('/api/me').then((r) => r.json()), fonts]).then(([m]) => setS(m)).catch(() => setS({ me: null })); }, []); if (!s) return null; return s.me && !linked ? <City /> : <Gate city={s.city} link={linked} onIn={(id) => { if (linked) location.reload(); else setS({ ...s, me: { id } }); }} />; }
window.addEventListener('error', (e) => oops('page', e.error || e.message)); window.addEventListener('unhandledrejection', (e) => oops('page', e.reason));
createRoot(document.getElementById('root'), { onCaughtError: () => {}, onUncaughtError: (e) => oops('screen', e) }).render(<App />);
