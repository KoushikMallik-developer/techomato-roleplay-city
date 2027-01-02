// The city airport by the coast: its ground plan and the room of the helicopter club. Metres from the middle of its ground, the street on +z, the sea on -x.
// Everything on the airfield is scenery: no plane here can be entered, and nothing takes off. The pads on the north side are real parking places for helicopters.
// Looks are drawn by client/src/engine/airport.js. The airlines are invented.
import { one, palms, posters, lamps, wallX, wallZ } from './roomkit.js';

export const RUNWAY = { x: -250, w: 45, z0: -585, z1: 585 }, TAXI = { x: -180, w: 20, z0: -560, z1: 420 };
// the pads: number, x, z. A helicopter needs room for its rotor, so they stand 36 metres apart
export const PADS = [430, 466, 502].flatMap((z, r) => [192, 226, 260, 294].map((x, c) => ({ n: r * 4 + c + 1, x, z })));
// the public car park in front of the terminal: two rows on each side of an aisle, [first x, last x] of every block
const ROWS = [[-108, -29], [46, 108]], BAY = { w: 2.86, l: 5.6 };
export const AIRBAYS = ROWS.flatMap(([a, b]) => { const n = Math.floor((b - a) / BAY.w); return [[571.2, 0], [554.8, Math.PI]].flatMap(([z, h]) => Array.from({ length: n }, (_, i) => ({ x: a + (i + 0.5) * BAY.w, z, h, len: BAY.l, wid: BAY.w }))); }).map((b, i) => ({ n: i + 1, ...b }));
export const AIRLINES = [['SUVARNA AIR', '#c2571a', '#f0b429'], ['NEELGAGAN', '#1d5fa8', '#59b2e6'], ['MAYUR AIRWAYS', '#0f7a6b', '#7a4fa0'], ['KESARI CARGO', '#b03a2a', '#3a4650']];

export function airportPlan({ B, T, Pv, Pr, Lawn, Bed, S }) {
  const APRON = 'apron', run = (t, x0, z0, x1, z1, h, th, o) => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(l / 24), v = x0 === x1; for (let i = 0; i < n; i++) { const w = l / n, u = (i + 0.5) / n, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u; Pr(t, x, z, v ? 1 : 0, { w, ...o }); S(x - (v ? th : w / 2 + 0.2), z - (v ? w / 2 + 0.2 : th), x + (v ? th : w / 2 + 0.2), z + (v ? w / 2 + 0.2 : th), h); } };

  /* the runway, its lines and lights: in pieces, so that each belongs to the ground it lies on */
  const R = RUNWAY; Pv(R.x, 0, R.w + 14, R.z1 - R.z0 + 8, 'asphalt'); Pv(R.x, 0, R.w, R.z1 - R.z0, 'road'); for (let z = R.z0 + 32.5, i = 0; z < R.z1; z += 65, i++) Pr('rwline', R.x, z, 0, { i, dash: Math.abs(z) < 480 });
  for (const s of [-1, 1]) { const e = s > 0 ? R.z1 : R.z0; Pr('rwend', R.x, e - s * 26, s > 0 ? 2 : 0, { num: s > 0 ? '27' : '09' }); for (const [d, n] of [[150, 3], [260, 2], [340, 1]]) Pr('rwtouch', R.x, e - s * d, 0, { n, big: d === 260 }); Pr('rwskid', R.x, e - s * 210, 0, { v: s }); Pr('papi', R.x + 34, e - s * 200, s > 0 ? 2 : 0); Pr('windsock', R.x + 46, e - s * 170); S(R.x + 45.8, e - s * 170 - 0.2, R.x + 46.2, e - s * 170 + 0.2, 6); Pr('approach', R.x, e + s * 9, s > 0 ? 0 : 2); }
  /* taxiways */
  const X = TAXI; Pv(X.x, (X.z0 + X.z1) / 2, X.w, X.z1 - X.z0, 'asphalt'); for (const z of [-550, -190, 130, 410]) { Pv((R.x + R.w / 2 + X.x - X.w / 2) / 2, z, X.x - X.w / 2 - R.x - R.w / 2 + 0.2, 20, 'asphalt'); Pr('taxiline', (R.x + X.x) / 2 + 8, z, 1, { l: 52 }); Pr('holdline', R.x + 38, z, 1); Pr('taxisign', R.x + 40, z + 13, 1, { a: ['A', 'B', 'C', 'D'][[-550, -190, 130, 410].indexOf(z)] }); } for (let z = X.z0 + 35; z < X.z1; z += 70) Pr('taxiline', X.x, z, 0, { l: 70 });
  Pv(-160.4, 400, 20, 40, 'asphalt'); Pr('taxiline', -160, 400, 1, { l: 40 });

  /* the apron with the gates */
  Pv(0, 424, 302, 116, APRON); const joints = (x, z, w, d) => { const a = Math.round(w / 75), b = Math.max(1, Math.round(d / 60)); for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) Pr('joints', x - w / 2 + ((i + 0.5) * w) / a, z - d / 2 + ((j + 0.5) * d) / b, 0, { w: w / a, d: d / b, v: i * 3 + j }); }; joints(0, 424, 300, 114); for (const x of [-96, -48, 0, 48, 96]) Pr('stand', x, 455, 0, { n: 1 + (x + 96) / 48 }); for (let x = -120; x <= 120; x += 60) Pr('taxiline', x, 396, 1, { l: 60 });
  const plane = (x, z, r, v, o = {}) => { Pr('plane', x, z, r, { v, ...o }); const k = o.s || 1, box = (a, b, c, d, h, y0) => { const q = [[a, b], [c, d]].map(([u, w]) => (r === 0 ? [u, w] : r === 2 ? [-u, -w] : r === 1 ? [w, -u] : [-w, u])); S(x + Math.min(q[0][0], q[1][0]) * k, z + Math.min(q[0][1], q[1][1]) * k, x + Math.max(q[0][0], q[1][0]) * k, z + Math.max(q[0][1], q[1][1]) * k, h * k, { y0 }); }; box(-2, -18, 2, 17.6, 5.8, 1.6); for (const s of [-1, 1]) box(s * 5.6 - 1.2, -1, s * 5.6 + 1.2, 4, 3, 0.4); box(-0.4, 12.6, 0.4, 13.4, 2, 0); box(-3.4, -2.6, 3.4, -1, 2, 0); };
  plane(-96, 455, 0, 0); plane(-48, 455, 0, 1); plane(0, 455, 0, 2); plane(96, 455, 0, 0, { tail: 1 }); plane(-118, 392, 1, 1); plane(118, 390, 3, 2);
  for (const x of [-96, -48, 0, 48, 96]) { Pr('jetway', x, 474, 0, { free: x === 48 }); S(x + 9.4, 476, x + 14.6, 484, 8); if (x === 48) continue; Pr('stairs', x - 5.4, 442.6, 3); S(x - 8.8, 441.4, x - 2.6, 443.8, 3.4); Pr('tug', x + 1, 477.4, 0); S(x - 0.2, 475.4, x + 2.2, 479.4, 1.6); Pr('dolly', x + 9, 447, 1, { n: 3 }); S(x + 5, 445.8, x + 16.6, 448.2, 2); }
  Pr('bowserair', -74, 448, 0); S(-75.6, 443, -72.4, 453, 3.2); Pr('bowserair', 24, 436, 1); S(19, 434.4, 29, 437.6, 3.2); Pr('dolly', 48, 446, 1, { n: 4 }); S(42, 444.8, 57, 447.2, 2); Pr('stairs', 60, 452, 0); S(58.8, 449, 61.2, 455, 3.4); for (const [x, z] of [[-140, 470], [140, 470], [-140, 376], [140, 376], [0, 372]]) { Pr('applight', x, z, 0); S(x - 0.6, z - 0.6, x + 0.6, z + 0.6, 20); }

  /* the terminal: a high hall with a waved roof and a wing on each side */
  B('airhall', 0, 503, 88, 46, 1, { mat: 'wall_plaster_white', fh: 15, accent: '#1d5fa8' }); for (const s of [-1, 1]) B('airwing', s * 85, 505, 82, 36, 2, { mat: 'wall_plaster_white', fh: 5, accent: '#1d5fa8', side: s });
  Pv(0, 530.6, 252, 9.4, 'pave_slab'); for (let x = -112; x <= 112; x += 16) if (Math.abs(x) > 10) Pr('bollard', x, 534.6); for (const x of [-100, -76, 76, 100]) { Pr('trolleys', x, 528.4, 0); S(x - 2, 527.8, x + 2, 529, 1.1, { low: true }); } for (const x of [-60, -34, 34, 60]) Pr('bench', x, 530.4, 0); for (const x of [-46, 46]) Pr('bin', x, 531);
  B('airtower', 150, 512, 11, 11, 9, { mat: 'wall_plaster_white', fh: 5, accent: '#1d5fa8' });

  /* the forecourt: the road that comes in, a loop past the doors, and the car park inside it */
  Pv(96.6, 599, 12, 20, 'road'); Pv(0, 584, 252, 11, 'road'); Pv(0, 541, 252, 11.4, 'road'); for (const s of [-1, 1]) Pv(s * 120, 562.5, 12, 32, 'road'); Pr('dropline', 0, 541, 0, { w: 240 }); for (const x of [-60, 20, 90]) Pr('arrow', x, 584, 3); for (const x of [-80, 0, 80]) Pr('arrow', x, 543, 1); Pr('arrow', 120, 556, 2); Pr('arrow', -120, 566, 0); Pr('zebra', 0, 541, 0, { w: 9, d: 11 });
  Pv(-68, 563, 92, 22.4, 'asphalt'); Pv(77, 563, 74, 22.4, 'asphalt'); Pr('airbays', -68, 563, 0, { from: -108, to: -29 }); Pr('airbays', 77, 563, 0, { from: 46, to: 108 }); for (const [x, z] of [[-24.5, 563], [42, 563]]) { Pr('parktotem', x, z, 1); S(x - 0.3, z - 0.8, x + 0.3, z + 0.8, 4); }
  // the cars of the people who work here stand beside the helicopter club; the bays in front of the terminal are for the citizens' own
  [[230.2, 'sedan', 1], [236, 'suv', 3], [241.8, 'hatch', 0], [253.4, 'sedan', 5], [262.1, 'suv', 2], [270.8, 'hatch', 4]].forEach(([x, v, c]) => Pr('parked', x, 600, 2, { v, c }));
  Lawn(9, 563, 60, 23, 'ns'); Bed(9, 563, 14, 9); Pr('airglobe', 9, 563, 0); S(5.6, 559.6, 12.4, 566.4, 7); for (const x of [-15, -9, 27, 33]) Pr('flag', x, 563); for (const x of [-16, 34]) for (const z of [555, 571]) T(x, z, 0.95, 1); for (let x = -112; x < 80; x += 16) T(x, 598, 1.05, (x >> 4) & 1); Pr('airsign', 40, 603, 0); S(31, 602.4, 49, 603.6, 2.6); Bed(40, 605.4, 18, 2.4); for (let x = -100; x <= 100; x += 40) { Pr('lampair', x, 577.4, 0); S(x - 0.15, 577.25, x + 0.15, 577.55, 8); } for (const x of [-88, -56, 56, 88]) Pr('globe', x, 533.6);

  /* the helicopter side */
  Pv(216, 584, 180, 11, 'road'); Pv(252, 597, 60, 14, 'asphalt'); Pr('bays', 252, 600, 2, { n: 16, w: 2.9, l: 5.6 }); Pr('arrow', 170, 584, 3); B('heliclub', 200, 559, 26, 15, 1, { room: 'heliclub', sign: 'HELICOPTER CLUB', mat: 'wall_plaster_white', fh: 4.4, accent: '#0f7a6b' }); Pv(200, 572, 30, 11, 'pave_slab'); Bed(189, 571, 5, 3); Bed(211, 571, 5, 3); Pr('flag', 217, 572); T(221, 575, 0.8, 1); T(180, 574, 0.9, 0);
  Pv(243, 466, 146, 116, APRON); joints(243, 466, 144, 114); Pv(232, 535, 100, 24, APRON); for (const p of PADS) Pr('airpad', p.x, p.z, 0, { n: p.n }); Pr('helihangar', 285, 553, 2, { w: 34, d: 26 }); S(268, 565.4, 302, 566, 11); S(268, 540, 268.6, 566, 11); S(301.4, 540, 302, 566, 11); Pr('windsock', 172, 516); S(171.8, 515.8, 172.2, 516.2, 6); Pr('airpump', 172, 534, 1); S(171.4, 532.8, 172.6, 535.2, 1.9); for (const [x, z] of [[166, 412], [308, 412], [308, 520]]) { Pr('applight', x, z, 0); S(x - 0.6, z - 0.6, x + 0.6, z + 0.6, 20); }
  // a fence round the pads, with a gate beside the club
  run('airfence', 163, 404, 163, 548, 2.6, 0.08); run('airfence', 163, 404, 308, 404, 2.6, 0.08); run('airfence', 163, 548, 187, 548, 2.6, 0.08); run('airfence', 213, 548, 226, 548, 2.6, 0.08); run('airfence', 236, 548, 268, 548, 2.6, 0.08); Pv(231, 562, 9, 34, 'pave_slab'); Pr('airgate', 231, 548, 0, { w: 10 });

  /* north of the taxiway: hangars, freight, fuel, the airport's own fire engines */
  Pv(-10, 262, 300, 132, APRON); joints(-10, 262, 298, 130); Pv(-160.4, 262, 20, 26, 'asphalt'); for (const [x, v] of [[-96, 0], [-26, 1]]) { Pr('bighangar', x, 232, 0, { w: 62, d: 54, v }); S(x - 31, 205, x - 30, 259, 21); S(x + 30, 205, x + 31, 259, 21); S(x - 31, 205, x + 31, 206, 21); } plane(-96, 236, 0, 1); plane(66, 300, 1, 3); plane(-26, 296, 0, 0, { tail: 1 });
  B('airfreight', 74, 230, 86, 40, 1, { mat: 'wall_concrete', fh: 11, accent: '#b03a2a' }); Pr('dolly', 60, 258, 1, { n: 5 }); S(50, 256.8, 70, 259.2, 2); for (const [x, z, c] of [[128, 262, '#a3271f'], [128, 254, '#2f6f8f'], [131, 246, '#b8730a'], [128, 238, '#3a4650']]) { Pr('container', x, z, 1, { c }); }
  B('airfire', 238, 300, 44, 22, 1, { mat: 'wall_brick_red', fh: 6.4, accent: '#b8291d' }); Pv(238, 318, 46, 15, APRON); Pv(238, 336, 12, 24, 'asphalt'); Pv(150, 342, 188, 10, 'asphalt'); for (const x of [229, 247]) { Pr('parked', x, 320, 0, { v: 'firetruck', c: 0 }); }
  for (let i = 0; i < 4; i++) { Pr('jettank', 200 + i * 22, 232, 0); S(191.6 + i * 22, 223.6, 208.4 + i * 22, 240.4, 11); } Pr('bund', 233, 232, 0, { w: 100, d: 28 }); Pr('radarair', 270, 150, 0); S(265, 145, 275, 155, 22);
  // sun panels on the grass
  for (let z = -300; z <= 60; z += 24) for (const x of [-70, -20, 30]) Pr('sunrow', x, z, 0, { w: 44 }); for (let z = -300; z <= 60; z += 24) for (const x of [-70, -20, 30]) S(x - 22, z - 1.7, x + 22, z + 1.7, 2.6);
  for (const [x, z] of [[120, -240], [150, -100], [190, 20], [250, -200], [210, -330], [100, -420], [270, 40], [-100, -420], [0, -480], [180, -500]]) for (let q = 0; q < 5; q++) T(x + ((q * 37) % 29) - 14, z + ((q * 53) % 31) - 15, 0.9 + (q % 3) * 0.12, q & 1);

  /* the fence round the airfield: from the corner of the terminal all the way back to its other corner */
  const W = 306, K = 606; run('airfence', -128, 505, -128, K, 2.6, 0.08); run('airfence', -128, K, -W, K, 2.6, 0.08); run('airfence', -W, K, -W, -K, 2.6, 0.08); run('airfence', -W, -K, W, -K, 2.6, 0.08); run('airfence', W, -K, W, 404, 2.6, 0.08); run('airfence', 126, 505, 144.4, 505, 2.6, 0.08); run('airfence', 155.6, 505, 163, 505, 2.6, 0.08);
  for (const [x, z, w, d] of [[0, 541, 240, 16], [0, 584, 240, 14], [-68, 563, 90, 22], [77, 563, 70, 22], [0, 455, 280, 60], [-96, 232, 50, 44], [243, 466, 130, 110], [200, 572, 30, 14]]) for (let i = 0, n = Math.ceil(w / 60); i < n; i++) Pr('shine', x - w / 2 + ((i + 0.5) * w) / n, z, 0, { w: (w / n) * 1.25, d });
}

/* ---------- the helicopter club ---------- */
export const heliclub = () => ({
  h: 4, front: [[-11.6, -3.4, 0.3, 3.2], [3.4, 11.6, 0.3, 3.2]], door: { x: 0, w: 2.6, h: 2.8 }, floor: 'floor_terrazzo', tone: '#e6ebe8', wall: ['wall_plaster_white', '#f4f6f4'], trim: '#0f7a6b', wains: ['paint', '#2f8f7f'], ceil: 'tile',
  zones: [['floor_carpet_wool', '#4f7f78', -7.6, 2.6, 7, 6], ['floor_carpet_wool', '#6a8f88', 8, 2.4, 6.6, 6]], feature: [[0, -7.1, 9, 0, 'paint', '#0f5f54']],
  walls: [...wallX(-3.2, 4.6, 12.7, [5.2, 6.8]), ...wallZ(4.6, -7.2, -3.2)],
  items: [one('reception', 0, -3.4), one('mapwall', 0, -7.08), one('totem', 3.8, 1.6, 3), one('lounge', -7.8, 2.6, 1), one('table_coffee_rect', -5.4, 2.6), one('vending', -11.9, -4.6, 1), one('watercooler', -12.1, -2.8, 1), one('trophies', -8.6, -6.7), one('leaflets', 3.9, 6, 3), one('doormat', 0, 6), one('showcase', 9.2, 3.2), one('seats', 11.9, 0.4, 3), one('seats', 7, -2.6), one('bigclock', 12.55, 2.6, 3), ...palms([-12, 6.5], [12, 6.5], [-11.9, -6.6], [4.2, -2.6]), one('locker', 10.4, -6.8), one('officedesk', 8.2, -6.2), one('officechair', 8.2, -5.2, 2), one('pinboard', 6.4, -7.08), one('rope', -2.6, -1.4, 1), one('rope', 2.6, -1.4, 1), ...posters(-12.56, 1, [0, 1], [4.4, 2])],
  lamps: lamps([-7.6, 0, 7.6], [-4.4, 2.4]), signs: [['HELICOPTERS AND PADS', 0, 3.3, -7.0, 0, 0.32]],
  spots: { duty: [0, -1.4], reception: [0, -4.4], office: [8.2, -4.2] },
});
