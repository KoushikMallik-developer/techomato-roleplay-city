// Walking, running, stairs and slopes of the player, from the side. node walk.js name x z yaw key
import { server, player, join, run, snap } from './world.js'; import { SPAWN, PLACES } from '../../shared/city.js';
const [, , name = 'walk', what = 'walk', hour = '11'] = process.argv, S = await server(); const g = await player(S.base, await join(S.base, 'ravi', 'Ravi Menon', what === 'run' ? 'citizen_m7' : 'citizen_f7'), 700, 900, 'high'); await run([g], 3);
await S.do(`globalThis.me = [...G.players.values()][0]; G.outOfRoom(me); G.put(me, ${SPAWN.x}, ${SPAWN.z});`); await run([g], 4); g.hourFix = Number(hour); g.dist = 3.4; g.pitch = 0.04; g.yaw = SPAWN.h + Math.PI / 2;
g.key('KeyA', true); if (what === 'run') g.key('ShiftLeft', true); await run([g], 0.9); for (let i = 0; i < 4; i++) { await run([g], what === 'run' ? 0.14 : 0.23); await snap(g, `${name}${i}`); console.log(g.walk.sp.toFixed(2), g.self.phase.toFixed(2)); }
const t0 = performance.now(); for (let i = 0; i < 2000; i++) g.self.update(1 / 60, g.walk.sp); console.log('a person costs', ((performance.now() - t0) / 2000).toFixed(3), 'ms a frame'); S.stop(); process.exit(0);
