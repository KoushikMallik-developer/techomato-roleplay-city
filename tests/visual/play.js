import { player, run, snap, server, join } from './world.js'; import { state } from '../../client/src/store.js';
const S = await server(); const g = await player(S.base, await join(S.base, 'asha', 'Asha Rao', 'citizen_f2'));
await run([g], 9); console.log('blocks', g.city.blocks.size, 'npc', g.npc.size, 'walkers', g.walkers.length, 'xz', g.walk.x, g.walk.z, state.link, state.place, state.near, 'homes', g.homes.size); await snap(g, 'p1');
g.key('KeyW', true); await run([g], 4); g.key('KeyW', false); await run([g], 1.5); console.log('xz', g.walk.x, g.walk.z, state.near); await snap(g, 'p2');
S.stop(); process.exit(0);
