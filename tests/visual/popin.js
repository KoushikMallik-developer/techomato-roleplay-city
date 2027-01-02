// node popin.js [quality] [m/s] [cpu] : how far in front of a car the streets are ready, on a drive across the city. cpu: 2 for a computer half as fast as this one.
// Nothing is drawn. `ready ahead` is the distance along the road to the first square in front that is still only the simple far shape
import { THREE } from './headless.js'; import { Materials } from '../../client/src/engine/materials.js'; import { CityView } from '../../client/src/engine/cityview.js'; import { routeTo, PLACES } from '../../shared/city.js'; import { performance } from 'node:perf_hooks';
import { RANGE } from '../../client/src/engine/range.js';
const ROOT = new URL('../../public', import.meta.url).pathname, Q = process.argv[2] || 'medium', V = +process.argv[3] || 30, CPU = +process.argv[4] || 1, q = RANGE[Q], city = new CityView({ scene: new THREE.Scene(), mats: new Materials({ base: ROOT }), lite: Q === 'low', ...q }), dt = 1 / 60;
const legs = [PLACES.hotel.door, { x: -120, z: 760 }, { x: 420, z: 60 }, { x: 900, z: -500 }], way = legs.slice(1).flatMap((b, i) => routeTo(legs[i], b).map((p) => [p.x, p.z])); let [x, z] = way[0], h = 0; while (!city.update(x, z, 9)); city.jobs.run(1e9);
const ahead = [], cost = new Map(), born = []; const real = city.jobs.add.bind(city.jobs); let n = 0; city.onBlock = (i, j, on) => { if (on) { const a = i * 96 - x, b = j * 96 - z, f = a * Math.sin(h) + b * Math.cos(h); if (f > 0) born.push(Math.max(0, Math.max(Math.abs(a), Math.abs(b)) - 48)); } }; void real;
const run = city.jobs.run.bind(city.jobs); let spent = 0;
for (const [a, b] of way) while (Math.hypot(a - x, b - z) > V * dt) {
  const d = Math.hypot(a - x, b - z); x += ((a - x) / d) * V * dt; z += ((b - z) / d) * V * dt; h = Math.atan2(a - x, b - z); n++;
  city.update(x, z, 0, [x + Math.sin(h) * V * 2.4, z + Math.cos(h) * V * 2.4], h); const t = performance.now(); run((city.budget?.(V) ?? 3) / CPU, 8e5); spent += performance.now() - t;
  if (n % 6 === 0) { let s = 0; for (; s < 600; s += 8) { const i = Math.round((x + Math.sin(h) * s) / 96), j = Math.round((z + Math.cos(h) * s) / 96); if (!city.blocks.has(`${i},${j}`)) break; } ahead.push(s); } }
const P = (l, p) => Math.round([...l].sort((a, b) => a - b)[Math.floor(l.length * p)]);
console.log(`${Q} at ${V} m/s, computer 1/${CPU}: ${born.length} squares, ${(spent / Math.max(1, born.length)).toFixed(0)} ms of work each. ready ahead: worst ${P(ahead, 0)} m, one time in twenty ${P(ahead, 0.05)}, usual ${P(ahead, 0.5)}. a square appears at: nearest ${P(born, 0)} m, one in ten ${P(born, 0.1)}, usual ${P(born, 0.5)}. left to do ${city.jobs.list.length}`); process.exit();
void cost;
