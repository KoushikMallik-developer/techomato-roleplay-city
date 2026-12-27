// What is painted and planted on the roads themselves: green strips down the middle of the boulevards, bicycle lanes, crossings between junctions.
// The same for the server and every browser, because the trees of the green strips are solid. The strips themselves can be driven over.
import { hash2, districtAt } from './world.js';

export const MEDIAN = 1.5; // how wide the green strip is
// roads with a green strip, and what grows there
export const BOULEVARD = { 'Azad Avenue': 'neem', 'Lake Avenue': 'bloom', 'Mall Road': 'gulmohar', 'University Road': 'oak', 'Shanti Marg': 'gulmohar', 'Nehru Road': 'neem', 'Marine Drive': 'palm', 'Gandhi Road': 'bloom' };
const none = { median: [], zebra: [], bike: false, tree: null }, done = new Map();
export function lanesOf(r) {
  let o = done.get(r.id); if (o) return o; if (r.air || !['highway', 'avenue', 'street'].includes(r.kind)) { done.set(r.id, none); return none; }
  o = { median: [], zebra: [], bike: false, tree: null }; done.set(r.id, o); const a = (r.t0 || 0) + 8, b = r.len - (r.t1 || 0) - 8, L = b - a, deck = (s, e) => r.decks.some((d) => e > d[0] - 6 && s < d[1] + 6);
  // where people cross between two junctions
  if (r.kind !== 'highway' && L > (r.kind === 'avenue' ? 90 : 150)) { const n = L > 330 ? 2 : 1; for (let q = 1; q <= n; q++) { const s = Math.round(a + (L * q) / (n + 1) + (hash2(r.id, q, 731) - 0.5) * 16); if (!deck(s - 3, s + 3)) o.zebra.push(s); } }
  o.bike = r.kind === 'street' && r.walk > 2 && !/Hills|Highland|Heights|Foothills/.test(districtAt(r.mid[0], r.mid[1])) && hash2(namedId(r), 1, 732) < 0.24;
  const tree = r.kind === 'highway' ? (r.p.some((p) => p[2] > 44) ? null : 'bloom') : r.kind === 'avenue' && BOULEVARD[r.name]; if (tree && L > 40) {
    o.tree = tree; const from = a + 9, to = b - 9, part = r.kind === 'highway' ? 78 : 34, n = Math.max(1, Math.round((to - from) / part)), w = (to - from) / n; // pieces with gaps, so one can turn into a drive on the other side
    for (let q = 0; q < n; q++) { let s = from + q * w + (q ? 4 : 0), e = from + (q + 1) * w - (q < n - 1 ? 4 : 0); for (const z of o.zebra) if (z > s - 3 && z < e + 3) { if (z - 3 - s > 6) o.median.push([s, z - 3]); s = z + 3; } if (e - s > 6 && !deck(s, e)) o.median.push([s, e]); }
    o.median = o.median.filter(([s, e]) => !deck(s, e)); }
  return o;
}
const names = new Map(); const namedId = (r) => { let k = names.get(r.name); if (k === undefined) names.set(r.name, (k = [...(r.name || String(r.id))].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 99991, 7))); return k; };
