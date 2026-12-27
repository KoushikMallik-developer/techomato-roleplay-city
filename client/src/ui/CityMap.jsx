// The city map: the whole screen is the map. Signs you can press, a search, filters that are also the legend, and a card for the place you chose.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { DEPTS } from '../../../shared/jobs.js';
import { PLACES } from '../../../shared/city.js';
import { CARS } from '../../../shared/catalog.js';
import { shown } from '../../../shared/coords.js';
import { state, set, useStore } from '../store.js';
import { Chart, hands } from '../map/chart.js';
import { KINDS, fixedPlaces, lay, metres, ownPlaces } from '../map/places.js';
import { find, spot, stay, way } from '../map/atlas.js';
import { pad } from '../map/pad.js';
import { Icon, Key, Money, scene } from './parts.jsx';
import { Glyph } from './glyphs.jsx';
import { MapSpot, grid, mayCoords } from './Coords.jsx';

export const here = (g) => { const q = g.drive || g.walk; return state.hall ? { ...PLACES.flats.door, h: q.h } : q; };
export const mapLook = () => (localStorage.getItem('tc_map') === 'light' ? 'light' : 'dark');
const Sign = ({ p, size }) => <i className="msign" style={{ '--c': p.color, ...(size && { '--s': size }) }}><Glyph name={p.icon} size={18} /></i>;
const close = () => set({ panel: null, target: null });
const same = (a, b) => a && b && Math.hypot(a.x - b.x, a.z - b.z) < 3;

export function CityMap({ g, onClose = close }) {
  const me = useStore((s) => s.me), pins = useStore((s) => s.pins), share = useStore((s) => s.share), lots = useStore((s) => s.lots), calls = useStore((s) => s.calls), shops = useStore((s) => s.shops), people = useStore((s) => s.people), aim = useStore((s) => s.waypoint), seen = useStore((s) => s.mapSee), slim = useStore((s) => s.slim), padOn = useStore((s) => s.how === 'pad'), coords = useStore((s) => s.coords) && mayCoords();
  const canvas = useRef(null), stage = useRef(null), root = useRef(null), chart = useRef(null), marks = useRef(new Map()), meAt = useRef(null), side = useRef(null), card = useRef(null), tapped = useRef(null), homed = useRef(null);
  const [only, setOnly] = useState(() => new Set()), [text, setText] = useState(''), [pick, setPick] = useState(null), [list, setList] = useState(false), [look, setLook] = useState(mapLook), [k, setK] = useState(0.5), [goal, setGoal] = useState(null), [tip, setTip] = useState('');
  const own = useMemo(() => ownPlaces({ ...state, me, pins, lots, calls, shops }, { ...g, cars: new Map(), callSpot: (c) => g.callSpot(c) }).concat((seen?.cars || []).flatMap(([id, x, z]) => { const c = me.cars?.find((q) => q.id === id); return c ? [{ key: `car${id}`, kind: 'mine', icon: 'car', color: '#a3303f', name: c.name || CARS[c.type]?.name || 'Your car', sub: 'Your car', x, z, pri: 8 }] : []; })), [me, pins, lots, calls, seen, shops]);
  const all = useMemo(() => [...fixedPlaces(), ...own], [own]), kinds = useMemo(() => { const has = new Set(all.map((p) => p.kind)); return KINDS.filter(([id]) => has.has(id)); }, [all]);
  const signs = useMemo(() => lay(pick?.p && !only.has(pick.p.kind) && only.size ? [...all.filter((p) => only.has(p.kind)), { ...pick.p, kind: [...only][0] }] : all, k, only, slim ? 42 : 36, slim ? 7.6 : 7), [all, k, only, slim, pick?.p?.key]);
  useEffect(() => { const em = slim ? 7.6 : 7; chart.current?.avoid(signs.flatMap(({ p, named }) => [[p.x, p.z, 32, 32], ...(named ? [[p.x, p.z + 28 / k, p.name.length * em + 14, 24]] : [])])); }, [signs]);
  const mates = (seen?.people || []).map(([id, x, z, mate]) => ({ id, x, z, mate, name: people[id]?.name || `#${id}`, color: mate && me.dept ? DEPTS[me.dept].color : '#1d8a49' })), sides = beside(mates, signs, k, slim ? 7.6 : 7);
  const count = (d) => Object.values(people).filter((q) => q.dept === d).length, cabs = Object.values(people).some((q) => q.dept === 'transport' && q.taxi && q.id !== state.you?.id), at = here(g);
  // signs and people sit on the map without React drawing them again for every step
  const settle = () => { const c = chart.current; if (!c) return; for (const [el, x, z] of marks.current.values()) { const [u, v] = c.px(x, z), off = u < -40 || v < -40 || u > c.w + 40 || v > c.h + 40; el.style.transform = `translate(${u.toFixed(1)}px, ${v.toFixed(1)}px)`; el.style.visibility = off ? 'hidden' : ''; } const q = here(g), m = meAt.current; if (m && q) { const [u, v] = c.px(q.x, q.z); m.style.transform = `translate(${u.toFixed(1)}px, ${v.toFixed(1)}px)`; m.firstChild.style.transform = `rotate(${(Math.PI - (q.h || 0)).toFixed(3)}rad)`; } };
  const mark = (key, x, z) => (el) => { if (el) { marks.current.set(key, [el, x, z]); } else marks.current.delete(key); };
  useLayoutEffect(settle);
  // the part of the screen that nothing covers, so a chosen place is never behind its own card
  const free = () => { const c = chart.current, r = stage.current.getBoundingClientRect(), b = side.current?.getBoundingClientRect(), d = card.current?.getBoundingClientRect(); let l = 0, t = 0, n = 0; if (b && b.height > r.height * 0.5) l = b.right - r.left; else if (b) t = b.bottom - r.top; if (d && d.width > r.width * 0.7) n = r.bottom - d.top; else if (d) l = Math.max(l, d.right - r.left < r.width / 2 ? d.right - r.left : 0); return { x: l / 2, y: (t - n) / 2, w: c.w - l, h: c.h - t - n }; };
  const go = (q, near) => { const c = chart.current; requestAnimationFrame(() => { if (chart.current) c.fly(q.x, q.z, near || Math.max(c.to.k, q.k || 0.55), free()); }); };
  const choose = (p, more = []) => { setPick({ p, more, x: p.x, z: p.z }); setList(false); setText(''); go(p, p.k); };
  const tap = (u, v) => { const c = chart.current, q = c.at(u, v), [x, z] = stay(q.x, q.z); let best = null; for (const s of lay(all, c.v.k, only)) { const [a, b] = c.px(s.p.x, s.p.z), d = Math.hypot(a - u, b - v); if (d < 24 && (!best || d < best.d)) best = { s, d }; } if (best) { choose(best.s.p, best.s.more); return; } const s = spot(x, z), o = s.plot >= 0 ? state.plots[s.plot] : null; setList(false); setPick({ x, z, name: s.name, sub: s.sub, plot: s.plot, who: o?.owner ? (o.owner === state.you?.id ? 'Your home' : `Home of ${o.ownerName || o.name}`) : s.plot >= 0 ? 'Nobody lives here' : '' }); };
  const home = () => { const q = here(g); setPick(null); go(q, Math.max(0.55, chart.current.to.k)); };
  tapped.current = tap; homed.current = home;
  useEffect(() => {
    const q = here(g), c = (chart.current = new Chart(canvas.current, { x: q.x, z: q.z, k: 0.5, look, calm: document.body.classList.contains('calm'), moved: (v) => { settle(); setK((was) => (Math.abs(Math.log(v.k / was)) > 0.07 ? v.k : was)); } })); pad.chart = c; pad.tap = () => tapped.current(c.w / 2, c.h / 2); pad.home = () => homed.current(); setK(c.v.k); root.current.focus({ preventScroll: true }); const off = hands(stage.current, c, (u, v) => tapped.current(u, v));
    const ask = () => { if (!state.me?.downed) g.net.send({ t: 'mapSee' }); }, tick = () => { settle(); const t = g.goalAt; setGoal((was) => (t ? (same(was, t) ? was : { x: t.x, z: t.z }) : null)); }; ask(); tick(); const a = setInterval(ask, 2500), b = setInterval(tick, 200); c.fly(q.x, q.z, 0.5, free()); Object.assign(c.v, c.to);
    return () => { clearInterval(a); clearInterval(b); off(); c.stop(); pad.chart = pad.tap = pad.home = null; };
  }, []);
  useEffect(() => { const c = chart.current; c.look = look; c.dirty = true; localStorage.setItem('tc_map', look); }, [look]);
  useEffect(() => { const c = chart.current; c.extra = coords ? (x, w, h, v) => grid(x, w, h, v) : null; c.dirty = true; }, [coords]);
  const cell = `${Math.round(at.x / 12)}:${Math.round(at.z / 12)}`, road = useMemo(() => (goal ? way(at, goal) : null), [goal, cell]); useEffect(() => { chart.current.line = road?.pts || null; chart.current.dirty = true; }, [road]);
  const trip = useMemo(() => (pick ? way(at, pick).len : 0), [cell, pick?.x, pick?.z]), found = text.trim() ? search(text, all) : null, near = only.size ? all.filter((p) => only.has(p.kind)).map((p) => ({ p, d: Math.hypot(p.x - at.x, p.z - at.z) })).sort((a, b) => a.d - b.d).slice(0, 12) : null, yours = own.filter((p) => p.kind === 'mine');
  const flip = (id) => { setPick(null); setOnly((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); setList(n.size > 0); return n; }); }, target = (q) => { set({ waypoint: { x: q.x, z: q.z } }); setPick(null); const a = here(g), c = chart.current, f = free(), kk = Math.min(1.2, (f.w - 90) / (Math.abs(a.x - q.x) + 40), (f.h - 90) / (Math.abs(a.z - q.z) + 40)); c.fly((a.x + q.x) / 2, (a.z + q.z) / 2, kk, f); };
  const keys = (e) => { const c = chart.current, typing = /INPUT/.test(e.target.tagName); if (e.key === 'Escape') { if (typing && text) setText(''); else if (pick) { setPick(null); root.current.focus(); } else if (typing) root.current.focus(); else if (list && slim) setList(false); else return; e.stopPropagation(); return; } if (typing || e.ctrlKey || e.metaKey || e.altKey) return; const s = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], a: [1, 0], d: [-1, 0], w: [0, 1], s: [0, -1] }[e.key]; if (s) c.pan(s[0] * 90, s[1] * 90, false); else if (e.key === '+' || e.key === '=') c.zoom(1.5); else if (e.key === '-') c.zoom(1 / 1.5); else if (e.key === 'Home' || e.key === '0') home(); else if (e.key === '/' || e.key === 'f') root.current.querySelector('.msearch input').focus(); else if (e.key === 'Enter' && e.target === root.current) tap(c.w / 2, c.h / 2); else return; e.preventDefault(); e.stopPropagation(); };
  const rows = found || (only.size ? near.map((q) => q.p) : yours), open = found || !slim || list;
  return <div className="veil mapveil"><section ref={root} tabIndex={-1} className={`panel cmap ${look} ${pick ? 'chosen' : ''}`} role="dialog" aria-label="City map" onKeyDown={keys}>
    <div ref={stage} className="stage" onMouseMove={coords ? (e) => { const r = stage.current.getBoundingClientRect(), n = shown(chart.current.at(e.clientX - r.left, e.clientY - r.top)); setTip(`${n.x}, ${n.y}`); } : undefined}>
      <canvas ref={canvas} className="chart" aria-hidden="true" />
      <div className="marks">
        {signs.map(({ p, more, named }) => <button key={p.key} ref={mark(p.key, p.x, p.z)} className={`mk p${p.pri > 3 ? 3 : p.pri > 1 ? 2 : 1} ${pick?.p?.key === p.key ? 'on' : ''}`} aria-label={`${p.name}${more.length ? ` and ${more.length} more` : ''}`} onClick={() => choose(p, more)}><Sign p={p} />{more.length > 0 && <em>{more.length + 1}</em>}{named || pick?.p?.key === p.key ? <span>{p.name}</span> : null}</button>)}
        {mates.map((m, i) => <button key={`who${m.id}`} ref={mark(`who${m.id}`, m.x, m.z)} className="mk who" style={{ '--c': m.color, '--u': `${sides[i][0]}px`, '--v': `${sides[i][1]}px` }} aria-label={m.name} onClick={() => choose({ key: `who${m.id}`, kind: 'mine', icon: 'users', color: m.color, name: m.name, sub: m.mate ? 'On duty with you' : 'Your friend', x: m.x, z: m.z })}><i>{short(m.name)}</i>{k > 0.2 && <span>{m.name}</span>}</button>)}
        {goal && <div ref={mark('goal', goal.x, goal.z)} className="mk goal"><i /></div>}
        <div ref={meAt} className="mk me"><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.500 20.500 21.500 12 17 3.500 21.500z" /></svg></i></div>
        {pick && !pick.p && <div ref={mark('spot', pick.x, pick.z)} className="mk spot"><Glyph name="pin" size={34} /></div>}
      </div>
      {padOn && <i className="cross" aria-hidden="true" />}
    </div>
    <div ref={side} className="mside" data-off="">
      <div className="msearch"><Icon name="search" size={20} /><input type="search" enterKeyHint="search" value={text} maxLength={40} placeholder="Search a place or a street" aria-label="Search a place or a street" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && found?.[0]) { e.preventDefault(); choose(found[0]); root.current.focus(); } }} />{text && <button onClick={() => setText('')} aria-label="Clear the search"><Icon name="close" size={18} /></button>}</div>
      <div className="mkinds" role="group" aria-label="Show on the map">{kinds.map(([id, name, icon, color]) => <button key={id} aria-pressed={only.has(id)} style={{ '--c': color }} onClick={() => flip(id)}><i><Glyph name={icon} size={17} /></i>{name}</button>)}</div>
      {open && !(slim && pick) && <div className="mlist">{!found && goal && road && <div className="mgoal"><i className="diamond" /><span><b>{metres(road.len)}</b> to where you are going</span>{aim && <button className="btn small ghost" onClick={() => set({ waypoint: null })}>Clear</button>}</div>}
        {rows.length ? <ul>{rows.map((p) => <li key={p.key}><button onClick={() => choose(p)}><Sign p={{ icon: 'pin', color: '#4b5261', ...p }} /><span>{p.name}<small>{[p.dept ? duty(count(p.dept)) : p.sub, metres(Math.hypot(p.x - at.x, p.z - at.z))].filter(Boolean).join(', ')}</small></span></button></li>)}</ul> : <p className="note">{found ? 'Nothing here has that name.' : only.size ? 'None of these are in the city now.' : 'Your homes, cars and pins show up here. Tap the map to save a pin.'}</p>}
        {!found && !only.size && <label className="switch"><input type="checkbox" checked={!!share} onChange={(e) => g.net.send({ t: 'mapShare', on: e.target.checked })} /> Friends can see where I am</label>}</div>}
    </div>
    <div className="mtools" data-off=""><button className="x" onClick={onClose} aria-label="Close"><Key k="Esc" /><Icon name="close" /></button><button onClick={() => setLook(look === 'dark' ? 'light' : 'dark')} aria-label={look === 'dark' ? 'Light map' : 'Dark map'}><Glyph name={look === 'dark' ? 'sun' : 'moon'} size={20} /></button>{slim && <button aria-pressed={list && !only.size} onClick={() => { setPick(null); setOnly(new Set()); setList(!list || only.size > 0); }} aria-label="Your places"><Glyph name="home" size={20} /></button>}</div>
    <div className="mzoom" data-off=""><button onClick={home} aria-label="Where I am"><Glyph name="target" size={22} /></button><button onClick={() => chart.current.zoom(1.7)} aria-label="Closer"><b>+</b></button><button onClick={() => chart.current.zoom(1 / 1.7)} aria-label="Further away"><b>−</b></button></div>
    {tip && coords && <span className="mtip">{tip}</span>}
    {pick && <Card key={pick.p?.key || `${pick.x}:${pick.z}`} box={card} g={g} q={pick} at={at} trip={trip} cabs={cabs} aim={same(aim, pick)} n={pick.p?.dept ? count(pick.p.dept) : null} onGo={() => target(pick)} onPick={choose} onClose={() => { setPick(null); root.current.focus(); }} full={(pins || []).length >= 20} coords={coords} />}
  </section></div>;
}
const short = (n) => n.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
// a person next to a place steps aside, so both can be read
const AROUND = [[0, 0], ...[44, 62, 82, 104].flatMap((r) => [[0, -r], [r, 0], [-r, 0], [0, r], [r * 0.75, -r * 0.75], [-r * 0.75, -r * 0.75], [r * 0.75, r * 0.75], [-r * 0.75, r * 0.75]])];
function beside(l, signs, k, em) { const box = signs.flatMap(({ p, named }) => [[p.x * k, p.z * k, 34, 34], ...(named ? [[p.x * k, p.z * k + 28, p.name.length * em + 14, 24]] : [])]); return l.map((m) => { const x = m.x * k, z = m.z * k, w = k > 0.2 ? Math.max(28, m.name.length * em + 14) : 28, h = k > 0.2 ? 50 : 28, d = k > 0.2 ? 11 : 0, at = AROUND.find(([a, b]) => box.every((q) => Math.abs(q[0] - x - a) >= (q[2] + w) / 2 || Math.abs(q[1] - z - b - d) >= (q[3] + h) / 2)) || [0, 0]; box.push([x + at[0], z + at[1] + d, w, h]); return at; }); }
const duty = (n) => (n ? `${n} on duty` : 'Nobody on duty');
function search(text, all) { const t = text.trim().toLowerCase(), l = all.filter((p) => p.name.toLowerCase().split(/[\s#]+/).some((_, i, w) => w.slice(i).join(' ').startsWith(t)) || (t.length > 2 && p.name.toLowerCase().includes(t))).sort((a, b) => b.pri - a.pri).slice(0, 7); return [...l, ...find(text, 8 - Math.min(5, l.length))]; }
function Card({ box, g, q, at, trip, cabs, aim, n, onGo, onPick, onClose, full, coords }) {
  const p = q.p, me = useStore((s) => s.me), car = useStore((s) => !!s.car), inside = useStore((s) => s.dim > 0), [name, setName] = useState(null), d = Math.hypot(q.x - at.x, q.z - at.z), cost = (5 + Math.round(d * 0.03)) * (cabs ? 2 : 1), why = car ? 'Get out of the car to take a taxi.' : me.task ? 'Finish your task to take a taxi.' : inside ? 'Go outside to take a taxi.' : '';
  const save = (e) => { e.preventDefault(); if (name.trim()) { g.net.send({ t: 'pinAdd', x: q.x, z: q.z, name: name.trim() }); onClose(); } };
  return <article ref={box} className={`mcard ${p?.pic ? 'pic' : ''}`} data-off="" aria-label={p?.name || q.name}>
    {p?.pic && <div className="shot" style={{ backgroundImage: `url(${scene(p.pic)})` }} />}
    <header>{p ? <Sign p={p} size="2.5rem" /> : <Sign p={{ icon: 'pin', color: '#4b5261' }} size="2.5rem" />}<div><h2>{p?.name || q.name}</h2><p>{p ? (p.dept ? duty(n) : p.sub) : q.who || q.sub}</p></div><button className="x" onClick={onClose} aria-label="Close this card"><Icon name="close" size={18} /></button></header>
    <p className="far"><b>{metres(trip || d)}</b> by road</p>
    <div className="acts"><button className="btn" disabled={aim} onClick={onGo}>{aim ? 'Route is set' : 'Set route'}</button>{p?.to && d > 20 && <button className="btn ghost" disabled={!!why} onClick={() => { g.net.send({ t: 'taxi', to: p.to, plot: p.plot }); close(); }}>Taxi <Money n={cost} /></button>}{p?.lot && <button className="btn ghost" onClick={() => set({ panel: 'homes', target: 'lots' })}>See the auction</button>}{p?.pin && <button className="btn ghost" onClick={() => { g.net.send({ t: 'pinDel', id: p.pin }); onClose(); }}>Delete pin</button>}{!p && name === null && <button className="btn ghost" disabled={full} onClick={() => setName('')}>{full ? 'You have 20 pins' : 'Save a pin'}</button>}</div>
    {name !== null && <form className="line" onSubmit={save}><input autoFocus aria-label="Name of the pin" placeholder="Name of the pin" maxLength={24} value={name} onChange={(e) => setName(e.target.value)} /><button className="btn small" disabled={!name.trim()}>Save</button></form>}
    {p?.to && d > 20 && why && <p className="note">{why}</p>}
    {q.more?.length > 0 && <ul className="also"><li className="t">Also here</li>{q.more.slice(0, 12).map((m) => <li key={m.key}><button onClick={() => onPick(m)}><Sign p={m} /><span>{m.name}</span></button></li>)}</ul>}
    {coords && <MapSpot g={g} at={q} />}
  </article>;
}
