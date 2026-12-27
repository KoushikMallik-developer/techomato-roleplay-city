// The small map in the corner, and the map in the tablet. The large one is in CityMap.jsx; all of them are drawn from the same sheets.
import React, { useEffect, useRef } from 'react';
import { DEPTS } from '../../../shared/jobs.js';
import { PLOT, plotInfo } from '../../../shared/city.js';
import { state, set } from '../store.js';
import { sheetsOf } from '../map/chart.js';
import { LOOKS } from '../map/looks.js';
import { ground, way } from '../map/atlas.js';
import { fixedPlaces, lay, ownPlaces } from '../map/places.js';
import { G } from '../map/signs.js';
import { here } from './CityMap.jsx';

const drawn = new Map(), shape = (n) => { let p = drawn.get(n); if (!p) drawn.set(n, (p = new Path2D(G[n]))); return p; };
// a sign on a canvas, the same as in the large map
function sign(c, u, v, p, s = 20) { c.save(); c.translate(u - s / 2, v - s / 2); c.beginPath(); if (c.roundRect) c.roundRect(0, 0, s, s, 5); else c.rect(0, 0, s, s); c.fillStyle = p.color; c.fill(); c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,.92)'; c.stroke(); c.translate(s * 0.17, s * 0.17); c.scale((s * 0.66) / 24, (s * 0.66) / 24); c.fillStyle = '#fff'; c.fill(shape(p.icon), 'evenodd'); c.restore(); }
function diamond(c, u, v) { c.save(); c.translate(u, v); c.rotate(Math.PI / 4); c.fillStyle = '#ffc93c'; c.strokeStyle = '#17181c'; c.lineWidth = 2; c.fillRect(-6, -6, 12, 12); c.strokeRect(-6, -6, 12, 12); c.restore(); }
const line = (c, pts, to) => { const T = new Path2D(); pts.forEach((p, i) => { const [a, b] = to(p.x, p.z); if (i) T.lineTo(a, b); else T.moveTo(a, b); }); c.lineJoin = c.lineCap = 'round'; c.strokeStyle = '#14161c'; c.lineWidth = 7; c.stroke(T); c.strokeStyle = '#ffc93c'; c.lineWidth = 4; c.stroke(T); };
function useCanvas(paint, ms) { const ref = useRef(null); useEffect(() => { const c = ref.current, d = Math.min(2, window.devicePixelRatio || 1); const go = () => { const w = c.clientWidth, h = c.clientHeight; if (!w) return; if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); paint.current(x, w, h); }; go(); const t = setInterval(go, ms); return () => clearInterval(t); }, []); return ref; }
// your own streets, turned the way you look, with a little more of what lies ahead
export function MiniMap({ g }) {
  const paint = useRef(null), road = useRef({}), signs = useRef({ t: 0, l: [] }); paint.current = (c, w, h) => {
    if (!g.walk) return; const me = here(g), k = g.drive ? 0.55 : 0.85, r = g.yaw + Math.PI, a = Math.cos(r), b = Math.sin(r), up = h * 0.1, v = { x: me.x - (b * up) / k, z: me.z - (a * up) / k, k, rot: r }, to = (x, z) => { const dx = (x - v.x) * k, dz = (z - v.z) * k; return [w / 2 + dx * a - dz * b, h / 2 + dx * b + dz * a]; }, now = performance.now();
    c.fillStyle = LOOKS.dark.land; c.fillRect(0, 0, w, h); sheetsOf('dark').draw(c, v, w, h, { busy: true });
    const goal = g.goalAt, R = road.current; if (goal) { if (!R.pts || R.x !== goal.x || R.z !== goal.z || Math.hypot(R.mx - me.x, R.mz - me.z) > 12) Object.assign(R, { x: goal.x, z: goal.z, mx: me.x, mz: me.z, pts: way(me, goal).pts }); line(c, R.pts, to); } else R.pts = null;
    const S = signs.current; if (now - S.t > 900 || S.k !== k) { S.t = now; S.k = k; S.l = lay([...fixedPlaces(), ...ownPlaces(state, g)], k, new Set(), 24).map((s) => s.p); }
    const M = 14, edge = ([u, y]) => [Math.max(M, Math.min(w - M, u)), Math.max(M, Math.min(h - M, y))]; for (let i = S.l.length - 1; i >= 0; i--) { const p = S.l[i], at = to(p.x, p.z), out = at[0] < -12 || at[1] < -12 || at[0] > w + 12 || at[1] > h + 12; if (!out) sign(c, at[0], at[1], p, p.pri > 3 ? 21 : 17); else if (p.dept && p.dept === state.me?.dept) sign(c, ...edge(at), p, 17); }
    // only people who may be known: colleagues on duty and friends
    for (const [id, p] of g.people) { const o = g.who.get(id), mate = o?.dept && o.dept === state.me?.dept, friend = state.phone?.friends?.some((f) => f.id === id && f.state === 'ok'); if (!mate && !friend) continue; const q = p.o.root.position, [u, y] = to(q.x, q.z); c.beginPath(); c.arc(u, y, 4.5, 0, 7); c.fillStyle = mate ? DEPTS[o.dept].color : '#1d8a49'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.stroke(); }
    if (goal) diamond(c, ...edge(to(goal.x, goal.z))); const [u, y] = to(me.x, me.z); c.save(); c.translate(u, y); c.rotate(r + Math.PI - (me.h || 0)); c.beginPath(); c.moveTo(0, -10); c.lineTo(7, 8); c.lineTo(0, 4); c.lineTo(-7, 8); c.closePath(); c.fillStyle = '#fff'; c.strokeStyle = '#d63d22'; c.lineWidth = 2; c.fill(); c.stroke(); c.restore();
  }; const ref = useCanvas(paint, 40); return <canvas ref={ref} className="mini" aria-label="Map of the streets around you" onClick={() => set({ panel: 'map' })} />;
}
// a part of the city around `around`, with the open calls and the colleagues drawn on it. Used by the tablet
export function MapView({ g, around, marks = [], label }) {
  const paint = useRef(null), at = useRef([]); paint.current = (c, w, h) => {
    const me = here(g); if (!me) return; const all = [me, ...around].filter((q) => Number.isFinite(q.x)), x0 = Math.min(...all.map((q) => q.x)), x1 = Math.max(...all.map((q) => q.x)), z0 = Math.min(...all.map((q) => q.z)), z1 = Math.max(...all.map((q) => q.z)), v = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, k: Math.max(0.1, Math.min(0.75, w / (x1 - x0 + 160), h / (z1 - z0 + 160))) }, to = (x, z) => [w / 2 + (x - v.x) * v.k, h / 2 + (z - v.z) * v.k];
    c.fillStyle = LOOKS.dark.land; c.fillRect(0, 0, w, h); sheetsOf('dark').draw(c, v, w, h, { now: 2 }); if (g.goalAt) line(c, way(me, g.goalAt).pts, to); for (const { p } of lay(fixedPlaces().filter((p) => p.pri > 3), v.k, new Set(), 26)) sign(c, ...to(p.x, p.z), p, 18);
    at.current = marks.filter((q) => Number.isFinite(q.x)).map((q) => { const [a, b] = to(q.x, q.z); return { q, u: a, v: b }; }); for (const { q, u, v: y } of at.current) { c.beginPath(); c.arc(u, y, 7, 0, 7); c.fillStyle = q.c || '#ffd35a'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke(); if (q.n) { c.font = '600 13px "Barlow Condensed", sans-serif'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = '#14161a'; c.strokeText(q.n, u, y - 14); c.fillStyle = '#fff'; c.fillText(q.n, u, y - 14); } }
    if (g.goalAt) diamond(c, ...to(g.goalAt.x, g.goalAt.z)); const [u, y] = to(me.x, me.z); c.save(); c.translate(u, y); c.rotate(Math.PI - (me.h || 0)); c.beginPath(); c.moveTo(0, -10); c.lineTo(7, 8); c.lineTo(0, 4); c.lineTo(-7, 8); c.closePath(); c.fillStyle = '#fff'; c.strokeStyle = '#d63d22'; c.lineWidth = 2; c.fill(); c.stroke(); c.restore();
  }; const ref = useCanvas(paint, 250); return <canvas ref={ref} className="tmap" aria-label={label} onClick={(e) => { const r = ref.current.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, m = at.current.find((o) => Math.hypot(o.u - x, o.v - y) < 16); m?.q.on?.(); }} />;
}
// a home and the streets around it, for cards and lists
export function Spot({ x, z, plot = null, k = 0.75, label }) {
  const ref = useRef(null); useEffect(() => { const c = ref.current, d = Math.min(2, window.devicePixelRatio || 1), w = c.clientWidth || 120, h = c.clientHeight || 120, q = (c.width = w * d, c.height = h * d, c.getContext('2d')); if (!q) return; q.setTransform(d, 0, 0, d, 0, 0); ground(q, { x, z, k }, w, h, 'dark'); q.translate(w / 2, h / 2); if (plot !== null) { q.rotate(-plotInfo(plot).h); q.fillStyle = '#d63d22'; q.strokeStyle = '#fff'; q.lineWidth = 2; const a = PLOT.w * k, b = PLOT.d * k; q.fillRect(-a / 2, -b / 2, a, b); q.strokeRect(-a / 2, -b / 2, a, b); } }, [x, z, plot, k]);
  return <canvas ref={ref} role="img" aria-label={label} style={{ width: 120, height: 120, display: 'block', borderRadius: 12 }} />;
}
