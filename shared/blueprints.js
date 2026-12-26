// Ready homes: lists of ordinary pieces, so anything placed this way can be moved, sold or changed later.
import { priceOf, ITEM } from './catalog.js';
import { problem, replaces, cleanPiece } from './build.js';

// floor cells and outer walls of a rectangle. x lines are even numbers, z lines are odd numbers.
function shell(o) {
  const { x0, x1, z0, z1, l = 0, floor, wall, open = {}, c = 0 } = o, out = [];
  if (floor) for (let x = x0 + 1; x < x1; x += 2) for (let z = z0 + 1; z < z1; z += 2) if (!(o.hole && x > o.hole[0] && x < o.hole[2] && z > o.hole[1] && z < o.hole[3])) out.push({ t: floor, x, z, l });
  const edge = (side, k, p) => out.push({ t: open[`${side}${k}`] || wall, l, c, ...p });
  for (let x = x0 + 1, k = 0; x < x1; x += 2, k++) { edge('n', k, { x, z: z0, r: 0 }); edge('s', k, { x, z: z1, r: 0 }); }
  for (let z = z0 + 1, k = 0; z < z1; z += 2, k++) { edge('w', k, { x: x0, z, r: 1 }); edge('e', k, { x: x1, z, r: 1 }); }
  return out;
}
const path = (x, z0, z1) => { const o = []; for (let z = z0; z <= z1; z += 2) o.push({ t: 'floor_paving', x, z, l: 0 }); return o; };

const cottage = () => [
  ...shell({ x0: -4, x1: 4, z0: -3, z1: 5, floor: 'floor_oak', wall: 'wall_brick', open: { s1: 'wall_door_brick', s0: 'wall_window_brick', s3: 'wall_window_brick', e1: 'wall_window_brick', w1: 'wall_window_brick', n2: 'wall_window_brick' } }),
  { t: 'roof_gable_slate', x: 0, z: 1, l: 0, r: 0, w: 4, d: 4 },
  ...path(-1, 6, 16),
  { t: 'bed_single', x: 3, z: -1.5, l: 0, r: 0 }, { t: 'nightstand', x: 1.75, z: -2.5, l: 0, r: 0 },
  { t: 'sofa_two_seat', x: 3.25, z: 2.5, l: 0, r: 3 }, { t: 'table_coffee_rect', x: 1.75, z: 2.5, l: 0, r: 0 },
  { t: 'counter', x: -3.25, z: -2.5, l: 0, r: 0 }, { t: 'counter_sink', x: -2.25, z: -2.5, l: 0, r: 0 }, { t: 'stove', x: -1.25, z: -2.5, l: 0, r: 0 },
  { t: 'lamp_floor', x: 3.5, z: 4.5, l: 0, r: 0 }, { t: 'tree_oak', x: 8, z: 10, l: 0, r: 0 }, { t: 'mailbox', x: 1, z: 15.5, l: 0, r: 0 },
];
const modern = () => [
  ...shell({ x0: -8, x1: 6, z0: -5, z1: 5, floor: 'floor_walnut', wall: 'wall_whitebrick', open: { s0: 'wall_glass', s1: 'wall_glass', s2: 'wall_glass', s4: 'wall_door_white', s6: 'wall_window_white', e3: 'wall_window_white', e1: 'wall_window_white', n1: 'wall_window_white', n5: 'wall_window_white', w2: 'wall_glass' } }),
  ...[-4, -2, 0, 2].map((z, k) => ({ t: k === 2 ? 'wall_arch' : 'wall_plaster', x: 2, z, l: 0, r: 1, c: 1 })), { t: 'wall_plaster', x: 2, z: 4, l: 0, r: 1, c: 1 },
  { t: 'roof_flat', x: -1, z: 0, l: 0, r: 0, w: 7, d: 5 },
  ...path(1, 6, 16),
  { t: 'sofa_three_seat', x: -5, z: 0.25, l: 0, r: 0 }, { t: 'table_coffee_round', x: -5, z: 2, l: 0, r: 0 }, { t: 'chair_arm_modern', x: -7.25, z: 2.5, l: 0, r: 1 }, { t: 'rug_large', x: -5, z: 2, l: 0, r: 0, c: 1 },
  { t: 'counter', x: -7.5, z: -3.5, l: 0, r: 1 }, { t: 'counter_sink', x: -7.5, z: -2.5, l: 0, r: 1 }, { t: 'fridge', x: -7.25, z: -4.5, l: 0, r: 1 }, { t: 'stove', x: -5.25, z: -4.5, l: 0, r: 0 }, { t: 'counter', x: -6.25, z: -4.5, l: 0, r: 0 },
  { t: 'table_dining', x: -2, z: -3, l: 0, r: 0 }, { t: 'chair_dining', x: -2.5, z: -2, l: 0, r: 2 }, { t: 'chair_dining', x: -1.5, z: -2, l: 0, r: 2 }, { t: 'chair_dining', x: -2.5, z: -4, l: 0, r: 0 }, { t: 'chair_dining', x: -1.5, z: -4, l: 0, r: 0 },
  { t: 'bed_double', x: 4.75, z: -3.5, l: 0, r: 0 }, { t: 'nightstand', x: 3.5, z: -4.5, l: 0, r: 0 }, { t: 'wardrobe', x: 3, z: 4.5, l: 0, r: 2 },
  { t: 'plant_floor_tall', x: 1.25, z: 4.25, l: 0, r: 0 }, { t: 'light_pendant_modern', x: -2, z: -3, l: 0, r: 0 }, { t: 'lamp_floor', x: -7.5, z: 0.75, l: 0, r: 0 },
  { t: 'tree_birch', x: -9, z: 11, l: 0, r: 0 }, { t: 'tree_oak', x: 8, z: 11, l: 0, r: 0 }, { t: 'mailbox', x: 3, z: 15.5, l: 0, r: 0 }, { t: 'lamp_garden', x: -0.5, z: 8, l: 0, r: 0 },
];
const family = () => {
  const hole = [-6, -5, -4, -1];
  return [
    ...shell({ x0: -6, x1: 6, z0: -5, z1: 5, floor: 'floor_parquet', wall: 'wall_brick', open: { s3: 'wall_door_brick', s1: 'wall_window_brick', s5: 'wall_window_brick', s0: 'wall_window_brick', e1: 'wall_window_brick', e3: 'wall_window_brick', w3: 'wall_window_brick', n2: 'wall_window_brick', n4: 'wall_window_brick' } }),
    ...shell({ x0: -6, x1: 6, z0: -5, z1: 5, l: 1, hole, floor: 'floor_oak', wall: 'wall_plaster', open: { s1: 'wall_window', s2: 'wall_window', s4: 'wall_window', e1: 'wall_window', e3: 'wall_window', w3: 'wall_window', n2: 'wall_window', n4: 'wall_window' } }),
    { t: 'stairs_oak', x: -5, z: -3, l: 0, r: 2 },
    ...[-4, -2, 0, 2].map((z, k) => ({ t: k === 2 ? 'wall_arch' : 'wall_plaster', x: 0, z, l: 1, r: 1, c: 1 })), { t: 'wall_plaster', x: 0, z: 4, l: 1, r: 1, c: 1 },
    { t: 'roof_hip_clay', x: 0, z: 0, l: 1, r: 0, w: 6, d: 5 },
    ...path(1, 6, 16),
    { t: 'sofa_three_seat', x: 4.25, z: 2.75, l: 0, r: 3 }, { t: 'table_coffee_rect', x: 2.75, z: 2.75, l: 0, r: 0 }, { t: 'chair_arm_classic', x: -3, z: 4, l: 0, r: 2 }, { t: 'fireplace', x: -5.5, z: 2, l: 0, r: 1 },
    { t: 'counter', x: 1.5, z: -4.5, l: 0, r: 0 }, { t: 'counter_sink', x: 2.5, z: -4.5, l: 0, r: 0 }, { t: 'counter', x: 3.5, z: -4.5, l: 0, r: 0 }, { t: 'stove', x: 4.5, z: -4.5, l: 0, r: 0 }, { t: 'fridge', x: 5.5, z: -3.5, l: 0, r: 3 },
    { t: 'table_dining', x: 1.5, z: -1.75, l: 0, r: 0 }, { t: 'chair_dining', x: 1, z: -0.75, l: 0, r: 2 }, { t: 'chair_dining', x: 2, z: -0.75, l: 0, r: 2 }, { t: 'chair_dining', x: 1, z: -2.75, l: 0, r: 0 }, { t: 'chair_dining', x: 2, z: -2.75, l: 0, r: 0 },
    { t: 'bed_double', x: 4.5, z: -3.5, l: 1, r: 0 }, { t: 'nightstand', x: 3.25, z: -4.5, l: 1, r: 0 }, { t: 'wardrobe', x: 1.25, z: -4.5, l: 1, r: 0 }, { t: 'rug_large', x: 3, z: 0.5, l: 1, r: 0, c: 7 },
    { t: 'desk', x: 5.5, z: 3.5, l: 1, r: 3 }, { t: 'bed_single', x: -5.25, z: 3.75, l: 1, r: 0 }, { t: 'toilet', x: -2, z: -4.5, l: 1, r: 0 }, { t: 'basin', x: -1, z: -4.5, l: 1, r: 0 },
    { t: 'tree_oak', x: 9, z: 11, l: 0, r: 0 }, { t: 'tree_oak', x: -9, z: 9, l: 0, r: 0 }, ...[-11, -9, -7, -5, -3, 5, 7, 9, 11].map((x) => ({ t: 'hedge', x, z: 16.5, l: 0, r: 0 })), { t: 'mailbox', x: 3, z: 15.5, l: 0, r: 0 },
  ];
};

// short ways to write the rest: a wall along z (at x) or along x (at z), with openings by number, and pieces on one level
const alongZ = (x, z0, z1, l, t, open = {}, c = 0) => { const o = []; for (let z = z0 + 1, k = 0; z < z1; z += 2, k++) o.push({ t: open[k] || t, x, z, l, r: 1, c }); return o; };
const alongX = (z, x0, x1, l, t, open = {}, c = 0) => { const o = []; for (let x = x0 + 1, k = 0; x < x1; x += 2, k++) o.push({ t: open[k] || t, x, z, l, r: 0, c }); return o; };
const put = (l, ...list) => list.map(([t, x, z, r = 0, c = 0]) => ({ t, x, z, l, r, c }));
const windows = (t, ...keys) => Object.fromEntries(keys.map((k) => [k, t]));
const row = (t, z, r, ...xs) => xs.map((x) => ({ t, x, z, l: 0, r }));

const cabin = () => [
  ...shell({ x0: -4, x1: 4, z0: -5, z1: 1, floor: 'floor_oak', wall: 'wall_timber', open: { s0: 'wall_glass', s1: 'wall_door_glass', s2: 'wall_glass', ...windows('wall_window_timber', 's3', 'e1', 'w1') } }),
  { t: 'roof_shed_slate', x: 0, z: -2, l: 0, r: 0, w: 4, d: 3 },
  ...[-3, -1, 1, 3].flatMap((x) => [2, 4].map((z) => ({ t: 'floor_deck', x, z, l: 0 }))), ...path(-1, 6, 16),
  ...put(0, ['bed_single', 3.25, -3.75], ['nightstand', 2.25, -4.5], ['lamp_table', 2.25, -4.5], ['counter', -3.25, -4.5], ['counter_sink', -2.25, -4.5], ['stove', -1.25, -4.5], ['cabinet_wall', -3.25, -4.75], ['table_cafe_round', -3, -1.5], ['chair_shell_stacking', -3, -0.5, 2], ['chair_shell_stacking', -3, -2.5], ['shelf_display_oak', 0.75, -4.5], ['rug_round', 1.5, -1.25, 0, 3], ['chair_lounge_midcentury', 3, -1, 3], ['light_pendant_modern', -3, -1.5], ['toilet', -0.25, -4.5],
    ['sunbed', 3, 3.75, 0, 7], ['outdoor_table_set', -3.25, 3.5], ['barbecue', 6, 3], ['flower_bed', 3, 6, 0, 4], ['flower_bed', -5, 6, 0, 3], ['tree_birch', 8, 8], ['tree_birch', -9, 9], ['tree_oak', -8, -10], ['mailbox', 1, 15.5], ['lamp_garden', 0.5, 9]),
];
const bungalow = () => [
  ...shell({ x0: -8, x1: 8, z0: -5, z1: 5, floor: 'floor_terrazzo', wall: 'wall_clay', open: { s3: 'wall_door_clay', ...windows('wall_window_clay', 's1', 's5', 's6', 'e1', 'e3', 'n1', 'n3', 'n6', 'w1', 'w3') } }),
  ...alongZ(2, -5, 5, 0, 'wall_plaster', { 1: 'wall_arch', 3: 'wall_arch' }, 1), ...alongX(-1, 2, 8, 0, 'wall_plaster', {}, 1), ...alongX(-1, -8, -4, 0, 'wall_plaster', {}, 1), ...alongZ(-4, -5, -1, 0, 'wall_plaster', { 1: 'wall_arch' }, 1),
  { t: 'roof_hip_clay', x: 0, z: 0, l: 0, r: 0, w: 8, d: 5 }, ...path(-1, 6, 16),
  ...put(0, ['bed_double', 5, -3.75], ['nightstand', 6.25, -4.5], ['nightstand', 3.75, -4.5], ['wardrobe', 7.5, -2, 3], ['bed_bunk', 7.25, 3.75], ['desk', 5, 0, 0], ['chair_desk', 5, 1, 2], ['dresser', 3.25, 4.5, 2], ['rug_round', 5, 2.5, 0, 7],
    ['toilet', -7.5, -2, 1], ['basin', -6.5, -4.5], ['shower', -4.75, -4.25], ['washing_machine', -7.5, -4.5, 1],
    ['counter', -3.25, -4.5], ['counter_sink', -2.25, -4.5], ['counter', -1.25, -4.5], ['stove', -0.25, -4.5], ['fridge', 1.25, -4.25], ['fruit_bowl', -3.25, -4.5], ['table_round', -1.5, -1.5], ['chair_dining', -1.5, -0.25, 2], ['chair_dining', -1.5, -2.75], ['chair_dining', -2.75, -1.5, 1], ['chair_dining', -0.25, -1.5, 3], ['light_pendant_industrial', -1.5, -1.5],
    ['sofa_corner', -6.5, 2.25, 1], ['table_coffee_round', -4.25, 2.75], ['cabinet_wood_modern', -4, -0.5], ['tv', -4, -0.5], ['bookcase', 1.75, 4, 3], ['plant_floor_tall', -7.25, 4.25],
    ['tree_oak', 9, 10], ['tree_oak', -9, 11], ['flower_bed', -5, 6, 0, 3], ['flower_bed', 5, 6, 0, 4], ['fountain', 5, 11], ['bench_painted', 5, 13.5, 2], ['mailbox', 1, 15.5]),
  ...row('gate_post', 16.5, 0, -11, -9, -7, -5, -3, 3, 5, 7, 9, 11),
];
const town = () => { const W = windows('wall_window_white', 's0', 's1', 's2', 's3', 'n1', 'n2'); return [
  ...shell({ x0: -4, x1: 4, z0: -7, z1: 3, floor: 'floor_walnut', wall: 'wall_whitebrick', open: { s2: 'wall_door_white', ...windows('wall_window_white', 's0', 's1', 'n0', 'n1') } }),
  ...shell({ x0: -4, x1: 4, z0: -7, z1: 3, l: 1, hole: [2, -7, 4, -3], floor: 'floor_oak', wall: 'wall_whitebrick', open: W }), ...shell({ x0: -4, x1: 4, z0: -7, z1: 3, l: 2, hole: [-4, -7, -2, -3], floor: 'floor_oak', wall: 'wall_whitebrick', open: W }),
  { t: 'stairs_oak', x: 3, z: -5, l: 0, r: 2 }, { t: 'stairs_oak', x: -3, z: -5, l: 1, r: 2 }, { t: 'roof_gable_slate', x: 0, z: -2, l: 2, r: 0, w: 4, d: 5 }, ...path(1, 4, 16),
  ...alongX(-1, -4, 4, 1, 'wall_plaster', { 1: 'wall_arch' }, 1), ...alongX(-1, -4, 4, 2, 'wall_plaster', { 1: 'wall_arch' }, 1),
  ...put(0, ['counter', -3.25, -6.5], ['counter_sink', -2.25, -6.5], ['counter', -1.25, -6.5], ['stove', -0.25, -6.5], ['fridge', 1.25, -6.5], ['microwave', -1.25, -6.5], ['table_dining', -2.5, -4, 0], ['chair_dining', -3, -3, 2], ['chair_dining', -2, -3, 2], ['chair_dining', -3, -5], ['chair_dining', -2, -5], ['sofa_three_seat', -3.25, 0.75, 1], ['table_coffee_rect', -1.75, 0.75], ['fireplace', 3.5, 0, 3], ['rug_large', -1.5, 0.75, 1, 4], ['clock_wall', -3.75, -4, 1], ['tree_birch', 8, 9], ['tree_oak', -8, 11], ['flower_bed', -3, 4, 0, 4], ['mailbox', 3, 15.5], ['bench_painted', -6.5, 4.5]),
  ...put(1, ['bed_double', -2.75, 1.5], ['wardrobe', 3, 2.5, 2], ['nightstand', -1.5, 0.5], ['toilet', 1.25, -6.5], ['basin_double', -0.75, -6.5], ['bathtub', 0, -2, 0], ['towel_rail', 3.75, -2, 3, 6]),
  ...put(2, ['bed_single', -3.25, 1.75], ['desk', 3.5, 1.75, 3], ['computer', 3.5, 1.75, 3], ['chair_desk', 2.75, 1.75, 1], ['bookcase', 3.75, -4.5, 3], ['piano', 1, -6.5], ['guitar', 3.25, -6.25], ['rug_round', 1, -4, 0, 9]),
  ...row('hedge', 16.5, 0, -11, -9, -7, -5, -3, 5, 7, 9, 11),
]; };
const farm = () => [
  ...shell({ x0: -6, x1: 6, z0: -7, z1: 5, floor: 'floor_oak', wall: 'wall_stone', open: { s2: 'wall_door_stone', ...windows('wall_window_stone', 's0', 's4', 's5', 'e1', 'e4', 'w1', 'w4', 'n1', 'n4') } }),
  ...shell({ x0: -6, x1: 6, z0: -7, z1: 5, l: 1, hole: [4, -7, 6, -3], floor: 'floor_walnut', wall: 'wall_timber', open: windows('wall_window_timber', 's1', 's2', 's4', 'e1', 'e4', 'w1', 'w4', 'n1', 'n3') }),
  { t: 'stairs_stone', x: 5, z: -5, l: 0, r: 2 }, { t: 'roof_gable_clay', x: 0, z: -1, l: 1, r: 0, w: 6, d: 6 },
  ...alongX(-1, -6, 6, 1, 'wall_plaster', { 2: 'wall_arch', 5: 'wall_arch' }, 1), ...alongZ(0, -1, 5, 1, 'wall_plaster', { 0: 'wall_arch' }, 1),
  ...[-5, -3, -1, 1, 3, 5].map((x) => ({ t: 'floor_deck', x, z: 6, l: 0 })), ...path(-1, 8, 16),
  ...put(0, ['fireplace', -5.5, 2, 1], ['chair_arm_classic', -4, 3.75, 2], ['sofa_three_seat', -2, 2, 3], ['table_coffee_industrial', -3.75, 2], ['bookcase', -5.75, -0.5, 1], ['piano', 3, 4.5, 2], ['counter', -5.25, -6.5], ['counter_sink', -4.25, -6.5], ['counter', -3.25, -6.5], ['stove', -2.25, -6.5], ['cabinet_wall', -5.25, -6.75], ['fridge', -0.75, -6.25], ['table_dining', 1.5, -3], ['chair_dining', 1, -2, 2], ['chair_dining', 2, -2, 2], ['chair_dining', 1, -4], ['chair_dining', 2, -4], ['chandelier', 1.5, -3], ['rug_large', -3.5, 2.25, 1, 4],
    ['bench_painted', 3, 5.75], ['planter_box_long', 5, 6.5], ['shed', 9.5, -13], ['dog_house', 9, 2, 0, 4], ['swing', -8.75, -11], ['slide', -5.5, -11], ['trampoline', 0, -12], ['tree_oak', 9, 10], ['tree_oak', -9, 9], ['tree_birch', 5, -14], ['mailbox', 1, 15.5]),
  ...put(1, ['bed_double', -3.25, 3.75, 2], ['nightstand', -4.5, 4.5, 2], ['wardrobe', -5.5, 0.5, 1], ['bed_bunk', 5.25, 3.75], ['desk', 1, 4.5, 2], ['chair_desk', 1, 3.5], ['toilet', -5.5, -3, 1], ['bathtub', -4.5, -6.5], ['basin', -2.5, -6.5], ['dresser', 0.75, -6.5], ['rug_round', 3, 2, 0, 11]),
  ...row('fence', 16.5, 0, -11, -9, -7, -5, -3, 1, 3, 5, 7, 9, 11), ...[-15, -13, -11, -9, -7, -5, -3, -1, 1, 3, 5, 7, 9, 11, 13, 15].flatMap((z) => [-11.75, 11.75].map((x) => ({ t: 'fence', x, z, l: 0, r: 1 }))),
];
const villa = () => [
  ...shell({ x0: -10, x1: 6, z0: -3, z1: 7, floor: 'floor_marble', wall: 'wall_concrete', open: { s0: 'wall_glass', s1: 'wall_glass', s2: 'wall_glass', s3: 'wall_glass', s5: 'wall_door_concrete', s7: 'wall_window_strip', n0: 'wall_glass', n1: 'wall_glass', n2: 'wall_door_glass', n3: 'wall_glass', n6: 'wall_window_strip', e1: 'wall_window_strip', e3: 'wall_window_strip', w1: 'wall_glass', w3: 'wall_window_strip' } }),
  ...shell({ x0: -10, x1: 6, z0: -3, z1: 7, l: 1, hole: [4, -3, 6, 1], floor: 'floor_walnut' }).filter((q) => q.t && q.x < 0), ...[1, 3, 5].flatMap((x) => [-2, 0, 2, 4, 6].map((z) => ({ t: 'floor_deck', x, z, l: 1 }))).filter((q) => !(q.x === 5 && q.z < 1)),
  ...alongX(-3, -10, 0, 1, 'wall_whitebrick', { 1: 'wall_glass', 3: 'wall_window_white' }), ...alongX(7, -10, 0, 1, 'wall_whitebrick', { 0: 'wall_glass', 1: 'wall_glass', 3: 'wall_glass', 4: 'wall_glass' }), ...alongZ(-10, -3, 7, 1, 'wall_whitebrick', { 1: 'wall_window_white', 3: 'wall_window_white' }), ...alongZ(0, -3, 7, 1, 'wall_whitebrick', { 1: 'wall_door_glass', 3: 'wall_glass' }), ...alongZ(-4, -3, 7, 1, 'wall_plaster', { 1: 'wall_arch' }, 1), ...alongX(1, -10, -4, 1, 'wall_plaster', { 2: 'wall_arch' }, 1),
  ...alongX(7, 0, 6, 1, 'wall_rail'), ...alongX(-3, 0, 6, 1, 'wall_rail'), ...alongZ(6, -3, 7, 1, 'wall_rail'), { t: 'stairs_stone', x: 5, z: -1, l: 0, r: 2 }, { t: 'roof_solar', x: -5, z: 2, l: 1, r: 0, w: 5, d: 5 }, ...path(1, 8, 16),
  ...[-9, -7, -5, -3, -1, 1].flatMap((x) => [-4, -6].map((z) => ({ t: 'floor_deck', x, z, l: 0 }))),
  ...put(0, ['sofa_corner', -8.25, 5, 2], ['table_coffee_round', -8, 2.75], ['cabinet_wood_modern', -9.5, 0.75, 1], ['tv', -9.5, 0.75, 1], ['rug_large', -7.75, 3, 0, 10], ['island', -3.25, 0], ['stool_bar_metal', -4, 1, 2], ['stool_bar_metal', -3.25, 1, 2], ['stool_bar_metal', -2.5, 1, 2], ['light_pendant_modern', -3.75, 0], ['light_pendant_modern', -2.75, 0], ['counter', 0.75, -2.5], ['counter_sink', 1.75, -2.5], ['stove', -0.25, -2.5], ['fridge', 3, -2.5], ['coffee_maker', 0.75, -2.5], ['table_dining', -3, 4.25], ['chair_dining', -3.5, 5.25, 2], ['chair_dining', -2.5, 5.25, 2], ['chair_dining', -3.5, 3.25], ['chair_dining', -2.5, 3.25], ['chandelier', -3, 4.25], ['pool_table', 3.75, 4.5, 1], ['aquarium', 5.5, 2.25, 3], ['plant_floor_tall', -9.25, 6.5],
    ['pool', -4, -10], ['sunbed', -8, -5.5, 2, 7], ['sunbed', -6.5, -5.5, 2, 7], ['parasol', -7.25, -6.5, 0, 7], ['barbecue', 1.25, -6.25], ['hot_tub', 5, -8], ['statue', 5, 12], ['tree_birch', 9, 9], ['tree_oak', -9, 12], ['tree_oak', 9, -13], ['lamp_garden', -0.5, 10], ['lamp_garden', 2.5, 13], ['mailbox', 3, 15.5]),
  ...put(1, ['bed_double', -7, -1.75], ['nightstand', -8.25, -2.5], ['nightstand', -5.75, -2.5], ['wardrobe', -9.5, 0, 1], ['bathtub', -9, 5.75, 1], ['basin_double', -6.5, 1.5], ['toilet', -4.5, 5, 3], ['shower', -7, 6.25], ['desk', -3.5, 5, 1], ['computer', -3.5, 5, 1], ['chair_desk', -2.75, 5, 3], ['bookcase', -3.75, 2.5, 1], ['treadmill', -1.25, -1.5], ['weights', -3, -1.75], ['outdoor_table_set', 2, 4], ['planter_box_long', 2, 6.5], ['planter_box_low', 4.5, 6.5]),
  ...row('hedge', 16.5, 0, -11, -9, -7, -5, -3, 5, 7, 9, 11),
];

function finish(id, name, note, list) {
  const placed = [];
  list.forEach((q, k) => {
    const p = cleanPiece(q);
    if (!p) throw new Error(`${id}: bad piece ${k} ${JSON.stringify(q)}`);
    const why = problem(placed, p) || (replaces(placed, p) && 'two pieces in one place');
    if (why) throw new Error(`${id}: ${JSON.stringify(q)} ${why}`);
    placed.push({ ...p, id: -1 - k });
  });
  return { id, name, note, pieces: placed.map(({ id: _, ...p }) => p), price: placed.reduce((s, p) => s + priceOf(p), 0) };
}
export const BLUEPRINTS = [
  finish('cottage', 'Brick cottage', 'One room, furnished', cottage()),
  finish('cabin', 'Timber cabin', 'One room and a sun deck', cabin()),
  finish('modern', 'Glass bungalow', 'Open living space and a bedroom', modern()),
  finish('bungalow', 'Clay bungalow', 'Two bedrooms and a fountain', bungalow()),
  finish('town', 'Town house', 'Three narrow floors', town()),
  finish('family', 'Family house', 'Two floors, two bedrooms', family()),
  finish('farm', 'Farmhouse', 'Stone and timber, with a play garden', farm()),
  finish('villa', 'City villa', 'Pool, roof terrace and solar roof', villa()),
];
export const itemName = (t) => ITEM[t]?.name || t;
