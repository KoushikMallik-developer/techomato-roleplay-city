// What the map screen knows about the land: how it is drawn, what it is called, where the streets lead. Everything else in this folder and ui/CityMap.jsx works with any city that answers these questions.
import { behindWall } from '../../../shared/law.js';
import { ROADS, AIR, PARKS, PLOTS, DISTRICT_NAMES, AREA, near, BOUNDS, along, routeTo, plotInfo, plotAt, openPlots, districtAt } from '../../../shared/world.js';
import { COAST, RIVERS, LAKE, noise } from '../../../shared/terrain.js';
import { placeName } from '../../../shared/city.js';
import { LOOKS } from './looks.js';
export const bounds = () => BOUNDS;
export const heart = () => ({ x0: -3200, z0: -2700, x1: 2800, z1: 1950 }); // where the streets are
export const LOOSE = 1.35; // how much closer than the whole land the widest view is: round the city there are only hills and the sea
export const stay = (x, z) => [Math.max(BOUNDS.x0, Math.min(BOUNDS.x1, x)), Math.max(BOUNDS.z0, Math.min(BOUNDS.z1, z))];
const lakeEdge = Array.from({ length: 90 }, (_, i) => { const a = (i / 90) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); let r = 1; for (let k = 0; k < 6; k++) { const x = LAKE.x + c * r * LAKE.rx, z = LAKE.z + s * r * LAKE.rz; r = 1 + 0.17 * noise(x / 210 + 7, z / 210, 31) + 0.05 * noise(x / 60, z / 60, 32); } return [LAKE.x + c * r * LAKE.rx, LAKE.z + s * r * LAKE.rz]; });
// the hills come as one small picture. Until it is there, the land is plain
export const hills = { pic: null, dark: null, load(then) { if (this.asked) return; this.asked = true; const i = new Image(); i.onload = () => { this.pic = i; const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); x.globalCompositeOperation = 'multiply'; x.fillStyle = '#39474a'; x.fillRect(0, 0, c.width, c.height); this.dark = c; then(); }; i.src = '/assets/map/land.jpg'; } };
const path = (T, pts) => pts.forEach((p, i) => (i ? T.lineTo(p[0], p[1]) : T.moveTo(p[0], p[1])));
const LEAST = { highway: 3.2, avenue: 2.3, street: 1, lane: 0.8, road: 1.5, dirt: 0.8, deck: 2.2, ramp: 1.4 }, ORDER = ['dirt', 'lane', 'street', 'road', 'avenue', 'highway'];
const squares = (v, X, Z) => { const o = [], i0 = Math.round((v.x - X) / AREA) - 1, i1 = Math.round((v.x + X) / AREA) + 1, j0 = Math.round((v.z - Z) / AREA) - 1, j1 = Math.round((v.z + Z) / AREA) + 1; for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) o.push(near(i, j)); return o; };
// the land, the water, the streets and the buildings around v.x, v.z, without a single word on it
export function ground(c, v, w, h, look = 'dark') {
  const L = LOOKS[look], k = v.k, px = 1 / k, X = w / 2 / k, Z = h / 2 / k, box = (x, z, r) => Math.abs(x - v.x) < X + r && Math.abs(z - v.z) < Z + r;
  c.save(); c.fillStyle = L.land; c.fillRect(0, 0, w, h); c.translate(w / 2, h / 2); c.scale(k, k); c.translate(-v.x, -v.z); c.lineJoin = 'round'; c.lineCap = 'round';
  const pic = look === 'dark' ? hills.dark : hills.pic; if (pic) { c.globalAlpha = k > 0.6 ? 0.55 : 0.9; c.drawImage(pic, BOUNDS.x0, BOUNDS.z0, BOUNDS.x1 - BOUNDS.x0, BOUNDS.z1 - BOUNDS.z0); c.globalAlpha = 1; for (const [a, b, x, z, w2, d2] of [[BOUNDS.x0, 0, BOUNDS.x0 - 9, BOUNDS.z0 - 9, 700, 9e3], [0, BOUNDS.z0, BOUNDS.x0 - 9, BOUNDS.z0 - 9, 9e3, 700], [BOUNDS.x1, 0, BOUNDS.x1 - 691, BOUNDS.z0 - 9, 700, 9e3]]) { const s = a > 0 ? -1 : 1, G = a ? c.createLinearGradient(a, 0, a + 680 * s, 0) : c.createLinearGradient(0, b, 0, b + 680); G.addColorStop(0, L.land); G.addColorStop(1, `${L.land}00`); c.fillStyle = G; c.fillRect(x, z, w2, d2); } }
  const water = (edge) => { for (const r of Object.values(RIVERS)) for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i], b = r.p[i + 1]; if (!box(a[0], a[1], 260)) continue; c.strokeStyle = edge ? L.shore : L.sea; c.lineWidth = Math.max((a[3] + b[3]) / 2, 2 * px) + (edge ? 2 * px : 0); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); } };
  water(true); c.beginPath(); path(c, [...COAST, [6e4, -3600], [6e4, 6e4], [-6e4, 6e4], [-6e4, 3250]]); c.closePath(); c.fillStyle = L.sea; c.fill(); c.lineWidth = Math.max(1.5 * px, 2); c.strokeStyle = L.shore; c.stroke(); c.beginPath(); path(c, lakeEdge); c.closePath(); c.fillStyle = L.sea; c.fill(); c.stroke(); water(false);
  for (const p of PARKS) if (box(p.x, p.z, 340)) { c.save(); c.translate(p.x, p.z); c.rotate(-p.h); c.beginPath(); for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2, q = (t) => Math.sign(t) * Math.sqrt(Math.abs(t)); c.lineTo((q(Math.cos(a)) * p.w) / 2, (q(Math.sin(a)) * p.d) / 2); } c.closePath(); c.fillStyle = L.park; c.fill(); c.lineWidth = Math.max(px, 1); c.strokeStyle = L.parkEdge; c.stroke(); c.restore(); }
  const sq = squares(v, X, Z), some = (n) => sq.flatMap((s) => s[n]), rects = (list, fill, line, in_ = 0) => { if (!list.length) return; c.beginPath(); for (const p of list) { const cs = Math.cos(p.h), sn = Math.sin(p.h), a = p.w / 2 - in_, b = p.d / 2 - in_; [[-a, -b], [a, -b], [a, b], [-a, b]].forEach(([u, q], i) => { const x = p.x + u * cs + q * sn, z = p.z - u * sn + q * cs; if (i) c.lineTo(x, z); else c.moveTo(x, z); }); c.closePath(); } c.fillStyle = fill; c.fill(); if (line && k > 0.4) { c.strokeStyle = line; c.lineWidth = Math.min(0.7, px); c.stroke(); } };
  if (k > 0.1) { const homes = some('houses'); rects(some('plots'), L.plot, L.plotEdge, 0.6); rects(homes, L.plot, L.plotEdge, 0.6); if (k > 0.3) rects(homes, L.house, L.houseEdge, 7); rects(some('shops'), L.shop, L.shopEdge); }
  rects(some('sites'), L.site, L.siteEdge);
  const roads = [...new Set(some('through'))], lines = []; for (const kind of ORDER) { const T = new Path2D(); let wd = 0; for (const r of roads) if (r.kind === kind && !r.air) { path(T, r.p); wd = Math.max(r.half * 2, LEAST[kind] * px); } if (wd && (k > 0.1 || kind === 'avenue' || kind === 'highway' || kind === 'road')) lines.push([kind, T, wd]); }
  if (k > 0.14) for (const [kind, T, wd] of lines) if (kind !== 'dirt') { c.strokeStyle = L.road[kind][1]; c.lineWidth = wd + 1.6 * px; c.stroke(T); }
  for (const [kind, T, wd] of lines) { c.strokeStyle = L.road[kind][0]; c.lineWidth = wd; if (kind === 'dirt') c.setLineDash([9, 5]); c.stroke(T); c.setLineDash([]); }
  const over = roads.flatMap((r) => r.decks.map(([a, b]) => [r, a, b])).sort((a, b) => (a[0].air ? 1 : 0) - (b[0].air ? 1 : 0) || (a[0].kind === 'ramp' ? -1 : 0)), step = Math.max(12, 5 * px); c.lineCap = 'butt';
  for (const [r, a, b] of over) { const n = Math.max(1, Math.ceil((b - a) / step)), T = new Path2D(); for (let i = 0; i <= n; i++) { const q = along(r, a + ((b - a) * i) / n); if (i) T.lineTo(q.x, q.z); else T.moveTo(q.x, q.z); } const wd = Math.max(r.half * 2, LEAST[r.kind] * px); c.strokeStyle = L.road.deck[1]; c.lineWidth = wd + 3 * px; c.stroke(T); c.strokeStyle = L.road[r.kind][0]; c.lineWidth = wd; c.lineCap = 'round'; c.stroke(T); c.lineCap = 'butt'; }
  c.restore();
}
const MIDDLE = DISTRICT_NAMES.map((_, i) => { let x = 0, z = 0, n = 0; for (const p of PLOTS) if (p.zone === i) { x += p.x; z += p.z; n++; } return n ? [x / n, z / n] : null; }); MIDDLE[0] = [-190, 560];
// a street below a flyover: its name would seem to be the flyover's
const under = (r, m) => r.p.some((p, i) => { const q = r.p[i + 1]; if (!q) return false; const a = q[0] - p[0], b = q[1] - p[1], t = Math.max(0, Math.min(1, ((m.x - p[0]) * a + (m.z - p[1]) * b) / (a * a + b * b || 1))); return Math.hypot(p[0] + a * t - m.x, p[1] + b * t - m.z) < r.half + 8; });
const long = new Map(); for (const r of ROADS) { const l = long.get(r.name); if (l) l.push(r); else long.set(r.name, [r]); }
// words on the map inside a view, the most important first: { t, x, z, a: angle, s: size, w: weight, kind }
export function names(v, w, h) {
  const o = [], k = v.k, X = w / 2 / k, Z = h / 2 / k, inside = (x, z) => Math.abs(x - v.x) < X && Math.abs(z - v.z) < Z;
  if (k < 0.8) for (const [i, n] of DISTRICT_NAMES.entries()) { const m = MIDDLE[i]; if (m && inside(m[0], m[1])) o.push({ t: n.toUpperCase(), x: m[0], z: m[1], a: 0, s: k > 0.2 ? 19 : 15, w: 700, kind: 'big' }); }
  if (inside(LAKE.x, LAKE.z)) o.push({ t: 'Moti Lake', x: LAKE.x, z: LAKE.z, a: 0, s: 16, w: 600, kind: 'water' }); if (k > 0.12) for (const p of PARKS) if (inside(p.x, p.z)) o.push({ t: p.name, x: p.x, z: p.z, a: 0, s: 14, w: 600, kind: 'green' });
  if (k < 0.07) return o; const done = new Map(), roads = [...new Set(squares(v, X, Z).flatMap((s) => s.through))].filter((r) => r.kind !== 'ramp' && (r.half * 2 * k > 4 || ((r.kind === 'highway' || r.kind === 'avenue') && k > 0.07) || (r.kind === 'road' && k > 0.12))).sort((a, b) => b.half - a.half || b.len - a.len);
  for (const r of roads) { const big = r.kind === 'highway' || r.kind === 'avenue'; if (r.len * k < r.name.length * (big ? 3 : 6) + 10) continue; const n = Math.max(1, Math.floor((r.len * k) / 520)); for (let i = 0; i < n; i++) { const m = along(r, (r.len * (i + 0.5)) / n); if (!inside(m.x, m.z) || (!r.air && AIR.some((q) => q.kind !== 'ramp' && under(q, m)))) continue; const l = done.get(r.name) || []; if (l.some((q) => Math.hypot(q[0] - m.x, q[1] - m.z) * k < 440)) continue; let a = Math.atan2(m.dz, m.dx); while (a > Math.PI / 2) a -= Math.PI; while (a <= -Math.PI / 2) a += Math.PI; l.push([m.x, m.z]); done.set(r.name, l); o.push({ t: r.name, x: m.x, z: m.z, a, s: big ? 14 : 13, w: 600, kind: 'word' }); } }
  return o;
}
export function way(a, b) { const p = Math.hypot(a.x - b.x, a.z - b.z) < 30 || (behindWall(a.x, a.z) && behindWall(b.x, b.z)) ? [] : routeTo(a, b), pts = [{ x: a.x, z: a.z }, ...p, { x: b.x, z: b.z }]; return { pts, len: pts.reduce((s, q, i) => s + (i ? Math.hypot(q.x - pts[i - 1].x, q.z - pts[i - 1].z) : 0), 0) }; }
export function spot(x, z) { const n = plotAt(x, z), zone = districtAt(x, z), name = placeName(x, z) || zone; return n >= 0 && n < openPlots() ? { name: plotInfo(n).address, sub: plotInfo(n).district, plot: n } : { name, sub: /sea|beach|hills|Lake$/i.test(name) || name === zone ? '' : zone, plot: -1 }; }
export const plotBox = (idx) => plotInfo(idx);
export function find(text, most = 6) {
  const t = text.trim().toLowerCase(), m = /^(\d+)\s*(.*)$/.exec(t), o = []; if (t.length < 2 && !m) return o; const fits = (n) => n.toLowerCase().split(' ').some((_, i, l) => l.slice(i).join(' ').startsWith(m ? m[2] : t));
  if (!m) for (const [i, n] of DISTRICT_NAMES.entries()) if (MIDDLE[i] && fits(n)) o.push({ key: `zone${i}`, name: n, sub: 'District', x: MIDDLE[i][0], z: MIDDLE[i][1], k: 0.3 });
  if (m) { if (m[2].length > 1) for (const p of PLOTS) { if (p.idx >= openPlots() || p.no !== Number(m[1]) || !fits(ROADS[p.road].name)) continue; const q = plotInfo(p.idx); o.push({ key: `plot${p.idx}`, name: q.address, sub: q.district, x: p.x, z: p.z, plot: p.idx }); if (o.length >= most) break; } return o; }
  for (const [n, l] of long) { if (o.length >= most) break; if (!fits(n)) continue; const r = l.reduce((a, b) => (b.len > a.len ? b : a)), q = along(r, r.len / 2); o.push({ key: n, name: n, sub: districtAt(q.x, q.z), x: q.x, z: q.z }); } return o.slice(0, most);
}
