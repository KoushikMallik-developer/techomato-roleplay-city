// node tools/world/addroad.mjs : streets added after the city was lived in. Each starts at a junction that is there already and goes to the end of the lists, so no plot,
// home or street changes its number. A street that is there by name is left alone.
import fs from 'node:fs'; import data from '../../shared/world.data.js'; import * as W from '../../shared/world.js';
const raw = (s) => { const b = Buffer.from(s, 'base64'), o = []; for (let i = 0; i < b.length; i += 2) o.push(b.readUInt16LE(i)); return o; }, pack = (l) => Buffer.from(Uint16Array.from(l).buffer).toString('base64'), X16 = (v) => Math.round((v + 4400) * 7.4), Y16 = (v) => Math.round((v + 20) * 100);
// name, kind, the junction it starts at, and the points it runs through: x, z, height
const NEW = [['Terminal Road', 'road', [-2504.7, 2640.8], [[-2520, 2642.6, 10.25], [-2546, 2643.4, 10.28], [-2571, 2643.4, 10.3]]]];
const nodes = raw(data.nodes), edges = raw(data.edges), line = raw(data.line), names = [...data.names];
for (const [name, kind, [x, z], pts] of NEW) { if (names.includes(name)) { console.log(name, 'is there'); continue; } const n = W.JUNCTIONS.find((q) => Math.hypot(q.x - x, q.z - z) < 1.5); if (!n) throw new Error(`no junction for ${name}`); names.push(name);
  const all = [[n.x, n.z, n.y], ...pts], end = all.at(-1), id = nodes.length / 3; nodes.push(X16(end[0]), X16(end[1]), Y16(end[2])); edges.push(n.id, id, Object.keys(data.kinds).indexOf(kind), names.length - 1, all.length); for (const [a, b, y] of all) line.push(X16(a), X16(b), Y16(y)); console.log(name, 'added as', edges.length / 5 - 1); }
fs.writeFileSync(new URL('../../shared/world.data.js', import.meta.url), `// made by tools/world/make.mjs, do not edit\nexport default ${JSON.stringify({ ...data, names, nodes: pack(nodes), edges: pack(edges), line: pack(line) })};\n`);
