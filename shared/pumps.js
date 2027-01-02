// Petrol stations and charging posts: where one fills up, how fast it flows and what it costs. The tank itself is in fuel.js.
import { PLACES } from './city.js';
import { energyOf } from './fuel.js';
import { within } from './parking.js';

export const PUMP = {
  flow: 3, // litres a second
  charge: 60, // seconds from empty to full
  can: 5, // litres in a fuel can
  tow: 15, // percent a road engineer leaves in the tank
  reach: 2.8, // how near one stands to the pump
  till: 3.4,
  leave: 45, // metres from the station, still unpaid: now it is theft
  fine: 100,
};
export const costs = (l, price) => (l > 0.005 ? Math.max(1, Math.ceil(l * price - 1e-6)) : 0);

// the posts in car parks stand at the head of their bay
const post = (b) => (b.pump ? b : { ...b, pump: { x: b.x - Math.sin(b.h) * 3.1, z: b.z - Math.cos(b.h) * 3.1, y: b.y, h: b.h } });
export const STATIONS = Object.fromEntries((PLACES.stations || []).map((s) => [String(s.id), { ...s, bays: s.bays.map(post).map((b) => (s.for ? { ...b, for: s.for } : b)) }]));
const CELL = 16, grid = new Map(), cell = (x, z) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`, put = (q, o) => { const c = cell(q.x, q.z); if (grid.has(c)) grid.get(c).push(o); else grid.set(c, [o]); };
for (const s of Object.values(STATIONS)) { s.bays.forEach((b, i) => put(b.pump, { s, b, i })); if (s.till) put(s.till, { s, till: true }); }
function* round(q) { const i = Math.floor(q.x / CELL), j = Math.floor(q.z / CELL); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) yield* grid.get(`${i + a},${j + b}`) || []; }
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), level = (a, b) => a.y === undefined || b.y === undefined || Math.abs(a.y - b.y) < 2;
// the pump somebody on foot stands at
export function pumpNear(q, reach = PUMP.reach) { let best = null, d = reach; for (const o of round(q)) { if (o.till || !level(o.b.pump, q)) continue; const e = far(o.b.pump, q); if (e < d) { d = e; best = o; } } return best; }
export function tillNear(q, reach = PUMP.till) { for (const o of round(q)) if (o.till && level(o.s.till, q) && far(o.s.till, q) < reach) return o.s; return null; }
// does a car stand beside this pump? It may stand either way round
export const besidePump = (b, v) => { if (!level(b, v)) return false; const [x, z] = within(b, v); return b.for === 'boat' ? x < 2.6 && z < 5.5 : b.for === 'air' ? x < 4 && z < 4 : x < 1.9 && z < 3.4; };
export function pumpOf(v) { for (const o of round(v)) if (!o.till && besidePump(o.b, v)) return o; return null; }
export const suits = (s, type) => (s.kind === 'charge' ? 'electric' : 'petrol') === energyOf(type);
