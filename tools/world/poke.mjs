// looks for ground that comes up through a road: node tools/world/poke.mjs
import * as w from '../../shared/world.js';
const o = {}, bad = []; let n = 0;
const look = (x, z, y, what) => { w.surface(x, z, y + 0.5, o); if (o.kind !== "road" && o.kind !== "deck") return; n++; const g = w.netY(x, z); if (g > o.y - 0.03) bad.push([+(g - o.y).toFixed(2), what, Math.round(x), Math.round(z)]); };
for (const r of w.ROADS) { if (r.air) continue; for (let s = 1; s < r.len; s += 3) { const p = w.along(r, s); for (const u of [-0.95, -0.5, 0, 0.5, 0.95]) look(p.x + p.dz * r.half * u, p.z - p.dx * r.half * u, p.y, `${r.kind} ${r.id}`); } }
const a = bad.length, m = n; for (const j of w.JUNCTIONS) { const R = j.bulb || Math.max(...j.arms.map((q) => q.T)); if (!R || j.arms[0].r.air) continue; for (let u = -R; u <= R; u += 1.5) for (let v = -R; v <= R; v += 1.5) if (w.atJunction(j, j.x + u, j.z + v) === 1) look(j.x + u, j.z + v, j.y, `junction ${j.id} arms ${j.arms.length}`); }
console.log('roads', a, 'of', m, 'junctions', bad.length - a, 'of', n - m); const by = {}; for (const b of bad) (by[b[1]] ||= []).push(b); console.log(Object.keys(by).length, 'places'); console.log(Object.values(by).map((l) => l.sort((p, q) => q[0] - p[0])[0].concat(l.length)).sort((p, q) => q[0] - p[0]).slice(0, 25).map((l) => l.join(' ')).join('\n'));
