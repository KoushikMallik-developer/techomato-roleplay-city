import { fork } from 'child_process'; import { server } from './world.js';
// node ui.js page.js args: a real server plus one page
const S = await server(); const p = fork(new URL(`./${process.argv[2]}`, import.meta.url).pathname, [S.base, ...(process.env.SIZE || '1600x900').split('x'), ...process.argv.slice(3)]); p.on('message', async (m) => p.send({ r: (await S.do(m.do)) ?? null })); p.on('exit', (c) => { S.stop(); process.exit(c); });
