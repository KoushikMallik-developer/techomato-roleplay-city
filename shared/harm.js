import { isTwo } from './catalog.js';
// What a crash does to a vehicle. One table of numbers, one list of parts, used by the server (which decides) and by the browser (which shows it).
// The health of a vehicle is v.cond, 0 to 100. Its parts are kept in one whole number, two bits or one for each.
export const CRASH = {
  scale: 0.045, // percent for every (m/s)^2 of speed lost: 30 km/h costs about 3, 60 about 12, 100 about 35
  least: 1.6, // m/s: below that nothing happens at all
  most: 40, // no single crash takes more
  crew: 0.1, // health of the people inside for every (m/s)^2 lost
  crewLeast: 6, // m/s they feel nothing below
  crewMost: 60, // the worst for somebody without belt or helmet, so that nobody dies in one crash
  belt: 0.45, // what is left of it with a belt or a helmet
  weak: 40, // percent of health below which the engine loses strength
  dead: 3, // percent below which it stops
};
// what was hit: how much of the blow goes into the vehicle
export const HARD = { wall: 1, car: 0.85, pole: 0.75, tree: 0.85, soft: 0.25, loose: 0.12 };
const L = (id, name, ...states) => ({ id, name, states: ['Fine', ...states], bits: states.length > 1 ? 2 : 1 }), pane = (id, name) => L(id, name, 'Broken'), lamp = pane, door = (id, name) => L(id, name, 'Jammed', 'Torn off'), tyre = (id, name) => L(id, name, 'Flat');
export const PARTS = [L('screen', 'Windscreen', 'Cracked', 'Broken'), pane('back', 'Rear window'), pane('paneFL', 'Window front left'), pane('paneFR', 'Window front right'), pane('paneRL', 'Window rear left'), pane('paneRR', 'Window rear right'), lamp('headL', 'Headlamp left'), lamp('headR', 'Headlamp right'), lamp('tailL', 'Tail lamp left'), lamp('tailR', 'Tail lamp right'), L('bumperF', 'Front bumper', 'Loose', 'Lost'), L('bumperR', 'Rear bumper', 'Loose', 'Lost'), L('mirrorL', 'Mirror left', 'Lost'), L('mirrorR', 'Mirror right', 'Lost'), door('doorFL', 'Door front left'), door('doorFR', 'Door front right'), door('doorRL', 'Door rear left'), door('doorRR', 'Door rear right'), tyre('tyreFL', 'Tyre front left'), tyre('tyreFR', 'Tyre front right'), tyre('tyreRL', 'Tyre rear left'), tyre('tyreRR', 'Tyre rear right')];
let at = 0; const AT = {}; for (const p of PARTS) { AT[p.id] = [at, (1 << p.bits) - 1, p.states.length - 1]; at += p.bits; }
export const partOf = (harm, id) => (AT[id] ? ((harm || 0) >>> AT[id][0]) & AT[id][1] : 0);
export const withPart = (harm, id, state) => { const [b, m, top] = AT[id]; return (((harm || 0) & ~(m << b)) | (Math.min(state, top) << b)) >>> 0; };
// for the mechanic: every part that is not whole
// two wheels have fewer parts, and some of them are something else there
const TWO_PARTS = { headL: ['Headlamp', 'Broken'], tailL: ['Tail lamp', 'Broken'], bumperF: ['Handlebar', 'Bent'], tyreFL: ['Front wheel', 'Bent'], tyreRL: ['Rear wheel', 'Bent'], mirrorL: ['Mirror left', 'Lost'], mirrorR: ['Mirror right', 'Lost'] };
export const broken = (harm, type) => PARTS.filter((p) => partOf(harm, p.id)).map((p) => { const state = partOf(harm, p.id), q = isTwo(type) && TWO_PARTS[p.id]; return { id: p.id, name: q ? q[0] : p.name, state, text: q ? q[1] : p.states[state] }; });
// what a blow breaks on two wheels. A cycle or a motorcycle that was hit also falls on its side
export function breakTwo(harm, f, place, rnd = Math.random) {
  let h = harm || 0; const up = (id) => { h = withPart(h, id, 1); }, front = place === 0 || place === 1 || place === 7; if (place === 8) { if (f > 10) up(rnd() < 0.6 ? 'tyreFL' : 'tyreRL'); return h; }
  if (front) { if (f > 5.5) up('headL'); if (f > 8) up('bumperF'); if (f > 12.5) up('tyreFL'); } else if (place >= 3 && place <= 5) { if (f > 6) up('tailL'); if (f > 13) up('tyreRL'); } if (f > 4.5) up(place > 4 ? 'mirrorR' : 'mirrorL'); if (f > 10) { up('mirrorL'); up('mirrorR'); } return h;
}
// does a blow of f m/s throw the people off
export const FALLS = { front: 6.2, side: 4.6, land: 8.5, ms: 2600, up: 1000 };
export const throws = (type, f, place) => isTwo(type) && f >= (place === 8 ? FALLS.land : place === 0 || place === 1 || place === 7 ? FALLS.front : FALLS.side);
// the doors and lids that open, as bits of v.open. The two bits above them say how full the boot is, 0 to 3
export const OPENS = ['doorFL', 'doorFR', 'doorRL', 'doorRR', 'bonnet', 'boot'];
export const isOpen = (open, i) => ((open || 0) >> i) & 1, loadOf = (open) => ((open || 0) >> 6) & 3;
// what a blow of f m/s takes off a vehicle that is `tough` (1 = a car)
export const lossOf = (f, tough = 1, hard = 1, T = CRASH) => (f < T.least ? 0 : Math.min(T.most, T.scale * f * f * hard * tough));
export const crewLoss = (f, belt = false, T = CRASH) => (f < T.crewLeast ? 0 : Math.min(T.crewMost, T.crew * (f * f - T.crewLeast * T.crewLeast)) * (belt ? T.belt : 1));
// how bent a place is after a blow of f m/s: 1 a dent, 2 folded, 3 crushed. The eight places are two bits each in one number, 0 in front, then round over the left.
// What one sees goes with the health that is gone: all places together never show more than that, so a few crashes don't leave a car crushed all round
export const bentBy = (f) => (f > 21 ? 3 : f > 11 ? 2 : f > 3.6 ? 1 : 0);
export function dentParts(dents, f, place, cond = 0) {
  let d = dents || 0; const l = bentBy(f); if (!l || place === 8) return d; const of = (i) => (d >> (i * 2)) & 3, put = (i, n) => { d = (d & ~(3 << (i * 2))) | (n << (i * 2)); }; let room = Math.ceil(((100 - cond) / 100) * 22) + 1; for (let i = 0; i < 8; i++) room -= of(i);
  const give = (i, n) => { const was = of(i), k = Math.min(3, n, was + Math.max(0, room)); if (k > was) { room -= k - was; put(i, k); } }, was = of(place);
  give(place, Math.max(l, was + (f > 7 && (was < 2 || f > 14) ? 1 : 0))); if (l === 3) { give((place + 1) % 8, 1); give((place + 7) % 8, 1); } return d;
}
// how strong the engine still is, 0 to 1. Nothing changes down to T.weak percent
export const strength = (cond, T = CRASH) => (cond === undefined || cond === null || cond >= T.weak ? 1 : cond <= T.dead ? 0 : 0.45 + 0.55 * ((cond - T.dead) / (T.weak - T.dead)));
// where it was hit: 0 front, then every 45 degrees over the left side round to 7, or 8 from below. dents: how bent that place was before, 0 to 3
export function breakParts(harm, f, place, dents = 0, rnd = Math.random) {
  if (place === 8) return [['bumperF', 10], ['bumperR', 13], [rnd() < 0.5 ? 'tyreFL' : 'tyreFR', 17]].reduce((h, [id, n]) => (f > n && !partOf(h, id) ? withPart(h, id, 1) : h), harm || 0); // came down hard on its wheels
  let h = harm || 0; const up = (id, n = 1) => { h = withPart(h, id, Math.max(partOf(h, id), n)); }, one = (a, b) => (rnd() < 0.5 ? a : b), front = place === 0 || place === 1 || place === 7, rear = place >= 3 && place <= 5, left = place >= 1 && place <= 3, right = place >= 5;
  if (front || rear) { const [bump, l, r] = front ? ['bumperF', 'headL', 'headR'] : ['bumperR', 'tailL', 'tailR'], was = partOf(h, bump); if (f > 5.5) up(left ? l : right ? r : one(l, r)); if (f > 15) { up(l); up(r); } if ((f > 9 && dents > 1) || f > 14) up(bump); if ((was && f > 8) || f > 23) up(bump, 2); if (f > 13) up(front ? 'screen' : 'back'); if (front && ((partOf(harm, 'screen') && f > 13) || f > 24)) up('screen', 2); }
  if (left || right) { const s = left ? 'L' : 'R', mid = place === 2 || place === 6; if ((place === 1 || place === 7 || mid) && f > 4) up(`mirror${s}`); if (mid && f > 7) up(`pane${one('F', 'R')}${s}`); if (mid && f > 12) { up(`paneF${s}`); up(`paneR${s}`); } if (mid && (f > 13 || (f > 8 && dents > 1))) up(`door${one('F', 'R')}${s}`); if (!mid && f > 22 && rnd() < 0.35) up(`tyre${front ? 'F' : 'R'}${s}`); }
  return h;
}
// the same for the pictures: which parts are gone, hang, are cracked or dark, by the numbers in client/src/vehicles/openings.js
export function lookOf(harm) {
  const p = (id) => partOf(harm, id); if (!harm) return { any: false }; const door = [p('doorFL'), p('doorFR'), p('doorRL'), p('doorRR')], pane = [p('paneFL'), p('paneFR'), p('paneRL'), p('paneRR')], bump = [p('bumperF'), p('bumperR')];
  return { any: true, gone: [0, ...door.map((d) => (d > 1 ? 1 : 0)), 0, 0, ...bump.map((b) => (b > 1 ? 1 : 0)), p('mirrorL') || (door[0] > 1 ? 1 : 0), p('mirrorR') || (door[1] > 1 ? 1 : 0)], hang: [0, 0, 0, 0, 0, 0, 0, bump[0] === 1 ? 1 : 0, bump[1] === 1 ? -1 : 0], glass: [0, ...pane.map((g) => g * 2), 0, p('back') * 2, 0, 0, 0, 0, p('screen'), p('back') * 2], lamps: [p('headL'), p('headR'), p('tailL'), p('tailR')], flat: [p('tyreFL'), p('tyreFR'), p('tyreRL'), p('tyreRR')] };
}
/* ---------- doors, bonnet and boot ---------- */
const TWO = new Set(['coupe', 'rosvanta', 'astrelle', 'offroad', 'army_jeep']), SHUT = new Set(['muscle', 'hyper']); // one door on each side; nothing that opens
// the vehicles of the services open in their own way. doors: which of the six there are. z: how far in front of the middle each door is. at: where one stands for a lid, and where it is. names: what people call them
const side = (...z) => z.flatMap((n) => [[1, n], [-1, n]]);
const WINGS = { doors: [0, 1, 4, 5], z: [0.2, 0.2], names: { 4: 'front boot', 5: 'engine cover' }, still: [0, 1], seats: [1, 0], boot: 4 }; // engine in the middle, doors that open upwards
const BARE = { doors: [], z: [], still: [0, 1, 2, 3] }; // boats and helicopters: one steps in over the side
const FORMS = {
  auto: { doors: [], z: [], still: [0, 1, 2, 3] },
  corvanto: WINGS, sylphor: WINGS, aurenza: WINGS,
  firetruck: { doors: [0, 1, 2, 3, 4, 5], z: [3.24, 3.24, 2.12, 2.12], lids: { 4: side(0.6, -0.85, -2.3, -3.5) }, names: { 4: 'lockers', 5: 'rear locker' }, still: [4, 5] },
  ambulance: { doors: [0, 1, 2, 5], z: [1.5, 1.5, 0.45], names: { 2: 'side door', 5: 'rear doors' }, seats: [1, 0, 2] },
  service: { doors: [0, 1, 4, 5], z: [1.5, 1.5], lids: { 4: side(0.25) }, names: { 4: 'tool lockers', 5: 'tail flap' }, still: [4] },
  bus: { doors: [0, 2], z: [4.35, 0, -0.25], names: { 0: 'front door', 2: 'middle door' }, still: [0, 2], seats: [0, 2] },
  army_truck: { doors: [0, 1, 5], z: [2.62, 2.62], names: { 5: 'tail flap' }, seats: [1, 0, 5] },
  army_carrier: { doors: [0, 1, 5], z: [1.42, 1.42], names: { 0: 'left hatch', 1: 'right hatch', 5: 'ramp' }, still: [0, 1], seats: [1, 0, 5] },
  van: { doors: [0, 1, 2, 4, 5], z: [0.76, 0.76, -0.28], names: { 2: 'sliding door', 5: 'rear doors' }, still: [2], seats: [1, 0] },
  super: WINGS,
  rowboat: BARE, jetski: BARE, boat: BARE, boat_police: BARE, fishing: BARE, yacht: BARE, helicopter: BARE, heli_police: BARE, heli_doctor: BARE, heli_army: BARE,
};
FORMS.utility = FORMS.service; FORMS.courier = FORMS.van; FORMS.police_van = { ...FORMS.van, seats: [1, 0, 2, 2, 2, 2, 2, 2] };
const NAMES = ['door', 'door', 'door', 'door', 'bonnet', 'boot'];
export const canOpen = (type) => !SHUT.has(type) && !isTwo(type);
export const doorsOf = (type) => FORMS[type]?.doors || (!canOpen(type) ? [] : TWO.has(type) ? [0, 1, 4, 5] : [0, 1, 2, 3, 4, 5]);
export const nameOf = (type, i) => FORMS[type]?.names?.[i] || NAMES[i];
// does it swing out into the street? Folding doors and shutters do not
export const swings = (type, i) => i < 4 && !FORMS[type]?.still?.includes(i);
// where the things are kept: at the back, or under the front lid when the engine is in the middle
export const bootOf = (type) => FORMS[type]?.boot ?? 5;
// the door beside a seat. Seat 0 is the driver's, on the right-hand side
export const doorOf = (type, seat) => { const o = FORMS[type]?.seats; if (o) return o[Math.min(seat, o.length - 1)]; const right = seat === 0 || seat === 3 || seat === 5; return seat < 2 || TWO.has(type) ? (right ? 1 : 0) : right ? 3 : 2; };
// where the middle of a part is, seen from the middle of the car: [to the left, forwards], and where somebody stands to open it. size: [width, length]
export const partAt = (i, [w, l], type) => (i === 4 ? [0, l / 2 - 0.15] : i === 5 ? [0, -l / 2 + 0.15] : [(i % 2 ? -1 : 1) * (w / 2 - 0.05), FORMS[type]?.z[i] ?? l * (i < 2 ? 0.085 : -0.126)]);
export const standAt = (i, [w, l], type) => { const f = FORMS[type]; if (f?.lids?.[i]) return [f.lids[i][0][0] * (w / 2 + 0.55), f.lids[i][0][1]]; return i === 4 ? [0, l / 2 + 0.6] : i === 5 ? [0, -l / 2 - 0.6] : [(i % 2 ? -1 : 1) * (w / 2 + 0.55), f ? f.z[i] : l * (i < 2 ? 0.02 : -0.2)]; };
// all places from which one reaches it: the lockers of a fire engine are on both sides
export const placesOf = (i, size, type) => { const l = FORMS[type]?.lids?.[i]; return l ? l.map(([s, z]) => [s * (size[0] / 2 + 0.55), z]) : [standAt(i, size, type)]; };
// what is broken, without the parts that this vehicle does not have
export const fitTo = (type, harm) => { if (isTwo(type)) return type === 'cycle' ? ['mirrorL', 'mirrorR'].reduce((h, id) => withPart(h, id, 0), harm || 0) : harm || 0; const have = doorsOf(type); return [0, 1, 2, 3].reduce((h, i) => (have.includes(i) || !partOf(h, OPENS[i]) ? h : withPart(h, OPENS[i], 0)), harm || 0); };
export const inWorld = (v, [a, b]) => { const c = Math.cos(v.h), s = Math.sin(v.h); return { x: v.x + c * a + s * b, z: v.z - s * a + c * b }; };
export const SETTINGS = { crashLoss: [10, 300], crashMost: [5, 100], crashCrew: [0, 300], carWeak: [5, 80] };
export const crashOf = (conf) => ({ ...CRASH, scale: (CRASH.scale * conf.crashLoss) / 100, most: conf.crashMost, crew: (CRASH.crew * conf.crashCrew) / 100, weak: conf.carWeak });
