// Full-speed driving with every kind of vehicle on a real street, and running: the server must accept it all without pulling anyone back.
import { server, actor } from './world.js';
const S = await server(), types = process.argv[2].split(','); const A = await actor(S.base, 'asha', 'Asha Rao', 'citizen_f2');
for (const t of types) {
  await S.do(`const p = G.players.get(1); p.fixes = 0; G.place(p, 50.5, 0); const v = G.addCar({ type: '${t}', x: 45.5, z: 190, h: Math.PI, owner: 1 }); G.place(p, 47.5, 190); G.traffic.resize(0, 3);`);
  const r = await A.do(`await run(1); const n = state.near; await press('KeyF'); await until(() => g.drive, 4); if (!g.drive) return ['no car', n]; const z = g.drive.z; let top = 0; g.key('KeyW', true); for (let i = 0; i < 50 && g.drive; i++) { await run(0.1); top = Math.max(top, g.drive.v); } g.key('KeyW', false); const d = z - g.drive.z, x = g.drive.x; g.key('Space', true); await run(1.6); g.key('Space', false); await press('KeyF'); await until(() => !g.drive, 3); return [Math.round(d) + ' m', Math.round(top * 3.6) + ' km/h', 'lane drift ' + (x - 45.5).toFixed(2)]`);
  console.log(t, r, 'pulled back', await S.do('const p = G.players.get(1); const f = p.fixes || 0; for (const k of G.cars.keys()) G.cars.delete(k); return f'));
}
await S.do('const p = G.players.get(1); p.fixes = 0; G.place(p, 0, 45)'); console.log('run', await A.do(`await run(0.5); const x = g.walk.x; g.yaw = Math.PI / 2; g.key('KeyW', true); g.key('ShiftLeft', true); await run(6); g.key('KeyW', false); return Math.round(Math.abs(g.walk.x - x)) + ' m in 6 s'`), 'pulled back', await S.do('return G.players.get(1).fixes || 0')); A.stop(); S.stop(); process.exit(0);
