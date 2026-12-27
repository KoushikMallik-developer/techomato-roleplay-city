// Lots for tests, as the new city brings them. Import this before anything that reads shared/parking.js.
import { PLACES, SITES } from '../shared/city.js';
export const A0 = { x: SITES.airport.x, z: SITES.airport.z }, X = A0.x, Z = A0.z; // the airfield is wide, flat and empty
const row = (x, z, n, h, from = 1) => Array.from({ length: n }, (_, i) => ({ n: from + i, x: x + i * 2.9, z, h, len: 5.4, wid: 2.7 }));
export const TEST_LOTS = [
  { id: 1, name: 'Lake Road Parking', kind: 'public', x: X, z: Z + 96, h: 0, bays: [...row(X - 13, Z + 86, 10, 0), ...row(X - 13, Z + 106, 10, Math.PI, 11)], size: 20 },
  { id: 2, name: 'Garden Parking', kind: 'public', x: X, z: Z - 184, h: Math.PI / 2, bays: [0, 1, 2, 3].map((i) => ({ n: i + 1, x: X + 3, z: Z - 179.5 - i * 3, h: Math.PI / 2, len: 5.4, wid: 2.7 })), size: 4 },
  { id: 'copyard', name: 'Police yard', kind: 'police', x: X, z: Z - 280, h: 0, bays: row(X - 4.5, Z - 280, 4, 0), size: 4 },
  { id: 'pound', name: 'Impound lot', kind: 'impound', x: X + 192, z: Z + 238, h: 0, bays: row(X + 186, Z + 238, 5, 0), size: 5 },
];
if (!process.env.NO_LOTS) PLACES.parkings = TEST_LOTS;
