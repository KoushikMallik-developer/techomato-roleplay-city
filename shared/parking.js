// Car parks. A car is in exactly one place: out in the city, in a car park, at its owner's home, on its way, or towed. It comes out only where it stands.
import * as city from './city.js';
import { homeGate, homeInfo, isFlat } from './homes.js';
const { PLACES } = city;

export const PARKINGS = PLACES.parkings;
export const PARK = Object.fromEntries(PARKINGS.map((p) => [p.id, p]));

const away = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const nearestPark = (q) => PARKINGS.reduce((a, b) => (away(b, q) < away(a, q) ? b : a));
export const homeOf = (place) => { const n = typeof place === 'string' && /^home:(\d{1,9})$/.exec(place); return n ? Number(n[1]) : null; };
export const homePark = (idx) => { const g = homeGate(idx); return { id: `home:${idx}`, name: `At home, ${homeInfo(idx).address}`, x: g.x, z: g.z, home: idx, spots: [], busy: false }; };
// the car park someone stands at: their own homes first, then the public ones. lives: the numbers of the homes they live in
export const NEAR = 16;
export function parkAt(q, lives = []) {
  for (const idx of lives) { const h = homePark(idx); if (away(h, q) < NEAR || (!isFlat(idx) && city.plotAt(q.x, q.z) === idx)) return h; }
  let best = null, d = NEAR; for (const p of PARKINGS) { const k = Math.min(away(p, q), ...p.spots.map((s) => away(s, q) + NEAR - 6)); if (k < d) { d = k; best = p; } } return best;
}
// where a car stands that is not out: its place if that is still good, otherwise the car park nearest to where it was
export function placeOf(car, lives) {
  const h = homeOf(car.place); if (h !== null) return lives.has(h) ? car.place : nearestPark(homeGate(h)).id; if (car.place && Object.hasOwn(PARK, car.place)) return car.place;
  if (Number.isFinite(car.x) && Number.isFinite(car.z) && car.x !== null) return nearestPark(car).id; const [first] = lives; return nearestPark(first === undefined ? PLACES.hotel.door : homeGate(first)).id;
}
export const parkInfo = (id) => { const h = homeOf(id); return h !== null ? homePark(h) : PARK[id] || null; };
export const PARKED = { fee: 4, cap: 100, freeDays: 3, move: 40, tow: 120, off: 15 * 60000, idle: 30 * 60000 };
export const CAR_CONF = { parkFee: [0, 100], parkMove: [0, 1000] };
export const moveCost = (base, a, b) => (base ? base + Math.round(away(a, b) / 40) : 0);
export const moveTime = (a, b) => Math.round(Math.min(240, 60 + away(a, b) / 6)) * 1000;
export const parkCost = (rate, parkedAt, now, park) => (!park?.busy || !rate || !parkedAt ? 0 : Math.min(PARKED.cap, Math.floor((now - parkedAt) / 3600000) * rate));
