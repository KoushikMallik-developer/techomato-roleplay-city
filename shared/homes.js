// Homes: plots are bought at auction, and until then the hotel has a room for everyone. Rooms are one model that every guest sees in a dimension of their own.
import { PLACES, LAND, FLAT_FLOORS, ringOfPlot, plotInfo, plotGate, roomAt } from './city.js';
import { ITEM } from './catalog.js';
import { problem, box } from './build.js';
export const HOMES_MAX = 4; // homes one citizen may have, owned and rented together. A setting
export const LOT = { late: 60, step: 0.05, least: 50, fee: 0.05, sellMin: 500, sellMax: 5000000, list: 80, warm: 120 }; // late: seconds an auction still runs after any bid
export const LOT_MINS = [[5, '5 minutes'], [15, '15 minutes'], [60, '1 hour'], [360, '6 hours'], [1440, '1 day']];
// what the owner can set, with the lowest and highest value
export const HOME_CONF = { homes: [1, 20], lots: [1, 60], lotMins: [1, 10080], plotPrice: [10, 1000], hotelPrice: [0, 1000], flatPrice: [10, 1000], rentMax: [10, 100000], letNotice: [1, 14], letGrace: [1, 14] };
// the city's first price: dearer near the centre
export const startPrice = (idx, pct = 100) => Math.max(50, Math.round((Math.max(2000, 4000 - (ringOfPlot(idx) - 2) * 300) * pct) / 5000) * 50);
export const nextBid = (a) => (a.bid ? a.bid + Math.max(LOT.least, Math.ceil((a.bid * LOT.step) / 10) * 10) : a.start);
export const PLOTS_MAX = 10000; // the city ends here

/* ---------- dimensions ---------- */
// 0 is the city everybody shares. Every other number is a copy of a room that only the people in it can see.
export const DIM = { room: 1000000, hall: 2000000, flat: 3000000, house: 4000000, garage: 5000000 };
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

/* ---------- flats ---------- */
// A flat is a home like any other, only without ground of its own: the same table, the same furniture, keys and locks. Its number starts where no plot can be.
export const FLAT0 = 100000, WINGS = 26, PER_WING = FLAT_FLOORS * 2, TOWER = 'Surya Heights';
export const isFlat = (idx) => Number.isInteger(idx) && idx >= FLAT0 && idx < FLAT0 + WINGS * PER_WING;
export const flatIdx = (wing, floor, door) => FLAT0 + wing * PER_WING + (floor - 1) * 2 + door;
export function flatOf(idx) { const n = idx - FLAT0, wing = Math.floor(n / PER_WING), floor = Math.floor((n % PER_WING) / 2) + 1, door = n % 2; return { wing, floor, door, letter: String.fromCharCode(65 + wing), no: `${String.fromCharCode(65 + wing)}-${floor}0${door + 1}` }; }
export const flatPrice = (idx, pct = 100) => Math.round(((6000 + flatOf(idx).floor * 150) * pct) / 5000) * 50; // higher up costs more
export const hallDim = (wing, floor) => DIM.hall + wing * 100 + floor;
export const houseDim = (idx) => DIM.house + idx;
export const flatDim = (idx) => DIM.flat + idx - FLAT0;
// the city keeps wings open until enough flats are for sale
export function wingsFor(sold) { for (let w = 1; w < WINGS; w++) { let free = 0; for (let k = 0; k < w * PER_WING; k++) if (!sold.has(FLAT0 + k)) free++; if (free >= 8) return w; } return WINGS; }

// Kitchen and bathroom are built in. Everything else is for whoever lives there. North and east are windows, the front door is in the south
const FLAT = [...shell(-6, 6, -5, 5, 'floor_oak', (s, at) => (s === 'n' ? 'wall_window' : s === 'e' && at < 0 ? 'wall_window' : s === 's' && at === -1 ? 'wall_door' : null)).map((p) => (p.t === 'floor_oak' && p.x > 2 && p.z > 1 ? { ...p, t: 'floor_tile' } : p)),
  W('wall_plaster', 2, -4, 1), W('wall_plaster', 2, -2, 1), W('wall_arch', 2, 0, 1), W('wall_arch', 2, 2, 1), W('wall_plaster', 2, 4, 1), W('wall_plaster', 3, 1), W('wall_plaster', 5, 1),
  W('fridge', -5.5, 4.25, 1), W('counter', -5.5, 3.25, 1), W('counter_sink', -5.5, 2.25, 1), W('stove', -5.5, 1.25, 1), W('cabinet_wall', -5.75, 3.25, 1), W('cabinet_wall', -5.75, 2.25, 1),
  W('shower', 5.25, 1.75), W('toilet', 5.5, 3.25, 3), W('basin', 3.5, 4.5, 2), W('light_pendant_modern', -2, 0), W('light_pendant_modern', 4, -2), W('light_pendant_modern', 4, 3)];
export const FLAT_BASE = FLAT.map((p, i) => ({ ...p, id: -1000 - i })); // what is built in has numbers below zero, so nobody can move or sell it
export const DOORWAY = [-2, 3.5, 0, 5]; // stays free, or nobody gets in
const tower = PLACES.flats?.door ? { x: Math.round(PLACES.flats.door.x), z: Math.round(PLACES.flats.door.z) - 16 } : { x: 118, z: 116 };
SETS.flat = S('flat', 'Flat', tower, [-5.75, -4.75, 5.75, 4.75], FLAT_BASE, { in: { x: -1, z: 3.4, h: Math.PI }, out: { x: -1, z: 4.5 } }); SETS.flat.y = UP + 7; // clear of whatever stands on the roof
// The garage of a citizen: one for all of their homes, with a bay for every car they own. The room grows with the number of cars, and past twenty there are more floors of the same.
export const GAR = { wide: 3.6, page: 20 };
export const garageDim = (citizen) => DIM.garage + citizen;
export const garageSet = (n) => (n <= 4 ? 'garage4' : n <= 10 ? 'garage10' : 'garage20');
export const isGarage = (set) => typeof set === 'string' && set.startsWith('garage');
function garage(cols, two) {
  const hw = Math.ceil(cols * GAR.wide / 2 + 0.5), x0 = -hw, x1 = hw, z0 = -9, z1 = two ? 9 : 3, id = `garage${two ? cols * 2 : cols}`, bays = [], lamps = []; for (const s of two ? [-1, 1] : [-1]) for (let i = 0; i < cols; i++) bays.push({ n: bays.length + 1, x: (i - (cols - 1) / 2) * GAR.wide, z: s * 5.9, h: s < 0 ? 0 : Math.PI });
  for (let x = x0 + 3; x < x1 - 1; x += 5) for (const z of two ? [-3.4, 3.4] : [-3.4, 1.2]) lamps.push({ x, z }); // strips of light in the ceiling, drawn by the page
  const s = S(id, 'Garage', tower, [x0 + 0.25, z0 + 0.25, x1 - 0.25, z1 - 0.25], [...shell(x0, x1, z0, z1, 'floor_concrete', (side, at) => (side === 'e' && at === 0 ? 'wall_door_concrete' : 'wall_concrete')).filter((q) => q.t !== 'floor_concrete' || q.l)], { in: { x: x1 - 1.6, z: 0, h: -Math.PI / 2 }, out: { x: x1 - 0.5, z: 0 }, board: { x: x1 - 0.5, z: 2.2 }, lift: { x: x1 - 0.5, z: -2.2 } }); s.y = UP + 24; s.bays = bays; s.strips = lamps; s.gate = { x: x0, z: 0, w: 5 }; return s;
}
for (const s of [garage(4, false), garage(5, true), garage(10, true)]) SETS[s.id] = s;
// the hallway is a room of the world itself, so it has no pieces
const hallRoom = PLACES.flats?.hall && roomAt(PLACES.flats.hall.lift.x, PLACES.flats.hall.lift.z);
if (hallRoom) { const at = (q) => ({ x: q.x - hallRoom.x, z: q.z - hallRoom.z, h: q.h }), h = PLACES.flats.hall; SETS.hall = { id: 'hall', name: 'Hallway', world: true, x: hallRoom.x, z: hallRoom.z, y: 0, box: [-hallRoom.w / 2, -hallRoom.d / 2, hallRoom.w / 2, hallRoom.d / 2], pieces: [], spots: { in: at(h.lift), lift: at(h.lift), doors: h.doors.map(at) } }; }
// where a home is and what it is called, for plots and flats alike
export const homeInfo = (idx) => (isFlat(idx) ? { idx, x: SETS.flat.x, z: SETS.flat.z, y: SETS.flat.y + LAND, rot: 0, i: null, j: null, flat: true, address: `Flat ${flatOf(idx).no}, ${TOWER}` } : plotInfo(idx));
export const homeGate = (idx) => (isFlat(idx) ? PLACES.flats.door : plotGate(idx));
export const FLAT_CATS = new Set(['living', 'kitchen', 'bed', 'bath', 'light']);
// null when a piece may stand in this home, otherwise the reason. letTo: someone rents it, so walls and floors stay as they are
export function fits(idx, pieces, q, letTo = false) {
  const i = ITEM[q.t]; if (letTo && i.kind !== 'prop') return 'The walls and floors belong to the owner';
  if (!isFlat(idx)) return problem(pieces, q);
  if (i.kind !== 'prop' || !FLAT_CATS.has(i.cat)) return 'That does not go into a flat'; if (q.l) return 'A flat has one floor'; const b = box(q), [x0, z0, x1, z1] = [-5.9, -4.9, 5.9, 4.9];
  if (b[0] < x0 || b[1] < z0 || b[2] > x1 || b[3] > z1) return 'That goes through the wall'; if (!i.flat && !i.hang && !i.wall && !i.small && b[0] < DOORWAY[2] && b[2] > DOORWAY[0] && b[1] < DOORWAY[3] && b[3] > DOORWAY[1]) return 'The front door has to stay free';
  if (pieces.reduce((n, p) => n + (p.id > -1000), 0) >= FLAT_MAX) return `A flat holds ${FLAT_MAX} things at most`; return problem(pieces[0]?.id <= -1000 ? pieces : [...FLAT_BASE, ...pieces], q);
}
export const FLAT_MAX = 250;

/* ---------- renting out ---------- */
// Only an owner can let a home. The rent is paid ahead for 1, 3 or 7 days at a time
export const LET = { days: [1, 3, 7], min: 10, asks: 20, note: 160, least: 10, page: 8 }; // least: pieces a house needs before anyone can live there
export const dayMs = 86400000;
// the first end of a paid stretch that is far enough away
export function noticeEnd(l, by, now, days) { let e = l.paidTo; if (by === 'tenant') return Math.max(e, now); while (e < now + days * dayMs) e += l.days * dayMs; return e; }
