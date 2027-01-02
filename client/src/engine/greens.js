// Which plants grow in a square, and where: the trees along the streets, lawns, meadows on land nobody has bought yet, forests in the hills.
// Everything here only looks good. What is solid (the trunks) is in shared/roadside.js.
import { PLOT, LAND, hash2, toWorld, districtAt, toSea, padAt, surface, hasHouse } from '../../../shared/world.js';
import { DRIVE, groundOf, houseKind } from '../../../shared/city.js';
import { noise } from '../../../shared/terrain.js';
import { yardOf } from '../../../shared/dressing.js';
import { trodden, parkAt } from '../../../shared/parks.js';
import { built } from '../../../shared/shore.js';

const pick = (l, f) => l[Math.min(l.length - 1, Math.floor(f * l.length))];
const LEAF = [0xffffff, 0xf2f6e0, 0xe4efd0, 0xfaf6dc, 0xdcebd2], FALL = [0xffc890, 0xffb070, 0xffdc80], GRASS = [0xffffff, 0xe8f0c8, 0xd8e8b8, 0xf4f0d0], SHORT = [0xa8bd7e, 0x9db572, 0xb4c482, 0x94ac6c], OLD = ['oak', 'neem', 'maple'];
// every street has its own kind of tree, so that streets look different from each other
export function kindOf(t) {
  if (t.grows) return t.grows === 'gulmohar' ? 'bloom' : t.grows === 'autumn' ? 'maple' : t.grows;
  const r = hash2(Math.round(t.x * 2), Math.round(t.z * 2), 601), sea = toSea(t.x, t.z); if (t.road === undefined) return sea < 150 && t.y < 40 && r < 0.6 ? 'palm' : (r * 7) % 1 < Math.min(0.85, (t.y - 90) / 110) ? 'pine' : r > 0.975 ? 'bloom' : pick(['oak', 'maple', 'neem', 'oak', 'neem', 'maple'], (r * 11) % 1);
  if (sea < 330) return r < 0.88 ? 'palm' : 'bloom'; const s = hash2(t.road, 1, 602), d = districtAt(t.x, t.z); if (d === 'Rajpath' || d === 'Lotus Bank') return s < 0.6 ? 'maple' : 'oak'; const own = pick(['oak', 'maple', 'neem', 'oak', 'maple', 'neem', 'bloom', 'oak', 'maple', 'neem'], s); return r < 0.86 ? own : pick(OLD, r * 7 % 1);
}
const SIZE = { oak: 1, maple: 1, neem: 0.98, pine: 1, palm: 1.15, bloom: 1.12 };
export function tree(o, t, n = kindOf(t)) { const r = hash2(Math.round(t.x * 5), Math.round(t.z * 5), 603), c = t.grows === 'autumn' ? pick(FALL, (r * 7) % 1) : t.grows === 'gulmohar' ? pick([0xff9a48, 0xffa858, 0xf98a3c], r) : n === 'maple' && r < 0.12 ? pick(FALL, r * 8) : n === 'bloom' ? pick([0xffffff, 0xfff0f4, 0xffffff, 0xffffff], r) : pick(LEAF, r); (o[n] ||= []).push(t.x, t.y, t.z, r * 6.28, t.s * SIZE[n] * 0.92, 0.92 + ((r * 13) % 1) * 0.2, c, t.road !== undefined || t.pit || t.strip ? 0.35 : t.park ? 0.2 : 0); if (n !== 'palm' && n !== 'pine') (o.fall ||= []).push(t.x, t.y, t.z, 0, t.s * SIZE[n], 1, n === 'bloom' ? 0xffc8d8 : pick([0x8a7a2e, 0xb9772e, 0x7a8a34, 0xc99a3a], (r * 23) % 1), r); }
// Short grass right before the eye. Lawns are far too large to fill them with tufts, so only the ground around the player has any: patches of 6 metres that
// are filled one by one as somebody comes near
const PATCH = 6, S = {};
export class Turf {
  constructor(herd, lite, built) { Object.assign(this, { herd, built, on: new Map(), reach: lite ? 7 : 17, step: lite ? 0.75 : 0.4, last: null, v: 0 }); }
  // is this a place where short grass grows? Returns how high the ground is there, or null
  at(x, z) {
    if (trodden(x, z) || built(x, z, 0.1)) return null;
    const p = padAt(x, z); if (!p) { surface(x, z, Infinity, S); return S.kind === 'grass' && S.water === null && !S.deck ? S.y : null; } if (p.carpark || p.t === 'shop' || (p.t === 'site' && p.id !== 'garden')) return null;
    const dx = x - p.x, dz = z - p.z, c = Math.cos(p.h), s = Math.sin(p.h), u = dx * c - dz * s, w = dx * s + dz * c; if (p.t === 'site') return groundOf(p.id).plan.pave.some((q) => Math.abs(u - q.x) < q.w / 2 + 0.1 && Math.abs(w - q.z) < q.d / 2 + 0.1) ? null : p.y + LAND; if (p.t === 'plot' && !hasHouse(p)) return this.built(p.idx) ? null : p.y + LAND; const kind = houseKind(p), Y = yardOf(p, kind); if (!Y) return kind === 'brownstone' && w < p.d / 2 - 21.2 ? p.y + LAND : null;
    if ((w > Y.back - 0.2 && w < Y.face + 0.2 && u > Y.x0 - 0.2 && u < Y.x1 + 0.2) || (u > Y.drive[0] - 0.2 && u < Y.drive[2] + 0.2 && w > Y.drive[1] - 6) || (Math.abs(u - Y.door) < 0.85 && w > Y.face - 0.3 && w < p.d / 2)) return null; return p.y + LAND;
  }
  // tufts in patches: thick here, thin or none there, short on lawns, and higher grass with weeds where nobody mows
  fill(i, j) {
    const o = { grass: [] }, n = Math.round(PATCH / this.step); for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
      const q = hash2(i * 97 + a, j * 89 + b, 604), x = (i + (a - 0.4 + q * 1.8) / n) * PATCH, z = (j + (b - 0.4 + ((q * 37) % 1) * 1.8) / n) * PATCH, thick = noise(x / 3.1, z / 3.1, 611) + 0.5 * noise(x / 0.9, z / 0.9, 612); if ((q * 91) % 1 > 0.42 + thick * 0.75) continue; const y = this.at(x, z); if (y === null) continue;
      const open = !padAt(x, z) && !parkAt(x, z), tall = open ? noise(x / 9, z / 9, 613) + 0.4 * noise(x / 2.3, z / 2.3, 614) : -1, r = (q * 17) % 1; if (tall > 0.16 && (q * 53) % 1 < 0.5) { const k = tall > 0.36 && r < 0.4 ? 'wild' : 'meadow'; (o[k] ||= []).push(x, y - 0.02, z, q * 40, 0.24 + r * 0.24 + tall * 0.3, 0.8 + ((q * 29) % 1) * 0.5, pick(GRASS, (q * 5) % 1), 0); } else o.grass.push(x, y - 0.01, z, q * 40, (0.07 + r * 0.075) * (1 + Math.max(0, thick) * 0.6), 0.75 + ((q * 29) % 1) * 0.6, pick(SHORT, (q * 5) % 1), 0); }
    return o;
  }
  update(x, z, dt) {
    if (this.last) this.v += (Math.hypot(x - this.last[0], z - this.last[1]) / Math.max(dt, 0.004) - this.v) * 0.2; this.last = [x, z]; if (this.v > 14) return; const R = this.reach, m = Math.ceil(R / PATCH), I = Math.floor(x / PATCH), J = Math.floor(z / PATCH), far = (i, j) => Math.hypot((i + 0.5) * PATCH - x, (j + 0.5) * PATCH - z);
    for (const [k, [i, j]] of this.on) if (far(i, j) > R + 9) { this.on.delete(k); this.herd.drop(k); } let best = null, d = R + 2; for (let i = I - m; i <= I + m; i++) for (let j = J - m; j <= J + m; j++) { const q = far(i, j); if (q < d && !this.on.has(`turf ${i},${j}`)) { d = q; best = [i, j]; } } if (!best) return false; const k = `turf ${best[0]},${best[1]}`; this.on.set(k, best); this.herd.put(k, this.fill(...best)); return true;
  }
  clear() { for (const k of this.on.keys()) this.herd.drop(k); this.on.clear(); }
}
// real flowers in the raised beds of public places: a few roses in the middle, rows of one kind around them
export function beds(o, props, lite) {
  for (const p of props) { if (p.t !== 'bed') continue; const s = hash2(Math.round(p.x), Math.round(p.z), 621), step = lite ? 0.62 : 0.42, c = Math.cos(p.h), S = Math.sin(p.h), W = p.w / 2 - 0.35, D = p.d / 2 - 0.35, K = ['tulip', 'marigold', 'lavender', 'daisy'], f = Math.floor(s * 4), add = (n, u, w, size, r) => (o[n] ||= []).push(p.x + u * c + w * S, p.y + 0.34, p.z - u * S + w * c, r * 6.28, size, 1, 0xffffff, 1);
    for (let u = -W; u <= W; u += step) for (let w = -D; w <= D; w += step) { const e = Math.min(W - Math.abs(u), D - Math.abs(w)), r = hash2(Math.round((p.x + u) * 9), Math.round((p.z + w) * 9), 622), ring = Math.floor(e / 0.75); if (ring >= 2 && Math.min(W, D) > 1.8) { if (r < 0.2) add(r < 0.12 ? 'rose' : 'bush', u, w, 0.9 + r * 2, r * 5); } else add(K[(f + ring) % 4], u + r * 0.1, w, 0.42 + r * 0.14, r); } }
}
// land nobody has built on yet: high grass and wild flowers, thicker in some places than in others
export function meadow(p, lite) {
  const o = {}, W = PLOT.w / 2 - 0.7, D = PLOT.d / 2 - 0.9, y = p.y + LAND, n = lite ? 90 : 330, FL = ['daisy', 'marigold', 'lavender', 'tulip'], f = hash2(p.idx, 1, 605); for (let i = 0; i < n; i++) {
    const a = hash2(i, p.idx, 606), b = hash2(i, p.idx, 607), g = i % 11, cx = (hash2(g, p.idx, 608) * 2 - 1) * W, cz = (hash2(g, p.idx, 609) * 2 - 1) * D, in2 = i % 3 ? 1 : 0, u = in2 ? Math.max(-W, Math.min(W, cx + (a - 0.5) * 7)) : (a * 2 - 1) * W, w = in2 ? Math.max(-D, Math.min(D, cz + (b - 0.5) * 7)) : (b * 2 - 1) * D, [x, z] = toWorld(p, u, w), r = (a * 7 + b * 3) % 1; if (Math.abs(u - DRIVE.u) < 2 && w > PLOT.d / 2 - 6.8) continue;
    if (i % 9 === 0) (o[pick(FL, (f + g * 0.21) % 1)] ||= []).push(x, y, z, r * 6, 0.34 + r * 0.16, 1.2, 0xffffff, 0); else (o[i % 4 ? 'meadow' : 'wild'] ||= []).push(x, y, z, r * 6.28, (i % 4 ? 0.5 : 0.62) * (0.7 + r * 0.6), 1, pick(GRASS, a), 0); }
  return o;
}
export const merge = (a, b) => { for (const [k, l] of Object.entries(b)) { const q = (a[k] ||= []); for (let i = 0; i < l.length; i++) q.push(l[i]); } return a; };
