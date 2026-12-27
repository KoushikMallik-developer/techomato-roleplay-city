// The first steps of a newcomer: one thing at a time, in the same place where the target of a job stands later. It ticks itself off, and it never comes back once it is done or closed.
import React, { useEffect, useState } from 'react';
import { GOODS } from '../../../shared/goods.js';
import { PLACES, SITE_NAMES } from '../../../shared/city.js';
import { set, state, useStore } from '../store.js';
import { Icon, Key } from './parts.jsx';

const K = () => `tc_steps_${state.you?.id}`, sum = (o) => Object.values(o || {}).reduce((s, n) => s + n, 0);
const read = () => { try { return JSON.parse(localStorage.getItem(K())); } catch { return null; } };
export const begin = () => { if (!localStorage.getItem(K())) again(); };
export const again = () => { localStorage.setItem(K(), '[]'); set({ steps: performance.now() }); };
// name, what to do, when it is done, where the way leads
export const STEPS = [
  ['out', 'Go outside', (h) => (h === 'touch' ? 'Walk to the door of your room and press the round button.' : <>Walk to the door of your room and press <Key k="E" />.</>), (s) => !s.dim],
  ['job', 'Take a job', (h) => (h === 'keys' ? <>Press <Key k="J" /> and choose a service. The hospital and the roads are good to start with.</> : 'Open Jobs in the menu and choose a service.'), (s) => !!s.me.dept],
  ['call', 'Finish your first call', (h) => (h === 'keys' ? <>Take a call in the tablet with <Key k="J" />, then follow the yellow line on the small map.</> : 'Take a call in the tablet, then follow the yellow line on the small map.'), (s) => sum(s.me.done) > 0],
  ['eat', 'Buy something to eat', () => `${SITE_NAMES.store} is always open. Food and water keep you well.`, (s) => Object.keys(s.bag || {}).some((k) => GOODS[k]?.food || GOODS[k]?.drink), () => PLACES.store.door],
  ['home', 'Look for a home', (h) => (h === 'keys' ? <>Plots are sold at auction, flats at the estate agency. Press <Key k="B" /> to see what is on offer.</> : 'Plots are sold at auction, flats at the estate agency. Open Homes in the menu.'), (s) => s.panel === 'homes' || s.panel === 'agency' || !!s.me.plots?.length],
  ['talk', 'Say hello to somebody', (h) => (h === 'keys' ? <>Press <Key k="Enter" /> and write. People near you can read it.</> : 'Open the chat and write. People near you can read it.'), (s) => s.chat.some((m) => m.id === s.you?.id)],
];
export function Steps() {
  const how = useStore((s) => s.how), work = useStore((s) => !!(s.me.task || s.me.jail || s.me.escort || s.me.downed)), id = useStore((s) => `${s.you?.id} ${s.steps}`), [done, setDone] = useState(read), next = done && STEPS.find(([k]) => !done.includes(k));
  const ready = useStore((s) => (done ? STEPS.filter(([k, , , f]) => !done.includes(k) && f(s)).map(([k]) => k).join() : '')); // a word, so it only counts when it changes
  useEffect(() => { setDone(read()); }, [id]);
  useEffect(() => { if (!ready || !done) return; const l = [...done, ...ready.split(',')]; localStorage.setItem(K(), JSON.stringify(l)); setDone(l); }, [ready]);
  useEffect(() => { if (!done || next) return undefined; const t = setTimeout(() => { localStorage.setItem(K(), 'null'); setDone(null); }, 9000); return () => clearTimeout(t); }, [done, !next]);
  if (!done || work) return null; const n = STEPS.filter(([k]) => done.includes(k)).length;
  if (!next) return <div className="task first"><span className="tab green">First steps</span><b>You know your way around</b><p>The city is yours now. Every key is in the menu under Help.</p></div>;
  const [, name, text, , to] = next, stop = () => { localStorage.setItem(K(), 'null'); setDone(null); };
  return <div className="task first"><span className="tab green">First steps {n + 1} of {STEPS.length}</span><b>{name}</b><p>{text(how)}</p><div className="taskrow">{to && <button className="btn small ghost" onClick={() => { const q = to(); set({ waypoint: { x: q.x, z: q.z } }); }}><Icon name="arrow" size={16} /> Show the way</button>}<button className="link" onClick={stop}>I know this already</button></div></div>;
}
