// What the map screen knows about the land: how it is drawn, what it is called, where the streets lead. Everything else in this folder and ui/CityMap.jsx works with any city that answers these questions.
import { P, INNER, WALK, ROAD_HALF, PLOT, blockType, blockPlan, plotsOfBlock, plotInfo, nodePos, nearNode, streetName, avenueName, placeName, PLACES } from '../../../shared/city.js';
import { SHORE, hold } from '../../../shared/edge.js';
import { bounds as size } from '../../../shared/mapsize.js';
import { LOOKS } from './looks.js';
let R = 5; export const setSize = (rings) => { const was = R; R = rings; return was !== rings; };
const edge = () => (R + 0.5) * P;
export const bounds = () => size(R);
export const heart = () => ({ x0: -edge(), z0: -edge(), x1: edge(), z1: edge() }); // where the streets are
export const LOOSE = 0.96; // the widest view: 1 is the whole land
export const stay = (x, z) => hold(x, z, R);
export const door = (k) => PLACES[k]?.door || PLACES[k]?.duty || PLACES[k];
const GREEN = new Set(['park', 'garden', 'sports']);
// the land, the streets and the buildings around v.x, v.z, without a single word on it
export function ground(c, v, w, h, look = 'dark') {
  const L = LOOKS[look], k = v.k, px = 1 / k, X = w / 2 / k, Z = h / 2 / k, e = edge(); c.save(); c.fillStyle = L.land; c.fillRect(0, 0, w, h); c.translate(w / 2, h / 2); c.scale(k, k); c.translate(-v.x, -v.z);
  const box = (x, z, hw, hd, f, r = 0) => { c.fillStyle = f; c.beginPath(); if (r && c.roundRect) c.roundRect(x - hw, z - hd, hw * 2, hd * 2, r); else c.rect(x - hw, z - hd, hw * 2, hd * 2); c.fill(); }, poly = (pts, f) => { c.fillStyle = f; c.beginPath(); pts.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b))); c.closePath(); c.fill(); }, D = 5000;
  for (const [m, a] of [[60, 0.5], [130, 0.75], [230, 1]]) { c.globalAlpha = a; poly([[-e - m, D], [-D, D], [-D, -D], [D, -D], [D, -e - m], [-e - m, -e - m]], L.wood); } c.globalAlpha = 1;
  poly([[e + SHORE.quay, -e - 26], [D, -e - 26 - (D - e) * 0.75], [D, D], [-e - 26 - (D - e) * 0.75, D], [-e - 26, e + SHORE.quay], [e + SHORE.quay, e + SHORE.quay]], L.sea); box((e + e + SHORE.quay) / 2, SHORE.quay / 2, SHORE.quay / 2, e + SHORE.quay / 2, L.quay); box(SHORE.quay / 2, e + SHORE.quay / 2, e + SHORE.quay / 2, SHORE.quay / 2, L.quay); box(e + (SHORE.quay + 45) / 2, 0, (45 - SHORE.quay) / 2, e, L.sand); const q = SHORE.pier; box(0, e + (q.from + q.neck) / 2, q.half, (q.neck - q.from) / 2, L.sand); box(0, e + (q.neck + q.to) / 2, q.head, (q.to - q.neck) / 2, L.sand);
  box(0, 0, e + 5, e + 5, L.road.street[0], 6); c.strokeStyle = L.road.street[1]; c.lineWidth = Math.max(px, 0.6);
  const i0 = Math.max(-R, Math.floor((v.x - X) / P)), i1 = Math.min(R, Math.ceil((v.x + X) / P)), j0 = Math.max(-R, Math.floor((v.z - Z) / P)), j1 = Math.min(R, Math.ceil((v.z + Z) / P));
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const t = blockType(i, j), a = INNER + WALK; box(i * P, j * P, a, a, L.pave, 7); if (GREEN.has(t)) box(i * P, j * P, INNER, INNER, L.park, 4); else if (t !== 'homes') box(i * P, j * P, INNER, INNER, L.use, 4);
    if (t === 'homes') for (const n of plotsOfBlock(i, j)) { const p = plotInfo(n); box(p.x, p.z, PLOT.w / 2 - 0.6, PLOT.d / 2 - 0.6, L.plot, 1.5); if (k > 0.5) { c.strokeStyle = L.plotEdge; c.lineWidth = Math.max(px, 0.3); c.strokeRect(p.x - PLOT.w / 2 + 0.6, p.z - PLOT.d / 2 + 0.6, PLOT.w - 1.2, PLOT.d - 1.2); } }
    else for (const b of blockPlan(i, j).buildings) { box(b.x, b.z, b.w / 2, b.d / 2, GREEN.has(t) ? L.park : L.site, 1); if (GREEN.has(t)) box(b.x, b.z, b.w / 2, b.d / 2, L.site, 1); if (k > 0.4) { c.strokeStyle = L.siteEdge; c.lineWidth = Math.max(px, 0.3); c.strokeRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d); } }
  }
  if (k > 1) { c.strokeStyle = L.road.avenue[0]; c.lineWidth = Math.max(px, 0.18); c.setLineDash([3, 5]); for (let n = i0 - 1; n <= i1; n++) { c.beginPath(); c.moveTo(nodePos(n), -e); c.lineTo(nodePos(n), e); c.stroke(); } for (let n = j0 - 1; n <= j1; n++) { c.beginPath(); c.moveTo(-e, nodePos(n)); c.lineTo(e, nodePos(n)); c.stroke(); } c.setLineDash([]); }
  c.restore();
}
// words on the map inside a view, the most important first: { t, x, z, a: angle, s: size, w: weight, kind }
export function names(v, w, h) {
  const o = [], X = w / 2 / v.k, Z = h / 2 / v.k, every = Math.max(P * 2, 460 / v.k), e = edge(); if (v.k < 0.16) return o;
  for (let n = -R; n <= R + 1; n++) { const p = nodePos(n - 1); if (Math.abs(p - v.x) < X) for (let z = Math.ceil((v.z - Z) / every) * every; z <= v.z + Z; z += every) if (Math.abs(z) < e - 30) o.push({ t: avenueName(n - 1), x: p, z: Math.round(z / P) * P, a: -Math.PI / 2, s: 13, w: 600, kind: 'word' }); if (Math.abs(p - v.z) < Z) for (let x = Math.ceil((v.x - X) / every) * every; x <= v.x + X; x += every) if (Math.abs(x) < e - 30) o.push({ t: streetName(n - 1), x: Math.round(x / P) * P, z: p, a: 0, s: 13, w: 600, kind: 'word' }); }
  return o;
}
// along the roads: nearest junctions, then one turn
export function way(a, b) {
  const len = (r) => ({ pts: r, len: r.reduce((s, p, i) => s + (i ? Math.hypot(p.x - r[i - 1].x, p.z - r[i - 1].z) : 0), 0) }); if (Math.round(a.x / P) === Math.round(b.x / P) && Math.round(a.z / P) === Math.round(b.z / P)) return len([a, b]);
  let best = null; const two = (n) => [Math.floor(n / P - 0.5), Math.floor(n / P - 0.5) + 1], near = (q) => two(q.x).flatMap((i) => two(q.z).map((j) => ({ x: nodePos(i), z: nodePos(j) }))), d = (p, q) => Math.abs(p.x - q.x) + Math.abs(p.z - q.z), snap = (q) => { const nx = nodePos(nearNode(q.x)), nz = nodePos(nearNode(q.z)); return Math.abs(q.x - nx) < Math.abs(q.z - nz) ? { x: nx, z: q.z } : { x: q.x, z: nz }; };
  const s = snap(a), t = snap(b); if ((s.x === t.x && nodePos(nearNode(s.x)) === s.x) || (s.z === t.z && nodePos(nearNode(s.z)) === s.z)) return len([a, s, t, b]);
  const on = (n, q) => n.x === q.x || n.z === q.z; for (const m of near(a)) if (on(m, s)) for (const n of near(b)) if (on(n, t)) { const l = d(s, m) + d(m, n) + d(n, t); if (!best || l < best.l) best = { l, r: [a, s, m, { x: n.x, z: m.z }, n, t, b] }; } return len(best ? best.r : [a, b]);
}
// what is at a point: { name, plot }
export function spot(x, z) {
  const i = Math.round(x / P), j = Math.round(z / P); if (Math.max(Math.abs(i), Math.abs(j)) > R) return { name: placeName(x, z), plot: -1 };
  for (const n of plotsOfBlock(i, j)) { const p = plotInfo(n); if (Math.abs(p.x - x) < PLOT.w / 2 && Math.abs(p.z - z) < PLOT.d / 2) return { name: p.address, plot: n }; }
  const nx = nearNode(x), nz = nearNode(z), ax = Math.abs(x - nodePos(nx)), az = Math.abs(z - nodePos(nz)); return { name: ax < ROAD_HALF + WALK || az < ROAD_HALF + WALK ? (ax < az ? avenueName(nx) : streetName(nz)) : placeName(x, z), plot: -1 };
}
export const plotBox = (idx) => { const p = plotInfo(idx); return { x: p.x, z: p.z, w: PLOT.w, d: PLOT.d, h: 0, address: p.address }; };
// streets and addresses that fit what somebody typed
export function find(text, most = 6) {
  const t = text.trim().toLowerCase(), m = /^(\d+)\s*(.*)$/.exec(t), o = []; if (t.length < 2 && !m) return o;
  if (m && m[2].length > 1) { for (let i = -R; i <= R && o.length < most; i++) for (let j = -R; j <= R && o.length < most; j++) if (blockType(i, j) === 'homes') for (const n of plotsOfBlock(i, j)) { const a = plotInfo(n).address; if (a.toLowerCase().startsWith(t)) o.push({ key: `plot${n}`, name: a, sub: 'Address', x: plotInfo(n).x, z: plotInfo(n).z, plot: n }); } return o.slice(0, most); }
  for (let n = -R - 1; n <= R; n++) for (const [f, x, z] of [[streetName, 0, nodePos(n)], [avenueName, nodePos(n), 0]]) if (f(n).toLowerCase().split(' ').some((_, i, l) => l.slice(i).join(' ').startsWith(t))) o.push({ key: f(n), name: f(n), sub: 'Street', x, z }); return o.slice(0, most);
}
