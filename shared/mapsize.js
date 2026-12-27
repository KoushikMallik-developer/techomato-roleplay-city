// How far the map reaches, in metres. The server only accepts pins inside it.
import { P } from './city.js';
export const bounds = (rings) => { const e = (rings + 0.5) * P + 170; return { x0: -e, z0: -e, x1: e, z1: e }; };
