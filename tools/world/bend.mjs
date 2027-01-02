// node tools/world/bend.mjs : a street that leaves a junction in almost the same direction as another one gets a new beginning, a straight one from the junction to
// where it is clear of the other. Numbers, homes and plots stay. A street that is bent already is left alone.
import fs from 'node:fs'; import data from '../../shared/world.data.js'; import * as W from '../../shared/world.js';
const raw = (s) => { const b = Buffer.from(s, 'base64'), o = []; for (let i = 0; i < b.length; i += 2) o.push(b.readUInt16LE(i)); return o; }, pack = (l) => Buffer.from(Uint16Array.from(l).buffer).toString('base64'), X = (v) => v / 7.4 - 4400;
// the street, the junction, and how far from the junction the old way may go on
const BENDS = [['River Avenue', [485, -1988], 44], ['Swan Way', [485, -1988], 24]];
const edges = raw(data.edges), line = raw(data.line), nodes = raw(data.nodes), E = []; let k = 0; for (let i = 0; i < edges.length; i += 5) { E.push({ e: edges.slice(i, i + 5), p: line.slice(k * 3, (k + edges[i + 4]) * 3) }); k += edges[i + 4]; }
for (const [name, [x, z], far] of BENDS) for (const q of E) {
  if (data.names[q.e[3]] !== name) continue; const P = []; for (let i = 0; i < q.p.length; i += 3) P.push(q.p.slice(i, i + 3)); const d = (p) => Math.hypot(X(p[0]) - x, X(p[1]) - z), back = d(P.at(-1)) < 3; if (!back && d(P[0]) > 3) continue; if (back) P.reverse();
  const at = P.findIndex((p) => d(p) > far); if (at < 2) { console.log(name, 'is bent already or too short'); continue; } const twin = E.some((o) => o !== q && o.p.length > 6 && [0, o.p.length - 3].some((s) => d(o.p.slice(s, s + 3)) < 3 && (() => { const n = s ? o.p.slice(-6, -3) : o.p.slice(3, 6), a = Math.atan2(X(n[1]) - z, X(n[0]) - x), b = Math.atan2(X(P[1][1]) - z, X(P[1][0]) - x); return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < 0.65; })())); if (!twin) continue;
  const a = P[0], b = P[at], m = [1, 2].map((i) => a.map((v, j) => Math.round(v + ((b[j] - v) * i) / 3))), N = [a, ...m, ...P.slice(at)]; if (back) N.reverse(); q.p = N.flat(); q.e[4] = N.length; console.log('bent', name, N.length, 'points');
}
fs.writeFileSync(new URL('../../shared/world.data.js', import.meta.url), `// made by tools/world/make.mjs, do not edit\nexport default ${JSON.stringify({ ...data, edges: pack(E.flatMap((q) => q.e)), line: pack(E.flatMap((q) => q.p)) })};\n`);
