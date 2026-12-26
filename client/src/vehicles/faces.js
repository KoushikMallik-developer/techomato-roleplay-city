// What the cars of one maker have in common at the front.
import { M } from './mesh.js';
import { badge } from './badges.js';
const flat = { gap: 0, fold: 0 };
// Suryon: a dark band across the nose with a thin line of light that dips under the badge
export const horizon = (k, { sh, F, S }, lo = 0.86, hi = 0.955) => { const m = (lo + hi) / 2; sh.panel(k, [F(0, lo), F(0.5, lo + 0.01), F(0.78, lo + 0.03), S(1.86, lo + 0.05), S(1.86, hi), F(0.78, hi), F(0, hi)], M.gloss, { ...flat, off: 0.004 }); sh.panel(k, [F(0.12, m - 0.012), F(0.5, m), F(0.78, m + 0.014), S(1.88, m + 0.026), S(1.88, m + 0.038), F(0.78, m + 0.028), F(0.5, m + 0.014), F(0.12, m + 0.002)], M.day, { ...flat, off: 0.012 }); sh.panel(k, [S(1.84, m - 0.02), S(1.74, m), S(1.74, m + 0.02), S(1.84, m + 0.02)], M.left, { ...flat, off: 0.012 }); badge('suryon', m - 0.002, 0.045)(k, { sh, F }); };
