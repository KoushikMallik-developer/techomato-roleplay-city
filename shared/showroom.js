// Marine Drive Motors, the showroom for the finest cars: its ground plan and its hall. Metres from the middle of its ground, the street on +z. Looks are drawn by client/src/engine/showroom.js.
import { one, palms, lamps } from './roomkit.js';
export const HALL = { x: -8, z: -7.5, w: 44, d: 24 };
// where a car stands on a turning plate, seen from the middle of the hall: x, z, heading
export const PLATES = [[-16.4, 5.4, 0.55], [-7.9, 5.4, 0.4], [7.9, 5.4, -0.4], [16.4, 5.4, -0.55], [-13.2, -3.4, 0.9], [13.2, -3.4, -0.9]];
export const PICKUP = { x: 21, z: -9 }; // a car that was bought, or taken for a try, stands here

export function showroomPlan({ B, T, Pv, Pr, Lawn, Bed, S }) {
  const g = '#b58a4a'; Pv(0, 0, 66, 46, 'pave_slab'); Pv(-8, 13.6, 8, 18.8, 'pave_bond'); Pv(24.6, 3, 15, 40, 'road'); Pv(21, -9, 8.4, 11, 'pave_bond');
  B('luxshow', HALL.x, HALL.z, HALL.w, HALL.d, 1, { room: 'luxhall', sign: 'MARINE DRIVE MOTORS', mat: 'wall_stone', fh: 7, accent: g });
  for (const x of [-25, -12.6, -3.4, 9]) { Pr('slimpost', x, 9.2); S(x - 0.25, 8.95, x + 0.25, 9.45, 6); }
  // water to both sides of the way in, with a low rim
  for (const [x, w] of [[-20.4, 15], [4.4, 15]]) { Pr('mirrorpool', x, 13, 0, { w, d: 4.6 }); S(x - w / 2, 10.7, x + w / 2, 15.3, 0.42, { low: true }); }
  for (const [x, v, c, r] of [[-20.4, 'astrelle', 0, 0], [4.4, 'harvenn', 1, 0]]) { Pr('plinth', x, 19, 0); S(x - 3, 17.2, x + 3, 20.8, 0.34, { low: true }); Pr('plinthcar', x, 19, r, { v, c }); S(x - 2.5, 17.9, x + 2.5, 20.1, 1.7); }
  for (const x of [-30.4, -11, 13.6]) Bed(x, 19.4, x === -11 ? 1.4 : 3, 5); for (const x of [-30.4, 13.6]) T(x, 19.4, 0.9, 1); Bed(-5, 19.4, 1.4, 5);
  Pr('luxpylon', 15.6, 13, 0, { c: g }); S(14.9, 12.6, 16.3, 13.4, 8);
  // the yard beside the hall: the canopy where new cars are handed over, and places for visitors
  Pr('handover', PICKUP.x, PICKUP.z, 0, { c: g }); for (const x of [-4.1, 4.1]) for (const z of [-5, 5]) S(PICKUP.x + x - 0.15, PICKUP.z + z - 0.15, PICKUP.x + x + 0.15, PICKUP.z + z + 0.15, 4);
  Pr('bays', 28.8, 9.6, 3, { n: 4, w: 3, l: 5.8 }); Pr('parked', 28.8, 14.1, 1, { v: 'cairnor', c: 1 }); Pr('parked', 28.8, 8.1, 3, { v: 'falkoren', c: 3 }); Pr('arrow', 20.4, 17, 0); for (const z of [-4, 20]) Pr('globe', 32.4, z);
  Lawn(0, -21.4, 66, 3.2, 'n'); for (let k = 0; k < 8; k++) T(-30 + k * 8.4, -21.4, 0.8, k % 2); Lawn(-31.6, -3, 2.8, 32, 'w'); for (const z of [-14, -4, 6]) T(-31.6, z, 0.75, 1); Lawn(29.6, -10, 6, 18, 'e'); for (const z of [-15, -6]) T(29.8, z, 0.9, 0); Pr('bench', -14.6, 17.4, 1); Pr('bin', -14.6, 20);
}

export const luxhall = () => ({
  h: 5.8, door: { x: 0, w: 4, h: 3.2 }, floor: 'gloss', tone: '#d9dbdc', wall: ['wall_plaster_white', '#e9e7e2'], trim: '#b58a4a', wains: ['paint', '#2a2d31'], ceil: 'rings', ceilTone: '#24272b', glassFront: true, feature: [[0, -11.6, 13, 0, 'wall_walnut', '#b98d68'], [-21.6, 0.6, 9, 1, 'paint', '#2a2d31'], [21.6, 0.6, 9, 3, 'paint', '#2a2d31']],
  zones: [['floor_carpet_wool', '#6b6358', -17.6, -9.2, 7.2, 4.4], ['floor_carpet_wool', '#6b6358', 17.6, -9.2, 7.2, 4.4], ['floor_oak_herringbone', '#c9a57e', 0, -8.6, 13, 6], ['floor_carpet_wool', '#4a443d', 0, 5.8, 3.4, 11.4]], walls: [],
  items: [one('reception', 0, -7), ...PLATES.map(([x, z]) => one('turntable', x, z)), ...PLATES.map(([x, z], i) => one('specstand', x + (x < 0 ? 3.7 : -3.7), z + (i > 3 ? 1.6 : 2.2), x < 0 ? 1 : 3, { c: i })), one('lounge', -17.8, -9.2, 0, { c: 1 }), one('configtable', 0, -1.4), one('colourwall', -9.6, -11.55), one('rimwall', 9.6, -11.55), one('officedesk', 16.4, -9.4), one('officechair', 16.4, -10.4), one('officechair', 15.8, -8.2, 2), one('officechair', 17, -8.2, 2), one('barshelf', -12.9, -11.3), one('screens', -21.5, 0.6, 1), one('screens', 21.5, 0.6, 3), one('painting', 16.4, -11.6), one('doormat', 0, 10.4), ...palms([-20.9, -11], [20.9, -11], [-4.6, 10.6], [4.6, 10.6], [-5.6, -10.9], [5.6, -10.9])],
  cars: [['corvanto', 0], ['rosvanta', 4], ['aurenza', 3], ['strathen', 1], ['arvessa', 2], ['sylphor', 6]].map(([v, c], i) => [v, PLATES[i][0], PLATES[i][1], PLATES[i][2], c]),
  lamps: lamps([-16, -8, 8, 16], [5.4]).concat([[0, -7]]), signs: [['MARINE DRIVE MOTORS', 0, 3.7, -11.5, 0, 0.5]], spots: { duty: [0, -5], reception: [0, -8.2], desk: [16.4, -7.2] },
});
