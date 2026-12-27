// The badge of every maker: one half, the other is its mirror image. In units of its own height. All invented.
import { M } from './mesh.js';
import { arc } from './shell.js';
const T = Math.PI * 2, bent = (r0, r1, a, b, n = 9) => [...arc(0, 0, r1, a, b, n), ...arc(0, 0, r0, a, b, n).reverse()], half = (l) => l.map(([a, b]) => [Math.max(0, a), b]);
export const BADGES = {
  suryon: [half(arc(0, -0.1, 0.72, 0, T / 4, 8).concat([[0, -0.1]])), [[0, -0.42], [1.15, -0.42], [1.02, -0.22], [0, -0.22]]], // the sun over the horizon
  vajrak: [[[0, 0.6], [0.34, 0], [0, -0.6]], [[0.5, 0.18], [0.98, 0.85], [0.78, 0], [0.98, -0.85], [0.5, -0.18]]], // a thunderbolt held at the middle
  orvanta: [half(bent(0.62, 0.95, -T * 0.13, T / 4))], // an open ring
  selvano: [[[0, -0.95], [0.75, 0], [0.62, 0.85], [0, 0.3]]], // a leaf
  harukai: [half(bent(0.6, 0.95, -T / 4, T * 0.04)), half(arc(0, 0.25, 0.27, -T / 4, T / 4, 8))], // a moon and the evening star
  kaizuro: [[[0, 0.5], [1, 0.5], [1.1, 0.8], [0, 0.8]], [[0.34, -0.8], [0.6, -0.8], [0.6, 0.38], [0.34, 0.38]]], // a gate
  bergwald: [[[0, 0.9], [1, -0.7], [0.5, -0.7], [0, 0.1]]], // a peak
  hohenfeld: [[[0, 0.95], [0.8, 0.75], [0.76, -0.15], [0, -1], [0, -0.72], [0.52, 0], [0.56, 0.55], [0, 0.7]]], // a shield
  highmoor: [[[0, 0.55], [0.8, 0.55], [1.25, 0], [0.8, -0.55], [0, -0.55], [0, -0.3], [0.66, -0.3], [0.9, 0], [0.66, 0.3], [0, 0.3]]], // a long stone
  kestria: [[[0, 0.15], [1.3, 0.8], [0.75, 0], [0, -0.8]]], // wings
  tejvon: [[[0, 0.95], [0.32, 0.3], [0, 0.42]], [[0.36, 0.2], [0.95, 0.5], [0.42, -0.95], [0.2, -0.95], [0.5, 0.02], [0.3, -0.05]]], // a flame between two hands
  rajvana: [[[0, 0.35], [0.5, 0.9], [0.62, 0.05], [1.1, 0.5], [0.85, -0.5], [0, -0.5]], [[0, -0.95], [0.85, -0.95], [0.85, -0.68], [0, -0.68]]], // a crown
  pavanta: [half(bent(0.42, 0.66, -T / 4, T / 4)), [[0.8, 0.16], [1.6, 0.42], [1.5, 0.2], [0.8, -0.06]]], // a wheel with wings
  zephrane: [[[0, 0.35], [1.5, 0.6], [1, 0.12], [0, -0.3]]], // wind
};
// at: turns [x, y] on the front or the back into a place on the skin
export const badge = (brand, y, r = 0.04, off = 0.026) => (k, { sh, F, R }, back = false) => { if (k.q === 2) return; const at = back ? R : F; for (const l of BADGES[brand]) sh.panel(k, l.map(([a, b]) => at(a * r, y + b * r)), M.chrome, { gap: 0, fold: k.q ? 0 : 0.006, off, side: M.steel }); };
