import { ROOMS, roomShape } from './rooms.js';

// The city map, worked out from numbers alone. The server and the browser both use this file,
// so a plot, a road or a hospital door is in the same place for everyone.
export const P = 96; // distance between two road centre lines, metres
export const ROAD_HALF = 5; // half of the carriageway
export const WALK = 3; // pavement width
export const INNER = P / 2 - ROAD_HALF - WALK; // 40: half of the land inside a block
export const LAND = 0.12; // blocks stand one kerb above the road
export const LANE = 2.5; // lane centre from the road centre line
export const SIDE = 1; // 1 = drive on the left, -1 = drive on the right
export const MIN_RINGS = 3; // homes and work start in the inner 7 x 7 blocks and move outwards with the number of citizens
export const SPARE_RINGS = 2; // two more rings of streets around them, so the city's edge is never next to your job: 11 x 11 blocks on the first day
export const PLOTS_PER_BLOCK = 6;
export const PLOT = { w: 24, d: 34, cell: 2, levels: 3, levelH: 3, base: 0.15 };
export const SPAWN = { x: 0, z: 27, h: 0 };

export const hash2 = (a, b, s = 0) => {
  let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(s, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

// rooms that exist once and are used by many, each in their own dimension: they stand far outside the city, one per block along x
export const CELLS = { j: 64, 2: { room: 'hallway', w: 12, d: 4.6 } };
export const inCell = (x, z) => Math.abs(z - CELLS.j * P) < P / 2;
const CORE = {
  '0,0': 'cityhall', '0,-1': 'hospital', '1,0': 'police', '-1,0': 'roads', '1,-1': 'fire',
  '-1,-1': 'market', '0,1': 'park', '-1,1': 'dealer', '1,1': 'bank', '-2,-2': 'school', '2,2': 'sports', '-2,2': 'works', '2,-2': 'station',
};
export const BLOCK_NAMES = {
  cityhall: 'City Hall', hospital: 'City Hospital', police: 'Police Headquarters', roads: 'Roads & Traffic Depot', fire: 'Fire Station',
  market: 'Market Row', park: 'Central Park', dealer: 'Motor House', offices: 'Business District', bank: 'City Bank', school: 'City School', sports: 'Sports Ground', works: 'Water & Power Works', station: 'Bus & Taxi Station', garden: 'Neighbourhood Garden', homes: 'Homes',
};
export function blockType(i, j) {
  if (j === CELLS.j) return 'cell';
  const c = CORE[`${i},${j}`];
  if (c) return c;
  const r = Math.max(Math.abs(i), Math.abs(j));
  if (r === 2 && Math.abs(i) === 2 && Math.abs(j) === 2) return 'offices';
  if (r > 2 && hash2(i, j, 5) < 0.1) return hash2(i, j, 5) < 0.05 ? 'offices' : 'garden'; // neither holds plots, so plot numbers never move
  return 'homes';
}

let beyond = null; // what lies outside the last road, set by edge.js
export const setBeyond = (f) => { beyond = f; };

/* ---------- plots: number 0, 1, 2 ... going outward from the centre, without end ---------- */
/* ---------- bus lines: two loops that keep their stops on the left. out = the side of the block the stop is on ---------- */
const stopAt = (line, i, j, u, v, name) => ({ line, i, j, out: [u, v], name, x: i * P + u * (P / 2 - 3.1), z: j * P + v * (P / 2 - 3.1), wait: { x: i * P + (u ? u * (INNER + 1.9) : 6), z: j * P + (v ? v * (INNER + 1.9) : 6) } });
export const STOPS = [
  stopAt(1, 1, -1, 0, -1, 'Fire Station'), stopAt(1, 0, -1, 0, -1, 'City Hospital'), stopAt(1, -1, -1, 0, -1, 'Market Row'), stopAt(1, -1, 0, -1, 0, 'Roads Depot'), stopAt(1, -1, 1, 0, 1, 'Motor House'), stopAt(1, 0, 1, 0, 1, 'Central Park'), stopAt(1, 1, 1, 0, 1, 'City Bank'), stopAt(1, 1, 0, 1, 0, 'Police Headquarters'),
  stopAt(2, 2, -2, 0, -1, 'Bus & Taxi Station'), stopAt(2, 0, -2, 0, -1, 'North Homes'), stopAt(2, -2, -2, 0, -1, 'City School'), stopAt(2, -2, 0, -1, 0, 'West Homes'), stopAt(2, -2, 2, 0, 1, 'Water & Power Works'), stopAt(2, 0, 2, 0, 1, 'South Homes'), stopAt(2, 2, 2, 0, 1, 'Sports Ground'), stopAt(2, 2, 0, 1, 0, 'East Homes'),
].map((s, id) => ({ ...s, id }));

const homeBlocks = [];
let ringDone = 1;
function growTo(count) {
  while (homeBlocks.length * PLOTS_PER_BLOCK <= count) {
    const r = ++ringDone;
    const ring = [];
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r && blockType(i, j) === 'homes') ring.push([i, j]);
    ring.sort((a, b) => (a[0] ** 2 + a[1] ** 2) - (b[0] ** 2 + b[1] ** 2) || a[1] - b[1] || a[0] - b[0]);
    homeBlocks.push(...ring);
  }
}
export function plotInfo(idx) {
  growTo(idx);
  const [i, j] = homeBlocks[Math.floor(idx / PLOTS_PER_BLOCK)];
  const k = idx % PLOTS_PER_BLOCK;
  const col = k % 3, south = k < 3;
  const x = i * P + (col - 1) * 26.5, z = j * P + (south ? 1 : -1) * (INNER - PLOT.d / 2);
  return { idx, i, j, x, z, rot: south ? 0 : 2, address: `${houseNo((i * 3 + col) * 2 + (south ? 1 : 0))} ${streetName(j + (south ? 0 : -1))}` };
}
const houseNo = (n) => (n >= 0 ? n + 1 : `W${-n}`);
export const ringOfPlot = (idx) => { const p = plotInfo(idx); return Math.max(Math.abs(p.i), Math.abs(p.j)); };
// the rings where people live and work, and the size of the whole city. Neither moves a plot: plot numbers count outwards from the centre
export const busyRings = (plots) => Math.max(MIN_RINGS, plots > 0 ? ringOfPlot(plots - 1) + 1 : 0);
export const ringsFor = (plots) => busyRings(plots) + SPARE_RINGS;
const plotsByBlock = new Map();
export function plotsOfBlock(i, j) {
  const key = `${i},${j}`;
  if (!plotsByBlock.has(key)) {
    let n = homeBlocks.findIndex((b) => b[0] === i && b[1] === j);
    while (n < 0 && ringDone < Math.max(Math.abs(i), Math.abs(j))) { growTo(homeBlocks.length * PLOTS_PER_BLOCK); n = homeBlocks.findIndex((b) => b[0] === i && b[1] === j); }
    plotsByBlock.set(key, n < 0 ? [] : Array.from({ length: PLOTS_PER_BLOCK }, (_, k) => n * PLOTS_PER_BLOCK + k));
  }
  return plotsByBlock.get(key);
}
// plot-local metres <-> world metres. Local +z is the front of the plot, towards the street.
export const toWorld = (p, x, z) => (p.rot === 2 ? [p.x - x, p.z - z] : [p.x + x, p.z + z]);
export const toLocal = (p, x, z) => (p.rot === 2 ? [p.x - x, p.z - z] : [x - p.x, z - p.z]);
export function plotAt(x, z) {
  if (beyond?.out(x, z)) return -1;
  const i = Math.round(x / P), j = Math.round(z / P);
  if (blockType(i, j) !== 'homes') return -1;
  for (const idx of plotsOfBlock(i, j)) {
    const [u, v] = toLocal(plotInfo(idx), x, z);
    if (Math.abs(u) <= PLOT.w / 2 && Math.abs(v) <= PLOT.d / 2) return idx;
  }
  return -1;
}
export const plotGate = (idx) => { const p = plotInfo(idx); const [x, z] = toWorld(p, 0, PLOT.d / 2 + 1.5); return { x, z }; };

/* ---------- streets ---------- */
const STREETS = ['Banyan', 'Lotus', 'Monsoon', 'River', 'Saffron', 'Peacock', 'Jasmine', 'Mango', 'Temple', 'Harbour', 'Cedar', 'Sunrise'];
const AVENUES = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth'];
const wrap = (n, m) => ((n % m) + m) % m;
export const streetName = (n) => `${STREETS[wrap(n + 6, STREETS.length)]} Street`;
export const avenueName = (n) => `${AVENUES[wrap(n + 5, AVENUES.length)]} Avenue`;
export const nodePos = (n) => (n + 0.5) * P; // junction n on either axis
export const nearNode = (v) => Math.round(v / P - 0.5);
export function placeName(x, z) {
  if (inCell(x, z)) return ''; const b = beyond?.name(x, z); if (b) return b;
  const i = Math.round(x / P), j = Math.round(z / P);
  const dx = Math.abs(x - i * P), dz = Math.abs(z - j * P);
  if (dx <= INNER && dz <= INNER) {
    const t = blockType(i, j);
    if (t !== 'homes') return BLOCK_NAMES[t];
    return streetName(z > j * P ? j : j - 1);
  }
  return dz > dx ? streetName(nearNode(z)) : avenueName(nearNode(x));
}
export const onRoad = (x, z) => Math.abs(x - nodePos(nearNode(x))) < ROAD_HALF || Math.abs(z - nodePos(nearNode(z))) < ROAD_HALF;

/* ---------- traffic lights: a pure function of the shared clock ---------- */
export const CYCLE = 24;
// returns 'g' | 'y' | 'r' for traffic moving along the axis ('x' or 'z') at junction (a, b), t in seconds
export function signal(a, b, axis, t) {
  const c = (t + hash2(a, b, 9) * CYCLE) % CYCLE;
  const k = axis === 'x' ? c : (c + CYCLE / 2) % CYCLE;
  return k < 9 ? 'g' : k < 11 ? 'y' : 'r';
}

/* ---------- buildings and places ---------- */
// style names are drawn by client/src/engine/buildings.js
const cache = new Map();
// how big the street furniture is, for bumping into it: [width, depth, height, can be stepped over by the camera]
const SOLID = {
  telescope: () => [0.5, 0.5, 1.4, 1], sunbed: () => [1.9, 1.9, 0.3, 1], lifeguard: () => [1.6, 1.8, 2.6],
  hedge: (p) => [p.w, 0.7, 0.95, 1], bed: (p) => [p.w, p.d, 0.5, 1], statue: () => [1.7, 1.7, 3.6], globe: () => [0.22, 0.22, 3.4], bin: () => [0.5, 0.5, 1, 1], bikes: () => [2.6, 1.7, 1, 1], board: () => [1.1, 0.16, 2.1], bollard: () => [0.2, 0.2, 0.95, 1], hydrant: () => [0.36, 0.36, 0.8, 1], container: () => [2.5, 6, 2.6], heap: () => [5, 4.6, 1.6], skip: () => [1.9, 3.6, 1.3, 1], cafe: () => [0.8, 0.8, 0.8, 1], stall: () => [2.6, 1.3, 1, 1], kiosk: () => [3, 2, 2.7], postbox: () => [0.5, 0.45, 1.5, 1], crates: () => [1.6, 0.9, 1, 1], banner: () => [0.16, 0.16, 6], parked: () => [1.9, 4.4, 1.5], slide: () => [1.1, 3.6, 2], swing: () => [0.2, 0.2, 2.4], spring: () => [0.4, 0.8, 0.9, 1], floodlight: () => [0.6, 0.6, 12], mesh: (p) => [p.w, 0.08, 2], barrel: () => [0.6, 0.6, 0.9, 1], pond: () => [8.4, 8.4, 0.35, 1],
};
// light things that a car knocks over, so it does not stop at them. client/src/drive/loose.js draws and moves them
export const LOOSE = new Set(['cone', 'bin', 'barrier', 'crates', 'barrel', 'cafe']);
export function solidOf(p) { const o = SOLID[p.t]; if (!o) return null; const [w, d, h, low] = o(p), [a, c] = p.r % 2 ? [d, w] : [w, d]; return { x0: p.x - a / 2, x1: p.x + a / 2, z0: p.z - c / 2, z1: p.z + c / 2, y0: 0, y1: LAND + h, low: !!low, ...(LOOSE.has(p.t) && { loose: p }) }; }
export function blockPlan(i, j) {
  const key = `${i},${j}`;
  if (cache.has(key)) return cache.get(key);
  const type = blockType(i, j), cx = i * P, cz = j * P;
  if (type === 'cell') { const c = CELLS[i], q = c && { style: 'cell', x: cx, z: cz, floors: 1, fh: 3.6, h: 3.6, ...c, inside: ROOMS[c.room]() }, plan = { i, j, type, x: cx, z: cz, name: '', buildings: q ? [q] : [], trees: [], pave: [], props: [], lamps: [], solid: q ? roomShape(q, q.inside, LAND) : [], decks: [] }; cache.set(key, plan); return plan; }
  const b = [], trees = [], pave = [], props = [], decks = [], posts = [];
  const B = (style, x, z, w, d, floors, o = {}) => b.push({ style, x: cx + x, z: cz + z, w, d, floors, fh: o.fh || 3.6, h: floors * (o.fh || 3.6) + (o.parapet ?? 0.8), ...o });
  const T = (x, z, s = 1, k = 0) => trees.push({ x: cx + x, z: cz + z, s, k });
  const Pv = (x, z, w, d, m = 'paving') => pave.push({ x: cx + x, z: cz + z, w, d, m });
  const Pr = (t, x, z, r = 0, o) => props.push({ t, x: cx + x, z: cz + z, r, ...o });
  // greenery and street furniture; w and d are sizes in metres
  const Lawn = (x, z, w, d, hedge = '') => { Pr('lawn', x, z, 0, { w, d }); for (const c of hedge) { const v = c === 'e' || c === 'w'; Pr('hedge', x + (c === 'e' ? 1 : c === 'w' ? -1 : 0) * (w / 2 - 0.5), z + (c === 's' ? 1 : c === 'n' ? -1 : 0) * (d / 2 - 0.5), v ? 1 : 0, { w: (v ? d : w) - 0.4 }); } };
  const Bed = (x, z, w, d) => Pr('bed', x, z, 0, { w, d }), Many = (t, n, x, z, dx, dz, r = 0, o) => { for (let k = 0; k < n; k++) Pr(t, x + dx * k, z + dz * k, r, o); };
  if (type === 'cityhall') {
    Pv(0, 0, 80, 80, 'pave_slab'); Pv(0, 24, 15, 32, 'pave_sett'); Pv(0, 24, 12.6, 32, 'pave_bond'); for (let k = 0; k < 5; k++) decks.push({ x0: cx - 12.5 + k * 0.25, x1: cx + 12.5 - k * 0.25, z0: cz - 1, z1: cz + 6.2 - k * 0.6, y: LAND + (k + 1) * 0.16 }); for (let k = 0; k < 6; k++) posts.push([cx - 10 + k * 4, cz + 4]); B('civic', 0, -14, 50, 26, 3, { room: 'cityhall', sign: 'CITY HALL', fh: 4.6, mat: 'wall_stone' });
    for (const s of [-1, 1]) { for (let k = 0; k < 3; k++) T(s * 33.5, -26 + k * 14, 1.05, 1); for (const z of [17, 22, 27]) Pr('bench', s * 13.6, z, s > 0 ? 3 : 1); Pr('flag', s * 9, 12); Lawn(s * 25, 20, 20, 16, s > 0 ? 'nes' : 'nws'); Bed(s * 25, 20, 7, 7); Pr('statue', s * 25, 20, 0, { v: s }); T(s * 31.5, 14.5, 0.95, 0); T(s * 31.5, 25, 0.9, 1); T(s * 18.5, 14.5, 0.8, 1); for (const z of [14, 24.5, 32]) Pr('globe', s * 11.2, z); Lawn(s * 33.5, -14, 9, 32, s > 0 ? 'e' : 'w'); Pr('bin', s * 13.6, 24.5); Pr('bikes', s * 18, 33, 0); Bed(s * 20, 9, 9, 2); }
    Many('bollard', 9, -8, 39, 2, 0); Many('bollard', 6, 14, 39, 4, 0); Lawn(0, -33.5, 60, 9, 'n'); for (let k = 0; k < 6; k++) T(-26 + k * 10.4, -33.5, 0.9, k % 2); Pr('board', 9.6, 36, 0);
  } else if (type === 'hospital') {
    Pv(0, 0, 80, 80, 'pave_slab'); Pv(24, 21, 28, 38, 'road'); Pv(-4, 20, 8, 40, 'pave_bond'); Pv(31, -10, 12, 26, 'road'); B('clinic', -4, -16, 60, 28, 5, { room: 'hospital', sign: 'CITY HOSPITAL', mat: 'wall_plaster_white', accent: '#c8381f' });
    Lawn(-24, 23, 28, 25, 'wsn'); Bed(-24, 23, 8, 8); Pr('statue', -24, 23, 0, { v: 2 }); for (const [x, z, q] of [[-34, 14, 0], [-34, 32, 1], [-15, 32, 0], [-14, 14, 1], [-24, 33, 1]]) T(x, z, 0.95, q); for (const [x, z, q] of [[-24, 16.5, 2], [-24, 29.5, 0], [-30.5, 23, 1], [-17.5, 23, 3]]) Pr('bench', x, z, q); for (const z of [8, 20, 32]) { Pr('globe', -8.7, z); } Bed(5, 26, 4, 18); T(5, 22, 0.7, 1); T(5, 31, 0.7, 1); Many('bollard', 5, -7, 39, 1.5, 0);
    Pr('bays', 23, 26, 0, { n: 4, w: 6 }); Pr('arrow', 23, 36); Pr('arrow', 35, 18, 2); Lawn(-2, -35.5, 70, 7, 'n'); for (let k = 0; k < 7; k++) T(-34 + k * 10.6, -35.5, 0.85, k % 2); Pr('bikes', -12.5, 4, 0); Pr('bin', -1.4, 5); Pr('hydrant', 8.5, 38); Pr('board', 1.4, 36, 0);
  } else if (type === 'police') {
    Pv(0, 0, 80, 80, 'pave_slab'); Pv(24, 21, 28, 38, 'road'); Pv(-4, 20, 8, 40, 'pave_bond'); B('office', -4, -16, 54, 26, 4, { room: 'police', sign: 'POLICE', mat: 'wall_brick_white', accent: '#1f4fa8' });
    for (const q of [14, 30]) { Lawn(-24, q, 28, 12, q > 20 ? 'ws' : 'wn'); T(-34, q, 1, 1); T(-15, q + (q > 20 ? 2 : -2), 0.9, 0); Bed(-24, q, 10, 3); } Pr('bench', -20, 22, 0); Pr('bench', -28, 22, 0); Pr('bin', -24, 22.2); Pr('flag', -10, 5.6); Pr('flag', 2, 5.6); for (const z of [10, 21, 32]) Pr('globe', -8.8, z); Many('bollard', 5, -7, 39, 1.5, 0); Bed(5, 28, 4, 16); T(5, 24, 0.7, 1); T(5, 32, 0.7, 1);
    Pr('bays', 23, 26, 0, { n: 4, w: 6 }); Pr('arrow', 23, 36); Lawn(-4, -35, 60, 8, 'n'); for (let k = 0; k < 6; k++) T(-31 + k * 10.8, -35, 0.9, k % 2); Lawn(33, -16, 12, 26, 'e'); T(33, -24, 0.9, 1); T(33, -10, 1, 0); Pr('board', 1.4, 36, 0); Pr('bikes', -13, 2, 0);
  } else if (type === 'fire') {
    Pv(0, 0, 80, 80, 'pave_slab'); Pv(14, 20, 48, 40, 'road'); B('firehouse', 8, -14, 48, 26, 2, { room: 'fire', sign: 'FIRE STATION', mat: 'wall_brick_red', fh: 4.8 }); B('tower', -26, -18, 9, 9, 5, { mat: 'wall_brick_red', fh: 4 });
    Pr('hatch', 8, 3.4, 0, { w: 40, d: 5 }); Pr('bays', 12, 22, 0, { n: 3, w: 12, l: 9 }); for (const x of [2, 14, 26]) Pr('arrow', x, 33); Lawn(-24, 20, 27, 36, 'wsn'); for (const [x, z, q] of [[-34, 6, 0], [-34, 18, 1], [-34, 32, 0], [-15, 33, 1], [-15, 8, 1]]) T(x, z, 1, q); Pr('statue', -24, 20, 0, { v: 3 }); Bed(-24, 20, 7, 7); Pr('bench', -24, 13, 2); Pr('bench', -24, 27, 0); Pr('hydrant', -9, 38); Pr('hydrant', 37, 3); Lawn(4, -34, 66, 9, 'n'); for (let k = 0; k < 6; k++) T(-22 + k * 11, -34.5, 0.9, k % 2); Pr('bin', 30.5, 1.4); Pr('bikes', 35, -6, 1); Many('bollard', 4, -10.8, 8, 0, 6);
  } else if (type === 'roads') {
    Pv(0, 0, 80, 80, 'road'); Pv(-6, -2.4, 56, 6.8, 'pave_bond'); B('depot', -6, -18, 56, 24, 2, { room: 'roads', sign: 'ROADS & TRAFFIC', mat: 'wall_concrete', fh: 4.4, accent: '#d98a12' });
    for (let k = 0; k < 6; k++) Pr('cone', -30 + k * 1.4, 4); Pr('barrier', -30, 8, 0); Pr('barrier', -26, 8, 0); Pr('pipes', -28, 24, 0);
    Pr('bays', 18, 24, 0, { n: 4, w: 8 }); Pr('hatch', 13.8, 2.6, 0, { w: 14, d: 3 }); for (const [x, z, c] of [[34, -30, '#2f6f8f'], [34, -22, '#a3271f']]) Pr('container', x, z, 0, { c }); Pr('heap', 33, -9, 0, { c: '#b9a27a' }); Pr('heap', 33, -1, 0, { c: '#7d7f82' }); Pr('skip', 26, -1.5, 1); Lawn(-22, 36.5, 34, 5.4, 's'); for (let k = 0; k < 4; k++) T(-36 + k * 9.4, 36.2, 0.85, k % 2); T(-37.4, 10, 0.8, 1); T(-37.4, 1, 0.8, 1); Pr('bikes', -30, -3.4, 0); Pr('bin', -10, -3.6); Many('bollard', 4, -12, 0.6, 4, 0); Lawn(-37.2, -18, 5, 24, 'w'); Lawn(-6, -35.5, 56, 6, 'n');
  } else if (type === 'market') {
    Pv(0, 0, 80, 80, 'pave_bond'); Pv(0, -4, 80, 11, 'pave_sett'); Pv(0, 24.6, 80, 5, 'pave_sett'); const names = ['BAKERY', 'GROCERY', 'HOME & LIVING', 'TAILOR', 'CAFE', 'CAR PARTS'];
    names.forEach((n, k) => B('shop', -33 + (k % 3) * 25 + 8, k < 3 ? -20 : 12, 22, 16, 2 + (k % 2), { room: 'shop', shop: k, sign: n, mat: ['wall_brick_red', 'wall_plaster_clay', 'wall_brick_white', 'wall_plaster_white', 'wall_brick_red', 'wall_stone'][k], accent: ['#8a3b05', '#2f5d3a', '#1f4fa8', '#7a2a5a', '#c8381f', '#1b7a6b'][k] }));
    for (const k of [0, 1, 4]) { T(-32 + k * 13, 33, 0.85, k % 2); Bed(-32 + k * 13, 33, 3, 3); } Pr('bench', -13, 31, 2); Pr('bench', 13, 31, 2); for (const [x, z] of [[-9.4, 22.4], [-12.4, 24.2], [9.4, 22.4], [12.4, 24.2], [-32.6, -9.6], [-29.6, -8], [-18.6, -9.6]]) Pr('cafe', x, z, 0, { c: x < -15 ? '#8a3b05' : '#c8381f' });
    for (const [x, z, r, c] of [[-12.5, -6.4, 0, '#2f7a43'], [-12.5, -1.4, 2, '#c8381f'], [12.5, -6.4, 0, '#b8730a'], [12.5, -1.4, 2, '#1f6fa8'], [37, -7, 3, '#7a2a5a'], [-37.4, -2, 1, '#2f7a43']]) Pr('stall', x, z, r, { c }); for (const x of [-25, 0, 25]) Pr('garland', x, -4, 0, { w: 24, d: 14 }); for (const x of [-37.6, 37.6]) { T(x, 12, 0.8, 1); T(x, -20, 0.8, 1); Pr('globe', x, 4); } for (const x of [-12.5, 12.5]) { Pr('bed', x, -14, 0, { w: 1.6, d: 5 }); Pr('bin', x, -10.4); Pr('crates', x, 6.4); Pr('bikes', x, 13, 1); } Pr('kiosk', -35, 26.5, 0); Pr('board', 36, 38, 0); Many('bollard', 7, -9, 39, 3, 0); Lawn(0, -35.5, 76, 6, 'n'); for (let k = 0; k < 6; k++) T(-33 + k * 13, -35.5, 0.85, k % 2); Pr('postbox', 14.6, 21.4);
  } else if (type === 'dealer') {
    Pv(0, 0, 80, 80, 'pave_slab'); Pv(29, 22, 16, 36, 'road'); B('showroom', 0, -18, 58, 24, 1, { room: 'dealer', sign: 'MOTOR HOUSE', mat: 'wall_concrete', fh: 6.5, accent: '#c8381f' });
    ['sedan', 'suv', 'coupe', 'hatch'].forEach((v, k) => Pr('showcar', -24 + k * 16, 12, 0, { v, c: k })); B('store', -30, 31, 16, 14, 1, { room: 'gunshop', sign: 'SHERGARH ARMS', mat: 'wall_brick_dark', accent: '#2f3b2a', fh: 4.6, seed: 0 }); B('store', -11, 31, 18, 14, 1, { room: 'store', sign: 'CHANDNI GENERAL STORE', mat: 'wall_plaster_clay', accent: '#c0392b', fh: 4.8, seed: 1 }); B('store', 13, 31, 16, 13, 1, { room: 'agency', sign: 'NAYA GHAR ESTATES', mat: 'wall_plaster_white', accent: '#1f6f6a', fh: 4.6, seed: 2 }); for (const [x, w] of [[-21, 1.2], [1.5, 4]]) { Bed(x, 29, w, 8); T(x, 31, 0.6, 1); } for (const x of [-32, -16, 0, 16]) Pr('globe', x, 4.4); Pr('bays', 29, 25, 0, { n: 2, w: 6 }); for (let k = 0; k < 3; k++) Pr('banner', -28 + k * 18, 19.4, 0, { c: ['#c8381f', '#23272c', '#c8381f'][k] }); Lawn(0, -35, 70, 8, 'n'); for (let k = 0; k < 6; k++) T(-30 + k * 12, -35, 0.9, k % 2); Pr('bench', -34, 8, 1); Pr('bin', -34, 10); for (const [x, z, c] of [[35, 8, 2], [35, 12, 3]]) Pr('parked', x, z, 1, { v: c === 2 ? 'hatch' : 'sedan', c });
  } else if (i === 3 && j === -4) { // the federal office, with its own car park, and two office towers behind it
    Pv(0, 0, 80, 80, 'pave_slab'); Pv(-20, 36, 6, 8, 'pave_bond'); Pv(21, 20, 34, 40, 'road'); Pv(0, -5, 80, 7, 'pave_bond'); B('bureau', -20, 17, 32, 28, 6, { room: 'fbi', sign: 'FBI', mat: 'wall_concrete', accent: '#141f36', fh: 3.8 }); B('glass', -20, -23, 32, 28, 15, { seed: 0 }); B('flats', 20, -23, 30, 28, 11, { mat: 'wall_brick_white', seed: 1 });
    Pr('bays', 13, 13, 0, { n: 3, w: 6 }); Pr('bays', 27, 13, 0, { n: 3, w: 6 }); Pr('arrow', 21, 34); for (const x of [-33, -27, -13, -7]) Pr('globe', x, 35.6); Pr('flag', -30, 34.4); Pr('flag', -10, 34.4); Many('bollard', 6, -25, 39, 2, 0); Bed(-34, 37.5, 10, 2); Bed(-6, 37.5, 8, 2); for (const [x, z, q] of [[-37.6, 30, 1], [-37.6, 16, 0], [-37.6, 4, 1], [1.4, 30, 1], [1.4, 16, 0]]) T(x, z, 0.9, q); Pr('bench', -4, -5, 0); Pr('bench', 6, -5, 0); Pr('bin', 1, -5); Lawn(0, -38, 76, 3, '');
  } else if (type === 'offices') {
    Pv(0, 0, 80, 80, 'pave_slab'); Pv(0, 0, 8, 80, 'pave_bond'); Pv(0, -1, 80, 7, 'pave_bond'); const far = Math.abs(i) > 1; const r = (n) => hash2(i, j, n);
    const mats = ['wall_concrete', 'wall_brick_red', 'wall_stone', 'wall_plaster_clay', 'wall_brick_white'];
    [[-20, -20], [20, -20], [-20, 18], [20, 18]].forEach(([x, z], k) => B(r(k + 40) < 0.5 ? 'glass' : 'flats', x, z, 26 + Math.floor(r(k) * 4) * 2, 24 + Math.floor(r(k + 9) * 3) * 2, (far ? 9 : 6) + Math.floor(r(k + 20) * (far ? 9 : 6)), { mat: mats[Math.floor(r(k + 30) * mats.length)], seed: k }));
    for (const z of [-30, -15, 15, 30]) { T(0, z, 0.9, 1); Bed(0, z, 2.6, 5); Pr('bench', 0, z + (z > 0 ? 3.6 : -3.6), z > 0 ? 0 : 2); } Pr('statue', 0, -1, 0, { v: 4 }); for (const x of [-30, -12, 12, 30]) Pr('globe', x, 1.6); for (const s of [-1, 1]) { Bed(s * 26, 0.4, 5, 1.8); Pr('bikes', s * 38, 2, 1); Pr('bin', s * 9, 37); T(s * 38, -8, 0.8, 0); Pr('cafe', s * 9.5, 36.2, 0, { c: '#2f5d3a' }); } Pr('kiosk', 36.5, 37.4, 0); Pr('postbox', -36, 38); Pr('board', 3.2, 38, 0);
  } else if (type === 'bank') {
    Pv(0, 0, 80, 80, 'pave_slab'); Pv(0, 18, 15, 44, 'pave_sett'); Pv(0, 18, 11, 44, 'pave_bond'); B('office', 0, -20, 46, 26, 3, { room: 'bank', sign: 'CITY BANK', mat: 'wall_stone', accent: '#1b5a4b' }); B('hotel', -22, 20, 28, 26, 9, { room: 'hotel', sign: 'NEELKAMAL HOTEL', mat: 'wall_brick_white', accent: '#8c3b2e', fh: 3.7 }); B('heights', 22, 20, 28, 26, 13, { room: 'flats', sign: 'SURYA HEIGHTS', mat: 'wall_plaster_white', accent: '#2f5d6a', fh: 3.4 });
    for (const s of [-1, 1]) { T(s * 30, 1.5, 0.9, 1); Bed(s * 21, 1.6, 12, 2.4); Pr('globe', s * 6.6, 1); Pr('globe', s * 6.6, 30); Pr('bench', s * 10, 3.4, 0); Pr('bench', s * 6.4, 18, s > 0 ? 3 : 1); T(s * 31, -20, 0.95, 0); Lawn(s * 32, -20, 13, 28, s > 0 ? 'e' : 'w'); Pr('bikes', s * 14, 36.5, 0); Pr('bin', s * 9.4, 35.6); } Pr('fountain', 0, 18); Many('bollard', 5, -4, 39, 2, 0); Lawn(0, -36.6, 76, 5, 'n');
  } else if (type === 'school') {
    Pv(0, 0, 80, 80, 'pave_bond'); Pv(27, -1, 26, 14, 'road'); B('office', 0, -20, 56, 24, 2, { room: 'school', sign: 'CITY SCHOOL', mat: 'wall_brick_red', accent: '#b8730a' }); Pv(-20, 18, 30, 26, 'court'); Pr('hoop', -20, 6, 0); Pr('hoop', -20, 30, 2); Pr('flag', 9, -2);
    Pr('courtlines', -20, 18); Pr('bays', 27, 4, 0, { n: 2, w: 6 }); Lawn(22, 24, 30, 28, 'es'); for (let k = 0; k < 4; k++) T(11 + k * 8, 36, 0.95, k % 2); T(34, 13, 1, 0); for (const x of [12, 22]) Pr('bench', x, 12.6, 0); Pv(21, 24, 20, 14, 'play'); Pr('slide', 15, 25, 0); Pr('swing', 25.5, 25, 0); Pr('spring', 19.6, 21, 0); Pr('spring', 21.4, 28.4, 2); Pr('bikes', -31, -4, 0); Pr('bikes', -27, -4, 0); Pr('bin', 4.6, -4); Pr('globe', -6, 3); Pr('globe', 6, 8); Bed(-14, -5, 12, 1.8); Bed(14, -6.2, 12, 1.4); Many('bollard', 5, -4, 39, 2, 0); T(-37.4, 10, 0.8, 1); T(-37.4, 26, 0.8, 1); Lawn(0, -36, 70, 6, 'n'); for (let k = 0; k < 6; k++) T(-30 + k * 12, -36, 0.9, k % 2); Pr('board', 6, 37, 0);
  } else if (type === 'sports') {
    Pv(0, 0, 80, 80, 'grass'); Pv(0, 5, 74, 58, 'track'); Pr('pitch', 0, 5); Pr('goal', -18.5, 5, 1); Pr('goal', 18.5, 5, 3); B('club', 0, -34, 40, 10, 1, { room: 'club', sign: 'SPORTS CLUB', mat: 'wall_brick_white', accent: '#3a7a3f' }); Pr('stand', -28, -31.6, 0); Pr('stand', 28, -31.6, 0); for (const [x, z] of [[-38.4, -21], [38.4, -21], [-38.4, 36], [38.4, 36]]) Pr('floodlight', x, z, 0, { v: Math.atan2(-x, 5 - z) }); for (const x of [-6, 6]) Pr('bin', x, -26.8); Pr('bikes', -13, -26.8, 0);
  } else if (type === 'works') {
    Pv(0, 0, 80, 80, 'road'); Pv(0, -14.6, 40, 4.4, 'pave_bond'); B('depot', 0, -26, 40, 18, 1, { room: 'works', sign: 'WATER & POWER', mat: 'wall_concrete', fh: 5.2, accent: '#2f6f8f' }); Pr('watertower', -26, 4); Pr('tank', -24, 24); Pr('tank', -8, 24); for (const [x, z] of [[14, 12], [22, 12], [14, 22], [22, 22]]) Pr('transformer', x, z); Pr('pylon', 32, 17); for (let k = 0; k < 4; k++) T(-34 + k * 6, 36.4, 0.8, k % 2); Lawn(0, 36.6, 76, 5.4, 's'); Pr('bays', 7, -8, 0, { n: 3, w: 5, l: 5.4 }); Pr('gravel', 20, 17, 0, { w: 26, d: 18 }); Pr('mesh', 20, 7.8, 0, { w: 26 }); Pr('mesh', 20, 26.2, 0, { w: 26 }); Pr('mesh', 33.4, 17, 1, { w: 18 }); Pr('container', -30, -28, 0, { c: '#2f6f8f' }); Pr('skip', 30, -28, 0); Pr('bin', -4, -15); Pr('bikes', -14, -15, 0); Many('barrel', 4, 24, -30, 0.9, 0);
  } else if (type === 'station') {
    Pv(0, 0, 80, 80, 'road'); Pv(0, -5.5, 60, 9, 'pave_slab'); Pv(0, -1.2, 60, 0.5, 'tactile'); B('station', 0, -22, 44, 20, 1, { room: 'station', sign: 'BUS & TAXI', mat: 'wall_brick_red', fh: 5.2, accent: '#1b6a7a' }); for (const x of [-20, -9, 9, 20]) Pr('shelter', x, -3.4, 0); for (let k = 0; k < 3; k++) Pr('bench', 26, -14 - k * 6, 3); for (let k = 0; k < 6; k++) T(-34 + k * 13.6, 36.6, 0.85, k % 2); Lawn(-9, 36.6, 56, 5.4, 's'); Lawn(33, -26, 12, 24, 'e'); Lawn(-32, -24, 13, 28, 'w'); T(-32, -30, 1, 0); T(-32, -18, 0.9, 1); T(35, -32, 0.9, 1); Pr('bays', -15.5, 16, 0, { n: 4, w: 7, l: 13 }); Pr('bays', 18, 12, 0, { n: 5, w: 6 }); Pr('arrow', -15, 5, 3); Pr('arrow', 15, 5, 3); Pr('bin', 0, -3); Pr('kiosk', -27, -5.6, 0); Pr('board', 14.6, -4, 0); Pr('bikes', 27, -3.6, 0);
  } else if (type === 'park' || type === 'garden') {
    const big = type === 'park'; Pv(0, 0, 4, 80, 'pave_bond'); Pv(0, 0, 80, 4, 'pave_bond'); if (big) { Pv(0, 0, 24, 24, 'pave_sett'); Pv(0, 0, 21.6, 21.6, 'pave_bond'); Pr('fountain', 0, 0); for (const s of [-1, 1]) { Bed(s * 9, -9, 5, 5); Pr('globe', s * 6, -9.6); Pr('globe', s * 9.6, 4); } }
    const keep = big ? [[-26, 24, 9], [27, -25, 9]] : [[-22, 22, 9], [22, -22, 7]]; if (big) { Pr('pond', -26, 24); Pr('pavilion', 27, -25); } else { Pv(-22, 22, 15, 12, 'play'); Pr('slide', -26, 22, 0); Pr('swing', -18.6, 22, 0); Pr('pavilion', 22, -22); }
    for (const s of [-1, 1]) for (const q of [17, 25, 33]) { Bed(s * 3.2, -q, 1.4, 5); Bed(q * s, 3.2, 5, 1.4); if (!big || q > 20) Bed(s * 3.2, q, 1.4, 5); } for (const q of [-36, -21, 21, 36]) { Pr('globe', 2.6, q); Pr('globe', q, -2.6); } for (const [x, z, r] of [[0, 39.4, 0], [0, -39.4, 0], [39.4, 0, 1], [-39.4, 0, 1]]) for (const o of [-1.2, 1.2]) Pr('bollard', x + (r ? 0 : o), z + (r ? o : 0)); for (const [x, z] of [[4, -13], [13, -4]]) Pr('bin', x, z);
    for (const s of [-1, 1]) for (const q of [-1, 1]) { Pr('hedge', s * 21, q * 39.3, 0, { w: 36 }); Pr('hedge', s * 39.3, q * 21, 1, { w: 36 }); }
    for (let k = 0; k < (big ? 40 : 30); k++) { const x = (hash2(i * 31 + k, j, 1) - 0.5) * 74, z = (hash2(i, j * 31 + k, 2) - 0.5) * 74; if (Math.abs(x) > 4.5 && Math.abs(z) > 4.5 && Math.hypot(x, z) > 16 && keep.every(([a, c, r]) => Math.hypot(x - a, z - c) > r) && Math.max(Math.abs(x), Math.abs(z)) < 37) T(x, z, 0.9 + hash2(k, i, 3) * 0.7, k % 2); }
    for (const [x, z, q] of [[3.4, 21, 3], [-3.4, 21, 1], [3.4, -21, 3], [-3.4, -21, 1], [21, -3.4, 0], [-21, -3.4, 0], [21, 5.4, 2], [-29, 5.4, 2]]) Pr('bench', x, z, q);
  }
  for (const s of STOPS) if (s.i === i && s.j === j) { const n = type === 'homes', [u, v] = s.out, q = n ? INNER + 2.35 : INNER + 0.55, a = n ? 9 : 8; Pr(n ? 'stoppole' : 'shelter', u ? u * q : a, v ? v * q : a, u ? (u > 0 ? 1 : 3) : v > 0 ? 0 : 2, { sign: s.name }); }
  // street trees and lamps on the pavement around the block
  const lamps = [];
  const E = INNER + 1.9;
  for (const s of [-1, 1]) for (const k of [-24, 0, 24]) { if (type !== 'homes' || k) lamps.push({ x: cx + (type === 'homes' ? Math.sign(k) * 15 : k), z: cz + s * E, r: s > 0 ? 0 : 2 }); if (k) lamps.push({ x: cx + s * E, z: cz + k, r: s > 0 ? 1 : 3 }); }
  if (type === 'homes') { Pv(0, 0, 80, 2, 'pave_bond'); for (let k = 0; k < 13; k++) T(-36 + k * 6, k % 2 ? 3.7 : -3.7, 0.7 + hash2(i + k, j, 6) * 0.55, hash2(k, i, j) < 0.5 ? 1 : 0); for (const s of [-1, 1]) { for (const x of [-26.5, 0, 26.5]) Pr('hedge', x, s * 5.4, 0, { w: 23 }); for (const x of [-22, 22]) Pr('bench', x + s * 3, s * -1.75, s > 0 ? 0 : 2); } for (const x of [-14, 13]) Bed(x, 1.9 * Math.sign(x), 4, 1.2); for (const x of [-32, -4, 32]) Pr('globe', x, 1.6); Pr('bin', -17, -1.7); if (hash2(i, j, 21) < 0.4) Pr('postbox', 38.6, 38.8); }
  else for (const s of [-1, 1]) for (const k of [-34, -17, 17, 34]) { const by = (u, v, q) => STOPS.some((o) => o.i === i && o.j === j && o.out[0] === u && o.out[1] === v && Math.abs(q - 8) < 5); if (!(type === 'park' || type === 'garden')) { if (!by(0, s, k)) { T(k, s * (INNER + 0.62), 0.6 + hash2(k + i, s + j, 4) * 0.15, 1); Pr('grate', k, s * (INNER + 0.62)); } if (!by(s, 0, k)) { T(s * (INNER + 0.62), k, 0.6 + hash2(k + i, s + j, 5) * 0.15, 1); Pr('grate', s * (INNER + 0.62), k); } } }
  if (type === 'homes') for (const s of [-1, 1]) for (const k of [-34, -13, 13, 34]) T(k, s * (INNER + 0.7), 0.62 + hash2(k + i, s + j, 4) * 0.2, k & 2 ? 1 : 0);
  // things you bump into
  const solid = []; for (const q of b) { if (q.room) { q.inside = ROOMS[q.room](); const R = q.inside; solid.push(...roomShape(q, R, LAND)); if (R.base) decks.push({ x0: q.x - q.w / 2, x1: q.x + q.w / 2, z0: q.z - q.d / 2, z1: q.z + q.d / 2 + 0.05, y: LAND + R.base }); } else solid.push({ x0: q.x - q.w / 2, x1: q.x + q.w / 2, z0: q.z - q.d / 2, z1: q.z + q.d / 2, y0: 0, y1: q.h }); }
  const dot = (x, z, r, y1) => solid.push({ x0: x - r, x1: x + r, z0: z - r, z1: z + r, y0: 0, y1 });
  posts.forEach(([x, z]) => dot(x, z, 0.55, 9)); trees.forEach((t) => dot(t.x, t.z, 0.28 * t.s, 4)); lamps.forEach((l) => dot(l.x, l.z, 0.12, 6));
  props.forEach((p) => { if (p.t === 'fountain') dot(p.x, p.z, 4.6, 0.7); if (p.t === 'planter') dot(p.x, p.z, 0.8, 0.6); if (p.t === 'flag') dot(p.x, p.z, 0.15, 8); if (p.t === 'showcar') solid.push({ x0: p.x - 1, x1: p.x + 1, z0: p.z - 2.2, z1: p.z + 2.2, y0: 0, y1: 1.5 }); if (p.t === 'hoop') dot(p.x, p.z - (p.r ? -1.2 : 1.2), 0.15, 4); if (p.t === 'goal') solid.push({ x0: p.x - (p.r === 1 ? 1.6 : 0), x1: p.x + (p.r === 1 ? 0 : 1.6), z0: p.z - 3.2, z1: p.z - 3, y0: 0, y1: 2.2 }, { x0: p.x - (p.r === 1 ? 1.6 : 0), x1: p.x + (p.r === 1 ? 0 : 1.6), z0: p.z + 3, z1: p.z + 3.2, y0: 0, y1: 2.2 }); if (p.t === 'watertower') for (const s of [-1, 1]) for (const q of [-1, 1]) dot(p.x + s * 3, p.z + q * 3, 0.35, 18); if (p.t === 'tank') dot(p.x, p.z, 5, 5); if (p.t === 'transformer') dot(p.x, p.z, 1.5, 3); if (p.t === 'pylon') dot(p.x, p.z, 1.4, 20); if (p.t === 'stoppole') dot(p.x, p.z, 0.08, 3); if (p.t === 'shelter') { const o = p.r === 0 ? [0, -0.5] : p.r === 2 ? [0, 0.5] : p.r === 1 ? [-0.5, 0] : [0.5, 0], l = p.r % 2 ? [0.06, 1.7] : [1.7, 0.06]; solid.push({ x0: p.x + o[0] - l[0], x1: p.x + o[0] + l[0], z0: p.z + o[1] - l[1], z1: p.z + o[1] + l[1], y0: 0, y1: 2.4 }); } if (p.t === 'stand') solid.push({ x0: p.x - 7, x1: p.x + 7, z0: p.z - 3, z1: p.z + 3, y0: 0, y1: 2 }); if (p.t === 'barrier') solid.push({ x0: p.x - 1, x1: p.x + 1, z0: p.z - 0.2, z1: p.z + 0.2, y0: 0, y1: 1, loose: p }); });
  props.forEach((p) => { const q = solidOf(p); if (q) solid.push(q); });
  if (decks.length) solid.push({ x0: cx - 12.2, x1: cx + 12.2, z0: cz - 1, z1: cz + 5.6, y0: 0, y1: 1, low: true, carOnly: true }); // cars stay off the City Hall steps
  // low walls around every plot, with a three-metre gate on the street side
  if (type === 'homes') for (const s of [-1, 1]) for (const c of [-1, 0, 1]) { const x = cx + c * 26.5, z = cz + s * (INNER - PLOT.d / 2), w = PLOT.w / 2 + 0.12, d = PLOT.d / 2, A = (x0, z0, x1, z1) => solid.push({ x0, x1, z0, z1, y0: 0, y1: LAND + 0.48, low: true }); A(x - w - 0.09, z - d, x - w + 0.09, z + d); A(x + w - 0.09, z - d, x + w + 0.09, z + d); const f = z + s * d; A(x - w, f - 0.1, x - 1.4, f + 0.1); A(x + 1.4, f - 0.1, x + w, f + 0.1); }
  const plan = { i, j, type, x: cx, z: cz, name: BLOCK_NAMES[type], buildings: b, trees, pave, props, lamps, solid, decks };
  cache.set(key, plan);
  return plan;
}

// Doors, garages, desks and beds that the services use. Spots inside come from rooms.js.
const at = (i, j, x, z, h = 0) => ({ x: i * P + x, z: j * P + z, h });
export const buildingOf = (i, j, room) => blockPlan(i, j).buildings.find((b) => b.room === room);
function spots(i, j, room) { const b = buildingOf(i, j, room), R = b.inside, y = R.base || 0, to = ([x, z, r = 0]) => ({ x: b.x + x, z: b.z + z, y, h: (r * Math.PI) / 2 }), out = { door: { x: b.x + R.door.x, z: b.z + b.d / 2 + (R.base ? 9 : 3), h: 0 } }; for (const [k, v] of Object.entries(R.spots)) out[k] = Array.isArray(v[0]) ? v.map(to) : to(v); return out; }
export const FLAT_FLOORS = 12; // floors with flats in the apartment tower, two flats on each
export const PLACES = {
  gov: { ...spots(0, 0, 'cityhall'), garage: [at(0, 0, -30, 34, Math.PI / 2), at(0, 0, -24, 34, Math.PI / 2)] },
  medical: { ...spots(0, -1, 'hospital'), drop: at(0, -1, 16, 6), garage: [0, 1, 2, 3].map((k) => at(0, -1, 14 + k * 6, 26)) },
  police: { ...spots(1, 0, 'police'), drop: at(1, 0, 16, 4), garage: [0, 1, 2, 3].map((k) => at(1, 0, 14 + k * 6, 26)) },
  fire: { ...spots(1, -1, 'fire'), garage: [0, 1, 2].map((k) => at(1, -1, 0 + k * 12, 22)) },
  roads: { ...spots(-1, 0, 'roads'), tip: at(-1, 0, -12, 24), garage: [0, 1, 2, 3].map((k) => at(-1, 0, 6 + k * 8, 24)) },
  courier: { yard: at(-1, 0, -26, 18), duty: at(-1, -1, 0, 24), door: at(-1, -1, 0, 26), garage: [at(-1, -1, 30, 34, Math.PI / 2)] },
  dealer: { ...spots(-1, 1, 'dealer'), garage: [at(-1, 1, 26, 25), at(-1, 1, 32, 25)] },
  bank: spots(1, 1, 'bank'), school: { ...spots(-2, -2, 'school'), garage: [at(-2, -2, 24, 4), at(-2, -2, 30, 4)] }, sports: { ...spots(2, 2, 'club') }, utility: { ...spots(-2, 2, 'works'), garage: [0, 1, 2].map((k) => at(-2, 2, 2 + k * 5, -8)) },
  transport: { ...spots(2, -2, 'station'), garage: [-26, -19, -12, -5].map((k) => at(2, -2, k, 16)), rank: [6, 12, 18, 24, 30].map((k) => at(2, -2, k, 12)) },
  hotel: spots(1, 1, 'hotel'), agency: spots(-1, 1, 'agency'), store: spots(-1, 1, 'store'), gunshop: spots(-1, 1, 'gunshop'),
  fbi: { ...spots(3, -4, 'fbi'), garage: [at(3, -4, 9, 13), at(3, -4, 15, 13), at(3, -4, 23, 13), at(3, -4, 29, 13)] },
  flats: { ...spots(1, 1, 'flats'), hall: (() => { const b = blockPlan(2, CELLS.j).buildings[0], to = ([x, z]) => ({ x: b.x + x, z: b.z + z, h: 0 }); return { lift: { ...to(b.inside.spots.lift), h: Math.PI / 2 }, doors: b.inside.spots.doors.map(to) }; })() },
  hospitalBed: at(0, -1, -12, 4),
};
export function landY(x, z) { const b = beyond?.land(x, z); if (b !== undefined && b !== null) return b; const dx = Math.abs(x - Math.round(x / P) * P), dz = Math.abs(z - Math.round(z / P) * P), e = INNER + WALK; return dx < e && dz < e ? LAND : 0; }
// the room a point is in, if it is inside a public building
export function roomAt(x, z) { for (const b of blockPlan(Math.round(x / P), Math.round(z / P)).buildings) if (b.inside && Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2) return b; return null; }
