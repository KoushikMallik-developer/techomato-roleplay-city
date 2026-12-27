// node ui.js house.js : a house from the street with its door locked, and from the inside.
import { $, click, type, until, wait, photo, errors } from './screen.js';
const srv = (code) => new Promise((r) => { process.once('message', (m) => r(m.r)); process.send({ do: `const p = [...G.players.values()][0]; ${code}` }); });
const only = process.argv.slice(5); const shot = (n) => (!only.length || only.includes(n) ? photo(n) : null);
try {
  await until(() => $('.gate')); await type('.door input', 'Dev Malik', 0); await type('.door input', 'devmalik', 1); await type('.door input', 'correct horse', 2); await click('.agree input'); await click('.door .btn'); await until(() => S.loading >= 100, 25); await until(() => $('.panel')); await click('.panel .x'); G.hourFix = 11;
  await srv("await db.q('UPDATE citizens SET money = 90000 WHERE id = 1'); p.money = 90000; const idx = await G.givePlot(1); await G.ownHomes(p); const C = await import(process.cwd() + '/../../shared/city.js'), H = await import(process.cwd() + '/../../shared/homes.js'); const q = H.homeGate(idx); G.place(p, q.x, q.z, Math.PI); G.me(p); await G.act(p, { t: 'blueprint', id: 'bungalow', plot: idx }); globalThis.IDX = idx; const [x, z] = C.toWorld(C.plotInfo(idx), 0, 13); G.place(p, x, z, C.plotInfo(idx).rot === 2 ? 0 : Math.PI)"); await wait(5); const h = G.walk.h; G.yaw = h; G.pitch = 0.2; G.dist = 7; await wait(0.8); await shot('i_mine');
  // the same house as a stranger gets it
  await srv("const d = await G.plotData(IDX); G.plan(d); const o = G.plotFor(p, d); G.send(p, { t: 'plot', d: { ...o, pieces: d.outer, locked: true } })"); await wait(4); await shot('i_street');
  await srv("const d = await G.plotData(IDX); G.sendPlot(p, d); const C = await import(process.cwd() + '/../../shared/city.js'), plan = G.plan(d); for (const [u, v] of [[0, 0], [-3, 0], [3, 0], [0, 4], [0, -4], [-5, 2]]) if (plan.who(u, v, 0.15) === true) { const [x, z] = C.toWorld(C.plotInfo(IDX), u, v); G.put(p, x, z, p.h, C.LAND + 0.15); G.inOrOut(p); break; }"); await until(() => S.house !== null, 6); await wait(3); G.yaw = h + Math.PI; await wait(1); await shot('i_inside');
  console.log('house', S.house, S.place, 'errors', errors.length, errors.slice(0, 5)); process.exit(0);
} catch (e) { console.log(e.stack.slice(0, 700), JSON.stringify(S?.near), errors.slice(0, 6), S?.toasts.map((t) => t.text)); process.exit(1); }
