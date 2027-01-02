// People inside vehicles in the running game: a driver and passengers, seen from outside through the glass and from other sides. Pictures inside_<type>_*.png
// TYPES=sedan,auto node inside.js
import { server, actor } from './world.js'; import { laneAt, someStreet, SITES, toWorld } from '../../shared/city.js';
const L = laneAt(someStreet(SITES.cityhall)), at = (x, z) => toWorld(L, x, z).join(', ');
const S = await server(), who = [['asha', 'Asha Rao', 'citizen_f2'], ['dev', 'Dev Malik', 'citizen_m1'], ['mira', 'Mira Sen', 'citizen_f1']], A = []; for (const w of who) A.push(await actor(S.base, ...w)); const ids = await S.do("const l = [...G.players.values()]; return ['Asha', 'Dev', 'Mira'].map((n) => l.find((p) => p.name.startsWith(n)).id)");
for (const T of (process.env.TYPES || 'sedan').split(',')) {
  await S.do(`if (globalThis.V) { G.emptyCar(V); G.cars.delete(V.id); } const v = G.addCar({ type: '${T}', x: ${L.x}, y: ${L.y}, z: ${L.z}, h: ${L.h}, owner: ${ids[0]}, cond: 100, color: 3 }); globalThis.V = v; ${ids.slice(0, 2).map((id, i) => `{ const p = G.players.get(${id}); G.place(p, ${at(-1.4 + i * 2.8, 0)}); G.sit(p, v, ${i === 1 ? `Math.min(${process.env.SEAT || 1}, v.seats.length - 1)` : 0}); }`).join(' ')} G.place(G.players.get(${ids[2]}), ${at(-3, 3)});`);
  const cam = A[2]; await cam.do(`g.hourFix = 13; await run(1.5);`); for (const [n, x, z] of [['front', -1.3, 3.8], ['side', -2.7, 0.7], ['back', 2.6, 0.4], ['rear', -2.2, -4.2]]) { const y = Math.atan2(-x, -z); const [wx, wz] = toWorld(L, x, z); await S.do(`G.place(G.players.get(${ids[2]}), ${wx}, ${wz})`); await cam.do(`await run(0.5); g.dist = 0.4; g.yaw = ${L.h} + ${y}; g.pitch = 0.1; await run(0.3); g.yaw = ${L.h} + ${y}; await run(0.05); await snap('inside_${T}_${n}'); return 0`); }
  console.log(T, await cam.do(`return JSON.stringify([...g.people.values()].map((p) => [p.car, p.seat, p.o.root.visible, !!p.o.rides]))`));
}
for (const x of [...A, S]) x.stop?.(); process.exit(0);
