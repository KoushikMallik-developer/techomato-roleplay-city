// node tools/world/harbour.mjs : moves the harbour to the free shore south of Ramanujan Marg and makes its old ground a square. No home, plot or street changes.
// The water in front of it is dug out in shared/terrain.js (BASIN), and the walk along the beach begins behind it now
import fs from 'node:fs'; import data from '../../shared/world.data.js'; import { BASIN as H } from '../../shared/terrain.js'; import { WALKS } from '../../shared/shore.data.js';
if (!data.sites.some((s) => s[0] === 'quaypark')) {
  const i = data.sites.findIndex((s) => s[0] === 'harbour'), old = data.sites[i]; data.sites[i] = ['harbour', H.x, H.z, H.y, H.h, 112, 52]; data.sites.push(['quaypark', ...old.slice(1)]);
  fs.writeFileSync(new URL('../../shared/world.data.js', import.meta.url), `// made by tools/world/make.mjs, do not edit\nexport default ${JSON.stringify(data)};\n`);
  const p = new URL('../../shared/shore.data.js', import.meta.url), P = (l) => JSON.stringify(l), w = WALKS.find((q) => Math.hypot(q.pts[0][0] - 1649, q.pts[0][1] - 3009) < 2), keep = w.pts.filter((q) => q[0] > 1763), was = fs.readFileSync(p, 'utf8'); if (!was.includes(P(w.pts))) throw new Error('walk not found');
  fs.writeFileSync(p, was.replace(P(w.pts), P(keep))); console.log('moved; the beach walk keeps', keep.length, 'of', w.pts.length);
}
