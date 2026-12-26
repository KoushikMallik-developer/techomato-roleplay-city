// Homes: plots are bought at auction, and until then the hotel has a room for everyone. Rooms are one model that every guest sees in a dimension of their own.
import { PLACES, LAND, ringOfPlot } from './city.js';
export const HOMES_MAX = 4; // homes one citizen may have, owned and rented together. A setting
export const LOT = { late: 60, step: 0.05, least: 50, fee: 0.05, sellMin: 500, sellMax: 5000000, list: 80, warm: 120 }; // late: seconds an auction still runs after any bid
export const LOT_MINS = [[5, '5 minutes'], [15, '15 minutes'], [60, '1 hour'], [360, '6 hours'], [1440, '1 day']];
// what the owner can set, with the lowest and highest value
export const HOME_CONF = { homes: [1, 20], lots: [1, 60], lotMins: [1, 10080], plotPrice: [10, 1000], hotelPrice: [0, 1000] };
// the city's first price: dearer near the centre
export const startPrice = (idx, pct = 100) => Math.max(50, Math.round((Math.max(2000, 4000 - (ringOfPlot(idx) - 2) * 300) * pct) / 5000) * 50);
export const nextBid = (a) => (a.bid ? a.bid + Math.max(LOT.least, Math.ceil((a.bid * LOT.step) / 10) * 10) : a.start);
export const PLOTS_MAX = 10000; // the city ends here

/* ---------- dimensions ---------- */
// 0 is the city everybody shares. Every other number is a copy of a room that only the people in it can see.
export const DIM = { room: 1000000, hall: 2000000, flat: 3000000 };
export const roomDim = (citizen) => DIM.room + citizen;
// the hotel: the world's building when it is there, and a door in front of the tower beside City Bank until then
export const HOTEL = PLACES.hotel?.door ? { door: PLACES.hotel.door, desk: PLACES.hotel.desk || PLACES.hotel.door } : { door: { x: 74, z: 131.6, h: 0 }, desk: { x: 74, z: 131.6 } };
const UP = 48; // rooms stand this high above their building, so the windows look out over the city
const row = (from, to, f) => { const o = []; for (let v = from; v <= to; v += 2) o.push(f(v)); return o; };
const W = (t, x, z, r = 0, c = 0) => ({ t, x, z, l: 0, r, c, w: 0, d: 0 });
// one floor of w x d cells with a ceiling, walls around it. pick(side, at) can put something else than a plain wall there
export function shell(x0, x1, z0, z1, floor, pick, paint = 0) {
  const out = []; for (let x = x0 + 1; x < x1; x += 2) for (let z = z0 + 1; z < z1; z += 2) out.push(W(floor, x, z), { ...W('floor_concrete', x, z), l: 1 });
  out.push(...row(x0 + 1, x1 - 1, (x) => W(pick('n', x) || 'wall_plaster', x, z0, 0, paint)), ...row(x0 + 1, x1 - 1, (x) => W(pick('s', x) || 'wall_plaster', x, z1, 0, paint)), ...row(z0 + 1, z1 - 1, (z) => W(pick('w', z) || 'wall_plaster', x0, z, 1, paint)), ...row(z0 + 1, z1 - 1, (z) => W(pick('e', z) || 'wall_plaster', x1, z, 1, paint))); return out;
}
const ROOM = [...shell(-4, 4, -3, 3, 'floor_carpet', (s, at) => (s === 'n' && at < 2 ? 'wall_window' : s === 's' && at === -1 ? 'wall_door' : null), 1),
  // the bathroom in the corner
  W('wall_plaster', 2, -2, 1, 1), W('wall_arch', 2, 0, 1, 1), W('wall_plaster', 3, 1, 0, 1), W('floor_tile', 3, -2), W('floor_tile', 3, 0),
  W('bed_double', -2.75, 0.25, 1, 8), W('nightstand', -3.5, -1.25, 1, 9), W('nightstand', -3.5, 1.75, 1, 9), W('lamp_table', -3.5, -1.25), W('lamp_table', -3.5, 1.75), W('rug_large', -1, 0.25, 1, 7), W('art_frame_landscape', -3.75, 0.25, 1),
  W('wardrobe', 3, 2.5, 2, 9), W('desk', 1, -2.5, 0, 9), W('chair_desk', 1, -1.75, 2, 10), W('chair_lounge_midcentury', -0.75, -2, 0), W('plant_floor_tall', -3.5, -2.5), W('curtains', -3, -2.75, 0, 7), W('curtains', -1, -2.75, 0, 7), W('curtains', 1, -2.75, 0, 7), W('light_pendant_modern', 0, 0.5), W('mirror_tall', 1.5, 2.75, 2), W('clock_wall', 0.5, 2.75, 2),
  W('shower', 3.25, -2.25, 0), W('toilet', 3.5, -0.75, 3), W('basin', 3, 0.5, 2)];
const S = (id, name, at, box, pieces, spots) => ({ id, name, x: at.x, z: at.z, y: UP, box, pieces, spots });
const over = PLACES.hotel?.door ? { x: Math.round(PLACES.hotel.door.x), z: Math.round(PLACES.hotel.door.z) - 14 } : { x: 74, z: 116 };
// box: how far people can walk, and spots, both from the middle of the room
export const SETS = { room: S('room', 'Your room', over, [-3.75, -2.75, 3.75, 2.75], ROOM, { in: { x: -0.6, z: 1.2, h: Math.PI }, bed: { x: -1.2, z: 0.3 }, out: { x: -1, z: 2.4 } }) };
export const floorOf = (s) => s.y + LAND + 0.15;
