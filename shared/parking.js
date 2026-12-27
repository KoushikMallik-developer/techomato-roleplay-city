// Car parks. A car is in exactly one place: out in the city, in a car park, at its owner's home, on its way, or towed. It comes out only where it stands.
import * as city from './city.js';
import { homeGate, homeInfo, isFlat } from './homes.js';
const { PLACES, STOPS = [] } = city;

// the new city brings its own car parks. Until then they are the kerbs in front of places everybody knows
const KERBS = [['gov', 'City Hall', 'door', true], ['medical', 'City Hospital', 'door', true], ['police', 'Police Headquarters', 'door'], ['hotel', 'Neelkamal Hotel', 'door', true], ['store', 'Market', 'door', true], ['dealer', 'Motor House', 'door'], ['transport', 'Bus station', 'door'], ['school', 'City School', 'door'], ['utility', 'Water & Power', 'door'], ['sports', 'Sports Ground', 'duty'], ['fbi', 'Business District', 'door']];
function kerbs() {
  const { nodePos, nearNode, ROAD_HALF, P } = city, taken = [...STOPS.map((s) => s.wait || s), ...Object.values(PLACES).flatMap((p) => [...(p.garage || []), ...(p.rank || [])])];
  return KERBS.map(([id, name, at, busy]) => {
    const q = PLACES[id][at] || PLACES[id].duty, nx = nodePos(nearNode(q.x)), nz = nodePos(nearNode(q.z)), byX = Math.abs(q.x - nx) < Math.abs(q.z - nz), side = byX ? Math.sign(q.x - nx) || 1 : Math.sign(q.z - nz) || 1, mid = Math.round((byX ? q.z : q.x) / P) * P, spots = [];
    for (const o of [0, 7, -7, 14, -14, 21, -21, 28, -28]) { const s = byX ? { x: nx + side * (ROAD_HALF - 1.2), z: mid + o, h: side > 0 ? 0 : Math.PI } : { x: mid + o, z: nz + side * (ROAD_HALF - 1.2), h: side > 0 ? -Math.PI / 2 : Math.PI / 2 }; if (!taken.some((t) => Math.hypot(t.x - s.x, t.z - s.z) < 7)) spots.push(s); }
    taken.push(...spots); const k = side * (ROAD_HALF + 1.1); return { id, name, ...(byX ? { x: nx + k, z: mid } : { x: mid, z: nz + k }), spots, size: spots.length, kind: 'street', busy: !!busy, sign: true };
  }).filter((p) => p.spots.length > 2);
}
export const PARKINGS = PLACES.parkings?.length ? PLACES.parkings.map((p) => ({ busy: false, ...p, id: String(p.id) })) : kerbs();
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
