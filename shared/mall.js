// Sunder Mall: six shops along a bright hall, a supermarket, a food court, and its own car park in front. Metres from the middle of the ground or of the building, the street on +z.
// Looks are drawn by client/src/engine/mall.js. All names are invented.
import { wallX, wallZ, row, one, palms, lamps } from './roomkit.js';
const PI = Math.PI;
export const UNITS = [
  { id: 'clothes', name: 'RANGOLI', sub: 'CLOTHES', color: '#a8246b', x: -12, z: -3.7, r: 1, w: 10.3 }, { id: 'shoes', name: 'PADUKA', sub: 'SHOES', color: '#8a4b1f', x: -12, z: 6.8, r: 1, w: 10.3 }, { id: 'books', name: 'KITABGHAR', sub: 'BOOKS AND TOYS', color: '#1f5f7a', x: -12, z: 17.4, r: 1, w: 10.3 },
  { id: 'electronics', name: 'BIJLI', sub: 'ELECTRONICS', color: '#1d3f8f', x: 12, z: -3.7, r: 3, w: 10.3 }, { id: 'sports', name: 'KHELO', sub: 'SPORTS', color: '#2f7a3f', x: 12, z: 6.8, r: 3, w: 10.3 }, { id: 'jewels', name: 'CHANDRA', sub: 'JEWELLERY', color: '#5a3a86', x: 12, z: 17.4, r: 3, w: 10.3 },
  { id: 'food', name: 'FOOD COURT', sub: '', color: '#c2571a', x: -6.1, z: -9, r: 0, w: 11.8 }, { id: 'market', name: 'ANNAPURNA FRESH', sub: '', color: '#2f8a3f', x: 6.1, z: -9, r: 0, w: 11.8 },
];
export const STALLS = ['DOSA CORNER', 'TANDOOR', 'CHAI BAR', 'SWEETS'];
// two rows with the way between them
export const MALLBAYS = [[17.8, PI], [30, 0]].flatMap(([z, h]) => Array.from({ length: 21 }, (_, i) => ({ x: (i - 10) * 2.9, z, h, len: 5.6, wid: 2.9 }))).map((b, i) => ({ n: i + 1, ...b }));
export const MALL = { x: 0, z: -18, w: 60, d: 46 };

export function mallPlan({ B, T, Pv, Pr, Lawn, Bed, Many, S }) {
  Pv(0, 0, 98, 88, 'pave_slab'); Pv(0, 9, 24, 7.6, 'pave_bond'); Pv(0, 23.9, 74, 18, 'asphalt'); for (const s of [-1, 1]) Pv(s * 33, 38.6, 8, 11.6, 'asphalt'); Pv(-39.6, -18, 17, 46, 'road'); Pv(-39.6, 9.6, 17, 9.4, 'road');
  B('mallhouse', MALL.x, MALL.z, MALL.w, MALL.d, 1, { room: 'mallhall', sign: 'SUNDER MALL', mat: 'wall_plaster_white', fh: 9, accent: '#c2571a' }); for (const s of [-1, 1]) S(s * 10.4 - 0.5, 5, s * 10.4 + 0.5, 8.4, 11);
  Pr('mallbays', 0, 23.9); for (const s of [-1, 1]) { Pr('arrow', s * 33 + 1.9, 38, 0); Pr('arrow', s * 33 - 1.9, 38, 2); Bed(s * 32.6, 17.8, 3, 5); T(s * 32.6, 17.8, 0.8, 1); Lawn(s * 14.4, 38.4, 27.6, 9.6, 's'); for (const x of [10, 25]) T(s * x, 38.8, 0.7, x & 1); Lawn(s * 43, 32, 11, 22, s > 0 ? 'e' : 'w'); for (const z of [26, 37]) T(s * 44, z, 1, z & 1); }
  for (const x of [-15.95, 1.45, 15.95]) { Pr('lampmall', x, 27.1, 1); S(x - 0.15, 26.95, x + 0.15, 27.25, 9); } Pr('mallpylon', 0, 40, 0); S(-1.6, 39.5, 1.6, 40.5, 10);
  Many('bollard', 8, -14, 12.6, 4, 0); for (const s of [-1, 1]) { for (const x of [15, 24]) { Bed(s * x, 8.4, 5, 2.2); T(s * x, 8.4, 0.8, 0); } Pr('bench', s * 19.5, 8.2, 0); Pr('bin', s * 11.8, 11.4); } Pr('bikes', 29, 9, 0);
  // the service yard on one side, a garden with tables on the other
  Pr('parked', -37, -12, 0, { v: 'van', c: 1 }); Pr('dock', -30.4, -26, 3); S(-32.4, -32, -30.1, -20, 1.2); for (const z of [-4, -1.4]) { Pr('dumpster', -46, z, 1); S(-47, z - 1, -45, z + 1, 1.5); } Pr('hatch', -35, -26, 1, { w: 10, d: 4 });
  Lawn(45.5, -18, 7, 46, 'e'); Lawn(37, -31.5, 9.6, 19, 'n'); for (const [x, z] of [[35, -17], [39, -14], [35, -10], [39, -6], [35.4, -2.6]]) { Pr('cafe', x, z, 0, { c: '#c2571a' }); S(x - 0.5, z - 0.5, x + 0.5, z + 0.5, 0.8, { low: true }); } for (const [x, z, k] of [[45, -4, 0], [45, -16, 1], [38, -30, 0], [45, -36, 1]]) T(x, z, 1, k);
}

const along = (t, n, x, z, d, r, o) => row(t, n, x, z, r % 2 ? 0 : d, r % 2 ? d : 0, r, o);
export const mallhall = () => ({
  h: 6.6, front: [[-9.4, -3.4, 0.1, 6], [3.4, 9.4, 0.1, 6]], door: { x: 0, w: 6, h: 3 }, floor: 'floor_slab', tone: '#f2ede2', wall: ['wall_plaster_white', '#f6f3ec'], trim: '#c9b48a', wains: ['paint', '#e6dfd2'], ceil: 'sky',
  zones: [['floor_oak', '#d9b48c', -20.9, -3.7, 17.4, 10.3], ['floor_carpet_wool', '#8f7f6c', -20.9, 6.8, 17.4, 10.3], ['floor_oak', '#b98d68', -20.9, 17.4, 17.4, 10.4], ['floor_concrete', '#8b929a', 20.9, -3.7, 17.4, 10.3], ['floor_concrete', '#9fb58c', 20.9, 6.8, 17.4, 10.3], ['floor_carpet_wool', '#4b3a63', 20.9, 17.4, 17.4, 10.4], ['floor_tile', '#f2efe6', 14.9, -15.8, 29.4, 13.5], ['floor_tile', '#e9c79f', -14.9, -15.8, 29.4, 13.5]],
  walls: [...wallX(-9, -29.7, -12), ...wallX(-9, 12, 29.7), ...wallZ(0, -22.7, -9), ...[1.55, 12.05].flatMap((z) => [...wallX(z, -29.7, -12), ...wallX(z, 12, 29.7)])],
  items: [...UNITS.map((u, i) => one('unitfront', u.x, u.z, u.r, { c: i })),
    // the hall: a car to win by looking, a fountain, green, places to sit
    one('turntable', 0, 11), one('mallfountain', 0, 0.8), ...[-5.2, 5.2].flatMap((x) => [-4.4, 5.6, 16].map((z) => one('trough', x, z, 1))), ...[-6.4, 6.4].flatMap((x) => [-4.4, 5.6, 16].map((z) => one('seats', x, z, x < 0 ? 3 : 1))), ...palms([-10.6, 21.8], [10.6, 21.8], [-3, 0.8], [3, 0.8]), one('totem', -4.6, 20), one('totem', 4.6, 20), one('doormat', 0, 21.4), one('atm', 11.2, 1.55, 3), one('atm', 11.2, 12.05, 3), one('vending', -11.3, 12.05, 1),
    // clothes
    ...[-26, -22, -18].flatMap((x) => [-5.6, -1.8].map((z, i) => one('clothesrack', x, z, 0, { c: i * 2 + 1 }))), one('clothesrack', -28.9, -3.7, 1, { c: 4 }), one('mannequin', -13.6, -6.8, 1, { c: 1 }), one('mannequin', -13.6, -5.4, 1, { c: 3 }), one('mannequin', -13.6, -0.8, 1, { c: 5 }), one('mirror', -24, 1.2, 2), one('till', -15.6, -7.9), one('mirror', -20, -8.7),
    // shoes
    ...along('shoewall', 5, -27.6, 1.86, 2.6, 0, { c: 1 }), ...along('shoewall', 5, -27.6, 11.74, 2.6, 2, { c: 3 }), one('shoewall', -29.4, 6.8, 1, { c: 5 }), one('seats', -22.4, 6.8), one('seats', -22.4, 7.5, 2), one('mirror', -25.4, 6.8, 1), one('till', -15.4, 10.2, 2),
    // books and toys
    ...along('bookcase', 6, -28.4, 12.4, 1.75, 0), ...along('bookcase', 6, -28.4, 22.3, 1.75, 2), ...[-26.5, -22.5].flatMap((x) => [16, 18.8].map((z) => one('bookcase', x, z, 0))), one('table_coffee_rect', -18, 17.4), one('globe', -14, 20.6), one('globe', -14, 14.2), one('till', -15.4, 21.4, 2), one('boxstack', -18, 20.4),
    // electronics
    ...[14.6, 18.2, 21.8, 25.4].map((x) => one('screens', x, -8.88)), ...[14.6, 18.2, 21.8].map((x) => one('screens', x, 1.44, 2)), ...[17, 20, 23].map((x) => one('showcase', x, -3.7)), one('arcade', 28.9, -6, 3), one('arcade', 28.9, -4.6, 3), one('jukebox', 28.9, -2.6, 3), one('till', 15.6, 0.4, 2),
    // sports
    ...along('gearrack', 4, 15.2, 1.95, 2.7, 0), ...along('gearrack', 3, 15.2, 11.66, 2.7, 2), one('benchgym', 21, 6.8), one('punchbag', 27, 5), one('trophies', 29.4, 9, 3), one('mannequin', 13.6, 4, 3, { c: 2 }), one('mannequin', 13.6, 9.6, 3, { c: 7 }), one('till', 25.4, 10.8, 2),
    // jewellery
    ...[16, 19, 22].flatMap((x) => [15, 19.6].map((z) => one('showcase', x, z))), one('lounge', 26.6, 17.4, 3, { c: 2 }), one('safe', 29, 22.28, 2), one('painting', 20, 12.16), one('painting', 24, 12.16), one('till', 17, 21.2, 2), ...palms([13.2, 13], [13.2, 21.8]),
    // supermarket
    ...along('cooler', 6, 3, -22.2, 2.5, 0, { c: 1 }), ...along('breadrack', 4, 18.6, -22.3, 2.6, 0), ...[6, 9.4, 12.8, 16.2, 19.6, 23].map((x, i) => one('goods', x, -17.6, 1, { c: i })), ...[6, 9.4, 12.8, 16.2, 19.6, 23].map((x, i) => one('goods', x, -14.8, 1, { c: i + 3 })), ...[-17.6, -14.8].flatMap((z, j) => [6, 9.4, 12.8, 16.2, 19.6, 23].map((x, i) => one('goods', x - 0.72, z, 3, { c: i + j + 1 }))), one('frieze', 8, -22.64, 0, { c: 1 }), one('frieze', 22, -22.64, 0, { c: 2 }), one('frieze', 29.64, -16, 3, { c: 0 }), one('frieze', -29.64, -16, 1, { c: 4 }), one('frieze', -21.5, -22.64, 0, { c: 3 }), one('frieze', -8.5, -22.64, 0, { c: 4 }), ...[-3.6, 3.6].flatMap((x, j) => [3.4, 8, 18].map((z, i) => one('mallbanner', x, z, 0, { c: i + j }))), one('goods_low', 27.6, -18.6, 1), one('goods_low', 27.6, -15.6, 1, { c: 2 }), one('fruitstand', 27.4, -11.4), one('fruitstand', 23, -11.4), one('spices', 18, -11), ...[4, 6.4, 8.8].map((x) => one('selfcheck', x, -10.9, 2)), one('till', 12, -10.4, 2), one('baskets', 1.1, -10.4),
    // food court
    ...STALLS.map((_, i) => one('foodstall', -25.8 + i * 6.4, -21.4, 0, { c: i })), ...[-27, -23, -19, -15, -11, -7].flatMap((x) => [-16.2, -12.6].map((z) => one('foodtable', x, z))), ...palms([-29, -10], [-1, -10.2], [-1, -18]), one('bin', -3.4, -12)].filter((q) => q.t !== 'bin'),
  block: UNITS.slice(0, 6).flatMap((u) => [-1, 1].map((s) => ({ x: u.x, z: u.z + s * 3.47, r: 1, size: [3.36, 0.14, 3.2] }))),
  cars: [['evsuv', 0, 11, 0.5, 2]],
  lamps: lamps([-21, 21], [-3.7, 6.8, 17.4]).concat([[0, 14], [0, -2], [-15, -15], [15, -15]]), signs: [],
  spots: { duty: [0, 18.4], till: [6.4, -12.6], shelves: [[7.5, -16.2], [14.3, -16.2], [21.1, -16.2], [10, -20.6], [-19.4, -19.2], [-13, -19.2], [-25.8, -19.2], [-6.6, -19.2]], atm: [10, 1.55], units: [[-15.6, -6.6], [-15.4, 8.8], [-15.4, 20], [15.6, -1], [25.4, 9.4], [17, 20]] },
});
