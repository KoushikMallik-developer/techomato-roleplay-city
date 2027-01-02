// What makes the city look lived in: what shops put outside, gardens and back yards, benches, planters and bins along the kerb.
// Worked out from the map and always the same, so the server and every browser know the same solid things. The shapes themselves are drawn by
// client/src/engine/props.js and leaves.js. Nothing stands on a citizen's plot, in front of a door, a gate, a drive or a bus stop, and every
// pavement keeps a free way at least 1.6 metres wide.
import { hash2, landUse, near, padAt, along, roadNear, toWorld, hasHouse, ROADS, LAND, AREA, districtAt, surface, toSea } from './world.js';
import { pick, lotV, shopsBelow } from './lots.js';
import { lanesOf } from './lanes.js';
import { shoreIn } from './shore.js';
import { parkAt, parkIn } from './parks.js';
import { welcomeIn } from './welcome.js';

/* ---------- shops ---------- */
// what a shop sells decides its window, its sign and what stands outside. Invented names, see docs/DESIGN.md
const SPOT = {};
export const TRADES = {
  cafe: ['Kettle & Kulhad', 'Moti Bean', 'Saffron Crumb', 'Tuesday Toast'],
  grocer: ['Hariyali Basket', 'Sabzi Lane', 'Old Mango Store', 'Nimbu Pantry'],
  clothes: ['Dhaaga Row', 'Monsoon Wardrobe', 'Peacock Hem', 'Neel Kurta House'],
  books: ['Inky Peacock', 'The Ninth Shelf', 'Kitaab Lane'],
  tech: ['Bijli Bits', 'Socket & Spark', 'Pocket Radio Shop'],
  florist: ['Genda & Rose', 'Phool Street', 'Petal Junction'],
  salon: ['Kesh & Comb', 'Champa Salon', 'The Neat Moustache'],
  hardware: ['Hathoda Hardware', 'Nut Bolt Lane', 'Taala Tools'],
  gold: ['Sona Rekha', 'Jhumka Lane', 'Chandrika Jewels'],
  dining: ['Brass Thali', 'Tandoor Theory', 'Dosa Dock', 'Tamarind Comet'],
};
const KINDS = Object.keys(TRADES);
// more of some trades in some districts
const TASTE = { 'Chandni Garden': ['gold', 'clothes', 'clothes', 'dining'], 'Kamal Nagar': ['grocer', 'dining', 'hardware'], Lakeside: ['cafe', 'florist', 'books', 'dining'], Riverside: ['cafe', 'books', 'dining'], 'Ashoka Park': ['cafe', 'florist', 'salon'], Marina: ['dining', 'cafe', 'clothes'], 'Palm Beach': ['dining', 'cafe', 'clothes'], 'Silver Bay': ['dining', 'cafe'], 'Sunrise Point': ['cafe', 'dining'], Rajpath: ['cafe', 'tech', 'clothes', 'dining'], 'Lotus Bank': ['tech', 'cafe', 'books'], 'Old Harbour': ['hardware', 'dining', 'grocer'], 'Mango Grove': ['grocer', 'florist', 'cafe'], 'Green Park': ['florist', 'grocer', 'books'] };
export function tradeOf(p, i, r) { const t = TASTE[districtAt(p.x, p.z)], all = t && r < 0.45 ? t : KINDS, n = Math.floor(((r * 7.31) % 1) * all.length) + i * 3; return all[n % all.length]; }
// the shops of a building, in its own metres: { x: middle, w: width, z: its front, door: middle of the door, trade, name, r }
export function shopsOf(p, kind) {
  if (p.fronts) return p.fronts; const v = lotV(p), o = [], add = (i, x, w, z, r, door, way = 0) => { const q = v(700 + i * 3), trade = tradeOf(p, i, q); o.push({ x, w, z, r, door, trade, way, name: pick(TRADES[trade], v(701 + i * 3)), look: v(702 + i * 3) }); };
  const side = (x, w, r) => x + (r < 0.5 ? -1 : 1) * (w / 2 - 0.9);
  if (kind === 'main') { const n = Math.max(1, Math.round(p.w / 8.5)), w = p.w / n; for (let i = 0; i < n; i++) { const x = -p.w / 2 + w * (i + 0.5), r = v(6 + i * 17 + 100); add(i, x, w - 0.3, (p.d - 1.4) / 2, r, side(x, w - 0.3, r)); } }
  else if (kind === 'loft') { const W = p.w - 0.1, n = Math.max(1, Math.round(W / 9)), w = W / n; for (let i = 0; i < n; i++) { const x = -W / 2 + w * (i + 0.5), r = v(71 + i); add(i, x, w - 0.5, (p.d - 1.4) / 2 - 0.02, r, side(x, w - 0.5, r)); } }
  else if (kind === 'strip') { const W = p.w - 1, n = Math.max(2, Math.round(W / 6.5)), u = W / n; for (let i = 0; i < n; i++) { const x = -W / 2 + u * (i + 0.5); add(i, x, u, -p.d / 2 + 10.1, 0.5, x + u * 0.22); } }
  else if (kind === 'apartments' && shopsBelow(p)) { const W = (p.w - 0.6) / 2, L = W - 1.75, n = Math.max(1, Math.round(L / 6.2)), w = L / n; let i = 0; for (const s of [-1, 1]) for (let q = 0; q < n; q++) { const x = s * (1.75 + w * (q + 0.5)), r = v(120 + i); add(i++, x, w - 0.36, p.d / 2 - 0.7, r, side(x, w - 0.36, r)); } }
  return (p.fronts = o);
}

/* ---------- houses ---------- */
// where the drive, the path and the walls of a house are. drive: x0, z0, x1. front: where the path begins. face, back: the walls. s: the side of the garage
export function yardOf(p, kind) {
  const s = lotV(p)(6) < 0.5 ? 1 : -1; switch (kind) {
    case 'ranch': return { s, drive: [s > 0 ? 4.6 : -10, 6.7, s > 0 ? 10 : -4.6], door: s * 1.4, front: 7.4, face: 5.5, back: -4, x0: s > 0 ? -10.4 : -10.4, x1: 10.4, beds: s > 0 ? [[-10.2, -0.5]] : [[0.5, 10.2]] };
    case 'colonial': return { s, drive: [s * 7.3 - 2.6, 4.2, s * 7.3 + 2.6], door: -s * 1.9, front: 7.4, face: 5.2, back: -3.6, x0: -s * 1.9 - 5.2, x1: -s * 1.9 + 5.2, beds: [[-s * 1.9 - 5, -s * 1.9 - 1.7], [-s * 1.9 + 1.7, -s * 1.9 + 5]] };
    case 'craftsman': { const x0 = -5.4 - s * 2, x1 = 5.4 - s * 2, d = (x0 + x1) / 2 + s * 1.2; return { s, drive: s > 0 ? [x1 + 0.7, -4, x1 + 3.6] : [x0 - 3.6, -4, x0 - 0.7], door: d, front: 7.5, face: 6.3, back: -6, x0, x1, porch: [x0, 3.6, x1, 6.3, 0.62], beds: [[x0, d - 1.3], [d + 1.3, x1]] }; }
    case 'cape': return { s, drive: [s * 7 - 1.9, 3.1, s * 7 + 1.9], door: -s * 2, front: 6.6, face: 4.6, back: -3.4, x0: -s * 2 - 5, x1: -s * 2 + 5, beds: [[-s * 2 - 4.8, -s * 2 - 1.5], [-s * 2 + 1.5, -s * 2 + 4.8]] };
    case 'victorian': { const x0 = -5 - s * 2, x1 = 5 - s * 2, m = (x0 + x1) / 2, w = m - s * 2.4; return { s, drive: s > 0 ? [x1 + 0.8, -4, x1 + 3.5] : [x0 - 3.5, -4, x0 - 0.8], door: m + s * 2.6, front: 6.4, face: 5.2, back: -6.5, x0, x1, porch: [Math.min(w + s * 2.3, m + s * 5), 3, Math.max(w + s * 2.3, m + s * 5), 5.2, 0.62], beds: [[w - 2.2, w + 2.2]] }; }
    case 'beach': return { s, drive: [s > 0 ? 0.6 : -5, 5.5, s > 0 ? 5 : -0.6], door: -s * 4.7, front: 9, face: 5.5, back: -6.5, x0: -5.6, x1: 5.6, beds: [] };
    default: return null;
  }
}

/* ---------- one square ---------- */
const C = { terra: 0xb0603c, white: 0xf4f1e8, green: 0x2f5a45, dark: 0x2b3035 }, BRIGHT = [0xb8281f, 0x1f6f4a, 0x20466f, 0xc9861f, 0x7a3b6f, 0x1f7f86, 0xd9694a], POTS = [0xd8d2c6, 0xb9b2a4, 0x6d7478, 0xc78a66], FL = ['tulip', 'marigold', 'lavender', 'daisy'];
const PETAL = { tulip: [0xffffff, 0xffd0d8, 0xffe08a, 0xff9a8a], marigold: [0xffffff, 0xffe9a0], lavender: [0xffffff, 0xe6d0ff], daisy: [0xffffff, 0xfff2c0, 0xffd6ea] };
// side: the trees, lamps and signs of the square, from city.js, with side.free(place). ground(x, z, y): how high the land is
// returns { put: { name: [x, y, z, turn, size, height, colour, own number, ...] }, solid: [] }
export function dress(i, j, side, ground, kindOf) {
  const at = near(i, j), o = { put: {}, solid: [] }, taken = [], half = AREA / 2, seedling = i * 71 + j * 113;
  const put = (n, x, y, z, h = 0, size = 1, tall = 1, c = 0xffffff, own = 0) => { (o.put[n] ||= []).push(x, y, z, h, size, tall, c, own); };
  const block = (x, z, y, h, W, L, top, low = true) => o.solid.push({ x, z, h, W, L, y0: y - 0.4, y1: y + top, low });
  for (const l of [side.trees, side.lamps, side.poles, side.things, side.signs, side.signals]) for (const p of l) taken.push([p.x, p.z, 0.75]); for (const p of side.feet) taken.push([p.x, p.z, 1.3]);
  const clear = (x, z, r) => taken.every((t) => (t[0] - x) ** 2 + (t[1] - z) ** 2 > (t[2] + r) ** 2);
  // flowers and a shrub in a pot
  const pot = (x, y, z, r, s = 1) => { const c = pick(POTS, r); put('planter', x, y, z, r * 6, s, 1, c); const f = pick(FL, (r * 13) % 1); if (r < 0.4) { put('bush', x, y + 0.5 * s, z, r * 9, 1.05 * s, 1, 0xffffff); } else { put('bush', x, y + 0.46 * s, z, r * 9, 0.8 * s, 0.8, 0xffffff); for (let q = 0; q < 5; q++) put(f, x + Math.cos(q * 1.26 + r) * 0.36 * s, y + 0.5 * s, z + Math.sin(q * 1.26 + r) * 0.36 * s, q, 0.42 * s, 1, pick(PETAL[f], (r * 7) % 1), 0); } };
  const flowers = (T, x0, x1, z, y, r, step = 0.42) => { const f = pick(FL, r), n = Math.max(1, Math.round((x1 - x0) / step)); for (let q = 0; q < n; q++) { const u = x0 + ((q + 0.5) * (x1 - x0)) / n; const [X, Z] = T(u, z + ((q * 0.37) % 1) * 0.16 - 0.08); put(f, X, y, Z, q * 1.7, 0.42 + ((q * 0.61) % 1) * 0.14, 1, pick(PETAL[f], (r * 5 + q * 0.31) % 1)); } };

  /* shops and what they put outside */
  for (const p of at.shops) {
    const kind = kindOf(p), v = lotV(p); if (p.carpark) continue; const T = (u, w) => toWorld(p, u, w), base = p.y + LAND, y = (X, Z, w) => (w < p.d / 2 ? base : ground(X, Z, p.y + 1.5)); const put2 = (n, u, w, a = 0, size = 1, tall = 1, c = 0xffffff, own = 0) => { const [X, Z] = T(u, w); put(n, X, y(X, Z, w), Z, p.h + a, size, tall, c, own); return [X, Z, y(X, Z, w)]; }, box = (u, w, W, L, top) => { const [X, Z] = T(u, w); block(X, Z, y(X, Z, w), p.h, W, L, top); taken.push([X, Z, Math.max(W, L) / 2]); };
    const [fx, fz] = T(0, p.d / 2), near0 = roadNear(fx, fz, 30, (q) => q === ROADS[p.road]), walk = near0 ? near0.d - near0.r.half : 0; // from the edge of the lot to the kerb
    for (const [n, s] of shopsOf(p, kind).entries()) {
      const deep = kind === 'strip' ? 0.62 : p.d / 2 - s.z + walk - 1.05 - 1.65, V = (q) => v(800 + n * 20 + q), dir = s.door > s.x ? 1 : -1, a = dir > 0 ? s.x - s.w / 2 + 0.3 : s.door + 0.95, b = dir > 0 ? s.door - 0.95 : s.x + s.w / 2 - 0.3, len = b - a, z = s.z + 0.12, open = (u, w) => kind === 'strip' || Math.abs(u) > 1.1 + w; if (deep < 0.3 || len < 1) continue; let from = a;
      const place = (w, d, fn, top = 0.9) => { while (from + w <= b + 0.01) { const u = from + w / 2; if (open(u, w / 2)) { from += w + 0.12; fn(u, z + d / 2); if (top) box(u, z + d / 2, w, d, top); return true; } from += 0.3; } return false; };
      const tint = pick(BRIGHT, V(1)), food = s.trade === 'cafe' || s.trade === 'dining'; if (V(2) < 0.75 && deep > 0.55) { // one plant beside the door
        place(0.62, 0.62, (u, w) => { const [X, Z] = T(u, w); pot(X, y(X, Z, w), Z, V(3), 0.52); }, 0.6); }
      if (food && deep > 0.8) { const k = Math.min(3, Math.floor((b - from) / 2)); for (let q = 0; q < k; q++) place(1.85, 0.82, (u, w) => { put2('cafeset', u, w, Math.PI / 2, 1, 1, tint); if (deep > 1.1 && q % 2 === 0 && V(4) < 0.7) put2('parasol', u + 0.45, w + 0.12, V(5 + q), 0.86, 1.06, tint); }, 0.95); if (V(9) < 0.6) place(0.5, 0.4, (u, w) => put2('menu', u, w), 0.9); }
      else if (s.trade === 'grocer' && deep > 0.8) { const k = Math.min(3, Math.floor((b - from) / 2.2)); for (let q = 0; q < k; q++) place(2.05, 0.82, (u, w) => put2('fruitstand', u, w), 1.05); }
      else if (s.trade === 'florist' && deep > 0.8) { const k = Math.min(2, Math.floor((b - from) / 1.9)); for (let q = 0; q < k; q++) place(1.75, 0.98 > deep ? deep : 0.98, (u, w) => put2('bucketstand', u, w), 1.1); if (b - from > 1) place(0.7, 0.62, (u, w) => { const [X, Z] = T(u, w); pot(X, y(X, Z, w), Z, V(7), 0.6); }, 0.6); }
      else if ((s.trade === 'clothes' || s.trade === 'books') && deep > 0.5) { if (s.trade === 'clothes') { place(1.55, 0.5, (u, w) => put2('rack', u, w), 1.4); if (V(6) < 0.4) place(1.55, 0.5, (u, w) => put2('rack', u, w), 1.4); } else place(1.3, 0.55, (u, w) => put2('crates', u - 0.3, w), 0.65); }
      else if (s.trade === 'hardware' && deep > 0.5) { place(1.3, 0.55, (u, w) => put2('crates', u - 0.3, w), 0.65); if (deep > 0.75) place(1.2, 0.7, (u, w) => put2('pots', u - 0.2, w - 0.1, 0, 1.2), 0.5); }
      else if (deep > 0.5) place(1.65, 0.5, (u, w) => { const [X, Z, Y] = put2('trough', u, w, 0, 1, 1, 0x8a6a4a); flowers((q, e) => T(u + q, w + e), -0.7, 0.7, 0, Y + 0.48, V(8), 0.24); }, 0.8);
      if (V(10) < 0.55 && deep > 0.45) place(0.66, 0.5, (u, w) => put2('aboard', u, w), 1);
      if (V(11) < 0.35 && kind !== 'strip') for (const e of [a, b]) { const [X, Z] = T(e, s.z + 0.16); put('basket', X, base + 2.75, Z, p.h - Math.PI / 2, 1); for (let q = 0; q < 4; q++) { const [A, B] = T(e + Math.cos(q * 1.6) * 0.12, s.z + 0.76 + Math.sin(q * 1.6) * 0.12); put(FL[Math.floor(V(12) * 4)], A, base + 2.42, B, q, 0.44, 0.8, 0xffffff); } put('bush', T(e, s.z + 0.76)[0], base + 2.28, T(e, s.z + 0.76)[1], q9(V(13)), 0.5, 0.7); }
    }
    // behind and beside
    const yard = (n, u, w, a, W, L, top, c = 0xffffff, size = 1) => { put2(n, u, w, a, size, 1, c); box(u, w, W, L, top); }, bins = [0x2f5a45, 0x35506a, 0x6a4a35];
    if (kind === 'warehouse') { const f = p.d / 2 - 7.5 + 1.5, W = p.w / 2; yard('dumpster', -W + 1.8, p.d / 2 - 4.6, 1.57, 1.2, 2, 1.3, pick(bins, v(60))); yard('pallets', W - 1.4, p.d / 2 - 3.2, 0.1, 1.3, 1.1, 0.7); if (v(61) < 0.7) yard('pallets', W - 1.3, p.d / 2 - 4.8, -0.12, 1.3, 1.1, 0.7); if (v(62) < 0.6) yard('crates', W - 1.8, p.d / 2 - 2, 0.3, 1.4, 0.7, 0.65); if (v(63) < 0.6) yard('boxes', -W + 1.7, p.d / 2 - 2.6, 0.4, 1.3, 1, 0.8); }
    if (kind === 'diner' || kind === 'petrol' || kind === 'parking') { const z = -p.d / 2 + 1.1, u = kind === 'petrol' ? p.w / 2 - 2 : -p.w / 2 + (kind === 'parking' ? 0 : 1.6); if (kind !== 'parking') { yard('dumpster', u, z + (kind === 'petrol' ? 2.6 : 0), 0, 2, 1.2, 1.3, pick(bins, v(60))); if (v(61) < 0.8) put2('bags', u + (u > 0 ? -1.7 : 1.4), z + (kind === 'petrol' ? 2.6 : 0), v(62) * 6); } }
    if (kind === 'diner') for (const s of [-1, 1]) { const [X, Z] = T(s * 2.3, -p.d / 2 + 5.7 + 4.4); pot(X, base, Z, v(64 + s), 0.8); block(X, Z, base, 0, 0.95, 0.95, 0.7); }
    if (kind === 'deco') { const z = -1.9 + (p.d - 4.6) / 2; for (const s of [-1, 1]) for (let q = 0; q * 2.6 + 5 < p.w / 2; q++) { const u = s * (4 + q * 2.6); put2('cafeset', u, z + 0.8, 1.57, 1, 1, pick(BRIGHT, v(65))); if (q % 2 === 0) put2('parasol', u + s * 0.3, z + 0.95, q, 0.9, 1.05, pick(BRIGHT, v(65))); box(u, z + 0.62, 1.9, 1, 0.95); } }
    if (kind === 'apartments' && !shopsBelow(p)) for (const s of [-1, 1]) { const [X, Z] = T(s * 1.95, p.d / 2 - 0.5); pot(X, base, Z, v(66), 0.55); block(X, Z, base, 0, 0.62, 0.62, 0.7); }
    if (kind === 'office' || kind === 'setback' || kind === 'glass') { const n = Math.floor(p.w / 7); for (let q = 0; q <= n; q++) { const u = -p.w / 2 + 1.2 + ((p.w - 2.4) * q) / n; if (Math.abs(u) < 3.4) continue; const w = p.d / 2 + Math.min(0.1, walk - 3), [X, Z] = T(u, w); if (walk < 2.2 || !side.free({ x: X, z: Z, y: base }) || !clear(X, Z, 0.7)) continue; pot(X, y(X, Z, w), Z, v(67), 0.95); box(u, w, 1.15, 1.15, 0.8); } }
  }

  /* paved ground downtown that no lot, road or park uses: small squares with trees in tubs, benches back to back with flowers, and tables. At least 1.9 m stay free around everything */
  const G = 5.4, N = Math.ceil(AREA / G); for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) {
    const x = i * AREA - half + (a + 0.5) * G + (hash2(i * 97 + a, j * 97 + b, 551) - 0.5) * 1.2, z = j * AREA - half + (b + 0.5) * G + (hash2(i * 97 + a, j * 97 + b, 552) - 0.5) * 1.2; if (x >= i * AREA + half || z >= j * AREA + half || landUse(x, z) !== 'city') continue; const g = hash2(i * 97 + a, j * 97 + b, 553); if (g > 0.86) continue;
    surface(x, z, Infinity, SPOT); if (SPOT.kind !== 'pave' || SPOT.road >= 0 || SPOT.deck || SPOT.water !== null || SPOT.ny < 0.985) continue; const y = SPOT.y; let ok = true; for (let q = 0; q < 8 && ok; q++) { const X = x + Math.cos(q * 0.785) * 3, Z = z + Math.sin(q * 0.785) * 3; if (padAt(X, Z) || Math.abs(ground(X, Z) - y) > 0.45) ok = false; } if (!ok || padAt(x, z) || parkAt(x, z)) continue;
    const o = roadNear(x, z, 60, (r) => !r.air); if (!o || o.d < o.r.half + o.r.walk + 1.3 || !clear(x, z, 1.1) || !side.free({ x, z, y })) continue; if (roadNear(x, z, 14, (r) => r.air)) continue; const e = along(o.r, o.s), h = Math.atan2(-e.dz * o.side, e.dx * o.side), tint = pick(BRIGHT, hash2(i, j, 554)), c = Math.cos(h), s = Math.sin(h), at2 = (u, w) => [x + u * c + w * s, z - u * s + w * c]; taken.push([x, z, 1.1]);
    const t = (a + b) % 2 && !side.trees.some((q) => Math.hypot(q.x - x, q.z - z) < 5.5) ? 'tree' : pick(['bench', 'bed', 'table', 'bench', 'bed'], g / 0.86);
    if (t === 'tree') { put('planter', x, y, z, h, 1.25, 1.1, 0xb9b2a4); put(pick(['maple', 'bloom', 'neem'], hash2(i, j, 555)), x, y + 0.45, z, g * 6, 0.62 + g * 0.2, 1); const f = pick(FL, hash2(i, j, 556)); for (let k = 0; k < 6; k++) put(f, x + Math.cos(k * 1.05) * 0.5, y + 0.6, z + Math.sin(k * 1.05) * 0.5, k, 0.4); block(x, z, y, h, 1.4, 1.4, 4, false); }
    else if (t === 'table') { put('cafeset', x, y, z, h, 1, 1, tint); put('parasol', x, y, z, g * 6, 0.95, 1.05, tint); block(x, z, y, h, 1.9, 1.2, 0.95); }
    else { put('trough', x, y, z, h, 1.15, 1.1, 0x6a4c34); flowers(at2, -0.8, 0.8, 0, y + 0.52, g, 0.2); if (t === 'bench') { const [X, Z] = at2(0, 0.62), [A, B] = at2(0, 0.35); put('bench', X, y, Z, h); block(A, B, y, h, 1.9, 1.15, 0.9); } else block(x, z, y, h, 1.9, 0.58, 0.9); }
  }

  /* bushes and wild flowers at the feet of the trees between the lots of the suburbs */
  for (const t of side.trees) { if (!t.town) continue; const q = hash2(Math.round(t.x * 3), Math.round(t.z * 3), 561); if (q > 0.62) continue; const n = t.road === undefined ? 2 + Math.floor(q * 4.8) : 1; for (let k = 0; k < n; k++) { const a = q * 20 + k * 2.1, R = 1.5 + ((q * 17 + k * 0.37) % 1) * 1.5, x = t.x + Math.cos(a) * R, z = t.z + Math.sin(a) * R; surface(x, z, Infinity, SPOT); if (SPOT.kind !== 'grass' || SPOT.road >= 0 || padAt(x, z) || SPOT.water !== null) continue; const e = roadNear(x, z, 12, () => true); if (e && e.d < e.r.half + e.r.walk + 0.7) continue; put(k % 3 === 2 ? 'rose' : 'bush', x, SPOT.y - 0.05, z, a, 0.9 + ((q * 29 + k) % 1) * 0.7, 0.85, pick([0xffffff, 0xe8ffd8, 0xffffff, 0xf4ffe4], (q * 7 + k * 0.3) % 1)); } }

  /* along the kerb */
  const seen = new Set(); for (const { r } of at.segs) {
    if (seen.has(r) || r.air || !(r.kind === 'avenue' || r.kind === 'street' || r.kind === 'lane') || r.walk < 2) continue; seen.add(r); const a = (r.t0 || 0) + 7, b = r.len - (r.t1 || 0) - 7, step = 5.5, big = r.kind === 'avenue', off = r.half + 0.62;
    for (let q = 0; a + q * step < b; q++) for (const w of [1, -1]) {
      const e = along(r, a + q * step + (w < 0 ? 2.4 : 0)); let x = e.x + e.dz * off * w, z = e.z - e.dx * off * w; if (Math.abs(x - i * AREA) > half || Math.abs(z - j * AREA) > half) continue; const g = hash2(r.id * 3 + (w > 0 ? 1 : 2), q, 501), shop = at.shops.find((p) => { const c = Math.cos(p.h), s = Math.sin(p.h), dx = x - p.x, dz = z - p.z; return Math.abs(dx * c - dz * s) < p.w / 2 && Math.abs(dx * s + dz * c) < p.d / 2 + 7; }); if (g > (shop ? (big ? 0.8 : 0.5) : 0.16)) continue;
      const f = (g / (shop ? (big ? 0.8 : 0.5) : 0.16)), downtown = /Rajpath|Lotus Bank/.test(districtAt(x, z)); let t = shop ? (big ? pick(['bench', 'planter', 'bin', 'planter', 'bikes', 'newsbox', 'trough', 'bench', 'planter', 'utility', 'parking', 'phonebox', 'trough', 'bin', 'planter'], f) : pick(['planter', 'bin', 'trough', 'newsbox', 'parking', 'utility', 'bollard'], f)) : pick(['signpost', 'bin', 'utility'], f); if (r.kind === 'lane' && t !== 'signpost') continue; if (big && downtown && q % 5 === 2) t = 'vent'; if (t === 'bikes' && r.walk < 3) t = 'planter'; /* a rack is two metres deep */ const R = t === 'bikes' ? 1.25 : t === 'bollard' ? 1.7 : t === 'bench' || t === 'trough' ? 1 : 0.6; if (t === 'phonebox' && hash2(r.id, 7, 502) > 0.3) continue;
      { const o = { bikes: 0.32, utility: -0.12, trough: -0.12, bench: -0.1 }[t] || 0; x += e.dz * o * w; z -= e.dx * o * w; } if (!clear(x, z, R) || !side.free({ x, z, y: e.y + LAND })) continue; if (at.shops.some((p) => { const [X, Z] = toWorld(p, 0, p.d / 2 + 1.6); return Math.hypot(X - x, Z - z) < 2.2 + R * 0.4; })) continue; const y = ground(x, z, e.y + 1.5); if (y < e.y + 0.05 || corner(x, z, e, w, R, y)) continue; const h = Math.atan2(-e.dz * w, e.dx * w); taken.push([x, z, R]); // h: looking at the houses
      if (t === 'planter') { pot(x, y, z, hash2(r.id, q, 503), 0.8); block(x, z, y, h, 0.95, 0.95, 0.75); }
      else if (t === 'bench') { const [bx, bz] = [x + e.dz * 0.08 * w, z - e.dx * 0.08 * w]; put('bench', bx, y, bz, h); block(bx, bz, y, h, 1.9, 0.55, 0.9); }
      else if (t === 'trough') { put('trough', x, y, z, h, 1, 1, 0x7a5a3e); flowers((u, d) => [x + u * Math.cos(h) + d * Math.sin(h), z - u * Math.sin(h) + d * Math.cos(h)], -0.72, 0.72, 0, y + 0.48, hash2(r.id, q, 504), 0.2); block(x, z, y, h, 1.65, 0.5, 0.85); }
      else if (t === 'vent') { put('vent', x, y, z, h, 1); put('steam', x, y, z, 0, 0.9 + g * 0.3, 1, 0xffffff, g); }
      else if (t === 'bikes') { put('bikes', x, y, z, h + Math.PI / 2, 0.92, 1, pick(BRIGHT, hash2(r.id, q, 505))); block(x, z, y, h + Math.PI / 2, 1.5, 1.9, 0.9); }
      else if (t === 'newsbox') { const n = g < 0.4 ? 3 : 2; for (let k = 0; k < n; k++) { const u = (k - (n - 1) / 2) * 0.52; put('newsbox', x + u * Math.cos(h), y, z - u * Math.sin(h), h, 1, 1, pick(BRIGHT, hash2(r.id + k, q, 506))); } block(x, z, y, h, n * 0.52, 0.45, 1.05); }
      else if (t === 'phonebox') { put('phonebox', x, y, z, h); block(x, z, y, h, 0.95, 0.95, 2.4, false); }
      else if (t === 'utility') { put('utility', x, y, z, h, 0.85, 1, pick([0x7d8f86, 0x8a9296, 0x6f7f74], g * 9 % 1)); block(x, z, y, h, 1, 0.5, 1.15); }
      else if (t === 'parking' || t === 'signpost') { put('signpost', x, y, z, h + Math.PI / 2, 1, 1, t === 'parking' ? 0x1f5fa8 : pick([0x1f6b46, 0xb3231b, 0x1f5fa8], g * 11 % 1)); block(x, z, y, 0, 0.14, 0.14, 2.6); }
      else if (t === 'bollard') { for (const u of [-1.2, 0, 1.2]) { const X = x + e.dx * u, Z = z + e.dz * u; put('bollard', X, y, Z, 0); block(X, Z, y, 0, 0.22, 0.22, 0.95); } }
      else { put('bin', x, y, z, h, 1, 1, 0x35403a); block(x, z, y, h, 0.6, 0.6, 1.05); }
    }
  }
  // bushes and flowers on the green strips of the boulevards, in bands of one colour
  for (const r of seen) for (const [a, b] of lanesOf(r).median) for (let q = 0; a + q * 0.62 < b; q++) {
    const s = a + q * 0.62, e = along(r, s); if (Math.abs(e.x - i * AREA) > half || Math.abs(e.z - j * AREA) > half) continue; const band = Math.floor(s / 5.5), t = hash2(r.id, band, 508), g = hash2(r.id, Math.round(s * 10), 509), y = e.y + 0.14, P = (o) => [e.x + e.dz * o, e.z - e.dx * o];
    if (t < 0.42) { if (q % 2 === 0) { const [X, Z] = P((g - 0.5) * 0.24); put(t < 0.12 ? 'rose' : 'bush', X, y, Z, g * 6, 0.85 + g * 0.35, 0.85, t < 0.12 ? 0xffffff : 0xf4f8ea, 1); } } else { const f = pick(FL, (t * 7) % 1), c = pick(PETAL[f], (t * 13) % 1); for (const o of [-0.36, 0, 0.36]) { const [X, Z] = P(o + (g - 0.5) * 0.16); put(f, X, y, Z, g * 9 + o, 0.4 + g * 0.14, 1, c, 1); } }
  }
  // small lamps in the trees where people go out in the evening
  for (const t of side.trees) if ((t.pit || t.strip) && at.shops.some((p) => Math.hypot(p.x - t.x, p.z - t.z) < 30) && hash2(Math.round(t.x * 2), Math.round(t.z * 2), 752) < (t.strip ? 0.8 : 0.45)) put('fairy', t.x, t.y, t.z, hash2(Math.round(t.x), 1, 753) * 6, t.s * 0.92);
  // banners and baskets on the tall lamps of the shopping streets
  for (const [n, l] of side.lamps.entries()) if (l.big && at.shops.some((p) => Math.hypot(p.x - l.x, p.z - l.z) < 32)) { put('banner', l.x, l.y + 3.4, l.z, l.h + Math.PI, 1, 1, pick([0x7a2430, 0x1f4c53, 0x8a5a1f, 0x2f4a7a], hash2(Math.round(l.x / 300), Math.round(l.z / 300), 507)), 0); }

  /* homes */
  for (const p of [...at.houses, ...at.plots]) { if (p.t === 'plot' && !hasHouse(p)) continue; if (p.carpark) continue; const kind = kindOf(p), y = yardOf(p, kind); if (y) garden(p, kind, y); else if (kind === 'brownstone') rear(p); }
  // a row of town houses: the gardens behind
  function rear(p) { const v = lotV(p), T = (u, w) => toWorld(p, u, w), base = p.y + LAND; if (p.d < 27) return; const n = Math.max(2, Math.round(p.w / 6.6)), w = p.w / n; for (let q = 0; q < n; q++) { const x = -p.w / 2 + w * (q + 0.5), t = v(900 + q), th = (m, dx, dz, a, W, L, top, c, size) => { const [X, Z] = T(x + dx, -p.d / 2 + dz); put(m, X, base, Z, p.h + a, size || 1, 1, c ?? 0xffffff); if (top) block(X, Z, base, p.h, W, L, top); }; if (t < 0.3) th('patio', 0, 3, t * 5, 2, 2, 0.95, 0xe8e2d2); else if (t < 0.5) th('laundry', 0, 3.4, 0, 0, 0, 0); else if (t < 0.7) th('veg', 0, 2.4, 0, 2.5, 1.3, 0.5); else th('grill', 0.8, 3, t, 0.9, 0.7, 1, pick(BRIGHT, t)); th('bush', -w * 0.33, 0.9, t, 0, 0, 0, 0xffffff, 1.4); th('rose', w * 0.3, 0.9, t * 3, 0, 0, 0, 0xffffff, 1.2); } }
  function garden(p, kind, Y) {
    const v = lotV(p), V = (n) => v(900 + n), T = (u, w) => toWorld(p, u, w), base = p.y + LAND, F = p.d / 2, W = p.w / 2, th = (m, u, w, a = 0, c = 0xffffff, size = 1, tall = 1, own = 0, up = 0) => { const [X, Z] = T(u, w); put(m, X, base + up, Z, p.h + a, size, tall, c, own); }, box = (u, w, L, D, top, a = 0) => { const [X, Z] = T(u, w); block(X, Z, base, p.h + a, L, D, top); };
    const plant = (u, w, r, s) => { const [X, Z] = T(u, w), sea = toSea(X, Z) < 330, m = sea ? (r < 0.85 ? 'palm' : 'bloom') : pick(['oak', 'maple', 'neem', 'maple', 'oak', 'bloom', 'neem', 'oak'], r), fall = m === 'maple' && r * 17 % 1 < 0.3; th(m, u, w, r * 6, fall ? pick([0xffc890, 0xffb070, 0xffdc80], r * 31 % 1) : pick([0xffffff, 0xf2f6e0, 0xe4efd0, 0xfaf6dc], r * 13 % 1), s, 0.94 + (r * 7 % 1) * 0.16); block(X, Z, base, 0, 0.42 * s, 0.42 * s, 4, false); };
    const [d0, dz, d1] = Y.drive, style = hash2(p.road, 3, 510), own = V(1), white = pick([C.white, C.white, 0xd9cdb8, 0x8fa39a], hash2(p.road, 4, 511)), gapA = [Math.min(Y.door - 1, d0 - 0.15), Math.max(Y.door + 1, d1 + 0.15)], holes = [[Y.door - 0.95, Y.door + 0.95], [d0 - 0.25, d1 + 0.25]].sort((a, b) => a[0] - b[0]);
    // the border to the street: a picket fence, a clipped hedge, a row of flowers, or an open lawn
    const runs = []; let u = -W + 0.15; for (const [a, b] of holes) { if (a - u > 0.7) runs.push([u, a]); u = Math.max(u, b); } if (W - 0.15 - u > 0.7) runs.push([u, W - 0.15]); const edge = style < 0.34 ? 'picket' : style < 0.6 ? 'hedge' : style < 0.8 ? 'flowers' : 'open', skip = own < 0.14, z = F - 0.45;
    const run = (m, x0, z0, x1, z1, c, unit, tall, top) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / unit)), a = Math.atan2(-(z1 - z0), x1 - x0), size = L / n / unit; for (let q = 0; q < n; q++) { const f = (q + 0.5) / n; th(m, x0 + (x1 - x0) * f, z0 + (z1 - z0) * f, a, c, size, tall / size); } box((x0 + x1) / 2, (z0 + z1) / 2, L, m === 'hedge' ? 0.55 : 0.12, top, a); };
    if (!skip && edge !== 'open') for (const [a, b] of runs) { if (edge === 'picket') { run('picket', a, z, b, z, white, 2, 1, 0.95); flowers(T, a + 0.2, b - 0.2, z - 0.45, base, V(2), 0.55); } else if (edge === 'hedge') run('hedge', a, z, b, z, 0xffffff, 1, 0.85, 0.85); else flowers(T, a, b, z, base, V(2), 0.34); }
    if (!skip && (edge === 'picket' || edge === 'hedge')) for (const s of [-1, 1]) { const zz = Y.back + 0.2; if (s * d1 > 0 && Math.abs(s > 0 ? W - d1 : -W - d0) < 0.7) continue; if (s < 0 || V(3) < 0.7) run(edge, s * (W - 0.15), z, s * (W - 0.15), zz, edge === 'picket' ? white : 0xffffff, edge === 'picket' ? 2 : 1, edge === 'picket' ? 1 : 0.85, 0.9); }
    // beds under the windows, and along the path
    for (const [a, b] of Y.beds) { const n = Math.max(1, Math.round((b - a) / 1.05)); for (let q = 0; q < n; q++) { const x = a + ((q + 0.5) * (b - a)) / n, r = V(20 + q + Math.round(a)); if (x > d0 - 0.6 && x < d1 + 0.6) continue; th(r < 0.35 ? 'rose' : 'bush', x, Y.face + 0.62, r * 6, r < 0.35 ? 0xffffff : 0xf4f8ea, 1.05 + r * 0.45, 0.85 + r * 0.3); } flowers(T, a, b, Y.face + 1.35, base, V(4), 0.38); }
    if (V(5) < 0.6) { for (const s of [-1, 1]) { const x = Y.door + s * 0.95; if (x > d0 - 0.3 && x < d1 + 0.3) continue; const f = pick(FL, V(6)); for (let w = Y.front + 0.8; w < F - 1.4; w += 0.62) th(f, x, w, w * 3, pick(PETAL[f], V(7)), 0.4); } } else for (let w = Y.front + 1; w < F - 1.2; w += 2.6) for (const s of [-1, 1]) { const x = Y.door + s * 0.95; if (x > d0 - 0.3 && x < d1 + 0.3) continue; th('lantern', x, w, 0); }
    // on the front lawn
    const lawn = Y.door < (d0 + d1) / 2 ? [-W + 1.6, Y.door - 2] : [Y.door + 2, W - 1.6], lx = lawn[0] + (lawn[1] - lawn[0]) * (0.3 + V(8) * 0.4), lz = Y.face + 3.4 + V(9) * 3.4, wide = lawn[1] - lawn[0]; if (wide > 1.5) { const t = V(10); if (t < 0.2) { th('birdbath', lx, lz); box(lx, lz, 0.6, 0.6, 0.8); flowers(T, lx - 0.7, lx + 0.7, lz + 0.6, base, V(11)); } else if (t < 0.36) { th('swing', lx, lz, 0, pick(BRIGHT, V(12)), 0.8); box(lx, lz, 2.6, 0.4, 1.9); } else if (t < 0.5) { th('kidbike', lx, lz, V(12) * 6, pick(BRIGHT, V(13))); th('ball', lx + 1.4, lz + 0.8, 0, pick(BRIGHT, V(14))); } else if (t < 0.62) th('sprinkler', lx, lz); else if (t < 0.8) { th('rose', lx, lz, t * 9, 0xffffff, 1.6); flowers(T, lx - 0.9, lx + 0.9, lz + 0.8, base, V(11), 0.3); flowers(T, lx - 0.9, lx + 0.9, lz - 0.8, base, V(11), 0.3); } }
    // porch and door
    if (Y.porch) { const [a, zz, b, zf, up] = Y.porch, s = Y.door > (a + b) / 2 ? -1 : 1, x = s < 0 ? a + 1.3 : b - 1.3; if (Math.abs(x - Y.door) > 1.9) th('porchseat', x, zz + 0.75, 0, 0xffffff, 1, 1, 0, up); for (const q of [-1.05, 1.05]) th('pot', Y.door + q, zf - 0.75, 0, 0xffffff, 0.8, 1, 0, up), th('bush', Y.door + q, zf - 0.75, q, 0xffffff, 0.55, 1.1, 0, up + 0.3); } else if (kind !== 'beach') for (const q of [-1, 1]) { const x = Y.door + q * 1.85; if (x > d0 - 0.2 && x < d1 + 0.2) continue; th('pot', x, Y.face + 0.5, 0, 0xffffff, 0.95); th('bush', x, Y.face + 0.5, q, 0xffffff, 0.62, 1.2, 0, 0.36); }
    // a hoop beside the drive
    if (V(15) < 0.22 && d1 - d0 > 3) { const x = Y.s > 0 ? Math.min(W - 0.5, d1 + 0.45) : Math.max(-W + 0.5, d0 - 0.45); th('hoop', x, dz + 5, Y.s > 0 ? -Math.PI / 2 : Math.PI / 2); box(x + Y.s * 0.4, dz + 5, 0.9, 0.8, 3.4); th('ball', x - Y.s * 1.6, dz + 6.4, 0, 0xd9621e); }
    // a car on the drive
    if (V(16) < 0.6 && F - Math.max(dz, Y.face) > 7.5) { const x = d1 - d0 > 4.6 ? (d0 + d1) / 2 + (V(17) < 0.5 ? -1 : 1) * (d1 - d0) * 0.24 : (d0 + d1) / 2, n = Math.floor(V(18) * 6), zc = Math.max(dz, Y.face) + 3.1; th(`car${n}`, x, zc, V(19) < 0.25 ? Math.PI : 0, pick([0xf2f2ee, 0xc9ced1, 0x5a636b, 0x23272b, 0x8a1f1c, 0x1f3f6a, 0x7a6a4a, 0x2f5a45, 0xd9d2c0], V(12))); const [X, Z] = T(x, zc); o.solid.push({ x: X, z: Z, h: p.h, W: 1.85, L: 4.3, y0: base - 0.4, y1: base + 1.5, low: true }); }
    // the garden behind
    const bz0 = -F + 1.2, bz1 = Y.back - 0.8, L = bz1 - bz0; if (L > 3) { const spots = [[-W * 0.62, bz0 + L * 0.42], [W * 0.05, bz0 + L * 0.5], [W * 0.66, bz0 + L * 0.42]], things = [['trampoline', 3.2, 3.2, 2.4], ['pool', 2.7, 2.7, 0.7], ['patio', 2.1, 2.1, 0.95], ['swing', 3, 1.4, 2.2], ['veg', 2.5, 1.3, 0.6], ['laundry', 3.9, 0.3, 0], ['shed', 2.3, 1.9, 2.5], ['slide', 1.2, 3, 2], ['patio', 2.1, 2.1, 0.95], ['shed', 2.3, 1.9, 2.5]]; const f0 = Math.floor(V(21) * 10), used = []; for (const [q, [x, w]] of spots.entries()) { if (V(22 + q) > 0.72) continue; const [m, A, B, top] = things[(f0 + q * 3) % 10]; if (Y.drive[1] < Y.back + 3 && x + A / 2 > d0 - 0.4 && x - A / 2 < d1 + 0.4) continue; if (B > L) continue; const b0 = m === 'shed' ? bz0 + 0.4 : w; th(m, x, b0, m === 'patio' ? q : 0, m === 'shed' ? pick([0x9a7a58, 0x8fa39a, 0xb0563a, 0xd9cdb8], V(25)) : pick(BRIGHT, V(26 + q))); used.push([x, b0, Math.max(A, B) / 2]); if (top) box(x, b0, A * 0.92, B * 0.92, top); if (m === 'patio' && V(27) < 0.7) { th('grill', x + 1.9, b0 - 0.4, 0.6, pick(BRIGHT, V(28))); box(x + 2, b0 - 0.4, 0.9, 0.6, 1); th('parasol', x, b0, 0, pick(BRIGHT, V(29)), 1.05, 1); } } for (let q = 0; q < 7; q++) { const x = -W + 1 + ((q + 0.5) * (p.w - 2)) / 7; th(V(30 + q) < 0.3 ? 'rose' : 'bush', x + V(40 + q) - 0.5, bz0 - 0.45, q, 0xffffff, 1.1 + V(50 + q) * 0.8, 1 + V(60 + q) * 0.3); } if (V(70) < 0.25) { th('logs', -W + 1.7, bz0 - 0.2); }
      // old trees at the back fence, whose crowns are seen above the roofs
      if (L > 3.6) for (const [q, x] of [-W + 2.3, W - 2.3, 0.6].entries()) { const r = V(74 + q * 3), w = bz0 + 0.9 + V(75 + q * 3) * Math.min(2, L * 0.3); if (r > [0.72, 0.6, 0.3][q] || used.some(([a, b, R]) => Math.hypot(a - x, b - w) < R + 0.9) || (Y.drive[1] < Y.back + 3 && x > d0 - 1 && x < d1 + 1)) continue; plant(x, w, r * 3 % 1, 0.8 + V(76 + q * 3) * 0.5); } }
    // and one on the front lawn, away from the trees of the street
    if (wide > 5 && F - Y.face > 7 && V(85) < 0.42) { const x = V(10) < 0.62 ? (lawn[0] + lawn[1]) / 2 + (lx > (lawn[0] + lawn[1]) / 2 ? -1 : 1) * wide * 0.36 : lawn[0] + wide * 0.3, w = Y.face + 4.6; if (Math.hypot(x - lx, w - lz) > 2.4 && clear(...T(x, w), 5)) plant(x, w, V(86), 0.62 + V(87) * 0.34); }
    if (V(71) < 0.07) { const x = Y.door > 0 ? W - 1.4 : -W + 1.4, w = F - 2.6; if (x < d0 - 0.8 || x > d1 + 0.8) { th('homeflag', x, w, -0.3); box(x, w, 0.5, 0.5, 2.6); } }
  }
  const hall = welcomeIn(i, j); o.solid.push(...hall.solid); for (const more of [parkIn(i, j).put, shoreIn(i, j).put, hall.put]) for (const [n, l] of Object.entries(more)) { const q = (o.put[n] ||= []); for (const v of l) q.push(v); }
  for (const k of Object.keys(o.put)) o.put[k] = Float32Array.from(o.put[k]); return o;
}
// does a thing this long reach over the kerb of some street?
const S = {}, corner = (x, z, e, w, R, y) => { for (const u of [-R * 0.8, 0, R * 0.8]) for (const o of [-0.3, 0.45]) { surface(x + e.dx * u + e.dz * o * w, z + e.dz * u - e.dx * o * w, y + 0.5, S); if (S.kind !== 'pave') return true; } return false; };
const q9 = (r) => r * 6.28;
