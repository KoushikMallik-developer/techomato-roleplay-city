// Drives the real game over a hill road, bridges, the flyover and through town, then walks: the server must accept it all without pulling anyone back.
// node drive.js [name,name] [picture]
import { server, actor } from './world.js'; import * as C from '../../shared/city.js';
const S = await server(), want = process.argv[2]?.split(','), pic = process.argv[3], A = await actor(S.base, 'asha', 'Asha Rao', 'citizen_f2');
await S.do('const p = G.players.get(1); G.leaveRoom(p); p.still = 0;'); await A.do('g.hourFix = 11; await run(1.5)');
const long = (f) => C.ROADS.filter((r) => f(r) && r.len > 150).sort((a, b) => b.len - a.len)[0], deck = (r) => r.decks?.length;
const list = { hills: long((r) => r.kind === 'road'), flyover: long((r) => r.kind === 'deck'), bridge: C.ROADS.filter((r) => r.kind === 'avenue' && deck(r) && r.len > 150)[0], home: long((r) => r.kind === 'lane'), town: long((r) => r.kind === 'street') };
for (const [n, r] of Object.entries(list)) {
  if (!r || (want && !want.includes(n))) continue; const at = (s) => { const q = C.lane(r, s, 1); return { x: q.x, z: q.z, y: q.y, h: q.h }; }, s0 = Math.min(40, r.len * 0.2), end = Math.min(r.len - 20, s0 + 170), pts = []; for (let s = s0 + 12; s < end; s += 9) pts.push(at(s)); const a = at(s0);
  await S.do(`const p = G.players.get(1); for (const k of [...G.cars.keys()]) G.cars.delete(k); p.fixes = 0; const v = G.addCar({ type: 'suv', x: ${a.x}, z: ${a.z}, y: ${a.y}, h: ${a.h}, owner: 1 }); G.place(p, ${a.x} + Math.cos(${a.h}) * 2, ${a.z} - Math.sin(${a.h}) * 2, ${a.h}, ${a.y});`);
  const o = await A.do(`await run(1.2); await press('KeyF'); await until(() => g.drive, 4); if (!g.drive) return ['no car', state.near]; let low = 1e9, high = -1e9, off = 0, top = 0; for (const q of ${JSON.stringify(pts)}) { await go(q.x, q.z, 4, 5); if (!g.drive) return ['out of the car']; const y = g.drive.y ?? 0; low = Math.min(low, y); high = Math.max(high, y); off = Math.max(off, Math.abs(y - q.y)); top = Math.max(top, g.drive.v); } if (${!!pic}) await snap('d_${n}'); const e = Math.hypot(g.drive.x - ${pts.at(-1).x}, g.drive.z - ${pts.at(-1).z}); g.key('Space', true); await run(1); g.key('Space', false); await press('KeyF'); await until(() => !g.drive, 3); return ['reached ' + (e < 6), 'height ' + low.toFixed(1) + ' to ' + high.toFixed(1), 'off the road by ' + off.toFixed(2), Math.round(top * 3.6) + ' km/h']`);
  console.log(n, r.name, r.id, o, 'pulled back', await S.do('return G.players.get(1).fixes || 0'));
}
A.stop(); S.stop(); process.exit(0);
