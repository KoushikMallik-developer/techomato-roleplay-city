import { $, click, type, key, mouse, text, until, wait, photo, errors } from './screen.js';
const say = (...a) => console.log(...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x))); const M = new URL('../../shared/city.js', import.meta.url).href, only = process.argv[5];
const srv = (code) => new Promise((r) => { process.once('message', (m) => r(m.r)); process.send({ do: `const C = await import('${M}'); const p = G.players.get(1); ${code}` }); });
const step = async (n, f) => { try { await f(); say('ok', n); } catch (e) { say('FAILED', n, e.message.slice(0, 700)); } };
const page = () => say('   PAGE', (document.querySelector('#root').textContent).slice(0, 1500));
await until(() => $('.gate'));
await step('sign up', async () => { const t = '.gate input:not([type=checkbox]):not([type=radio])'; await type(t, 'Asha Rao', 0); await type(t, 'asharao', 1); await type(t, 'long password 1', 2); await click('.gate input[type=checkbox]'); await click('.gate button', 'Become a citizen'); await until(() => $('.hud'), 60); await click('button', 'Start'); });
await srv(`G.leaveRoom(p)`); await wait(1);
if (only === 'job') {
  await srv(`const r = C.PLACES.medical.reception; G.place(p, r.x + Math.sin(r.h) * 1.6, r.z + Math.cos(r.h) * 1.6, r.h + Math.PI, r.y)`); await wait(2); await photo('j1_rec'); page();
  await step('talk', async () => { await key('KeyE'); await wait(1); await photo('j2_talk'); page(); });
  await step('join', async () => { await key('Escape'); await key('KeyJ'); await wait(1); await click('button', 'Look and join'); await wait(1); await photo('j3_org'); page(); });
} else {
  await srv(`const r = C.PLACES.bank.counter; G.place(p, r.x, r.z, 0, r.y)`); await wait(2); await photo('b1_bank'); page();
  await step('bank', async () => { await key('KeyE'); await wait(1); await photo('b2_bank'); page(); });
  await key('Escape'); await srv(`const r = C.PLACES.store.till; G.place(p, r.x, r.z, 0, r.y)`); await wait(2); await step('store', async () => { await key('KeyE'); await wait(1); await photo('b3_store'); page(); });
}
say('errors', errors); process.exit(0);
