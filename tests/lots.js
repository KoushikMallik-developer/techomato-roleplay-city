// Lots for tests, as the new city brings them. Import this before anything that reads shared/parking.js.
import { PLACES } from '../shared/city.js';
const row = (x, z, n, h, from = 1) => Array.from({ length: n }, (_, i) => ({ n: from + i, x: x + i * 2.9, z, h, len: 5.4, wid: 2.7 }));
export const TEST_LOTS = [
  { id: 1, name: 'Lake Road Parking', kind: 'public', x: 0, z: 96, h: 0, bays: [...row(-13, 86, 10, 0), ...row(-13, 106, 10, Math.PI, 11)], size: 20 },
  { id: 2, name: 'Garden Parking', kind: 'public', x: 0, z: -384, h: Math.PI / 2, bays: [0, 1, 2, 3].map((i) => ({ n: i + 1, x: 3, z: -379.5 - i * 3, h: Math.PI / 2, len: 5.4, wid: 2.7 })), size: 4 },
  { id: 'copyard', name: 'Police yard', kind: 'police', x: 0, z: -480, h: 0, bays: row(-4.5, -480, 4, 0), size: 4 },
  { id: 'pound', name: 'Impound lot', kind: 'impound', x: 192, z: 288, h: 0, bays: row(186, 288, 5, 0), size: 5 },
];
if (!process.env.NO_LOTS) PLACES.parkings = TEST_LOTS;
