// Small helpers to furnish rooms with: rows of things, walls with openings, lamps in a grid.
export const OAK = 'floor_oak';
export const WALL = 0.3; // thickness of an outside wall
// a wall line with openings: gaps are [from, to] along it
export const wallX = (z, x0, x1, ...gaps) => split(x0, x1, gaps).map(([a, b]) => [a, z, b, z]);
export const wallZ = (x, z0, z1, ...gaps) => split(z0, z1, gaps).map(([a, b]) => [x, a, x, b]);
export function split(a, b, gaps) { const out = []; let k = a; for (const [g0, g1] of gaps.sort((p, q) => p[0] - q[0])) { if (g0 > k) out.push([k, g0]); k = g1; } if (k < b) out.push([k, b]); return out; }
export const row = (t, n, x, z, dx, dz, r = 0, o) => Array.from({ length: n }, (_, k) => ({ t, x: x + dx * k, z: z + dz * k, r, ...o }));
export const one = (t, x, z, r = 0, o) => ({ t, x, z, r, ...o });
export const palms = (...q) => q.map(([x, z]) => one('palm', x, z)), posters = (x, r, ...q) => q.map(([z, c]) => (r % 2 ? one('poster', x, z, r, { c }) : one('poster', z, x, r, { c })));
export const lamps = (xs, zs) => xs.flatMap((x) => zs.map((z) => [x, z]));

