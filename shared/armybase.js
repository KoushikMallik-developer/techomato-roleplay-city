// The army base at the foot of the mountains: its ground plan and its rooms. Metres from the middle of the base, the street on +z.
// Looks are drawn by client/src/engine/army.js. The emblem is invented, nothing here copies a real unit.
import { OAK, wallX, wallZ, row, one, palms, posters, lamps } from './roomkit.js';
export const OLIVE = '#5a6145', SAND = '#cbbd9d', DARKO = '#3c4331';

/* ---------- the ground ---------- */
export function armyPlan({ B, T, Pv, Pr, Lawn, Bed, Many, S, site }) {
  const W = site.w / 2 - 4, D = site.d / 2 - 4, G = 9; // the wall, and half the width of the gate
  // a wall along the whole edge, in pieces that belong to the ground they stand on
  const wall = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(l / 21), v = x0 === x1; for (let i = 0; i < n; i++) { const w = l / n, t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; Pr('bwall', x, z, v ? 1 : 0, { w }); S(x - (v ? 0.2 : w / 2 + 0.2), z - (v ? w / 2 + 0.2 : 0.2), x + (v ? 0.2 : w / 2 + 0.2), z + (v ? w / 2 + 0.2 : 0.2), 3.6); } };
  wall(-W, D, -G - 4, D); wall(G + 4, D, W, D); wall(-W, -D, W, -D); wall(-W, -D, -W, D); wall(W, -D, W, D);
  // a track for patrols runs along the inside of the wall
  const RW = 5, road = (x, z, w, d) => Pv(x, z, w, d, 'road'); road(0, -D + 8.5, 2 * W - 12, RW); road(-W + 8.5, 0, RW, 2 * D - 12); road(W - 8.5, 0, RW, 2 * D - 12); road(0, D - 8.5, 2 * W - 12, RW);
  for (const [x, z, a] of [[-W + 3.4, D - 3.4, 0], [W - 3.4, D - 3.4, 1], [W - 3.4, -D + 3.4, 2], [-W + 3.4, -D + 3.4, 3], [-W + 3.4, -8, 4], [W - 3.4, 8, 5], [0, -D + 3.4, 6], [-66, D - 3.4, 7], [66, D - 3.4, 7], [-66, -D + 3.4, 6], [66, -D + 3.4, 6]]) { Pr('watchtower', x, z, 0, { v: a }); for (const s of [-1, 1]) for (const q of [-1, 1]) S(x + s * 1.75 - 0.22, z + q * 1.75 - 0.22, x + s * 1.75 + 0.22, z + q * 1.75 + 0.22, 8); }

  /* the main gate */
  road(0, D - 14, 15, 40); Pr('gatehouse', 0, D, 0); for (const s of [-1, 1]) { S(s * 11 - 2, D - 2.2, s * 11 + 2, D + 2.2, 9); Pr('sandbags', s * 6.4, D + 2.4, 0, { w: 4.6 }); S(s * 6.4 - 2.3, D + 2, s * 6.4 + 2.3, D + 2.8, 1, { low: true }); Pr('armbar', s * 1.6, D - 8, 0, { v: s }); Pr('jersey', s * 7.6, D - 4, 1, { w: 5 }); S(s * 7.6 - 0.3, D - 6.5, s * 7.6 + 0.3, D - 1.5, 0.9, { low: true }); Pr('globe', s * 9, D - 16); Pr('globe', s * 9, D - 27); }
  Pr('guardpost', 0, D - 8, 0); S(-1.3, D - 9.9, 1.3, D - 6.1, 3); Pr('stopline', 0, D - 5.6);
  // the old tank by the entrance, and the name of the base in stone
  Pv(-27, D - 21, 22, 20, 'pave_sett'); Pr('oldtank', -27, D - 21, 0); S(-31.4, D - 24.6, -22.6, D - 17.4, 3.4); for (const [x, z] of [[-36, D - 13], [-18, D - 13], [-36, D - 29], [-18, D - 29]]) Bed(x, z, 3, 3); Pr('bench', -27, D - 13.4, 2); Pr('namestone', 25, D - 15, 0); S(18, D - 15.6, 32, D - 14.4, 2.2); Bed(25, D - 12.8, 15, 2.6); for (const x of [14, 36]) T(x, D - 15, 1.05, 1); for (const x of [-44, 44, 54, 64]) T(x, D - 14, 1.1, x & 1); Pr('visitor', 24, D - 28, 0); S(19.6, D - 30.8, 28.4, D - 25.6, 3.2);

  /* parade ground: the middle of everything */
  Pv(0, 14, 104, 62, 'pave_slab'); Pv(0, 14, 88, 46, 'road'); Pr('parade', 0, 14, 0, { w: 88, d: 46 }); road(0, 56, 15, 24);
  Pr('bigflag', 0, -10); S(-0.4, -10.4, 0.4, -9.6, 26); Pr('podiumstage', 0, -14.4, 0); S(-7, -16.4, 7, -12.4, 0.9, { low: true }); for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) { Pr('flag', s * (12 + i * 5), -11.4); } Pr('stand', s * 49, 14, s > 0 ? 3 : 1); for (const z of [-7, 35]) { Pr('floodlight', s * 50, z, 0, { v: Math.atan2(-s * 50, 14 - z) }); } for (let i = 0; i < 5; i++) T(s * 57, -10 + i * 12, 1.1, (i + 1) & 1); for (let i = 0; i < 4; i++) Pr('globe', s * 15, 48 + i * 8); }
  // roads around it
  road(0, -22.6, 214, 6.4); road(-62.4, 16, 6.4, 71); road(62.4, 16, 6.4, 71); road(0, 50, 214, 6.4);

  Pr('crestfloor', 0, 14, 0); for (const s of [-1, 1]) { for (const z of [-6, 0, 25, 31, 37]) { Pr('regbanner', s * 44.6, z, 0, { v: s }); S(s * 44.6 - 0.1, z - 0.1, s * 44.6 + 0.1, z + 0.1, 6); } Pr('cannon', s * 38, 41.4, 0); S(s * 38 - 1, 39.4, s * 38 + 1, 43.4, 1.5, { low: true }); Pr('whitestones', s * 30, 45.6, 0, { w: 42 }); Pr('whitestones', s * 52.6, 14, 1, { w: 60 }); Pr('gunpost', s * 13.4, 60, 0); S(s * 13.4 - 2.2, 57.8, s * 13.4 + 2.2, 62, 1.1, { low: true }); Pr('jersey', s * 5, s > 0 ? 64 : 73, 1 - 1, { w: 4.6 }); S(s * 5 - 2.3, (s > 0 ? 64 : 73) - 0.3, s * 5 + 2.3, (s > 0 ? 64 : 73) + 0.3, 0.9, { low: true }); for (let i = 0; i < 6; i++) { Pr('hedgehog', s * (17 + i * 4.4), 105.6, 0, { v: i }); S(s * (17 + i * 4.4) - 0.7, 104.9, s * (17 + i * 4.4) + 0.7, 106.3, 1.1, { low: true }); } }

  /* headquarters, looking over the parade ground */
  Pv(0, -30, 84, 9, 'pave_bond'); B('armyhq', 0, -46, 62, 24, 3, { room: 'armyhq', sign: 'ARMY HEADQUARTERS', mat: 'ashlar', fh: 4, accent: OLIVE }); for (const s of [-1, 1]) { Lawn(s * 39.6, -46, 12, 22, s > 0 ? 'e' : 'w'); T(s * 39.6, -52, 1, 1); T(s * 39.6, -40, 1, 0); Pr('cannon', s * 21, -28.6, 0); S(s * 21 - 1, -30.6, s * 21 + 1, -26.8, 1.5, { low: true }); Bed(s * 10, -31.4, 8, 2.4); Bed(s * 30, -31.4, 8, 2.4); Pr('globe', s * 5.4, -27.8); }

  /* west: where the soldiers live */
  [[-96, 36], [-96, 14], [-96, -8]].forEach(([x, z], i) => { B('barrack', x, z, 42, 13, 2, { ...(i === 1 && { room: 'barracks' }), sign: `BARRACKS ${i + 1}`, mat: 'wall_plaster_white', fh: 3.4, accent: OLIVE, seed: i }); Pv(x, z + 8.6, 44, 3, 'pave_slab'); for (const q of [-17, -6, 6, 17]) T(x + q, z + 10.4, 0.7, 1); Pr('bench', x - 11, z + 7.6, 0); Pr('bench', x + 11, z + 7.6, 0); });
  B('messhall', -95, -42, 40, 20, 1, { room: 'messhall', sign: 'CANTEEN', mat: 'wall_brick_white', fh: 5, accent: OLIVE }); Pv(-95, -28.6, 42, 5, 'pave_slab'); for (const x of [-110, -103, -87, -80]) Pr('cafe', x, -28.4, 0, { c: OLIVE }); Pr('bikes', -70.6, -34, 1);
  B('barrack', -96, 66, 34, 14, 1, { room: 'armymed', sign: 'MEDICAL CENTRE', mat: 'wall_plaster_white', fh: 4, accent: '#1b7f4b', seed: 7 }); Pv(-96, 75.6, 36, 4, 'pave_slab'); Pr('tentgreen', -66, 68, 0); Pr('tentgreen', -66, 80, 0); for (const z of [68, 80]) S(-70, z - 3, -62, z + 3, 3);

  /* east: hangars and vehicles */
  Pv(94, 2, 74, 44, 'pave_slab'); for (const [x, v] of [[72, 0], [104, 1]]) { Pr('hangar', x, -46, 0, { w: 30, d: 38, v }); S(x - 15, -65, x - 14.4, -27, 12); S(x + 14.4, -65, x + 15, -27, 12); S(x - 15, -65, x + 15, -64.4, 13); S(x - 15, -27.6, x - 11.6, -27, 12); S(x + 11.6, -27.6, x + 15, -27, 12); }
  Pr('parked', 74, -50, 0, { v: 'army_carrier', c: 4 }); S(72.3, -54, 75.7, -46, 2.8); Pr('parked', 98, -51, 0, { v: 'army_truck', c: 4 }); S(96.7, -55.2, 99.3, -46.8, 3); Pr('drums', 116.4, -61, 0); S(115, -62.4, 117.8, -59.6, 1.9); Pr('drums', 84.4, -61, 0); S(83, -62.4, 85.8, -59.6, 1.9); Pr('armycrates', 60.4, -58, 1); Pr('armycrates', 60.4, -52, 1); S(58.8, -60, 62, -50, 1.8); Pr('workbay', 110, -50, 0); S(113.4, -56, 114.6, -44, 1.1, { low: true });
  Pr('bays', 93.5, -8, 0, { n: 8, w: 6.2, l: 8 }); [[71.8, 'army_carrier'], [78, 'army_carrier'], [84.2, 'army_truck'], [109, 'army_truck'], [115.2, 'army_jeep']].forEach(([x, v]) => { Pr('parked', x, -8, 0, { v, c: 4 }); S(x - 1.4, -11.6, x + 1.4, -4.4, 2.6); });
  Pr('carport', 107, 19.4, 2, { n: 5 }); for (let i = 0; i <= 5; i++) S(107 - 11.25 + i * 4.5 - 0.1, 21.8, 107 - 11.25 + i * 4.5 + 0.1, 22, 3); Pr('parked', 98, 19.4, 2, { v: 'army_jeep', c: 4 }); Pr('parked', 102.5, 19.4, 2, { v: 'army_jeep', c: 4 }); S(97, 17.4, 103.5, 21.4, 1.7); Pr('fueltank', 78, 28, 0); S(73.4, 25.6, 82.6, 30.4, 3.2); Pr('fuelpump', 78, 22, 0); S(77.4, 21.6, 78.6, 22.4, 1.8);
  Pr('camonet', 74.9, -8, 0, { w: 15, d: 10.4 }); for (const x of [67.6, 82.2]) for (const z of [-13, -3]) S(x - 0.1, z - 0.1, x + 0.1, z + 0.1, 4); for (const [x, z, w] of [[90, -6, 3], [97, -9, 2.4], [84, 4, 3.4], [102, 2, 2.6], [72, 6, 2.2], [110, 6, 3], [72, -40, 3], [104, -38, 3.4], [66, -34, 2]]) Pr('stain', x, z, 0, { w });
  for (const [x, z, c] of [[122.6 - 6, 9, '#5a6145'], [122.6 - 6, 12, '#7a6f4c']]) Pr('container', x, z, 1, { c }); Pr('bowser', 86, 13, 1); S(81.6, 11.6, 90.4, 14.4, 2.9); for (const [x, z] of [[69.4, 12.4], [103.4, 9.4]]) { Pr('lighttower', x, z, 0); S(x - 0.9, z - 1.3, x + 0.9, z + 1.3, 1.6); } for (const [x, z, q] of [[73.4, 16, 0], [60.8, 10, 1], [94.6, 15.6, 0]]) { Pr('armycrates', x, z, q); S(x - (q ? 0.7 : 2.4), z - (q ? 2.6 : 0.7), x + (q ? 0.7 : 2.4), z + (q ? 2.2 : 0.7), 1.5); } Pr('lanes', 94, 5, 0, { w: 66 });
  // a field camp beside the medical centre
  for (const [x, z] of [[-66, 92 - 32], [-50, 72], [-50, 84]]) { if (x === -50) { Pr('tentgreen', x, z, 0); S(x - 4, z - 3, x + 4, z + 3, 3); } } Pr('parked', -59.6, 60.4, 1, { v: 'army_truck', c: 4 }); S(-63.8, 59.1, -55.4, 61.8, 3); Pr('camonet', -59.6, 60.4, 0, { w: 11, d: 7 }); for (const a of [-1, 1]) for (const q of [-1, 1]) S(-59.6 + a * 5.4 - 0.1, 60.4 + q * 3.4 - 0.1, -59.6 + a * 5.4 + 0.1, 60.4 + q * 3.4 + 0.1, 4); Pr('campfire', -58, 74, 0); S(-59, 73, -57, 75, 0.5, { low: true });

  // helipad, wind sock and its little tower
  Pv(100, 73, 36, 36, 'pave_slab'); Pr('helipad', 100, 73, 0); Pr('windsock', 76, 88); S(75.8, 87.8, 76.2, 88.2, 6); Pr('padhut', 74, 66, 0); S(71, 63.6, 77, 68.4, 6.4);

  /* north: training */
  Pr('dirtlane', -84, -82, 0, { w: 70, d: 22 }); const run = [['owall', -114, -76], ['otyres', -107, -76], ['obeam', -99, -76], ['onet', -88, -76], ['opipes', -76, -76], ['obars', -64, -76], ['ohurdles', -54, -76], ['omud', -112, -90], ['owall', -98, -90], ['orope', -86, -90], ['ohurdles', -72, -90], ['obeam', -58, -90]]; for (const [t, x, z] of run) Pr(t, x, z, 1);
  for (const [t, x, z] of run) if (t === 'owall') S(x - 0.15, z - 1.9, x + 0.15, z + 1.9, 2.3); else if (t === 'opipes') { for (const q of [-1.6, 0, 1.6]) S(x - 2, z + q - 0.72, x + 2, z + q + 0.72, 1.3, { low: true }); } else if (t === 'orope' || t === 'obars') for (const q of [-1.9, 1.9]) for (const e of t === 'obars' ? [-3, 3] : [0]) S(x + e - 0.12, z + q - 0.12, x + e + 0.12, z + q + 0.12, 4);
  Pr('coursegate', -118.4, -82, 1); Pr('board', -45, -72, 0);
  // the shooting range: a roof over six lanes, earth walls all around
  Pr('rangeroof', 14, -66.4, 0, { n: 6 }); for (let i = 0; i <= 6; i++) S(14 - 12 + i * 4 - 0.07, -68.6, 14 - 12 + i * 4 + 0.07, -66.8, 1.9); S(2, -68.7, 26, -68.4, 1, { low: true }); Pr('rangefield', 14, -79, 0, { w: 24, d: 20 }); Pr('berm', 14, -89.4, 0, { w: 33, h: 4 }); S(-2, -91.4, 30, -87.4, 3.8); for (const s of [-1, 1]) { Pr('berm', 14 + s * 15, -80, 1, { w: 20, h: 3 }); S(14 + s * 15 - 2, -89, 14 + s * 15 + 2, -70.4, 2.8); S(14 + s * 12.6 - 0.2, -70.6, 14 + s * 12.6 + 0.2, -63.8, 2.6); } for (const x of [14 - 12.6, 14 + 12.6]) Pr('rangeside', x, -67.2, 1);
  B('armoury', 44, -72, 18, 12, 1, { room: 'armyarms', sign: 'ARMOURY', mat: 'wall_concrete', fh: 4.4, accent: DARKO }); Pv(44, -64.4, 18, 3.4, 'pave_slab');
  // stores under earth, radio mast and radar
  for (const x of [68, 86]) { Pr('igloo', x, -84, 0); S(x - 7.4, -90.4, x + 7.4, -77.6, 4.6); } Pr('radar', 108, -84, 0); S(103.6, -88.4, 112.4, -79.6, 7); Pr('lattice', 98.6, -73, 0); S(97.2, -74.4, 100, -71.6, 30); for (const x of [58.6, 77]) T(x, -73.4, 0.9, 0);

  // light on the ground at night
  for (const [x, z, w, d] of [[0, 14, 100, 60], [-30, 0, 40, 44], [30, 0, 40, 44], [-30, 30, 40, 40], [30, 30, 40, 40], [0, -30, 90, 16], [0, 96, 34, 26], [0, 70, 22, 34], [-27, 82, 30, 26], [90, -8, 80, 34], [72, -46, 28, 36], [104, -46, 28, 36], [100, 73, 40, 40], [-96, -26, 48, 16], [-96, 76, 44, 16], [-84, -82, 76, 26], [14, -78, 34, 30], [44, -62, 26, 14], [107, 20, 30, 14], [78, 25, 18, 14], ...[45, 23, 1].map((z) => [-96, z, 50, 12]), [25, 86, 24, 14]]) Pr('shine', x, z, 0, { w, d });

  // green between it all
  for (const [x, z] of [[-128, 84], [-114, 88], [-44, 90], [52, 90], [46, 66], [30, 66], [-30, 64], [-41, 62], [128.4, 44], [128.4, -20], [-128.4, -54], [-66, -58], [-50, -60], [52, -38], [54, -54], [-70, 28], [-70, 4]]) T(x, z, 1 + ((x * 7 + z) % 4) * 0.08, (x + z) & 1); for (const x of [-60, -42, 42, 60]) Pr('floodlight', x, D - 18.4, 0, { v: Math.PI }); for (const [x, z, v] of [[-118, -62, 0.6], [-46, -62, -0.4], [58, -26, 1.2], [128.4, -26, -1.4], [128.4, 36, -2]]) Pr('floodlight', x, z, 0, { v });
}

/* ---------- the rooms ---------- */
const armyhq = () => ({
  h: 3.8, front: [[-29, -21, 0.7, 3.2], [-18.6, -8.6, 0.7, 3.2], [-6.6, -3.2, 0.3, 3.3], [3.2, 6.6, 0.3, 3.3], [8.6, 18.6, 0.7, 3.2], [21, 29, 0.7, 3.2]], door: { x: 0, w: 4.4, h: 3.1 }, floor: 'floor_slab', tone: '#d9d2c0', wall: ['wall_plaster_white', '#f3efe2'], trim: '#8b7a3f', wains: ['timber_planks', '#8a7a58'], ceil: 'coffer', zones: [['floor_carpet_wool', '#a9b792', -20, 0, 21, 22.6], ['floor_carpet_wool', '#b9ad8c', 20, 5.4, 21, 12]], feature: [[0, -2.42, 9, 0, 'wall_walnut', '#d9c9a8']],
  walls: [...wallZ(-9, -11.7, 11.7, [5, 7.6]), ...wallZ(9, -11.7, 11.7, [5, 7.6], [-7.4, -5]), ...wallX(-2.5, -9, 9, [6, 8.2]), ...wallX(-1, 9, 30.7), ...wallZ(20, -11.7, -1, [-6, -3.6])],
  items: [one('reception', 0, 1.6), one('seal', 0, 6.6, 0, { c: 3 }), one('runner', 0, 8.6), ...[-5.6, 5.6].flatMap((x) => [4.6, 9.6].map((z) => one('post_olive', x, z, 0, { c: 3.8 }))), one('flagstand', -4.8, -1.7), one('flagstand', 4.8, -1.7), one('councilbench', -7.9, 9, 1), one('councilbench', 7.9, 9, 3), one('showcase', -8.3, 2.6, 1), one('showcase', 8.3, 2.6, 3), one('wallbanner', -6.4, -2.38), one('scanner', -2.6, 8.8), one('scanner', 2.6, 8.8), ...palms([-8.2, 11], [8.2, 11]), one('doormat', 0, 10.9), one('leaflets', -8.4, -0.6, 1),
    // command room: the border on the wall, and rows of screens
    one('bordermap', -20, -11.56), one('screens', -27, -11.6), one('screens', -13, -11.6), one('maptable', -20, -3.6), ...[-26.4, -23, -17, -13.6].flatMap((x) => [-8, 2].flatMap((z) => [one('officedesk', x, z), one('officechair', x, z + 1.1, 2), one('computer', x, z, 0)])), one('radiodesk', -29.6, -3, 1), one('radiodesk', -29.6, 1, 1), one('officechair', -28.2, -3, 3), one('officechair', -28.2, 1, 3), one('mapwall', -30.56, 7, 1), ...row('officedesk', 3, -26, 8.2, 5, 0), ...row('officechair', 3, -26, 9.2, 5, 0, 2), ...palms([-30, 11], [-9.8, 11], [-9.8, -11]), one('bigclock', -20, -11.62), one('pinboard', -9.12, -4, 3),
    // behind the hall: lockers and stores
    ...row('locker', 5, -7.6, -11.2, 1.6, 0), one('benchgym', -4, -8.2), one('gearrack', 5, -11.2), one('gearrack', 7.6, -11.2 + 0, 0), one('locker', -8.6, -8, 1), one('locker', -8.6, -6.2, 1),
    // the commander's office and the meeting room
    one('mayordesk', 25.4, -8.2), one('officechair', 25.4, -9.6), one('flagstand', 28.8, -11), one('flagstand', 22, -11), one('painting', 25.4, -11.56), one('bookcase', 30.2, -6, 3), one('bookcase', 30.2, -4, 3), one('lounge', 23.8, -3.8, 0, { c: 3 }), one('globe', 29.4, -9.6), one('filing', 10, -11.2), one('filing', 10.7, -11.2), one('officedesk', 14.6, -8), one('officechair', 14.6, -9.1), one('computer', 14.6, -8, 2), one('bookcase', 17.4, -11.4), one('sofa_two_seat', 13.6, -2, 2),
    one('meeting', 16, 4.6), one('meeting', 23, 4.6), one('screens', 30.56, 5, 3), one('mapwall', 19.6, -0.88), one('podium', 28.4, 5, 3), ...palms([30, 11], [10, 11]), one('watercooler', 9.6, 9.6, 1), ...posters(9.12, 1, [3.4, 2])],
  lamps: lamps([-24, -15, 0, 15, 25], [-7, 6]), signs: [['ARMY', 0, 2.75, -2.36, 0, 0.62], ['COMMAND', -8.86, 2.95, 6.3, 1, 0.34], ['MEETING', 8.86, 2.95, 6.3, 3, 0.34]],
  spots: { duty: [0, 3.2], desk: [0, 3.2], reception: [0, 0.5], lockers: [-4.4, -9.8], office: [25.4, -6.9], meeting: [16, 2.6], storage: [6.2, -9.8], command: [-20, -1.6] },
});
const barracks = () => ({
  h: 2.9, front: [[-19, -3, 0.9, 2.4], [3, 19, 0.9, 2.4]], door: { x: 0, w: 2, h: 2.4 }, floor: OAK, tone: '#e4d8c2', wall: ['wall_plaster_white', '#f1ecdd'], trim: '#5a6145', wains: ['paint', '#6b7354'], ceil: 'beams', zones: [], walls: [],
  items: [...[-18.6, -14.4, -10.2, -6, 6, 10.2, 14.4, 18.6].flatMap((x, i) => [one('bunk', x, -4.6), one('footlocker', x, -2.9), ...(i % 2 ? [one('locker', x + (x < 0 ? 2.1 : -2.1), -5.7)] : [])]), ...[-18.6, -16, -13.4, -10.8, 10.8, 13.4, 16, 18.6].flatMap((x) => [one('bunk', x, 4.3, 2), one('footlocker', x, 2.6, 2)]), one('messtable', -6.6, 1.2), one('messtable', 6.6, 1.2), one('runner', 0, 1.2, 0), one('table_steel', 0, -4.2), one('officechair', 0, -5.2), one('bigclock', 0, -5.9), one('doormat', 0, 5), one('gearrack', -4.6, 5.4, 2), one('watercooler', 3.4, 5.4, 2), ...posters(-6, 0, [-3, 1], [3, 3]), one('pinboard', 20.6, 0, 3)],
  lamps: lamps([-14, 0, 14], [0]), signs: [], spots: { door2: [0, 3.2], bed: [-14.4, -2.2] },
});
const messhall = () => ({
  h: 4.2, front: [[-18.4, -3, 0.5, 3.6], [3, 18.4, 0.5, 3.6]], door: { x: 0, w: 3.6, h: 2.7 }, floor: 'floor_tile', tone: '#e6dfcd', wall: ['wall_plaster_white', '#f6f1e4'], trim: '#5a6145', wains: ['paint', '#6b7354'], ceil: 'raw', zones: [], walls: [...wallX(-6, -19.7, 19.7, [14, 16.4])],
  items: [...row('counter_long', 5, -10, -4, 3.05, 0), one('cooler', 6.6, -5.4), one('vending', 11.6, -5.4, 0, { c: 1 }), ...[-15.5, -9.5, 9.5, 15.5].flatMap((x) => [0.4, 4.6].map((z) => one('messtable', x, z))), one('messtable', -3.6, 2.4), one('messtable', 3.6, 2.4), one('table_steel', -12, -8.6), one('table_steel', -9, -8.6), one('sinkunit', -4, -9.3), one('sinkunit', -2.6, -9.3), one('cooler', 2, -9.2), one('shelfwall', 7, -9.62), one('crates', 11, -8.8), one('doormat', 0, 8.6), one('bigclock', 0, -5.9), one('screens', -16, -5.88), one('wallbanner', 17.6, -5.88), ...palms([-19, 9], [19, 9], [-2.6, 9], [2.6, 9]), one('pendants', -9, 2.4, 0, { c: 4.2 }), one('pendants', 9, 2.4, 0, { c: 4.2 })],
  lamps: lamps([-12, 0, 12], [-7.6, 3]), signs: [['CANTEEN', -4, 3.1, -5.86, 0, 0.44]], spots: { counter: [-4, -2.7], kitchen: [-10.4, -7.2] },
});
const armymed = () => ({
  h: 3.2, front: [[-15, -3, 0.8, 2.6], [3, 15, 0.8, 2.6]], door: { x: 0, w: 2.4, h: 2.5 }, floor: 'floor_slab', tone: '#dfe8e4', wall: ['wall_plaster_white', '#f4f8f6'], trim: '#1b7f4b', wains: ['paint', '#9dbfae'], ceil: 'tile', zones: [], walls: [...wallZ(-5, -6.7, 6.7, [1.4, 3.6]), ...wallZ(5, -6.7, 6.7, [1.4, 3.6])],
  items: [one('counter_long', 0, -1.6), one('medcab', -1.4, -6.35), one('medcab', 0, -6.35), one('medcab', 1.4, -6.35), one('seats', -4.4, 4.6, 1), one('leaflets', 4.5, 5, 3), one('doormat', 0, 5.6), ...palms([4.3, 0]), ...row('hbed', 4, -15.2, -5.2, 2.9, 0), ...row('monitor', 3, -13.7, -5.9, 2.9, 0), one('hbed', -15.6, 2.6, 1), one('sinkunit', -8, 6.3, 2), one('drip', -16, -3.6), one('exam', 9, -3), one('officedesk', 13.4, -4), one('officechair', 13.4, -5.1), one('medcab', 16.2, 0, 3), one('sinkunit', 8, -6.3), one('curtain', 7.4, 3), one('wheelchair', 14, 4.6, 3), one('trolley', 10.6, -3.4), one('bookcase', 11, -6.4)],
  lamps: lamps([-10, 0, 10], [0]), signs: [['MEDICAL', 0, 2.5, -6.6, 0, 0.36]], spots: { duty: [0, -0.4], beds: [0, 1, 2, 3].map((n) => [-15.2 + n * 2.9, -5.2]), exam: [9, -3] },
});
const armyarms = () => ({
  h: 3.3, front: [[-7.6, -3, 1.3, 2.4], [3, 7.6, 1.3, 2.4]], door: { x: 0, w: 1.8, h: 2.4 }, floor: 'slab', tone: '#a5a8a0', wall: ['wall_plaster_white', '#dcdccf'], trim: '#3c4331', wains: ['paint', '#565d43'], ceil: 'raw', zones: [], walls: [...wallX(-0.6, -8.7, -4.6), ...wallX(-0.6, -1.6, 1.6), ...wallX(-0.6, 4.6, 8.7), ...wallX(-0.6, 1.6, 2.4)],
  items: [one('till', -3.1, -0.6), ...[-7.3, -4.7, -2.1, 0.5, 3.1].map((x) => one('gunwall', x + 1, -5.58)), one('ammoshelf', -8.3, -3.4, 1), one('ammoshelf', 8.3, -3.4, 3), one('gearrack', 4.6, -4.8 + 2, 0), one('workbench', 0, -3), one('locker', -8.3, 2.4, 1), one('locker', 8.3, 2.4, 3), one('doormat', 0, 4.6), one('pinboard', 5.4, -0.44), one('mannequin', -6.4, 4.6, 0, { c: 6 }), one('mannequin', 6.4, 4.6, 0, { c: 6 })],
  lamps: lamps([-4, 4], [-3, 3]), signs: [['ISSUE', -3.1, 2.5, -0.44, 0, 0.3]], spots: { issue: [-3.1, 0.9], keeper: [-3.1, -1.9] },
});
export const ARMYROOMS = { armyhq, barracks, messhall, armymed, armyarms };
