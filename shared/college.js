// City College: three brick houses round a green court, a clock tower over the door, and behind it the hall, a lecture room, the library and a laboratory. Metres from the middle of the ground or of the building, the street on +z.
// Looks are drawn by client/src/engine/college.js.
import { wallX, wallZ, row, one, palms, posters, lamps } from './roomkit.js';
export function collegePlan({ B, T, Pv, Pr, Lawn, Bed, Many, S }) {
  Pv(0, 0, 80, 80, 'pave_bond'); B('collegehall', 0, -22, 50, 24, 3, { room: 'college', sign: 'CITY COLLEGE', mat: 'wall_brick_red', fh: 4.2, accent: '#1f3f6b' }); for (const s of [-1, 1]) { B('collegewing', s * 31, 8, 15, 30, 3, { mat: 'wall_brick_red', fh: 4, seed: s + 2 }); for (const x of [3.2, 6]) S(s * x - 0.35, -8.3, s * x + 0.35, -7.5, 5); }
  // the court: four lawns between two paths, the founder in the middle
  for (const s of [-1, 1]) { Lawn(s * 12.4, 1.4, 16.4, 11, ''); Lawn(s * 12.4, 20.4, 16.4, 19, 's'); for (const [x, z, k] of [[7, -2, 0], [17.6, 4.4, 1], [7, 14, 1], [17.6, 25, 0], [8, 27, 0]]) T(s * x, z, 1, k); Pr('bench', s * 12.4, 8.1, 2); Pr('bench', s * 12.4, 10.1, 0); Pr('globe', s * 3.6, 2); Pr('globe', s * 3.6, 16); Pr('globe', s * 3.6, 30); Pr('bin', s * 4.2, 9); Pr('flag', s * 9, -8.6); Bed(s * 15, -8, 9, 2); Pr('bikes', s * 27, 24.6, 0); Lawn(s * 31, 32.4, 17, 11, s > 0 ? 'es' : 'ws'); T(s * 34, 32, 1.05, 1); T(s * 26.4, 33.6, 0.85, 0); Lawn(s * 31, -22.4, 11, 24, s > 0 ? 'e' : 'w'); for (const z of [-30, -16]) T(s * 32.6, z, 1, z & 1); }
  Pr('statue', 0, 9, 0, { v: 2 }); S(-1.1, 7.9, 1.1, 10.1, 3); Pr('collegegate', 0, 37.4, 0); for (const s of [-1, 1]) S(s * 5.4 - 0.9, 36.6, s * 5.4 + 0.9, 38.2, 5); Pr('board', 9.4, 36.6, 0); Many('bollard', 3, -2, 39.4, 2, 0); Lawn(0, -37.4, 76, 4, 'n'); for (let k = 0; k < 7; k++) T(-33 + k * 11, -37.2, 0.9, k % 2);
}
export const college = () => ({
  h: 3.8, front: [-1, 1].flatMap((s) => [10.4, 14.6, 18.8, 23].map((x) => [s * x - 1.05, s * x + 1.05, 0.9, 3.3])), door: { x: 0, w: 3.6, h: 2.9 }, floor: 'floor_slab', tone: '#e9e1cf', wall: ['wall_plaster_white', '#f8f2e4'], trim: '#1f3f6b', wains: ['wall_walnut', '#c99f7c'], ceil: 'coffer',
  zones: [['floor_oak', '#c99f74', -16.5, 1, 16.2, 21], ['floor_oak_herringbone', '#c99f74', 16.5, 1, 16.2, 21], ['floor_tile', '#dfe6e4', -12.5, -7, 24.2, 9.2]], feature: [[0, -1.9, 9, 0, 'wall_walnut', '#b08a6a']],
  walls: [...wallZ(-8, -2, 11.7, [6, 8]), ...wallZ(8, -2, 11.7, [6, 8]), ...wallX(-2, -24.7, 24.7, [-7.4, -5.6], [5.6, 7.4]), ...wallZ(0, -11.7, -2)],
  items: [one('reception', 0, 0.6), one('doormat', 0, 10.6), one('runner', 0, 6.6), one('seal', 0, 3.2, 0, { c: 1 }), ...palms([-7.3, 11], [7.3, 11], [-7.3, -1.2], [7.3, -1.2]), one('trophies', -5.8, 11.3, 2), one('pinboard', 5.4, 11.62, 2), one('bigclock', -6.6, -1.9), one('totem', 4.4, 8, 3), one('leaflets', -7.5, 3, 1), ...posters(7.9, 3, [3.6, 2]),
    // the lecture room
    one('blackboard', -16.4, -1.88), one('teacherdesk', -19.6, 0.2), one('podium', -13.6, 0.2), one('globe', -24, -1.2), ...[-22.4, -18.6, -14.8, -11].flatMap((x) => [3.4, 6.4, 9.2].map((z) => one('pupil', x, z, 2))), one('mapwall', -24.58, 4, 1), one('screens', -11.4, -1.86),
    // the library
    ...row('bookcase', 7, 10.4, -1.7, 2.05, 0), ...row('bookcase', 5, 24.4, 1, 0, 1.9, 3), ...[12.4, 16.4, 20.4].map((x) => one('bookcase', x, 2.6, 2)), ...[12.4, 16.4, 20.4].map((x) => one('bookcase', x, 3.1)), one('messtable', 13.6, 6.2), one('messtable', 19.4, 6.2), one('lounge', 14, 9.8, 2, { c: 2 }), one('globe', 9, 10.8), one('shelfwall', 20, 11.6, 2),
    // the laboratory and the room of the teachers
    ...[-21, -17, -13].map((x) => one('workbench', x, -7)), one('panelboard', -24.3, -8, 1), one('generator', -4.4, -9.4), ...row('partsrack', 4, -21.6, -11.3, 2.6, 0), one('sinkunit', -9.6, -11.3), one('blackboard', -14, -2.12, 2), one('meeting', 13, -7), one('workpod', 20, -7), one('vending', 1.2, -8, 1), one('watercooler', 0.7, -6.4, 1), ...row('locker', 4, 10, -11.3, 1.6, 0), one('filing', 23.9, -11.2), one('filing', 23.2, -11.2), one('pinboard', 20, -2.12, 2)],
  lamps: lamps([-16.5, 0, 16.5], [5]).concat([[-12, -7], [12, -7]]), signs: [['LECTURE ROOM', -7.9, 2.9, 7, 1, 0.24], ['LIBRARY', 7.9, 2.9, 7, 3, 0.24]],
  spots: { duty: [0, 2.2], reception: [0, -0.6], class: [-16.6, 1.8], library: [16.4, 4.6], lab: [-15, -5], staff: [16.6, -4.6] },
});
