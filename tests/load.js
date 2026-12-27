// node tests/load.js 300 2 wide : spread over the whole map, hills and bridges included. node tests/load.js 300 2 : that many people walking about at once, through 2 doors (0: straight into the city).
// Prints how busy the city program is, how regular its updates arrive and what each player downloads. The players run in programs of their own.
import { fork } from 'node:child_process';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import path from 'node:path';
import { city, Client, until } from './helpers.js';
import { ROADS, lane, standY, tooDeep } from '../shared/city.js';

if (process.argv[2] === 'players') { // one program full of stand-in players
  process.on('message', async ({ list }) => {
    const codes = {}; const all = await Promise.all(list.map(async ({ base, cookie }) => { const k = new Client(base, cookie); k.last = 0; k.gaps = []; k.ws.on('close', (n) => { codes[n] = (codes[n] || 0) + 1; }); await k.open; await until(() => k.hello, 'hello', 60000); k.ws.on('message', (d) => { if (d[6] === 115 && d[7] === 34) { const n = performance.now(); if (k.last) k.gaps.push(n - k.last); k.last = n; } k.log.length = 0; }); return k; })); process.send('in');
    const pos = all.map((k) => ({ x: k.hello.you.x, y: k.hello.you.y, z: k.hello.you.z, h: Math.random() * 6 })), b0 = all.map((k) => k.ws._socket.bytesRead), t0 = performance.now(); all.forEach((k) => { k.gaps = []; });
    setInterval(() => all.forEach((k, i) => { const p = pos[i]; const x = p.x + Math.sin(p.h) * 0.4, z = p.z + Math.cos(p.h) * 0.4, y = standY(x, z, p.y); if (Math.abs(y - p.y) < 0.6 && !tooDeep(x, z, y)) Object.assign(p, { x, y, z }); else p.h += 2; if (Math.random() < 0.05) p.h += 1; k.send({ t: 'mv', ...p, a: 'walk', sp: 4 }); }), 100);
    setTimeout(() => { for (const k of all) if (k.ws.readyState === 2) codes[`closing ${k.ws._closeCode}`] = (codes[`closing ${k.ws._closeCode}`] || 0) + 1; const s = (performance.now() - t0) / 1000, g = all.flatMap((k) => k.gaps).sort((a, b) => a - b); process.send({ kb: all.reduce((a, k, i) => a + k.ws._socket.bytesRead - b0[i], 0) / all.length / s / 1024, rate: g.length / all.length / s, slow: g[Math.floor(g.length * 0.99)], open: all.filter((k) => k.ws.readyState === 1).length, codes }); }, 10000);
  });
} else {
  const N = +process.argv[2] || 60, D = +process.argv[3] || 0, secret = 'a word for the load test only', c = await city({ log: () => {}, link: D ? secret : undefined }), kids = [], doors = [];
  for (let i = 0; i < D; i++) { const port = 41000 + Math.floor(Math.random() * 9000), k = fork(path.join(import.meta.dirname, '../server/door.js'), { env: { ...process.env, CITY_URL: c.base, LINK_SECRET: secret, PORT: String(port) } }); kids.push(k); doors.push(`http://127.0.0.1:${port}`); }
  for (const d of doors) await until(() => fetch(`${d}/health`).then((r) => r.ok, () => false), 'a door', 20000);
  const list = []; for (let i = 0; i < N; i++) { const r = await c.signUp(`user${i}`, `Bot ${String.fromCharCode(65 + (i % 26))}`); list.push({ base: doors.length ? doors[i % doors.length] : c.base, cookie: r.cookie }); if (process.argv[4] === 'wide') { const o = ROADS[(i * 7919) % ROADS.length], q = lane(o, o.len * Math.random(), 1); await c.db.q('UPDATE citizens SET x = $2, y = $3, z = $4 WHERE id = $1', [r.body.id, q.x, q.y, q.z]); } }
  const G = Math.max(1, Math.ceil(N / 200)), groups = Array.from({ length: G }, (_, g) => list.filter((_, i) => i % G === g)), got = []; let steps = 0, took = 0, u0, t0; const st = c.game.step.bind(c.game);
  c.game.step = (...a) => { const t = performance.now(); st(...a); took += performance.now() - t; steps++; }; const lag = monitorEventLoopDelay({ resolution: 10 }); let inside = 0;
  await Promise.all(groups.map((l) => new Promise((ok) => { const k = fork(import.meta.filename, ['players']); kids.push(k); k.on('message', (m) => { if (m === 'in') { if (++inside === G) { steps = took = 0; t0 = performance.now(); u0 = process.cpuUsage(); lag.enable(); } return; } got.push(m); ok(); }); k.send({ list: l }); })));
  const s = (performance.now() - t0) / 1000, u = process.cpuUsage(u0), avg = (k) => got.reduce((a, m) => a + m[k], 0) / got.length;
  console.log(`${N} players, ${D} doors: city ${(took / steps).toFixed(1)} ms of work per update, ${((u.user + u.system) / 1e6 / s * 100).toFixed(0)}% of one core, ${(steps / s).toFixed(1)} updates a second; players get ${avg('rate').toFixed(1)} a second, slowest 1 in 100 after ${Math.max(...got.map((m) => m.slow)).toFixed(0)} ms, ${avg('kb').toFixed(0)} KB/s each, ${got.reduce((a, m) => a + m.open, 0)} still connected${got.some((m) => Object.keys(m.codes).length) ? `, closed: ${got.map((m) => JSON.stringify(m.codes)).join(' ')}` : ''}`);
  for (const k of kids) k.kill(); process.exit(0);
}
