import WebSocket from 'ws';
import { startApp } from '../server/app.js';
import { plotInfo, SPAWN, standY, groundAt } from '../shared/city.js';
import { DEFAULTS } from '../shared/safety.js';
DEFAULTS.lots = 0; // no auctions unless a test wants them
DEFAULTS.gifts = 0; // and money passes freely, unless a test is about just that

// a test that thinks for longer than five seconds finds its old connection closed, so every request is tried once more
const net = globalThis.fetch; globalThis.fetch = (...a) => net(...a).catch((e) => { if (e.message !== 'fetch failed') throw e; return net(...a); });
// instead of a fixed wait: everything the city had to say to these people so far has arrived, however busy the computer is
export const caught = async (...ks) => { for (let n = 0; n < 2; n++) { await new Promise((r) => setTimeout(r, 40)); await Promise.all(ks.map((k) => k.ask({ t: 'ledger' }, 'ledger', 15000))); } };
export const URL_ = process.env.TEST_DATABASE_URL;
export async function city(o = {}) {
  if (!o.db && process.env.TEST_ALL_POSTGRES) o = { ...o, db: { url: URL_ } }; // every test against a real PostgreSQL: run them one at a time
  if (o.db?.url) { const pg = (await import('pg')).default, k = new pg.Client(o.db.url); await k.connect(); await k.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public'); await k.end(); } // the test database starts empty
  const app = await startApp({ port: 0, host: '127.0.0.1', db: { memory: true, ...o.db }, log: o.log || ((...a) => { if (/fail/.test(String(a[0]))) console.error(...a); }), limits: { signUps: 1e6, tries: 1e6, mails: 1e6, ...o.limits }, game: o.game, mail: o.mail, link: o.link, ...(o.behindProxy && { behindProxy: o.behindProxy }) });
  app.game.purses.open_ = !o.strict; // a test may hand out money by hand: k.money = n
  const base = `http://127.0.0.1:${app.port}`;
  const post = async (p, body, h = {}) => { const r = await fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base, ...h }, body: JSON.stringify(body) }); return { status: r.status, body: await r.json(), cookie: r.headers.getSetCookie()[0]?.split(';')[0], raw: r.headers.getSetCookie()[0] }; };
  const signUp = (u, name = 'Test Citizen', more = {}) => post('/api/register', { username: u, password: 'correct horse', name, look: 'citizen_m1', agree: true, ...more });
  return { app, base, post, signUp, game: app.game, db: app.db };
}
export class Client {
  constructor(base, cookie, origin = base) {
    this.log = []; this.waits = [];
    this.ws = new WebSocket(`${base.replace('http', 'ws')}/ws`, { headers: { Cookie: cookie || '', Origin: origin } });
    this.open = new Promise((ok, no) => { this.ws.on('open', ok); this.ws.on('unexpected-response', (_, r) => no(new Error(String(r.statusCode)))); this.ws.on('error', no); });
    this.open.catch(() => {});
    this.ws.on('message', (d) => { const m = JSON.parse(d); if (m.t === 'me') this.me = m; if (m.t === 'hello') this.hello = m; if (m.t === 's') this.snap = m; else this.log.push(m); this.waits = this.waits.filter((w) => !w(m)); });
    this.closed = new Promise((ok) => { this.ws.on('close', (c) => ok(c)); });
  }
  // whoever is on the city staff starts their duty first, as the panel has them do. asIs: to test what happens without
  send(m, asIs = this.asIs) { if (!asIs && this.me?.staff && !this.me.staff.on && /^(adm(?!Duty)|mod|cityRules|announce|election|policyAs)/.test(m.t || '')) { this.ws.send(JSON.stringify({ t: 'admDuty', on: true })); this.me.staff.on = true; } this.ws.send(JSON.stringify(m)); }
  wait(f, ms = 4000) { const g = typeof f === 'string' ? (m) => m.t === f : f; return new Promise((ok, no) => { const t = setTimeout(() => no(new Error(`waited for ${f} in vain; last: ${JSON.stringify(this.log.slice(-4))}`)), ms); this.waits.push((m) => { if (!g(m)) return false; clearTimeout(t); ok(m); return true; }); }); }
  ask(m, f, ms) { const w = this.wait(f, ms); this.send(m); return w; }
  close() { this.ws.close(); return this.closed; }
}
// a citizen with a plot, standing at the spawn point. own: false for someone fresh from the hotel
export async function enter(c, u, name, own = true) { const r = await c.signUp(u, name); if (r.status !== 200) throw new Error(r.body.error); const k = new Client(c.base, r.cookie); const h = k.wait('hello'), m = k.wait('calls'); await k.open; await h; await m; k.id = r.body.id; k.cookie = r.cookie; if (own) await settle(c, k); return k; }
export async function settle(c, k) { const p = c.game.players.get(k.id), w = k.wait((m) => m.t === 'me' && m.plot !== null && !m.dim); await c.game.givePlot(k.id); await w; c.game.put(p, SPAWN.x + (Math.random() - 0.5) * 10, SPAWN.z + Math.random() * 4); await k.wait('fix').catch(() => {}); return k; }
// put a citizen somewhere without walking (test shortcut on the server side, not reachable from the network)
export function put(c, k, x, z) { const p = c.game.players.get(k.id); p.x = x; p.z = z; p.y = standY(x, z, groundAt(x, z) + 2.6); return p; }
export const atPlot = (c, k) => { const i = plotInfo(c.game.players.get(k.id).plot); return put(c, k, i.x, i.z); };
export const bad = (m) => m.t === 'toast' && m.kind === 'bad';
// a city whose clock only moves when the test says so
export const still = (o = {}) => city({ ...o, game: { run: false, ...o.game } });
export const run = async (c, ms, step = 100) => { for (let t = 0; t < ms; t += step) { c.game.step(c.game.last + step); await new Promise((r) => setImmediate(r)); } };
export async function until(f, what = 'it', ms = 5000) { const end = Date.now() + ms; for (;;) { const v = await f(); if (v) return v; if (Date.now() > end) throw new Error(`waited for ${what} in vain`); await new Promise((r) => setTimeout(r, 10)); } }
// makes somebody a member of an organisation, as the city staff could. lead: also its head
export async function join(c, k, org, rank = 0, lead = false) { const g = c.game; if (g.players.get(k.id)?.org?.id !== org || g.players.get(k.id).org.rank !== rank) await g.welcome(k.id, org, null, rank); if (lead) await g.appoint(k.id, org, { id: k.id, name: 'The city staff' }); await caught(k); }
// a service vehicle of an organisation, at its place
export const teamCar = (c, org, type) => [...c.game.slots.values()].filter((s) => s.org === org && (!type || s.type === type)).map((s) => c.game.slotCar(s)).find((v) => v && !v.seats.some(Boolean));
