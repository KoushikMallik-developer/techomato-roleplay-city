// Parking. Everyone has one garage. It opens at every free bay of every car park and at home: there a car comes out, and there it goes back in.
// So a car is in exactly one place: in its owner's garage, out in the city, or towed.
import * as city from './city.js';
import { homeGate, isFlat } from './homes.js';
import { CAR_SIZE, CAR_SPEC } from './catalog.js';
import { SETTINGS } from './harm.js';
import { FUEL_CONF } from './fuel.js';
const { PLACES } = city;

export const PARKINGS = PLACES.parkings.map((k) => ({ kind: 'public', for: 'car', ...k, id: String(k.id) }));
export const PARK = Object.fromEntries(PARKINGS.map((k) => [k.id, k]));
// cars and everything else on wheels, 'air' for the pads at the airport, 'boat' for the berths in the harbour. Each kind comes out and goes in only at its own places
export const kindOf = (type) => CAR_SPEC[type]?.for || 'car';
export const GOES = { car: 'a car park, or home', air: 'the pads at the airport', boat: 'the harbour' };
// public ones are for everyone; the others belong to an organisation, and the impound lot only gives towed cars back
export const openTo = (k, org = null) => !!k && (k.kind === 'public' || k.kind === org);

const away = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), level = (a, b) => a.y === undefined || b.y === undefined || Math.abs(a.y - b.y) < 1.8; // the same floor
const OPEN = PARKINGS.filter((k) => openTo(k));
export const nearestPark = (q, what = 'car') => (OPEN.some((k) => k.for === what) ? OPEN.filter((k) => k.for === what) : OPEN).reduce((a, b) => (away(b, q) < away(a, q) ? b : a));

/* ---------- bays ---------- */
// every bay by its place on the ground, so that looking one up costs the same however many there are
const CELL = 12, grid = new Map(), cell = (x, z) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
for (const k of PARKINGS) for (const b of k.bays) for (const c of new Set([cell(b.x, b.z), ...(b.stand ? [cell(b.stand.x, b.stand.z)] : [])])) { const at = { k, b }; /* a long berth is also found from where one stands beside it */ if (grid.has(c)) grid.get(c).push(at); else grid.set(c, [at]); }
function* round(q) { const i = Math.floor(q.x / CELL), j = Math.floor(q.z / CELL); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) yield* grid.get(`${i + a},${j + b}`) || []; }
// where q lies in a bay: across and along
export const within = (b, q) => { const s = Math.sin(b.h || 0), c = Math.cos(b.h || 0), x = q.x - b.x, z = q.z - b.z; return [Math.abs(x * c - z * s), Math.abs(x * s + z * c)]; };
// the bay someone on foot stands in or right beside
export function bayNear(q, reach = 3.4) { let best = null, d = reach; for (const o of round(q)) if (level(o.b, q)) { const e = o.k.for === 'car' ? away(o.b, q) : Math.max(0, away(o.b.stand || o.b, q) - (o.b.stand ? 1 : 7)); if (e < d) { d = e; best = o; } } return best; }
// the bay a car stands in: the middle of the car inside the lines, and more or less straight, nose or tail first
export function bayAt(v) { let best = null, d = Infinity; for (const o of round(v)) { if (!level(o.b, v)) continue; const [x, z] = within(o.b, v); if (o.k.for === 'car' ? x > o.b.wid / 2 || z > 2 : x > o.b.wid / 2 || z > o.b.len / 2) continue; if (o.k.for === 'car' && Math.abs(Math.sin((v.h ?? o.b.h) - o.b.h)) > 0.6) continue; if (x < d) { d = x; best = o; } } return best; }
// a car here leaves no room for another one in this bay
export const fills = (b, v) => { if (!level(b, v)) return false; const [x, z] = within(b, v); return b.stand ? x < b.wid / 2 + 0.3 && z < b.len / 2 + 1 : b.wid > 12 ? x < 8 && z < 8 : x < Math.min(2.1, b.wid * 0.78) && z < 5; };
// where something that comes out here stands: a boat lies with its stern at the jetty, everything else in the middle
export const outAt = (b, type) => { if (!b.stand) return b; const off = Math.max(0, b.len / 2 - (CAR_SIZE[type]?.[1] || 5) / 2 - 1), s = Math.sin(b.h), c = Math.cos(b.h), k = (b.stand.x - b.x) * s + (b.stand.z - b.z) * c > 0 ? 1 : -1; return { ...b, x: b.x + s * off * k, z: b.z + c * off * k }; };
// places on the jetties where one steps out of a boat
const STEPS = [...PARKINGS.filter((k) => k.for === 'boat').flatMap((k) => k.bays.map((b) => b.stand).filter(Boolean)), ...(PLACES.stations || []).filter((s) => s.for === 'boat').map((s) => s.air || s.till)];
export function stepOut(v) { const size = CAR_SIZE[v.type] || [2, 5]; let best = null, d = size[1] / 2 + 5; for (const q of STEPS) { const e = away(q, v); if (e < d && level(q, v)) { d = e; best = q; } } return best; }
export const stands = (b, q) => { if (!level(b, q)) return false; const [x, z] = within(b, q); return x < Math.min(4, b.wid / 2) && z < Math.min(4.5, b.len / 2); }; // someone on foot

// the yard beside the flats tower, where the cars of the residents come up
const YARD = PLACES.flats.garage.spots, inYard = (q) => YARD.some((b) => away(b, q) < 4) || away(PLACES.flats.garage.entry, q) < 7;
// the home whose garage opens here: at its gate, or anywhere on its land. lives: the numbers of the homes someone lives in
export const GATE = 9;
export function homeAt(q, lives = []) { for (const idx of lives) if (away(homeGate(idx), q) < GATE || (isFlat(idx) && inYard(q)) || (!isFlat(idx) && city.plotAt(q.x, q.z) === idx)) return idx; return null; }

export const PARKED = { freeDays: 3, off: 15 * 60000, alone: 3 * 60000, sit: 5 * 60000 }; // off: the owner has gone. alone: empty in a bay. sit: with a driver who does nothing
export const CAR_CONF = { carFee: [0, 500], carsOut: [1, 5], trunk: [50, 300], ...FUEL_CONF, ...SETTINGS };
