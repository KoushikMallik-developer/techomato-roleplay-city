// The walls people bump into have to stand where the buildings are drawn.
import test from 'node:test'; import assert from 'node:assert/strict';
import { SHOPS, HOUSES, toLocal, LAND, districtAt, ROADS } from '../shared/world.js'; import { lotShape, LOT_KINDS, kindOf, houseOf } from '../shared/lots.js';
import { Kit } from '../client/src/engine/kit.js'; import { draw } from '../client/src/engine/usa.js';
globalThis.document ||= { createElement: () => { const g = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'measureText' ? (t) => ({ width: t.length * 30 }) : () => {}), set: (o, k, v) => ((o[k] = v), true) }); return { width: 0, height: 0, getContext: () => g }; } }; // signs are painted on a canvas, which is not there in Node
// how much of a wall line at 1.1 metres is solid in the drawing: triangles that cross that height
function cut(k, p, y, skip = ['pane', 'glass', 'grass']) { const o = []; for (const [m, q] of k.parts) { if (skip.includes(m)) continue; for (let t = 0; t < q.ni; t += 3) { const v = [0, 1, 2].map((n) => { const i = q.idx[t + n] * 3; return [q.pos[i], q.pos[i + 1] - p.y - LAND, q.pos[i + 2]]; }), hit = []; for (let e = 0; e < 3; e++) { const a = v[e], b = v[(e + 1) % 3]; if ((a[1] - y) * (b[1] - y) < 0) { const f = (y - a[1]) / (b[1] - a[1]); hit.push(toLocal(p, a[0] + (b[0] - a[0]) * f, a[2] + (b[2] - a[2]) * f)); } } if (hit.length === 2) o.push([hit, m]); } } return o; }
for (const kind of LOT_KINDS) test(`${kind}: walls stand where they are drawn`, () => {
  const all = [...SHOPS, ...HOUSES], own = all.filter((p) => (p.t === 'shop' ? kindOf(p, districtAt(p.x, p.z), ROADS[p.road].kind === 'avenue') : houseOf(p, districtAt(p.x, p.z))) === kind); assert.ok(own.length > 5, `${own.length} of them`);
  for (const p of [own[0], own[own.length >> 1], own[own.length - 1]]) {
    const k = Object.assign(new Kit(), { lite: true }); draw(k, p, kind); const S = lotShape(p, kind), lines = cut(k, p, 1.1); let out = 0, len = 0; const far = [];
    for (const [[a, b], m] of lines) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 0.3)); for (let i = 0; i < n; i++) { const f = (i + 0.5) / n, x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f; len += L / n; if (!S.some((s) => (s[5] || 0) < 1.1 && s[4] > 0.35 && x > s[0] - 0.45 && x < s[2] + 0.45 && z > s[1] - 0.45 && z < s[3] + 0.45)) { out += L / n; far.push(`${m} ${x.toFixed(1)},${z.toFixed(1)}`); } } }
    assert.ok(out < Math.max(1.5, len * 0.02), `lot ${p.id ?? p.no}: ${out.toFixed(1)} m of ${len.toFixed(0)} m drawn walls have nothing solid: ${[...new Set(far)].slice(0, 12).join(' | ')}`);
    // and the other way round: a big solid box has a drawn wall at its edge
    for (const s of S) if (s[4] > 2.5 && (s[5] || 0) < 1 && s[2] - s[0] > 3) for (const [x, z] of [[s[0], (s[1] + s[3]) / 2], [s[2], (s[1] + s[3]) / 2], [(s[0] + s[2]) / 2 + 1, s[1]]]) assert.ok(lines.some(([[a, b]]) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z) < 0.8; }), `lot ${p.id ?? p.no}: solid edge at ${x.toFixed(1)},${z.toFixed(1)} is not drawn`);
  }
});
