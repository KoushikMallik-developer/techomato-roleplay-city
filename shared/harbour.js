// The harbour: its ground plan, the jetties with their numbered berths, and the harbour office. Metres from the middle of its ground, the street on +z, the sea on -z.
// The water behind the quay wall is dug out in shared/terrain.js (BASIN). The ferry and the cargo ships are scenery. Looks are drawn by client/src/engine/harbour.js.
import { BASIN } from './terrain.js';
import { one, palms, posters, lamps, wallX, wallZ } from './roomkit.js';

const LAND = 0.12, PI = Math.PI;
export const QUAY = BASIN.quay, DECK = 0.62; // the edge of the quay, and how high the floating jetties lie above the sea
export const A = { x: -30, w: 2.6, z0: -43, z1: -90 }, B = { x: 20, w: 3, z0: -43, z1: -86.5 }, HEAD = { z: -88.25, d: 3.5, x0: -7.4, x1: 47.4 }, FUEL = { x: -30, z: -94, w: 11, d: 8 };
const PITCH = 5.3, WIDE = 8.96, FINGER = 1.1;
// the berths: number, middle, heading of a boat in it, length and width, and where somebody stands beside it
export const BERTHS = [
  ...[-1, 1].flatMap((s, r) => Array.from({ length: 7 }, (_, i) => ({ n: r * 7 + i + 1, x: A.x + s * (A.w / 2 + 5.3), z: -48.6 - (i + 0.5) * PITCH, h: (s * PI) / 2, len: 10, wid: PITCH - FINGER, stand: [A.x + s * 0.7, -48.6 - (i + 0.5) * PITCH, (s * PI) / 2] }))),
  ...Array.from({ length: 6 }, (_, i) => ({ n: 15 + i, x: HEAD.x0 + 0.55 + (i + 0.5) * WIDE, z: -103.2, h: PI, len: 26, wid: 7.6, stand: [HEAD.x0 + 0.55 + (i + 0.5) * WIDE, -88.6, PI] })),
];
// alongside the long jetty: two for the police, two for the army
export const GUARD = [[-1, 'police'], [1, 'army']].flatMap(([s, org]) => [-54, -68].map((z, i) => ({ org, n: i + 1, x: B.x + s * (B.w / 2 + 2.3), z, h: PI, len: 11, wid: 4.2, stand: [B.x + s * 0.8, z, (s * PI) / 2] })));
export const FINGERS = [...[-1, 1].flatMap((s) => Array.from({ length: 8 }, (_, i) => ({ x: A.x + s * (A.w / 2 + 4.7), z: -48.6 - i * PITCH, w: 9.4, d: FINGER }))), ...Array.from({ length: 7 }, (_, i) => ({ x: HEAD.x0 + 0.55 + i * WIDE, z: -102.2, w: 1.3, d: 24.4 }))];
// the car park beside the office: two rows with a way between them
export const LOTBAYS = [[17.4, 0], [1, PI]].flatMap(([z, h]) => Array.from({ length: 11 }, (_, i) => ({ x: 20.4 + (i + 0.5) * 2.86, z, h, len: 5.6, wid: 2.86 }))).map((b, i) => ({ n: i + 1, ...b }));
export const SHIPS = [{ x: -330, z: -470, r: 1, v: 0 }, { x: 240, z: -560, r: 3, v: 1 }];
export const WAY = { steps: 20, z0: QUAY, z1: -43.6, w: 2.2 }; // the gangways from the quay down to the jetties

export function harbourPlan({ B: Build, T, Pv, Pr, Lawn, Bed, S, decks, site }) {
  const y = (v) => v - site.y, F = y(DECK), low = (x0, z0, x1, z1, top, bottom) => S(x0, z0, x1, z1, 0, { y0: y(bottom), y1: y(top) });
  // a floating piece: one walks on it, and boats bump into its side
  const float = (x, z, w, d) => { const n = Math.ceil(Math.max(w, d) / 24), v = d > w; for (let i = 0; i < n; i++) { const a = v ? x : x - w / 2 + ((i + 0.5) * w) / n, b = v ? z - d / 2 + ((i + 0.5) * d) / n : z, W = (v ? w : w / n) / 2, D = (v ? d / n : d) / 2; decks.push({ x0: a - W, x1: a + W, z0: b - D, z1: b + D + 0.05, y: F }); low(a - W, b - D, a + W, b + D, DECK - 0.06, -2); } };

  /* the ground */
  Pv(0, 0, 112, 52, 'pave_bond'); Pv(0, -19.5, 112, 13, 'pave_slab'); Pv(13, 24.5, 10, 11, 'road'); Pv(13, 9.2, 10, 20, 'road'); Pv(36.4, 9.2, 37, 23, 'asphalt'); Pr('harbays', 36, 9.2); Pr('arrow', 15, 22, 2); Pr('arrow', 11, 22, 0);
  Pr('parksign', 19.2, 22.6, 2); S(19, 22.4, 19.4, 22.8, 3); for (const x of [20, 28, 36, 44, 52]) { T(x, 23.4, 0.85, (x >> 3) & 1); } Bed(36, 23.4, 33, 1.8); for (const z of [-4.2]) for (const x of [24, 36, 48]) { Pr('lampair', x, z, 1); S(x - 0.15, z - 0.15, x + 0.15, z + 0.15, 8); }
  /* the office, the boat shed and what stands around them */
  Build('harbouroffice', -12, 6, 27, 15, 1, { room: 'harbourhall', sign: 'CITY HARBOUR', mat: 'wall_plaster_white', fh: 4.6, accent: '#1b4f72' }); Pv(-12, 19.8, 30, 12.6, 'pave_slab'); for (const x of [-24.6, 0.6]) { Bed(x, 16, 4, 3); T(x, 20.5, 0.9, 1); } for (const x of [-19, -5]) Pr('flag', x, 22.6); Pr('bench', -21, 15.4); Pr('bench', -3, 15.4);
  Pr('boatshed', -42, 2, 0); S(-53, -8, -52.4, 12, 7); S(-31.6, -8, -31, 12, 7); S(-53, 11.4, -31, 12, 7); for (const [x, h] of [[-47.5, 0], [-37, 1]]) { Pr('boattrailer', x, 1, 2, { c: h ? '#c4342a' : '#1f6fa8' }); S(x - 1.2, -2.6, x + 1.2, 4.6, 2.2); } Pr('boatrack', -47, 19.4, 0); S(-53.4, 17.6, -40.6, 21.2, 4.6); Lawn(-33, 20, 9, 8); T(-33, 20, 1.05, 1);
  // the quay: nets, pots and boxes, a crane, lamps, benches, and the railing with its three gates
  Pr('quaycrane', -49, -19.4, 0); S(-50.1, -20.5, -47.9, -18.3, 7); for (const [x, z, v] of [[-43.4, -12.6, 0], [-41, -12.2, 1], [-38.6, -12.8, 2]]) { Pr('pots', x, z, v & 1, { v }); S(x - 1, z - 0.8, x + 1, z + 0.8, 1.5); } Pr('netpile', -36, -18.6, 0); S(-37.2, -19.5, -34.8, -17.7, 0.8, { low: true }); Pr('fishboxes', -25, -13.6, 1); S(-26, -15, -24, -12.2, 1.6); Pr('buoys', -21.6, -12.6, 0); S(-22.5, -13.4, -20.7, -11.8, 1.3);
  for (const x of [-10, -4.5, 1]) { Pr('cafe', x, -12.6, 0, { c: '#1b4f72' }); S(x - 0.5, -13.1, x + 0.5, -12.1, 0.8, { low: true }); } Pr('fishbar', -12, -5.4, 2); S(-16, -6.8, -8, -4, 3); for (const x of [-52, -24, 8, 30, 52]) { Pr('lampair', x, -22.6, 1); S(x - 0.15, -22.75, x + 0.15, -22.45, 8); } for (const x of [30, 40]) Pr('bench', x + 2, -21.6, 2); Pr('bin', 37, -21.6);
  const rail = (a, b) => { const n = Math.ceil((b - a) / 20); for (let i = 0; i < n; i++) { const w = (b - a) / n, x = a + (i + 0.5) * w; Pr('quayrail', x, QUAY + 0.35, 0, { w }); S(x - w / 2, QUAY + 0.25, x + w / 2, QUAY + 0.45, 1.05); } }; rail(-56, A.x - 1.3); rail(A.x + 1.3, -7.5); rail(-4.5, B.x - 1.3); rail(B.x + 1.3, 56); for (const s of [-1, 1]) { Pr('quayrail', s * 55.8, -18.5, 1, { w: 14.2 }); S(s * 55.8 - 0.1, -25.6, s * 55.8 + 0.1, -11.4, 1.05); }
  for (let x = -49; x <= 50; x += 14) if (Math.abs(x - A.x) > 3 && Math.abs(x - B.x) > 3) { Pr('mooring', x, QUAY + 1.1); S(x - 0.25, QUAY + 0.85, x + 0.25, QUAY + 1.35, 0.6, { low: true }); }
  for (let x = -49; x <= 49; x += 14) Pr('quaywall', x, QUAY, 0, { w: 14 }); for (const s of [-1, 1]) Pr('quaywall', s * 56, -19, s > 0 ? 3 : 1, { w: 14, side: 1 });
  // three boards that say where things are
  for (const [x, t] of [[A.x + 3.4, 'BERTHS 1 TO 14'], [B.x + 3.4, 'BERTHS 15 TO 20'], [-9.4, 'FERRY']]) { Pr('quayboard', x, QUAY + 1.8, 2, { t }); S(x - 0.9, QUAY + 1.7, x + 0.9, QUAY + 1.9, 2.3); }

  /* the jetties */
  for (const J of [A, B]) { const q = WAY, n = q.steps, top = LAND + 0.01, drop = (top - F) / n, l = (q.z0 - q.z1) / n; for (let i = 0; i < n; i++) decks.push({ x0: J.x - q.w / 2, x1: J.x + q.w / 2, z1: q.z0 - i * l + 0.04, z0: q.z0 - (i + 1) * l, y: top - (i + 0.6) * drop }); Pr('gangway', J.x, QUAY, 2); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) S(J.x + s * 1.13 - 0.05, q.z0 - ((i + 1) * n * l) / 5, J.x + s * 1.13 + 0.05, q.z0 - (i * n * l) / 5, 0, { y0: top - (i + 1) * 4 * drop - 0.2, y1: top - i * 4 * drop + 1 });
    for (const s of [-1, 1]) { const x = J.x + s * 0.95; S(x - 0.12, QUAY + 0.5, x + 0.12, QUAY + 0.7, 1, { carOnly: true }); } float(J.x, (J.z0 + J.z1) / 2, J.w, J.z0 - J.z1); for (let i = 0, m = Math.ceil((J.z0 - J.z1) / 22), d = (J.z0 - J.z1) / m; i < m; i++) Pr('pontoon', J.x, J.z0 - (i + 0.5) * d, 0, { w: J.w, a: J.z0 - i * d, b: J.z0 - (i + 1) * d }); }
  float((HEAD.x0 + HEAD.x1) / 2, HEAD.z, HEAD.x1 - HEAD.x0, HEAD.d); Pr('headfloat', (HEAD.x0 + HEAD.x1) / 2, HEAD.z); float(FUEL.x, FUEL.z, FUEL.w, FUEL.d); Pr('fuelfloat', FUEL.x, FUEL.z); low(FUEL.x - 0.8, FUEL.z - 2.9, FUEL.x + 0.8, FUEL.z - 2, 2.5, 0.5); low(FUEL.x + 2.4, FUEL.z - 0.6, FUEL.x + 4.8, FUEL.z + 2, 3.2, 0.5);
  for (const f of FINGERS) { float(f.x, f.z, f.w, f.d); Pr('finger', f.x, f.z, 0, { w: f.w, d: f.d }); }
  for (const b of [...BERTHS, ...GUARD]) Pr('berth', b.stand[0], b.stand[1], 0, { b });
  /* the ferry at the quay, the breakwater with its light, and the ships out at sea */
  Pr('ferry', -6, QUAY - 5.4, 1); low(-23, QUAY - 9.6, 11, QUAY - 1.2, 9, -2); for (const [i, s] of SHIPS.entries()) { Pr('cargoship', s.x, s.z, s.r, { v: i }); low(s.x - 58, s.z - 9, s.x + 58, s.z + 9, 24, -3); }
  for (const [x, r, c] of [[47, 1, '#1f6fa8'], [34.5, 3, '#2f8a5f'], [-46, 1, '#c4342a']]) { Pr('trawler', x, QUAY - 2.1, r, { c }); low(x - 3.8, QUAY - 3.6, x + 3.8, QUAY - 0.5, 2.6, -1); }
  Pr('parked', 46, -11.6, 1, { v: 'van', c: 1 }); S(43, -12.7, 49, -10.5, 2.3); Pr('fishboxes', 39.4, -12, 0); S(38, -13, 40.8, -11, 1.6); Pr('pots', 31, -11.8, 1, { v: 1 }); S(30.2, -12.8, 31.8, -10.8, 1.5); Pr('netpile', 26.4, -18.4, 1); S(25.5, -19.6, 27.3, -17.2, 0.8, { low: true }); for (const x of [10, 24]) Bed(x, -8.6, 5, 2.2); T(10, -8.6, 0.85, 1);
  for (let z = -26; z > -126; z -= 20) { Pr('mole', 72, z - 10, 0, { n: -z }); low(67.6, z - 20, 76.4, z, 2.2, -5); } Pr('beacon', 72, -121, 0, { c: '#c4342a' }); low(70.8, -122.2, 73.2, -119.8, 12, 2); Pr('slipway', 62, -18, 0);
}

/* ---------- the harbour office ---------- */
export const harbourhall = () => ({
  h: 4, front: [[-12, -3.4, 0.3, 3.2], [3.4, 12, 0.3, 3.2]], door: { x: 0, w: 2.6, h: 2.8 }, floor: 'floor_terrazzo', tone: '#dfe6e8', wall: ['wall_plaster_white', '#f3f5f4'], trim: '#1b4f72', wains: ['paint', '#35708f'], ceil: 'tile',
  zones: [['floor_carpet_wool', '#3f6a80', -8, 2.6, 7, 6], ['floor_carpet_wool', '#5a8094', 8.2, 2.4, 6.6, 6]], feature: [[0, -7.1, 9, 0, 'paint', '#173f5c']],
  walls: [...wallX(-3.2, 4.8, 13.2, [5.4, 7]), ...wallZ(4.8, -7.2, -3.2)],
  items: [one('reception', 0, -3.4), one('mapwall', 0, -7.08), one('totem', -3.9, 1.6, 1), one('lounge', -8.2, 2.6, 1), one('table_coffee_rect', -5.8, 2.6), one('vending', -12.3, -4.6, 1), one('watercooler', -12.5, -2.8, 1), one('trophies', -8.8, -6.7), one('leaflets', 3.9, 6, 3), one('doormat', 0, 6), one('showcase', 9.4, 3.2), one('seats', 12.3, 0.4, 3), one('seats', 7.2, -2.6), one('bigclock', 12.95, 2.6, 3), ...palms([-12.4, 6.5], [12.4, 6.5], [-12.3, -6.6], [4.3, -2.6]), one('locker', 10.8, -6.8), one('officedesk', 8.5, -6.2), one('officechair', 8.5, -5.2, 2), one('pinboard', 6.6, -7.08), one('rope', -2.6, -1.4, 1), one('rope', 2.6, -1.4, 1), ...posters(-12.96, 1, [0, 1], [4.4, 2])],
  lamps: lamps([-8, 0, 8], [-4.4, 2.4]), signs: [['BERTHS AND BOATS', 0, 3.3, -7.0, 0, 0.32]],
  spots: { duty: [0, -1.4], reception: [0, -4.4], office: [8.5, -4.2] },
});
