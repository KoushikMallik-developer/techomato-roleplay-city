// Everything with a sign on the map. One family: a square with a picture for a place, a round one for a person, a diamond for where you are sent.
import { DEPTS } from '../../../shared/jobs.js';
import { LINES, MARKET, PLACES, SITES, SITE_NAMES, STOPS } from '../../../shared/city.js';
import { PARKINGS } from '../../../shared/parking.js';
import { homeGate, isFlat } from '../../../shared/homes.js';
import { ATMS } from '../../../shared/money.js';
import { CARS } from '../../../shared/catalog.js';
import { plotBox } from './atlas.js';
// the filters, which are also the legend: the same picture and colour as the signs
export const KINDS = [
  ['mine', 'Yours', 'home', '#c8381f'], ['org', 'City services', 'shield', '#2450a6'], ['shop', 'Shops', 'shop', '#9a5b0b'], ['money', 'Bank and cash', 'bank', '#1b6a55'], ['parking', 'Car parks', 'parking', '#1f5fcc'],
  ['fuel', 'Fuel', 'fuel', '#b8440f'], ['charge', 'Charging', 'plug', '#2f7a55'], ['home', 'Homes', 'bed', '#7a4a9c'], ['sale', 'For sale', 'tag', '#a87400'], ['stop', 'Bus stops', 'bus', '#0f766e'], ['fun', 'Free time', 'ball', '#2f7a3f'],
];
const SITE = { gov: 'cityhall', medical: 'hospital', utility: 'works', transport: 'station' };
const ICON = { gov: 'hall', medical: 'medical', police: 'shield', fire: 'fire', roads: 'cone', courier: 'box', utility: 'slow', transport: 'bus', school: 'cap', fbi: 'star', army: 'chevrons', dealer: 'car', showroom: 'car', bank: 'bank', sports: 'ball', agency: 'key', flats: 'tower', hotel: 'bed', store: 'store', gunshop: 'target', market: 'shop', mall: 'shop', airport: 'plane', heliport: 'plane', harbour: 'anchor', garden: 'tree', college: 'cap', offices: 'tower' };
const MORE = { dealer: ['shop', '#5b6470', 'New cars and a test drive'], showroom: ['shop', '#5b6470', 'Luxury and super cars'], store: ['shop', '#9a5b0b', 'Food, drink and things for the day'], gunshop: ['shop', '#5a4a4a', 'Only with a licence from the police'], market: ['shop', '#9a5b0b', 'The shops of citizens'], mall: ['shop', '#9a5b0b', 'Shops, food and a supermarket'], college: ['civic', '#1f3f6b', 'Courses, a library and a laboratory'], bank: ['money', '#1b6a55', 'Accounts, loans and savings'], sports: ['fun', '#2f7a3f', 'Football and running'], garden: ['fun', '#2f7a3f', 'Park'], quaypark: ['fun', '#2f7a3f', 'A green by the harbour'],  prison: ['org', '#4a4f5c', 'Visits, and work for the guards'], hotel: ['home', '#7a4a9c', 'A free room while you have no home'], agency: ['home', '#1f6f6a', 'Homes to buy and to rent'], flats: ['home', '#2f5d6a', 'Flats on many floors'], fbi: ['org', '#1c2f55', 'Federal Investigation Bureau'], army: ['org', '#4a5a24', 'Keeps watch on the city border'], airport: ['fun', '#44607a', 'Planes to look at'], heliport: ['org', '#4a5568', 'Pads for helicopters'], harbour: ['fun', '#1f5f7a', 'Boats and berths'], college: ['org', '#6a5a2a', 'College'], offices: ['org', '#4a5568', 'Offices'], gang_red: ['fun', '#b8281f', 'A yard that a gang can call home'], gang_purple: ['fun', '#7a3aa8', 'A yard that a gang can call home'], gang_yellow: ['fun', '#a37b00', 'A yard that a gang can call home'], gang_blue: ['fun', '#1f5fc8', 'A yard that a gang can call home'], gang_green: ['fun', '#2a7a3a', 'A yard that a gang can call home'] };
const PICS = new Set(['bank', 'dealer', 'sports', 'hotel', 'agency', 'flats', 'store', 'fbi', 'gunshop', 'army', 'prison', 'market', 'gang_red', 'gang_blue', 'gang_green', 'gang_yellow', 'gang_purple']);
// a door where there is one, else the middle of the grounds
const at = (k) => { const q = PLACES[k]?.door || PLACES[k]?.duty || SITES[SITE[k] || k]; return q && { x: q.x, z: q.z }; };
// the places that never move
let fixed = null;
export function fixedPlaces() {
  if (fixed) return fixed; const o = [], ride = (k) => (PLACES[k]?.door ? k : undefined);
  for (const [d, v] of Object.entries(DEPTS)) { const q = at(d); if (q) o.push({ key: d, kind: 'org', icon: ICON[d] || 'work', color: v.color, name: SITE_NAMES[SITE[d] || d] || v.full, ...q, pri: 5, dept: d, pic: d, to: ride(d) }); }
  for (const [k, [kind, color, sub]] of Object.entries(MORE)) { const q = at(k); if (q && !DEPTS[k]) o.push({ key: k, kind, icon: ICON[k] || 'users', color, name: SITE_NAMES[k], sub, ...q, pri: k.startsWith('gang') ? 3 : 4, from: k.startsWith('gang') ? 0.12 : 0, pic: PICS.has(k) ? k : null, to: ride(k) }); }
  for (const p of PARKINGS) if (p.kind === 'public' && p.for === 'boat') o.push({ key: `park${p.id}`, kind: 'parking', icon: 'parking', color: '#1f5f7a', name: p.name, sub: `${p.bays.length} berths for boats`, x: p.x, z: p.z, pri: 2, from: 0.7 });
    else if (p.kind === 'public') o.push({ key: `park${p.id}`, kind: 'parking', icon: 'parking', color: '#1f5fcc', name: /car park$/i.test(p.name) ? p.name : `${p.name} car park`, sub: `${p.bays.length} ${p.bays.length === 1 ? 'bay' : 'bays'}`, x: p.x, z: p.z, pri: 2, from: 0.7 });
  for (const f of PLACES.stations || []) { const post = f.kind === 'charge'; o.push({ key: `fuel${f.id}`, kind: post ? 'charge' : 'fuel', icon: post ? 'plug' : 'fuel', color: post ? '#2f7a55' : '#b8440f', name: post && !/fuel/i.test(f.name) ? `${f.name}, charging` : f.name, sub: post ? `Charging for electric cars, ${f.bays.length} ${f.bays.length === 1 ? 'bay' : 'bays'}` : f.for === 'boat' ? 'Petrol and diesel for boats, at the jetty' : `Petrol and diesel, ${f.bays.length} ${f.bays.length === 1 ? 'pump' : 'pumps'}`, x: f.x, z: f.z, pri: post ? 2 : 3, from: post ? 0.7 : 0.3 }); }
  for (const a of ATMS) if (a.id) o.push({ key: `atm${a.id}`, kind: 'money', icon: 'atm', color: '#1b6a55', name: 'Cash machine', sub: a.name, x: a.x, z: a.z, pri: 2, from: 0.7 });
  STOPS.forEach((s) => o.push({ key: `stop${s.id}`, kind: 'stop', icon: 'bus', color: LINES[s.line - 1].color, name: s.name, sub: `Bus stop, line ${s.line} ${LINES[s.line - 1].name}`, x: s.x, z: s.z, pri: 1, from: 0.6 })); return (fixed = o);
}
const carName = (c) => CARS[c.type]?.name || 'Your car', where = (i) => (isFlat(i) ? homeGate(i) : plotBox(i));
// what belongs to you or is meant for you now. s: the store, g: the game
export function ownPlaces(s, g) {
  const o = [], me = s.me || {}; for (const q of me.plots || []) { const p = where(q.idx); if (p) o.push({ key: `home${q.idx}`, kind: 'mine', icon: 'home', color: '#c8381f', name: q.name || (q.idx === s.you?.plot ? 'Home' : 'Your home'), sub: q.address || '', x: p.x, z: p.z, pri: 9, to: 'home', plot: q.idx, r: 1 }); }
  for (const v of g?.cars?.values() || []) if (v.garage && v.owner === s.you?.id && v.o) { const c = (me.cars || []).find((q) => q.id === v.garage), q = v.o.root.position; o.push({ key: `car${v.garage}`, kind: 'mine', icon: 'car', color: '#a3303f', name: c ? c.name || carName(c) : 'Your car', sub: 'Your car', x: q.x, z: q.z, pri: 8 }); }
  for (const p of s.pins || []) o.push({ key: `pin${p.id}`, kind: 'mine', icon: 'flag', color: '#b5308b', name: p.name, sub: 'Your pin', x: p.x, z: p.z, pri: 8, pin: p.id });
  for (const a of s.lots || []) { const p = where(a.plot); if (p) o.push({ key: `sale${a.plot}`, kind: 'sale', icon: 'tag', color: '#a87400', name: a.address, sub: isFlat(a.plot) ? 'Flat for sale' : a.pieces ? 'House for sale' : 'Plot for sale', x: p.x, z: p.z, pri: 3, from: 0.3, lot: a }); }
  for (const h of s.shops || []) { const p = MARKET.find((q) => q.shop === h.id); if (p && h.owner) o.push({ key: `shop${h.id}`, kind: 'shop', icon: 'shop', color: '#9a5b0b', name: h.name || `Shop of ${h.ownerName}`, sub: `Shop of ${h.ownerName}, ${SITE_NAMES.market}`, x: p.front.x, z: p.front.z, pri: 3, from: 0.8 }); }
  if (me.dept) for (const c of Object.values(s.calls || {})) if (c.dept === me.dept && !c.taken) { const q = g?.callSpot && c.step ? g.callSpot(c) || c : c; if (Number.isFinite(q.x)) o.push({ key: `call${c.id}`, kind: 'mine', icon: 'alert', color: '#c25a00', name: c.name || 'Open call', sub: c.name ? 'Open call' : 'Take it in the tablet', x: q.x, z: q.z, pri: 7 }); }
  return o;
}
// who stands on top when signs would cover each other: the more important one stays and counts the others. A name only shows where it covers nothing. only: the chosen filters
export function lay(all, k, only, gap = 36, em = 7) {
  const shown = all.filter((p) => (only.size ? only.has(p.kind) : !p.from || k >= p.from)).sort((a, b) => b.pri - a.pri || (a.key < b.key ? -1 : 1)), out = [], net = new Map(), m = gap / k;
  for (const p of shown) { const i = Math.floor(p.x / m), j = Math.floor(p.z / m); let on = null; for (let a = i - 1; a <= i + 1 && !on; a++) for (let b = j - 1; b <= j + 1 && !on; b++) for (const q of net.get(`${a}:${b}`) || []) if (Math.abs(q.p.x - p.x) < m && Math.abs(q.p.z - p.z) < m) { on = q; break; } if (on) { on.more.push(p); continue; } const q = { p, more: [], named: false }; out.push(q); const n = `${i}:${j}`; net.set(n, [...(net.get(n) || []), q]); }
  const cell = 130 / k, near = new Map(), put = (q, x, z, w, h) => { for (let a = Math.floor((x - w / 2) / cell); a <= Math.floor((x + w / 2) / cell); a++) for (let b = Math.floor((z - h / 2) / cell); b <= Math.floor((z + h / 2) / cell); b++) { const n = `${a}:${b}`; near.set(n, [...(near.get(n) || []), [x, z, w, h, q]]); } }, hits = (q, x, z, w, h) => { for (let a = Math.floor((x - w / 2) / cell); a <= Math.floor((x + w / 2) / cell); a++) for (let b = Math.floor((z - h / 2) / cell); b <= Math.floor((z + h / 2) / cell); b++) for (const o of near.get(`${a}:${b}`) || []) if (o[4] !== q && Math.abs(o[0] - x) < (o[2] + w) / 2 && Math.abs(o[1] - z) < (o[3] + h) / 2) return true; return false; };
  const s = gap * 0.86 / k; for (const q of out) put(q, q.p.x, q.p.z, s, s); for (const q of out) { if (q.p.pri < 2 || (q.p.pri < 4 && k < (q.p.pri < 3 ? 1.4 : 0.7))) continue; const w = (q.p.name.length * em + 14) / k, h = (em * 3.2) / k, z = q.p.z + s / 2 + h / 2 + 2 / k; if (!hits(q, q.p.x, z, w, h)) { q.named = true; put(q, q.p.x, z, w, h); } }
  return out;
}
export const metres = (d) => (d < 995 ? `${Math.max(10, Math.round(d / 10) * 10)} m` : `${(d / 1000).toFixed(1)} km`);
