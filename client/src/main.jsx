import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/bricolage-grotesque/700.css'; import '@fontsource/bricolage-grotesque/800.css'; import '@fontsource/instrument-sans/400.css'; import '@fontsource/instrument-sans/600.css'; import '@fontsource/instrument-sans/700.css'; import '@fontsource/jetbrains-mono/500.css';
import './styles.css';
import { Game } from './game.js';
import { state, set, useStore } from './store.js';
import { Pad, touch, how, coarse } from './input.js';
import Gate from './ui/Gate.jsx'; import Hud from './ui/Hud.jsx'; import Panels from './ui/Panels.jsx'; import Build from './ui/Build.jsx'; import { Logo } from './ui/parts.jsx'; import { Notices, Announce } from './ui/Safety.jsx';

const MENU = { KeyJ: 'jobs', KeyM: 'map', KeyK: 'wallet', KeyV: 'garage', KeyC: 'city', KeyI: 'bag', KeyP: 'people', KeyX: 'emotes', KeyH: 'help', KeyL: 'phone' };
function City() {
  const cv = useRef(null), [g, setG] = useState(null), [fail, setFail] = useState(''), load = useStore((s) => s.loading), link = useStore((s) => s.link), build = useStore((s) => s.build), ready = load >= 100;
  useEffect(() => {
    let game; try { game = new Game({ canvas: cv.current }); } catch (e) { console.error(e); setFail('Your browser could not start 3D graphics. Turn on hardware acceleration in its settings, or try another browser.'); return; }
    const c = cv.current, size = () => game.resize(window.innerWidth, window.innerHeight), locked = () => document.pointerLockElement === c, typing = (e) => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== 'checkbox'; let turn = false; size(); game.pad = new Pad(game); if (coarse()) how('touch'); const fingers = touch(game, c); game.start(); setG(game);
    const down = (e) => { if (typing(e)) return; how('keys'); if (e.code === 'Tab' && !state.panel) e.preventDefault(); if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) { if (e.code === 'Space') e.preventDefault(); return; } if (e.code === 'Escape' && state.panel) { set({ panel: null, target: null, desk: null, deskDone: null }); return; } if (!state.panel && !game.build && e.code === 'Enter') { e.preventDefault(); game.keys = {}; set({ typing: true }); return; } if (!game.build && MENU[e.code] && !game.down) { const p = MENU[e.code]; if (locked()) document.exitPointerLock(); game.keys = {}; set({ panel: state.panel === p ? null : p, target: null }); return; } if (state.panel) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown'].includes(e.code) && e.target.tagName !== 'BUTTON') e.preventDefault(); if (e.target.tagName === 'BUTTON') e.target.blur(); game.key(e.code, true); };
    const up = (e) => game.key(e.code, false), blur = () => { for (const k of Object.keys(game.keys)) if (game.keys[k]) game.key(k, false); };
    const press = (e) => { if (state.how === 'touch') return; how('keys'); game.sound.start(); if (game.build) { game.build.mouse.set((e.clientX / game.w) * 2 - 1, 1 - (e.clientY / game.h) * 2); if (e.button === 0) { game.build.update(game.cam); game.build.down(game.cam); } else turn = true; } else if (locked() && state.match?.state === 'play' && state.me?.team && e.button === 0) game.kick(); else if (!locked()) { const r = c.requestPointerLock?.(); r?.catch?.(() => {}); turn = true; } };
    const move = (e) => { if (game.build) { game.build.over = e.target === c; game.build.mouse.set((e.clientX / game.w) * 2 - 1, 1 - (e.clientY / game.h) * 2); if (turn) game.look(e.movementX, e.movementY); } else if (locked() || turn) game.look(e.movementX, e.movementY); };
    const release = (e) => { turn = false; if (e.button === 0) game.build?.up(); }, wheel = (e) => { e.preventDefault(); game.wheel(e.deltaY); }, menu = (e) => e.preventDefault(), sound = () => game.sound.start();
    const on = [[window, 'keydown', down], [window, 'keyup', up], [window, 'blur', blur], [window, 'resize', size], [window, 'orientationchange', size], [c, 'mousedown', press], [window, 'mousemove', move], [window, 'mouseup', release], [c, 'wheel', wheel, { passive: false }], [c, 'contextmenu', menu], [window, 'keydown', sound, { once: true }]]; for (const [t, n, f, o] of on) t.addEventListener(n, f, o);
    return () => { for (const [t, n, f, o] of on) t.removeEventListener(n, f, o); fingers(); game.stop(); };
  }, []);
  useEffect(() => { if (ready && state.help) set({ panel: 'help', help: false }); }, [ready]);
  return <><canvas ref={cv} className="world" />{g && ready && <><Hud g={g} />{build ? <Build g={g} /> : <Panels g={g} />}<Notices /><Announce /></>}
    {!ready && <div className="loading"><Logo size={44} />{fail ? <p>{fail}</p> : <><i><b style={{ width: `${Math.max(6, load)}%` }} /></i><p>Opening the city</p></>}</div>}
    {ready && link === 'lost' && <div className="lost">Connection lost. Trying again.</div>}{link === 'moved' && <div className="loading"><Logo size={44} /><p>{state.bye}</p><button className="btn" onClick={() => location.reload()}>{/else/.test(state.bye) ? 'Play here instead' : 'Back to the door'}</button></div>}</>;
}
const linked = (() => { const m = /^#(reset|verify)=([\w-]{20,100})$/.exec(location.hash); if (m) history.replaceState(null, '', '/'); return m && { kind: m[1], token: m[2] }; })();
function App() { const [s, setS] = useState(null); useEffect(() => { const fonts = Promise.all(['700 40px "Instrument Sans"', '800 40px "Bricolage Grotesque"', '700 40px "Bricolage Grotesque"'].map((f) => document.fonts?.load(f))).catch(() => {}); /* street signs are drawn with these */ Promise.all([fetch('/api/me').then((r) => r.json()), fonts]).then(([m]) => setS(m)).catch(() => setS({ me: null })); }, []); if (!s) return null; return s.me && !linked ? <City /> : <Gate city={s.city} link={linked} onIn={(id) => { if (linked) location.reload(); else setS({ ...s, me: { id } }); }} />; }
createRoot(document.getElementById('root')).render(<App />);
