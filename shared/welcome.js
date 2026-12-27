// The square in front of the hotel: the first thing every new citizen sees. Everything is in the metres of the hotel's own ground, z towards the street.
// The place where new citizens arrive (WELCOME.arrive) and the drive under the canopy stay free.
import { SITES, LAND, AREA, toWorld } from './world.js';
export const WELCOME = { site: SITES.hotel, posts: [[-10.6, 3.4], [2.6, 3.4], [2.6, 21.6], [-10.6, 21.6]], sign: { x: -15.2, z: 22.6, w: 5.6, d: 0.5, h: 1.25 }, arrive: [-4, 27, 6.5] };
const pick = (l, i) => l[i % l.length], FL = ['tulip', 'marigold', 'lavender', 'daisy'], cells = new Map();
function lay() {
  const S = SITES.hotel, y = S.y + LAND, cell = (x, z) => { const k = `${Math.round(x / AREA)},${Math.round(z / AREA)}`; if (!cells.has(k)) cells.set(k, { put: {}, solid: [] }); return cells.get(k); };
  const put = (n, u, w, a = 0, size = 1, tall = 1, c = 0xffffff, up = 0) => { const [x, z] = toWorld(S, u, w); (cell(x, z).put[n] ||= []).push(x, y + up, z, S.h + a, size, tall, c, FL.includes(n) || n === 'bush' || n === 'rose' ? 1 : 0); }, block = (u, w, W, L, top, a = 0, low = true) => { const [x, z] = toWorld(S, u, w); cell(x, z).solid.push({ x, z, h: S.h + a, W, L, y0: y - 0.4, y1: y + top, low }); };
  const row = (n, u0, w0, u1, w1, step, size, colours, up = 0) => { const L = Math.hypot(u1 - u0, w1 - w0), m = Math.round(L / step); for (let i = 0; i <= m; i++) put(n, u0 + ((u1 - u0) * i) / m + ((i * 0.37) % 1) * 0.12, w0 + ((w1 - w0) * i) / m, i * 1.7, size * (0.9 + ((i * 0.61) % 1) * 0.25), 1, pick(colours, i), up); };
  const pot = (u, w, s, f) => { put('planter', u, w, f, s, 1, 0xd8d2c6); put('bush', u, w, f * 2, 0.9 * s, 1, 0xffffff, 0.46 * s); for (let q = 0; q < 7; q++) put(pick(FL, f), u + Math.cos(q * 0.9) * 0.4 * s, w + Math.sin(q * 0.9) * 0.4 * s, q, 0.46 * s, 1, 0xffffff, 0.5 * s); block(u, w, 1.1 * s, 1.1 * s, 0.7); };
  // pots around the fountain, with gaps to walk and drive through
  for (const [i, a] of [0.5, 1, 2.14, 2.64, 3.64, 4.14, 5.28, 5.78].entries()) pot(-4 + Math.cos(a) * 5, 16 + Math.sin(a) * 5 * 0.94, 0.82, i);
  // three bands of flowers along the lawn, and in front of the sign
  for (const [n, u, c] of [['tulip', -11.7, [0xffffff, 0xffd0d8, 0xffe08a]], ['lavender', -12.2, [0xffffff]], ['marigold', -12.7, [0xffffff, 0xffe9a0]]]) row(n, u, 0.6, u, 27.6, 0.36, 0.5, c);
  row('daisy', -18, 23.4, -12.9, 23.4, 0.3, 0.46, [0xffffff, 0xffd6ea]); row('tulip', -18, 23.8, -12.9, 23.8, 0.3, 0.44, [0xffe08a, 0xff9a8a]); for (const s of [-1, 1]) put('rose', -15.2 + s * 3.4, 22.7, s, 1.5); { const s = WELCOME.sign; block(s.x, s.z, s.w, s.d, s.h); }
  // places to sit
  for (const [u, w, a] of [[-10.7, 9, Math.PI / 2], [-10.7, 13.6, Math.PI / 2], [-10.7, 18.2, Math.PI / 2]]) { put('bench', u, w, a); block(u, w, 0.75, 1.75, 0.9); }
  // the terrace of the hotel, between the drive and the parking
  for (const [i, [u, w]] of [[8.7, 3.4], [8.7, 6.4], [8.7, 9.4]].entries()) { put('cafeset', u, w, 0.4 + i, 1, 1, [0xb8281f, 0xf0b428, 0x1f6f4a][i]); put('parasol', u + 0.2, w - 0.2, i, 0.95, 1.05, [0xb8281f, 0xf4f1e8, 0xb8281f][i]); block(u, w, 1.5, 1.5, 0.95); }
  // small trees in tubs along the parking
  for (const [i, w] of [13.4, 18.4, 23.4].entries()) { put('planter', 9.6, w, i, 1.25, 1.1, 0xb9b2a4); put(i % 2 ? 'maple' : 'bloom', 9.6, w, i * 2, 0.52, 1, 0xffffff, 0.45); block(9.6, w, 1.4, 1.4, 4, 0, false); }
  for (const [u, w] of WELCOME.posts) { block(u, w, 0.3, 0.3, 6, 0, false); }
}
const EMPTY = { put: {}, solid: [] };
export function welcomeIn(i, j) { if (!cells.size) lay(); return cells.get(`${i},${j}`) || EMPTY; }
