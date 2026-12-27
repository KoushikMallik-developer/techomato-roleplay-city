// Parking. Everyone has one garage. It opens at every free bay of every car park and at home: there a car comes out, and there it goes back in.
// So a car is in exactly one place: in its owner's garage, out in the city, or towed.
import * as city from './city.js';
import { homeGate, isFlat } from './homes.js';
import { CARS } from './catalog.js';
const { PLACES, STOPS = [] } = city;

// the new city brings its own car parks. Until then they are the kerbs in front of places everybody knows
const KERBS = [['gov', 'City Hall', 'door'], ['medical', 'City Hospital', 'door'], ['police', 'Police Headquarters', 'door'], ['hotel', 'Neelkamal Hotel', 'door'], ['store', 'Market', 'door'], ['dealer', 'Motor House', 'door'], ['transport', 'Bus station', 'door'], ['school', 'City School', 'door'], ['utility', 'Water & Power', 'door'], ['sports', 'Sports Ground', 'duty'], ['fbi', 'Business District', 'door']];
function kerbs() {
  const { nodePos, nearNode, ROAD_HALF, P } = city, taken = [...STOPS.map((s) => s.wait || s), ...Object.values(PLACES).flatMap((p) => [...(p.garage || []), ...(p.rank || [])])];
  return KERBS.map(([id, name, at]) => {
    const q = PLACES[id][at] || PLACES[id].duty, nx = nodePos(nearNode(q.x)), nz = nodePos(nearNode(q.z)), byX = Math.abs(q.x - nx) < Math.abs(q.z - nz), side = byX ? Math.sign(q.x - nx) || 1 : Math.sign(q.z - nz) || 1, mid = Math.round((byX ? q.z : q.x) / P) * P, spots = [];
    for (const o of [0, 7, -7, 14, -14, 21, -21, 28, -28]) { const s = byX ? { x: nx + side * (ROAD_HALF - 1.2), z: mid + o, h: side > 0 ? 0 : Math.PI } : { x: mid + o, z: nz + side * (ROAD_HALF - 1.2), h: side > 0 ? -Math.PI / 2 : Math.PI / 2 }; if (!taken.some((t) => Math.hypot(t.x - s.x, t.z - s.z) < 7)) spots.push(s); }
    taken.push(...spots); const bays = spots.map((s, i) => ({ n: i + 1, ...s, len: 6.4, wid: 2.7 })), k = side * (ROAD_HALF + 1.1); return { id, name, ...(byX ? { x: nx + k, z: mid } : { x: mid, z: nz + k }), bays, size: bays.length, kind: 'public', sign: true };
  }).filter((p) => p.bays.length > 2);
}
export const PARKINGS = (PLACES.parkings?.length ? PLACES.parkings : kerbs()).map((k) => ({ kind: 'public', for: 'car', ...k, id: String(k.id) }));
export const PARK = Object.fromEntries(PARKINGS.map((k) => [k.id, k]));
// cars and everything else on wheels, 'air' for the pads at the airport, 'boat' for the berths in the harbour. Each kind comes out and goes in only at its own places
export const kindOf = (type) => CARS[type]?.for || 'car';
export const GOES = { car: 'a car park, or home', air: 'the pads at the airport', boat: 'the harbour' };
// public ones are for everyone; the others belong to an organisation, and the impound lot only gives towed cars back
export const openTo = (k, org = null) => !!k && (k.kind === 'public' || k.kind === org);

const away = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), level = (a, b) => a.y === undefined || b.y === undefined || Math.abs(a.y - b.y) < 1.8; // the same floor
const OPEN = PARKINGS.filter((k) => openTo(k));
export const nearestPark = (q, what = 'car') => (OPEN.some((k) => k.for === what) ? OPEN.filter((k) => k.for === what) : OPEN).reduce((a, b) => (away(b, q) < away(a, q) ? b : a));

/* ---------- bays ---------- */
// every bay by its place on the ground, so that looking one up costs the same however many there are
const CELL = 12, grid = new Map(), cell = (x, z) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
for (const k of PARKINGS) for (const b of k.bays) { const c = cell(b.x, b.z), at = { k, b }; if (grid.has(c)) grid.get(c).push(at); else grid.set(c, [at]); }
function* round(q) { const i = Math.floor(q.x / CELL), j = Math.floor(q.z / CELL); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) yield* grid.get(`${i + a},${j + b}`) || []; }
// where q lies in a bay: across and along
export const within = (b, q) => { const s = Math.sin(b.h || 0), c = Math.cos(b.h || 0), x = q.x - b.x, z = q.z - b.z; return [Math.abs(x * c - z * s), Math.abs(x * s + z * c)]; };
// the bay someone on foot stands in or right beside
export function bayNear(q, reach = 3.4) { let best = null, d = reach; for (const o of round(q)) if (level(o.b, q)) { const e = away(o.b, q); if (e < d) { d = e; best = o; } } return best; }
// the bay a car stands in: the middle of the car inside the lines, and more or less straight, nose or tail first
export function bayAt(v) { let best = null, d = Infinity; for (const o of round(v)) { if (!level(o.b, v)) continue; const [x, z] = within(o.b, v); if (x > o.b.wid / 2 || z > 2 || Math.abs(Math.sin((v.h ?? o.b.h) - o.b.h)) > 0.6) continue; if (x < d) { d = x; best = o; } } return best; }
// a car here leaves no room for another one in this bay
export const fills = (b, v) => { if (!level(b, v)) return false; const [x, z] = within(b, v); return x < Math.min(2.1, b.wid * 0.78) && z < 5; };
export const stands = (b, q) => { if (!level(b, q)) return false; const [x, z] = within(b, q); return x < b.wid / 2 && z < b.len / 2; }; // someone on foot

// the home whose garage opens here: at its gate, or anywhere on its land. lives: the numbers of the homes someone lives in
export const GATE = 9;
export function homeAt(q, lives = []) { for (const idx of lives) if (away(homeGate(idx), q) < GATE || (!isFlat(idx) && city.plotAt(q.x, q.z) === idx)) return idx; return null; }

export const PARKED = { freeDays: 3, off: 15 * 60000, alone: 3 * 60000, sit: 5 * 60000 }; // off: the owner has gone. alone: empty in a bay. sit: with a driver who does nothing
export const CAR_CONF = { carFee: [0, 500], carsOut: [1, 5], trunk: [50, 300] };
