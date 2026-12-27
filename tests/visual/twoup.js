// Every kind of two wheels with a rider and a passenger, from close by: node twoup.js [types]. Pictures two_*.png
import { server, actor } from './world.js'; import { laneAt, someStreet, SITES, toWorld } from '../../shared/city.js'; import { SEATS } from '../../shared/catalog.js';
const L = laneAt(someStreet(SITES.cityhall)), at = (x, z) => toWorld(L, x, z).join(', '), TYPES = (process.argv[2] || 'cycle,scooter,bike,cruiser,sport').split(',');
const S = await server(), [A, B] = await Promise.all([actor(S.base, 'asha', 'Asha Rao', 'citizen_f2'), actor(S.base, 'dev', 'Dev Malik', 'citizen_m1')]); const ids = await S.do("const l = [...G.players.values()]; return ['Asha', 'Dev'].map((n) => l.find((p) => p.name.startsWith(n)).id)");
await A.do('g.hourFix = 14; await run(0.5)');
for (const [i, T] of TYPES.entries()) {
  await S.do(`const p = G.players.get(${ids[0]}), q = G.players.get(${ids[1]}); G.getOut(p); G.getOut(q); for (const k of [...G.cars.keys()]) G.cars.delete(k); G.place(p, ${at(-1.2, 0)}); G.place(q, ${at(1.4, 0)}); const v = G.addCar({ type: '${T}', x: ${L.x}, y: ${L.y}, z: ${L.z}, h: ${L.h}, owner: ${ids[0]}, cond: 100, color: ${[1, 2, 0, 3, 5][i % 5]} }); globalThis.V = v; G.sit(p, v, 0); ${SEATS[T] > 1 ? 'G.sit(q, v, 1);' : ''}`);
  await A.do(`await until(() => g.drive, 5); await run(1.2); await run(0.3); for (const [n, y, p] of [['l', 1.35, 0.02], ['f', 2.5, 0.1]]) { g.yaw = ${L.h} + y; g.pitch = p; g.dist = 0.4; await run(0.1); g.yaw = ${L.h} + y; await run(0.05); await snap('two_${T}_' + n); }`);
}
for (const x of [A, B, S]) x.stop?.();
process.exit(0);
