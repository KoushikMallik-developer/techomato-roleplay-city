// The real server in its own process. The test can move a citizen or set the clock by message; players cannot.
import { city, Client } from '../helpers.js';
const c = await city(); const G = c.game;
// a second citizen without a screen, called F from then on
globalThis.friend = async (u, name, look) => { const r = await c.signUp(u, name, { look }), k = new Client(c.base, r.cookie), h = k.wait('hello'); await k.open; await h; k.id = r.body.id; globalThis.F = k; return k.id; };
process.on('message', async (m) => { let r = null; if (m.eval) try { r = await new Function('G', 'db', `return (async () => { ${m.eval} })()`)(G, c.db); } catch (e) { console.log('server step failed:', e.message, m.eval.slice(-160)); r = { failed: e.message }; } process.send({ id: m.id, r: r ?? null }); });
process.send({ base: c.base });
