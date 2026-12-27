// Everything with a sign on the map. One family: a square with a picture for a place, a round one for a person, a diamond for where you are sent.
import { DEPTS } from '../../../shared/jobs.js';
import { STOPS } from '../../../shared/city.js';
import { PARKINGS } from '../../../shared/parking.js';
import { TOWER, homeGate, isFlat } from '../../../shared/homes.js';
import { CARS } from '../../../shared/catalog.js';
import { door, plotBox } from './atlas.js';
// the filters, which are also the legend: the same picture and colour as the signs
export const KINDS = [
  ['mine', 'Yours', 'home', '#c8381f'], ['org', 'City services', 'shield', '#2450a6'], ['shop', 'Shops', 'shop', '#9a5b0b'], ['money', 'Bank', 'bank', '#1b6a55'], ['parking', 'Car parks', 'parking', '#1f5fcc'],
  ['fuel', 'Fuel', 'fuel', '#b8440f'], ['home', 'Homes', 'bed', '#7a4a9c'], ['sale', 'For sale', 'tag', '#a87400'], ['stop', 'Bus stops', 'bus', '#0f766e'], ['fun', 'Free time', 'ball', '#2f7a3f'],
];
const ICON = { gov: 'hall', medical: 'medical', police: 'shield', fire: 'fire', roads: 'cone', courier: 'box', utility: 'slow', transport: 'bus', school: 'cap', fbi: 'star', army: 'chevrons', dealer: 'car', bank: 'bank', sports: 'ball', agency: 'key', flats: 'tower', hotel: 'bed', store: 'store', gunshop: 'target', market: 'shop', airport: 'plane' };
const MORE = { dealer: ['shop', 'Motor House', '#5b6470', 'New cars and a test drive'], store: ['shop', 'General Store', '#9a5b0b', 'Food, drink and things for the day'], gunshop: ['shop', 'Arms Shop', '#5a4a4a', 'Only with a licence from the police'], market: ['shop', 'Market Row', '#9a5b0b', 'The shops of citizens'], bank: ['money', 'City Bank', '#1b6a55', 'Accounts, loans and savings'], sports: ['fun', 'Sports Ground', '#2f7a3f', 'Football and running'], hotel: ['home', 'City Hotel', '#7a4a9c', 'A free room while you have no home'], agency: ['home', 'Estate Agency', '#1f6f6a', 'Homes to buy and to rent'], flats: ['home', TOWER, '#2f5d6a', 'Flats on many floors'], airport: ['fun', 'Airport', '#44607a', 'Planes to look at'] };
const at = (k) => { const q = door(k); return q && Number.isFinite(q.x) ? { x: q.x, z: q.z } : null; };
// the places that never move
let fixed = null; export const forget = () => { fixed = null; };
export function fixedPlaces() {
  if (fixed) return fixed; const o = [];
  for (const [d, v] of Object.entries(DEPTS)) { const q = at(d); if (q) o.push({ key: d, kind: 'org', icon: ICON[d] || 'work', color: v.color, name: d === 'courier' ? 'Courier depot' : v.full, ...q, pri: 5, dept: d, pic: d, to: d }); }
  for (const [k, [kind, name, color, sub]] of Object.entries(MORE)) { const q = at(k); if (q) o.push({ key: k, kind, icon: ICON[k], color, name, sub, ...q, pri: 4, pic: ['bank', 'dealer', 'sports'].includes(k) ? k : null, to: k }); }
  for (const p of PARKINGS) o.push({ key: `park${p.id}`, kind: 'parking', icon: 'parking', color: '#1f5fcc', name: /car park$/i.test(p.name) ? p.name : `${p.name} car park`, sub: `${p.bays.length} ${p.bays.length === 1 ? 'bay' : 'bays'}`, x: p.x, z: p.z, pri: 2, from: 0.24 });
  STOPS.forEach((s, i) => o.push({ key: `stop${i}`, kind: 'stop', icon: 'bus', color: '#0f766e', name: s.name || 'Bus stop', sub: s.line ? `Line ${s.line}` : 'Bus stop', x: s.x, z: s.z, pri: 1, from: 0.9 })); return (fixed = o);
}
const carName = (c) => CARS[c.type]?.name || 'Your car', where = (i) => (isFlat(i) ? homeGate(i) : plotBox(i));
// what belongs to you or is meant for you now. s: the store, g: the game
export function ownPlaces(s, g) {
  const o = [], me = s.me || {}; for (const q of me.plots || []) { const p = where(q.idx); if (p) o.push({ key: `home${q.idx}`, kind: 'mine', icon: 'home', color: '#c8381f', name: q.name || (q.idx === s.you?.plot ? 'Home' : 'Your home'), sub: q.address || '', x: p.x, z: p.z, pri: 9, to: 'home', plot: q.idx, r: 1 }); }
  for (const v of g?.cars?.values() || []) if (v.garage && v.owner === s.you?.id && v.o) { const c = (me.cars || []).find((q) => q.id === v.garage), q = v.o.root.position; o.push({ key: `car${v.garage}`, kind: 'mine', icon: 'car', color: '#a3303f', name: c ? c.name || carName(c) : 'Your car', sub: 'Your car', x: q.x, z: q.z, pri: 8 }); }
  for (const p of s.pins || []) o.push({ key: `pin${p.id}`, kind: 'mine', icon: 'flag', color: '#b5308b', name: p.name, sub: 'Your pin', x: p.x, z: p.z, pri: 8, pin: p.id });
  for (const a of s.lots || []) { const p = where(a.plot); if (p) o.push({ key: `sale${a.plot}`, kind: 'sale', icon: 'tag', color: '#a87400', name: a.address, sub: isFlat(a.plot) ? 'Flat for sale' : a.pieces ? 'House for sale' : 'Plot for sale', x: p.x, z: p.z, pri: 3, from: 0.3, lot: a }); }
  if (me.dept) for (const c of Object.values(s.calls || {})) if (c.dept === me.dept && !c.taken) { const q = g?.callSpot && c.step ? g.callSpot(c) || c : c; if (Number.isFinite(q.x)) o.push({ key: `call${c.id}`, kind: 'mine', icon: 'alert', color: '#c25a00', name: c.name || 'Open call', sub: 'Open call', x: q.x, z: q.z, pri: 7 }); }
  return o;
}
// who stands on top when signs would cover each other: the more important one stays and counts the others. A name only shows where it covers nothing. only: the chosen filters
export function lay(all, k, only, gap = 36, em = 7) {
  const shown = all.filter((p) => (only.size ? only.has(p.kind) : !p.from || k >= p.from)).sort((a, b) => b.pri - a.pri || (a.key < b.key ? -1 : 1)), out = [], net = new Map(), m = gap / k;
  for (const p of shown) { const i = Math.floor(p.x / m), j = Math.floor(p.z / m); let on = null; for (let a = i - 1; a <= i + 1 && !on; a++) for (let b = j - 1; b <= j + 1 && !on; b++) for (const q of net.get(`${a}:${b}`) || []) if (Math.abs(q.p.x - p.x) < m && Math.abs(q.p.z - p.z) < m) { on = q; break; } if (on) { on.more.push(p); continue; } const q = { p, more: [], named: false }; out.push(q); const n = `${i}:${j}`; net.set(n, [...(net.get(n) || []), q]); }
  const cell = 130 / k, near = new Map(), put = (q, x, z, w, h) => { for (let a = Math.floor((x - w / 2) / cell); a <= Math.floor((x + w / 2) / cell); a++) for (let b = Math.floor((z - h / 2) / cell); b <= Math.floor((z + h / 2) / cell); b++) { const n = `${a}:${b}`; near.set(n, [...(near.get(n) || []), [x, z, w, h, q]]); } }, hits = (q, x, z, w, h) => { for (let a = Math.floor((x - w / 2) / cell); a <= Math.floor((x + w / 2) / cell); a++) for (let b = Math.floor((z - h / 2) / cell); b <= Math.floor((z + h / 2) / cell); b++) for (const o of near.get(`${a}:${b}`) || []) if (o[4] !== q && Math.abs(o[0] - x) < (o[2] + w) / 2 && Math.abs(o[1] - z) < (o[3] + h) / 2) return true; return false; };
  const s = gap * 0.86 / k; for (const q of out) put(q, q.p.x, q.p.z, s, s); for (const q of out) { if (q.p.pri < 2 || (q.p.pri < 4 && k < 0.7)) continue; const w = (q.p.name.length * em + 14) / k, h = (em * 3.2) / k, z = q.p.z + s / 2 + h / 2 + 2 / k; if (!hits(q, q.p.x, z, w, h)) { q.named = true; put(q, q.p.x, z, w, h); } }
  return out;
}
export const metres = (d) => (d < 995 ? `${Math.max(10, Math.round(d / 10) * 10)} m` : `${(d / 1000).toFixed(1)} km`);
