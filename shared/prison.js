// The prison below the mountains: its ground and its rooms. Metres from the middle of the ground, the street on +z.
// The wall and the inner fence are closed all the way round. Whoever may go through is taken through by the server, from pass.out to pass.in and back.
// Looks are drawn by client/src/engine/prison.js. The name is invented.
import { wallX, wallZ, row, one, palms, posters, lamps } from './roomkit.js';
import { ARMYROOMS } from './armybase.js';
// closed: what lies behind the wall, or behind the glass of the visiting room. Nobody walks there from the street
export const PRISON = { closed: ['cells', 'guards', 'blocks', 'yard', 'phones', 'weights', 'canteen', 'kitchen', 'laundry', 'workshop', 'garden', 'sick', 'prisoner', 'visit', 'pass'], inner: ['cellsA', 'cellsB', 'prisonmess', 'prisonwork', 'prisonsick'],  w: 170, d: 140, name: 'NEEM VALLEY PRISON', wall: { x: 76, front: 34, back: -64 }, fence: { x: 70, front: 27, back: -58 } };

export function prisonPlan({ B, T, Pv, Pr, Lawn, Bed, Many, S }) {
  const { x: X, front: F, back: K } = PRISON.wall, I = PRISON.fence, C = '#4a5f78';
  // the wall and, inside it, a fence. In pieces, so that each belongs to the ground it stands on
  const run = (t, x0, z0, x1, z1, h, th) => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(l / 20), v = x0 === x1; for (let i = 0; i < n; i++) { const w = l / n, u = (i + 0.5) / n, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u; Pr(t, x, z, v ? 1 : 0, { w }); S(x - (v ? th : w / 2 + 0.2), z - (v ? w / 2 + 0.2 : th), x + (v ? th : w / 2 + 0.2), z + (v ? w / 2 + 0.2 : th), h); } }; // they overlap a little: no gap between two pieces
  run('pwall', -X, F, -49, F, 6, 0.25); run('pwall', -3, F, 21.6, F, 6, 0.25); run('pwall', 38.4, F, X, F, 6, 0.25); run('pwall', -X, K, X, K, 6, 0.25); run('pwall', -X, K, -X, F, 6, 0.25); run('pwall', X, K, X, F, 6, 0.25);
  run('pfence', -I.x, I.front, 24, I.front, 4.4, 0.12); run('pfence', 36, I.front, I.x, I.front, 4.4, 0.12); run('pfence', -I.x, I.back, I.x, I.back, 4.4, 0.12); run('pfence', -I.x, I.back, -I.x, I.front, 4.4, 0.12); run('pfence', I.x, I.back, I.x, I.front, 4.4, 0.12);
  Pv(0, -61, 152, 5.4, 'pave_slab'); Pv(0, 30.5, 152, 6, 'pave_slab'); for (const s of [-1, 1]) Pv(s * 73, -15, 5.4, 97, 'pave_slab');
  for (const [x, z, v] of [[-X + 3, F - 3, 0], [X - 3, F - 3, 1], [X - 3, K + 3, 2], [-X + 3, K + 3, 3], [0, K + 3, 4], [X - 3, -15, 5], [-X + 3, -15, 6]]) { Pr('ptower', x, z, 0, { v }); S(x - 1.5, z - 1.5, x + 1.5, z + 1.5, 9); }
  Pr('ptower', 27, -22, 0, { v: 7, big: 1 }); S(25.2, -23.8, 28.8, -20.2, 12);

  /* the gate for vans: the outer one stands open by day, the inner one is always shut */
  Pv(30, 40, 11.6, 58, 'road'); Pr('pgate', 30, F, 0, { name: PRISON.name }); for (const s of [-1, 1]) S(30 + s * 7.2 - 1.2, F - 1.6, 30 + s * 7.2 + 1.2, F + 1.6, 7);
  run('pfence', 24, 14, 24, F - 1.6, 4.4, 0.12); run('pfence', 36, 14, 36, F - 1.6, 4.4, 0.12); Pr('pinner', 30, 14, 0, { w: 12 }); S(23.9, 13.85, 36.1, 14.15, 4.4); Pr('stopline', 30, 19.4); Pr('guardpost', 38.4, 42, 0); S(37.1, 40.1, 39.7, 43.9, 3); Pr('armbar', 33.6, 45, 0, { v: 1 }); Pr('parked', 33, 24, 0, { v: 'van', c: 2 });

  /* outside: reception, a car park and a front garden */
  B('prisonhall', -26, 42, 46, 20, 2, { room: 'prisonhall', sign: PRISON.name, mat: 'wall_plaster_white', fh: 4.2, accent: C }); Pv(-26, 61, 10, 18, 'pave_slab'); Pv(-26, 54, 46, 4, 'pave_slab'); Pv(55, 55, 36, 26, 'road'); Pv(37, 55, 6, 26, 'road'); Pr('bays', 55, 47, 0, { n: 11, w: 3, l: 5.4 }); Pr('bays', 55, 63, 0, { n: 11, w: 3, l: 5.4 }); [[43, 47, 'sedan', 1, 0], [52, 47, 'hatch', 4, 0], [58, 63, 'suv', 3, 2], [67, 47, 'pickup', 5, 0]].forEach(([x, z, v, c, r]) => Pr('parked', x, z, r, { v, c }));
  for (const s of [-1, 1]) { Lawn(-26 + s * 15, 62, 18, 11, s > 0 ? 's' : 's'); Bed(-26 + s * 15, 60, 8, 2.6); T(-26 + s * 20, 63, 0.9, 1); T(-26 + s * 10, 63, 0.8, 0); Pr('globe', -26 + s * 6, 58); Pr('globe', -26 + s * 6, 66); Pr('flag', -26 + s * 7.6, 55); } Pr('stonesign', 8, 60, 0, { name: PRISON.name }); S(1, 59.4, 15, 60.6, 2.2); Bed(8, 62.4, 15, 2.4); for (const x of [-72, -62, 4, 16]) T(x, 52, 1, x & 1); for (const x of [-66, -56]) T(x, 64, 1, 1); Pr('visitor', -56, 56, 0); S(-60.4, 53.4, -51.6, 58.6, 3.2);

  /* inside */
  Pv(0, 19.5, 134, 7, 'pave_slab'); Pv(-1, -27, 134, 6, 'pave_slab'); Pv(-26.4, -4, 5, 48, 'pave_slab'); Pv(30.4, -6, 6, 40, 'pave_slab'); Pv(4, -3.6, 46, 38, 'road');
  for (const [z, l, room] of [[8, 'A', 'cellsA'], [-26 - 0, 'B', 'cellsB']]) B('cellblock', -48, z, 36, 18, 3, { room, sign: `BLOCK ${l}`, mat: 'wall_plaster_white', fh: 3.8, accent: C, letter: l });
  B('messhall', -4, -42, 40, 20, 1, { room: 'prisonmess', sign: 'CANTEEN', mat: 'wall_brick_white', fh: 5, accent: C }); B('messhall', 42, -42, 36, 18, 1, { room: 'prisonwork', sign: 'LAUNDRY AND WORKSHOP', mat: 'wall_brick_white', fh: 5, accent: C }); B('barrack', 51, -6, 34, 14, 1, { room: 'prisonsick', sign: 'SICK BAY', mat: 'wall_plaster_white', fh: 4, accent: '#1b7f4b', seed: 7 }); Pv(51, 2.6, 36, 4, 'pave_slab');
  Pr('courtlines', 4, -4); Pr('hoop', 4, -15.8, 0); Pr('hoop', 4, 7.8, 2); Pr('bagframe', -18, -14, 0, { c: C }); for (const s of [-2.6, 0, 2.6]) S(-18 + s - 0.25, -14.25, -18 + s + 0.25, -13.75, 2.2); for (const z of [-7, -2.6, 1.8]) { Pr('benchweights', -17.6, z, 0); S(-18.8, z - 1, -16.4, z + 1, 1.2, { low: true }); } Pr('worn', 4, -3, 0, { w: 40, d: 32, n: 16, v: 9 }); Pr('phones', -17.4, 7.6, 0); S(-20.4, 7.2, -14.4, 8, 2.2);
  for (const x of [-14, -7, 0, 7, 14, 21]) { Pr('yardtable', x, 12.6, 0); S(x - 1, 11.6, x + 1, 13.6, 0.8, { low: true }); } for (const [x, z] of [[-22.6, -20], [24, 9]]) Pr('floodlight', x, z, 0, { v: Math.atan2(4 - x, -4 - z) }); for (const z of [-15, -20.4, -25]) { Pr('growbed', 64, z, 0); S(62.5, z - 0.8, 65.5, z + 0.8, 0.6, { low: true }); } Lawn(60, 13.4, 16, 5); T(56, 13.4, 0.8, 1); T(64, 13.4, 0.8, 0);
  for (const [x, z, w, d] of [[-26, 58, 50, 18], [30, 44, 16, 44], [55, 55, 38, 28], [4, -4, 48, 40], [-20, 19, 90, 10], [-48, 20, 40, 8], [-48, -13, 40, 10], [0, -28, 130, 10], [51, 3, 36, 10], [30, 6, 14, 14]]) Pr('shine', x, z, 0, { w, d });
}

/* ---------- the rooms ---------- */
// reception, a room to visit people in, lockers and an office
const prisonhall = () => ({
  h: 4, front: [[-20.6, -10.4, 0.9, 3], [-6.8, -2.8, 0.4, 3], [2.8, 6.8, 0.4, 3], [10.4, 20.6, 0.9, 3]], door: { x: 0, w: 2.6, h: 2.8 }, floor: 'floor_slab', tone: '#cfd5da', wall: ['wall_plaster_white', '#eef1f3'], trim: '#4a5f78', wains: ['paint', '#5d7590'], ceil: 'tile',
  zones: [['floor_carpet_wool', '#5d6f86', 15.4, -5.4, 13.6, 8], ['floor_carpet_wool', '#8296aa', -16.4, 7, 12, 4.4], ['floor_carpet_wool', '#6b7f95', -15.5, -6, 9, 4]], feature: [[0, -1.42, 8.4, 0, 'paint', '#32455c']],
  walls: [...wallX(-1.5, -7.9, 7.9, [5.4, 7.2]), ...wallZ(-8, -9.7, 9.7, [5, 7]), ...wallZ(8, -9.7, 9.7, [-6.4, -4.6], [4, 6]), ...wallX(-1.4, 8, 22.7)],
  items: [one('reception', 0, 1.4), one('scanner', -2.4, 5.4), one('totem', 5.4, 7.2, 3), one('seats', -7.4, 1.7, 1), one('seats', -7.4, 8.6, 1), one('doormat', 0, 8.6), ...palms([-7.3, 3.4], [7.2, 9], [-7.2, -0.8], [6.9, -0.8]), one('rope', -1.55, 5.4, 1), one('rope', 1.55, 5.4, 1), one('visitlocker', 7.64, 1.9, 3), one('visitlocker', 7.64, 0.2, 3), one('leaflets', 7.4, 7.6, 3), one('watercooler', -4.6, -1.1), one('rulesboard', -7.82, 3.6, 1), one('guide', -1.2, 4.6), one('guide', 1.2, 4.6), one('bigclock', 7.8, 3.4, 3), one('table_coffee_rect', -5.6, 1.7), one('pinboard', -7.82, 0.2, 1), one('wallbanner', -3.4, -1.36), one('wallbanner', 3.4, -1.36),
    // visiting: a counter with glass across the whole room. The side behind it has no way out
    ...[-20.8, -17.8, -14.8, -11.8, -9.6].slice(0, 4).map((x) => one('visitbooth', x, 1.6)), ...[-20.8, -17.8, -14.8, -11.8].flatMap((x) => [one('stool', x, 3, 0, { c: 3 }), one('stool', x, 0.2, 0, { c: 3 })]), one('partition', -9.3, 1.6), one('flatdoor', -15, -9.6), ...posters(-9.62, 0, [-19, 1]),
    // the visitors' side: tables to wait at, a corner for children, notices all round
    one('vending', -8.6, 8.9, 3), one('vending', -8.6, 4.2, 3), one('watercooler', -8.4, 3.1, 3), ...[-20.4, -16.8].flatMap((x) => [one('table_cafe_round', x, 7), one('chair_shell_stacking', x - 0.9, 7, 1), one('chair_shell_stacking', x + 0.9, 7, 3)]), one('table_cafe_round', -13.2, 7), one('chair_shell_stacking', -14.1, 7, 1), one('chair_shell_stacking', -12.3, 7, 3), one('seats', -18.6, 9.2, 2), one('seats', -14.4, 9.2, 2), one('carebox', -22.4, 8.4, 1), one('rug_round', -21.4, 8.6), one('rulesboard', -22.66, 5.4, 1), one('pinboard', -22.66, 3.2, 1), one('bigclock', -22.62, 1.9, 1), ...palms([-22.2, 6.7], [-11, 9]), one('rulesboard', -8.18, 8, 3),
    // the prisoners' side
    one('seats', -19.6, -6, 0), one('seats', -16.8, -6, 0), one('seats', -14, -6, 0), one('bigclock', -22.62, -3, 1), one('rulesboard', -8.18, -4, 3), one('watercooler', -8.4, -8.8, 3),
    // staff
    one('screens', 0, -9.6), one('officedesk', -3, -7.4, 2), one('officechair', -3, -8.4), one('officedesk', 1.4, -7.4, 2), one('officechair', 1.4, -8.4), one('radiodesk', -6.8, -5, 1), one('filing', 7.4, -8.6, 3), one('pinboard', -4, -1.62, 2),
    ...row('locker', 5, 10, -1.02, 1.6, 0), one('seats', 13.2, 3.6), one('seats', 17.4, 3.6), one('gunwall', 22.6, 4, 3), one('ammoshelf', 22.2, 7.6, 3), one('watercooler', 9, 9, 2),
    one('mayordesk', 17, -6.4), one('officechair', 17, -7.8), one('bookcase', 22.3, -5, 3), one('sofa_two_seat', 11.8, -8.9), one('flagstand', 20.4, -8.6), one('painting', 14, -9.6), one('filing', 9, -2.2, 1)].filter((q) => q.t !== 'clocks'),
  lamps: lamps([-15, 0, 15], [-5.6, 4.4]), signs: [['RECEPTION', 0, 2.9, -1.36, 0, 0.4], ['VISITS', -7.86, 2.7, 6, 1, 0.3], ['STAFF', 7.86, 2.7, 5, 3, 0.3]],
  spots: { duty: [0, 3.4], reception: [0, 0.4], lockers: [13.2, 0.6], office: [17, -4.6], storage: [21, 6], armory: [21, 6], control: [-0.8, -5.6], meeting: [-0.8, -4], visitor: [-20.8, -17.8, -14.8, -11.8].map((x) => [x, 3.6, 2]), prisoner: [-20.8, -17.8, -14.8, -11.8].map((x) => [x, -0.4, 0]) },
});
// a wing with twelve cells: six on each side of a broad passage
const XS = [-15.6, -12.1, -8.6, 8.6, 12.1, 15.6];
const cells = (l) => () => ({
  h: 3.7, front: [], door: { x: 0, w: 2.4, h: 2.6 }, floor: 'floor_slab', tone: '#aeb6ba', wall: ['wall_brick_white', '#eef0ee'], trim: '#4a5f78', wains: ['paint', l === 'A' ? '#5d7590' : '#7f8f6a'], ceil: 'raw',
  walls: [-4.9, 4.9].flatMap((z) => XS.flatMap((x) => [])).concat(...[[-8.7, -4.9], [4.9, 8.7]].map(([a, b]) => [-13.85, -10.35, -6.85, 6.85, 10.35, 13.85].map((x) => [x, a, x, b]))),
  items: [...XS.flatMap((x) => [-1, 1].flatMap((s) => [one('bars', x - 1.12, s * 4.86), one('bars', x - 0.12, s * 4.86), one('cellbed', x - 1.18, s * 7.4, s > 0 ? 2 : 0), one('celltoilet', x + 1.2, s * 8.3, s > 0 ? 2 : 0), one('cellwindow', x - 0.1, s * 8.62, s > 0 ? 2 : 0), one('cellshelf', x - 1.6, s * 6, 1), one('celltable', x + 1.4, s * 6.55, s > 0 ? 2 : 0), one('celldoor', x - 0.55, s * 4.74, s > 0 ? 2 : 0)])),
    one('reception', 0, -5), one('officechair', 0, -6.4), one('screens', 0, -8.58), one('locker', -5.4, -8.2), one('locker', 5.4, -8.2), one('messtable', -13.4, 0), one('messtable', -7.6, 0), one('messtable', 7.6, 0), one('messtable', 13.4, 0), one('guide', -2.2, 3), one('guide', 2.2, 3), one('rulesboard', -3.4, 8.6, 2), one('table_steel', 3.8, 8.1, 2), one('watercooler', 5.8, 8, 2), one('phonewall', -5.6, 8.58, 2), one('pinboard', 4, -8.6), one('bigclock', 0, -4.9)].filter((q) => q.t !== 'bigclock'),
  lamps: lamps([-13, 0, 13], [0]), signs: [[`BLOCK ${l}`, 0, 3, -8.5, 0, 0.34], ...XS.flatMap((x, i) => [[`${l}${i + 1}`, x - 0.7, 2.75, -4.78, 0, 0.22], [`${l}${i + 7}`, x - 0.7, 2.75, 4.78, 2, 0.22]])],
  spots: { duty: [0, -2.6], guard: [0, -6.2], cells: XS.map((x) => [x + 0.6, -6.6]).concat(XS.map((x) => [x + 0.6, 6.6, 2])) },
});
const dress = (f, wains) => () => ({ ...f(), trim: '#4a5f78', ...(wains && { wains: ['paint', wains] }) });
// washing machines on the left, benches with tools on the right
const prisonwork = () => ({
  h: 4, front: [[-15.6, -3.4, 1.1, 3], [3.4, 15.6, 1.1, 3]], door: { x: 0, w: 2.6, h: 2.8 }, floor: 'slab', tone: '#b3b8b8', wall: ['wall_plaster_white', '#eef1f0'], trim: '#4a5f78', wains: ['paint', '#5d7590'], ceil: 'raw', zones: [['floor_tile', '#e4ebec', -10, 0, 15, 17]], walls: [...wallZ(-2.4, -8.7, 8.7, [1.6, 4.4])],
  items: [...row('washer', 6, -16, -8.2, 1.2, 0), ...row('washer', 3, -17.1, -4.6, 0, 1.2, 1, { c: 1 }), one('table_steel', -11, -3.4), one('table_steel', -7.4, -3.4), one('table_steel', -11, 0.4), one('table_steel', -7.4, 0.4), one('trolley', -4.6, -6.4), one('trolley', -4.6, -4), one('baskets', -14.2, 5), one('clothesrack', -8.6, 5.4), one('shelfwall', -6, -8.55),
    one('toolwall', 3, -8.62), one('workbench', 3, -7.6), one('toolwall', 8, -8.62), one('workbench', 8, -7.6), one('workbench', 4.4, -1), one('workbench', 9.4, -1), one('partsrack', 16.9, -5, 3), one('partsrack', 16.9, -1.6, 3), one('crates', 15.8, 5), one('boxstack', 12.8, 6.6), one('gearrack', 0, -8.3), one('officedesk', 5.4, 5.8, 2), one('officechair', 5.4, 7)],
  lamps: lamps([-10, 7], [-4, 4]), signs: [['LAUNDRY', -10, 3, -8.55, 0, 0.34], ['WORKSHOP', 12.4, 3, -8.55, 0, 0.34]], spots: { duty: [5.4, 4.4], laundry: [[-13, -6.6], [-9.2, -1.6], [-13, 3]], workshop: [[3, -6], [8, -6], [4.4, 0.8], [9.4, 0.8]], storage: [13, 4] },
});
export const PRISONROOMS = { prisonhall, cellsA: cells('A'), cellsB: cells('B'), prisonwork, prisonmess: dress(ARMYROOMS.messhall, '#5d7590'), prisonsick: dress(ARMYROOMS.armymed) };
