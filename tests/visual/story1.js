// Two real clients in one city: they see each other, one takes a job as a medic and drives the ambulance, the other builds a home.
import { server, actor } from './world.js';
const S = await server(); const A = await actor(S.base, 'asha', 'Asha Rao', 'citizen_f2'), B = await actor(S.base, 'dev', 'Dev Malik', 'citizen_m2'); const log = (...a) => console.log(((performance.now() - T) / 1000).toFixed(1), ...a), T = performance.now(); const tidy = async (c) => { S.stop(); A.stop(); B.stop(); process.exit(c); };
try {
  log('ids', await A.do('return [state.you.id, state.me.money, state.you.address]'), await B.do('return [state.you.id, state.me.money, state.you.address, g.people.size]'));
  const med = async () => {
    log('A walks to the hospital', await A.do(`const q = {x:0,z:0}; await run(0.1); const {PLACES} = city; await S0(); async function S0(){} return PLACES.medical.duty`));
    await S.do(`const p = G.players.get(1), {PLACES} = await import('${new URL('../../shared/city.js', import.meta.url)}'); G.place(p, PLACES.medical.duty.x + 6, PLACES.medical.duty.z + 5)`);
    log('A at duty', await A.do(`await run(0.5); const q = city.PLACES.medical.duty; const d = await go(q.x, q.z, 2, 12); await run(0.4); return [d, state.near, state.place]`));
    log('A duty', await A.do(`g.net.send({t:'duty',dept:'medical'}); await until(() => state.me.dept === 'medical'); await run(1); return [state.me.dept, g.self.look]`));
    await A.do(`g.net.send({t:'workCar'}); await until(() => g.pin, 5); await run(0.5); await snap('a1'); return 1`); await S.do('const v = [...G.cars.values()].find((c) => c.work === 1); G.place(G.players.get(1), v.x + Math.cos(v.h) * 2.6, v.z - Math.sin(v.h) * 2.6)'); // out of the door and to the ambulance
    log('A car', await A.do(`await run(0.8); const c = [...g.cars.values()][0], p = c.o.root.position; const d = await go(p.x, p.z, 3, 20); await run(0.4); const n = state.near; await press('KeyF'); await until(() => state.car, 3); await run(1.2); await snap('a2'); return [d, n, state.car, g.pin && 1]`));
    const call = await A.do(`await until(() => Object.values(state.calls).some(c => c.kind==='patient' && !c.taken), 12); const l = Object.values(state.calls).filter(c => c.kind==='patient' && !c.taken); const c = l[0]; g.net.send({t:'take', id:c.id}); await until(() => state.me.task === c.id); return c`); log('A call', call.kind, call.x, call.z, call.place);
    await A.do(`await press('KeyG'); await press('KeyW', 2.5); await run(.3); await snap('a3'); return 1`);
    log('drove', await A.do('return [g.drive.x, g.drive.z, g.drive.v, state.kmh]'));
    await S.do(`const c = G.calls.get(${call.id}), p = G.players.get(1), v = G.cars.get(p.car); const g2 = {x: c.x + 5, z: c.z + 5}; const k = G.kerb(c); v.x = k.x; v.z = k.z; v.h = k.h; G.place(p, c.x + 1.5, c.z + 3)`);
    log('A at patient', await A.do(`await until(() => g.city.update(g.walk.x, g.walk.z, 2), 8); await run(1); const c = g.callSpot(state.calls[state.me.task]); const d = await go(c.x, c.z, 1.6, 8, false); g.yaw = Math.atan2(c.x - g.walk.x, c.z - g.walk.z) + 0.5; await run(0.3); const n = state.near; g.key('KeyE', true); await run(1.4); await snap('a4'); await until(() => state.calls[state.me.task]?.step === 1, 8); g.key('KeyE', false); return [d, n, state.calls[state.me.task]]`));
    await S.do(`const p = G.players.get(1), {PLACES} = await import('${new URL('../../shared/city.js', import.meta.url)}'), q = PLACES.medical.drop; const v = [...G.cars.values()].find(c => c.work === 1); v.x = q.x; v.z = q.z; G.place(p, q.x + 2.5, q.z)`);
    log('A at the bay', await A.do(`await run(1); const n = state.near, m = state.me.money; g.key('KeyE', true); await until(() => !state.me.task, 9); g.key('KeyE', false); await run(.5); return [n, m, state.me.money, state.paid, state.me.done]`));
  };
  const build = async () => {
    await S.do(`const {plotGate, plotInfo} = await import('${new URL('../../shared/city.js', import.meta.url)}'); const p = G.players.get(2), q = plotGate(p.plot); G.place(p, q.x, q.z)`);
    log('B builds', await B.do(`await run(1); await until(() => g.homes.get(state.you.plot)?.meta, 8); await run(1); await snap('b1'); g.net.send({t:'blueprint', id:'cottage'}); await until(() => g.homes.get(state.you.plot).pieces.length > 20, 6); await run(2.5); await press('KeyB'); await run(0.6); await snap('b2'); return [state.build, state.me.money, g.homes.get(state.you.plot).pieces.length]`));
    log('B places', await B.do(`const b = g.build, n0 = g.homes.get(state.you.plot).pieces.length; b.set({ tool: 'sofa_three_seat' }); b.over = true; const V = new THREE.Vector3(); const aim = (u, v) => { g.build.update(g.cam); const s = g.build.info.rot === 2 ? -1 : 1; V.set(g.build.info.x + u * s, city.LAND + 0.15, g.build.info.z + v * s).project(g.cam); b.mouse.set(V.x, V.y); }; aim(6, 9); await run(1.2); await snap('b3'); const w = [b.why, b.cost, b.now?.go]; b.down(g.cam); b.up(); await run(1); return [w, n0, g.homes.get(state.you.plot).pieces.length, state.toasts]`));
    log('B inside', await B.do(`await press('Escape'); await press('KeyB'); await run(.3); return [state.build, g.build]`));
  };
  await Promise.all([med(), build()]);
  await S.do(`const p = G.players.get(1), q = G.players.get(2); G.place(p, q.x + 1.5, q.z + 0.5)`);
  log('together', await B.do(`await run(1.5); g.yaw += 0.6; g.net.send({t:'emote', e:'wave'}); await run(2); await snap('b4'); return [state.near, g.people.size]`));
  await tidy(0);
} catch (e) { console.log(e); await tidy(1); }
