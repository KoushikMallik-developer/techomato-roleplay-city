// the trees of one square: [x * 4, z * 4, y * 20, kind * 1000 + size * 100, a number that mixes them]
globalThis.document ||= { createElement: () => ({ getContext: () => null }) };
const C = await import('../../shared/city.js'), W = await import('../../shared/world.js'), { wild } = await import('../../shared/roadside.js'), G = await import('../../client/src/engine/greens.js');
const KIND = { oak: 0, maple: 1, neem: 2, pine: 3, palm: 4, bloom: 5 };
export function treesOf(i, j) {
  const rows = [], put = {}, w = {}; for (const t of C.roadside(i, j).trees) G.tree(put, t); for (const t of wild(i, j)) G.tree(w, t); const d = C.blockPlan(i, j).dress || {};
  for (const [src, part] of [[put, 1], [d, 1], [w, 0.55]]) for (const [n, k] of Object.entries(KIND)) { const l = src[n] || []; for (let q = 0; q < l.length; q += 8) { const r = W.hash2(Math.round(l[q] * 4), Math.round(l[q + 2] * 4), 506); if (r > part) continue; const col = l[q + 6], own = n === 'maple' && (col >> 16) - ((col >> 8) & 255) > 40 ? 6 : n === 'bloom' && (col & 255) < 140 ? 7 : k; rows.push([l[q] * 4, l[q + 2] * 4, l[q + 1] * 20, own * 1000 + Math.min(300, l[q + 4] * (part < 1 ? 1.12 : 1) * 100), r]); } }
  return rows;
}
