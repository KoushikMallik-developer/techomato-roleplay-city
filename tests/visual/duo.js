// Two complete game pages in one city at the same moment: Asha is a medic, Dev builds a home. They meet, talk, pay each other, and Asha revives Dev after an accident.
import { fork } from 'child_process'; import { server } from './world.js';
const S = await server(); const go = (who) => fork(new URL('./duo_page.js', import.meta.url).pathname, [S.base, '1600', '900', who]); const flags = {}; let left = 2, bad = 0;
for (const p of [go('asha'), go('dev')]) { p.on('message', async (m) => { let r = null; if (m.flag) flags[m.flag] = true; else if (m.is) r = !!flags[m.is]; else r = (await S.do(m.do)) ?? null; p.send({ n: m.n, r }); }); p.on('exit', (c) => { bad ||= c; if (!--left || c) { S.stop(); process.exit(bad); } }); }
