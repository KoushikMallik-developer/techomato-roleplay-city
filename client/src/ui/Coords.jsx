// Coordinates for the staff: a line on the play screen, a grid on the map, copying a position and going to one. shared/coords.js says what the numbers mean.
import React, { useEffect, useRef, useState } from 'react';
import { can } from '../../../shared/ranks.js';
import { asText, compass, readText, shown } from '../../../shared/coords.js';
import { houseDim } from '../../../shared/homes.js';
import { heightAt } from '../../../shared/ground.js';
import { state, set, toast, useStore } from '../store.js';
import { Icon } from './parts.jsx';

export const mayCoords = () => can(state.me?.role, 'coords');
export function flipCoords() { if (!mayCoords()) return; const on = !state.coords; localStorage.setItem('tc_coords', on ? '1' : ''); set({ coords: on }); }
const where = (g) => { const q = g.drive || g.walk; return q && { x: q.x, y: q.y ?? 0, z: q.z, h: q.h }; };
export async function copyAt(q) { const s = asText(q); try { await navigator.clipboard.writeText(s); toast(`Copied: ${s}`, 'good'); } catch { set({ copyAt: s }); toast(`Copy it by hand: ${s}`); } }
// ten times a second, straight into the page, so it costs nothing worth mentioning
export function CoordsLine({ g }) {
  const on = useStore((s) => s.coords && !s.panel && can(s.me?.role, 'coords')), dim = useStore((s) => s.dim || (s.house !== null && houseDim(s.house))), place = useStore((s) => s.place), ref = useRef(null);
  useEffect(() => { if (!on) return undefined; let was = ''; const f = () => { const q = where(g); if (!q || !ref.current) return; const s = shown(q), t = `X ${s.x.toFixed(1)}   Y ${s.y.toFixed(1)}   Z ${s.z.toFixed(1)}   ${s.d}° ${compass(s.d)}`; if (t !== was) ref.current.textContent = was = t; }; f(); const t = setInterval(f, 100); return () => clearInterval(t); }, [on]);
  if (!on) return null; return <div className="coords"><b ref={ref} /><span>{dim ? `Dimension ${dim}` : 'City'}, {place}</span><button onClick={() => copyAt(where(g))} aria-label="Copy this position"><Icon name="list" size={15} /> Copy</button></div>;
}
export function GoTo({ g, start = '' }) {
  const [at, setAt] = useState(start), ok = readText(at); useEffect(() => { if (start) setAt(start); }, [start]);
  return <form className="line" onSubmit={(e) => { e.preventDefault(); if (ok) { g.net.send({ t: 'admJump', at }); set({ panel: null, target: null }); } }}><input aria-label="Position" value={at} maxLength={80} placeholder="812.4, -305.2, 14.6, 90" onChange={(e) => setAt(e.target.value)} /><button className="btn small" disabled={!ok}>Go there</button></form>;
}
export function CoordsTools({ g }) {
  const role = useStore((s) => s.me.role), on = useStore((s) => s.coords); if (!can(role, 'coords')) return null;
  return <section className="coordtools"><h4>Coordinates</h4><div className="rowbtns"><button className="btn small" aria-pressed={!!on} onClick={flipCoords}>{on ? 'Hide them' : 'Show them on the screen'}</button><button className="btn small ghost" onClick={() => copyAt(where(g))}>Copy my position</button></div>{can(role, 'jump') && <GoTo g={g} />}<p className="note">X is east, Y is north, Z is the height, and the last number is the direction: 0 north, 90 east. The key O shows and hides the line, and the map gets a grid.</p></section>;
}
// numbers along the edges and thin lines, in steps that fit the zoom. x, z: the middle of the view, k: pixels for a metre
export function grid(c, w, h, { x, z, k }) {
  let step = 10; for (const s of [20, 50, 100, 200, 500, 1000, 2000]) if (step * k < 62) step = s; c.save(); c.lineWidth = 1; c.font = '600 13px "Barlow Condensed", sans-serif'; c.textBaseline = 'middle'; const label = (t, u, v, a) => { c.textAlign = a; const l = c.measureText(t).width; c.fillStyle = 'rgba(15,17,21,.78)'; c.fillRect(a === 'center' ? u - l / 2 - 4 : u - 4, v - 8, l + 8, 16); c.fillStyle = '#fff'; c.fillText(t, u, v); };
  const us = [], vs = []; for (let X = Math.ceil((x - w / 2 / k) / step) * step; X <= x + w / 2 / k; X += step) us.push([w / 2 + (X - x) * k, X]); for (let Y = Math.ceil((-z - h / 2 / k) / step) * step; Y <= -z + h / 2 / k; Y += step) vs.push([h / 2 + (-Y - z) * k, Y]);
  for (const [u, X] of us) { c.strokeStyle = X ? 'rgba(255,255,255,.2)' : 'rgba(255,211,90,.6)'; c.beginPath(); c.moveTo(u, 0); c.lineTo(u, h); c.stroke(); } for (const [v, Y] of vs) { c.strokeStyle = Y ? 'rgba(255,255,255,.2)' : 'rgba(255,211,90,.6)'; c.beginPath(); c.moveTo(0, v); c.lineTo(w, v); c.stroke(); }
  for (const [u, X] of us) if (u > 46 && u < w - 20) label(String(X), u, 11, 'center'); for (const [v, Y] of vs) if (v > 26 && v < h - 8) label(String(Y), 6, v, 'left'); c.restore();
}
// under the map: the place that was tapped, to copy or to go to
export function MapSpot({ g, at }) { const role = useStore((s) => s.me.role); if (!at || !can(role, 'coords')) return null; const q = { x: at.x, z: at.z, y: heightAt(at.x, at.z), h: Math.PI }, t = asText(q); return <div className="mapspot"><code>{t}</code><button className="btn small ghost" onClick={() => copyAt(q)}>Copy</button>{can(role, 'jump') && <button className="btn small" onClick={() => { g.net.send({ t: 'admJump', at: t }); set({ panel: null, target: null }); }}>Go there</button>}</div>; }
