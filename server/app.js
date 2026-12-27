// Web server: sign-in, the built game files, and the live connection.
import http from 'node:http';
import { WebSocketServer } from 'ws';
import { openDb } from './db.js';
import { Game } from './game.js';
import * as auth from './auth.js';
import { Limiter, Turnstile, addressOf, atHome, group, judge, trustOf, vouched } from './visitors.js';
import { Refused } from './bank.js';
import { HEADERS, file } from './files.js';
import { Links, sameWord } from './links.js';
import { seeFrom } from './crowd.js';


export async function startApp({ port = 3000, host = '0.0.0.0', db: dbOpts, log = console.log, middleware = null, behindProxy = process.env.TRUST_PROXY, game: gameOpts, mail, limits = {}, link = process.env.LINK_SECRET } = {}) {
  if (link && link.length < 16) throw new Error('LINK_SECRET is too short: use at least 16 letters and numbers');
  const db = await openDb(dbOpts);
  const game = await new Game(db, { log, mail, ...gameOpts }).start(gameOpts?.run !== false);
  const signUps = new Limiter(limits.signUps ?? 15, 3600e3), tries = new Limiter(limits.tries ?? 10, 600e3), mails = new Limiter(limits.mails ?? 5, 3600e3), wide = new Limiter(limits.wide ?? 60, 600e3), guesses = new Limiter(limits.guesses ?? 30, 1800e3), turn = new Turnstile(), crowded = new Refused('Many people are at the gate right now. Try again in a moment.'), trust = trustOf(behindProxy);
  // X-Forwarded-* is only believed when TRUST_PROXY says that a proxy stands in front, because anyone can send those headers
  // the same goes for a door of this city, which proves itself with the shared secret
  const isDoor = (req) => sameWord(req.headers['x-door'], link), believed = (req) => isDoor(req) || vouched(req, trust);
  const ip = (req) => (isDoor(req) ? String(req.headers['x-forwarded-for'] || '').slice(0, 60) || '?' : group(addressOf(req, trust)));
  // behind a proxy that does not say where people come from, everybody looks the same, so there is more room
  let hinted = false; const room = (req) => {
    if (isDoor(req)) return req.headers['x-room'] === '1' ? 10 : 1; if (!req.headers['x-forwarded-for'] || !atHome(ip(req))) return 1;
    if (!hinted) { hinted = true; log('The city cannot tell players apart, so all of them count as one. The owner finds the right value for TRUST_PROXY under Admin, Overview'); } return 10;
  };
  const secure = (req) => believed(req) && req.headers['x-forwarded-proto'] === 'https';
  const sameSite = (req) => { const o = req.headers.origin; if (!o) return false; try { return new URL(o).host === req.headers.host; } catch { return false; } };
  const json = (res, code, body, extra) => { res.writeHead(code, { ...HEADERS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extra }); res.end(JSON.stringify(body)); };
  const bodyOf = (req) => new Promise((ok, no) => { let s = ''; req.on('data', (d) => { s += d; if (s.length > 4000) { no(new Refused('Too long')); req.destroy(); } }); req.on('end', () => { try { ok(JSON.parse(s || '{}')); } catch { no(new Refused('Bad request')); } }); req.on('error', no); });

  async function api(req, res, url) {
    if (url === '/api/me') { const id = await auth.whoIs(db, req); const [c] = id ? await db.q('SELECT id, name, look FROM citizens WHERE id = $1', [id]) : []; return json(res, 200, { me: c || null, city: { pop: game.pop, online: game.players.size, minAge: game.conf.minAge, rules: game.conf.rules, mail: game.mail.on } }); }
    // for the owner alone: does the city see where people come from? What a door saw, it says itself
    if (url === '/api/gate') { const id = await auth.whoIs(db, req), [c] = id ? await db.q('SELECT id, username, username_key, role FROM citizens WHERE id = $1', [id]) : []; if (!c || auth.roleOf(c) !== 'owner') return json(res, 403, { error: 'Only for the owner' }); return json(res, 200, isDoor(req) ? JSON.parse(String(req.headers['x-seen'] || 'null')) : judge(req, trust)); }
    if (req.method !== 'POST') return json(res, 405, { error: 'Not allowed' });
    if (!sameSite(req)) return json(res, 403, { error: 'Wrong site' });
    if (url === '/api/logout') { await auth.closeSession(db, req); return json(res, 200, { ok: true }, { 'Set-Cookie': auth.cookieFor('', secure(req)) }); }
    const b = await bodyOf(req);
    if (url === '/api/register') {
      if (!signUps.hit(ip(req), signUps.max * room(req))) return json(res, 429, { error: 'Too many new citizens from here, try again later' });
      const { id } = await turn.through(() => auth.register(db, b, game.conf), crowded); await game.countCity(); if (b.email) auth.askConfirm(db, game.mail, id, String(b.name), String(b.email).trim()).catch((e) => log('mail failed', e.message));
      return json(res, 200, { id }, { 'Set-Cookie': [auth.cookieFor(await auth.openSession(db, id), secure(req)), await auth.knownFor(db, id, secure(req))] });
    }
    if (url === '/api/login') {
      const key = `${ip(req)}|${String(b?.username ?? '').trim().toLowerCase().slice(0, 40)}`;
      if (!tries.hit(key) || !wide.hit(ip(req), wide.max * room(req))) return json(res, 429, { error: 'Too many tries, wait ten minutes' });
      // many addresses guessing at one account: from then on only a device that was here before gets a try
      const name = key.slice(key.indexOf('|') + 1); if (!guesses.hit(name) && !(await auth.isKnown(db, req, name))) return json(res, 429, { error: 'Somebody is trying to guess the password of this account. Sign in from a device you used before, ask for a new password by mail, or wait half an hour.' });
      const id = await turn.through(() => auth.login(db, b), crowded); tries.clear(key); guesses.clear(name);
      return json(res, 200, { id }, { 'Set-Cookie': [auth.cookieFor(await auth.openSession(db, id), secure(req)), await auth.knownFor(db, id, secure(req))] });
    }
    // the answer is the same whether or not such a citizen exists
    if (url === '/api/forgot') { if (!mails.hit(ip(req)) || !mails.hit(`to ${String(b?.who ?? '').trim().toLowerCase().slice(0, 200)}`)) return json(res, 429, { error: 'You asked a few times already. Try again in an hour.' }); auth.forgot(db, game.mail, b?.who).catch((e) => log('mail failed', e.message)); return json(res, 200, { ok: true }); }
    if (url === '/api/reset' || url === '/api/verify') { if (!tries.hit(`${ip(req)}|link`)) return json(res, 429, { error: 'Too many tries, wait ten minutes' }); const id = await auth[url.slice(5)](db, b), q = game.players.get(id); if (q && url === '/api/verify') { q.emailOk = true; game.send(q, { t: 'account', email: q.email, ok: true, mail: game.mail.on }); } else if (q) await game.remove(q, 'Your password was changed. Sign in again.'); return json(res, 200, { ok: true }); }
    if (url === '/api/account') {
      const id = await auth.whoIs(db, req); if (!id) return json(res, 401, { error: 'Sign in first' }); if (!tries.hit(`${id}|account`)) return json(res, 429, { error: 'Too many tries, wait ten minutes' }); if (b?.what === 'email' && b.email && !mails.hit(`id ${id}`)) return json(res, 429, { error: 'You asked a few times already. Try again in an hour.' });
      const r = await auth.account(db, game.mail, id, auth.tokenOf(req), b), q = game.players.get(id); if (q && 'email' in r) { q.email = r.email; q.emailOk = false; } if (r.closed) { if (q) await game.remove(q, r.text); await game.lettingClosed(id); for (const d of game.plots.values()) if (d.owner === id) { d.name = null; d.ownerName = 'Former citizen'; } } return json(res, 200, r);
    }
    return json(res, 404, { error: 'Not found' });
  }
  // whatever goes wrong with one visitor stays with that visitor: the city goes on for everyone else
  const server = http.createServer((req, res) => { try { answer(req, res); } catch (e) { log('request failed', e); if (!res.headersSent) json(res, 500, { error: 'Something went wrong' }); else res.destroy(); } });
  function answer(req, res) {
    if (secure(req)) res.setHeader('Strict-Transport-Security', 'max-age=15552000');
    const url = (req.url || '/').split('?')[0];
    if (url === '/health') { db.q('SELECT 1 AS ok').then(() => json(res, 200, { ok: true, online: game.players.size }), () => json(res, 503, { ok: false })); return; }
    if (url.startsWith('/api/')) { api(req, res, url).catch((e) => { if (e instanceof Refused) json(res, 400, { error: e.message }); else { log('request failed', url, e); if (!res.headersSent) json(res, 500, { error: 'Something went wrong' }); } }); return; }
    if (middleware && !url.startsWith('/assets/')) { middleware(req, res, () => file(req, res, url)); return; }
    file(req, res, url);
  }

  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 }), doorWss = link ? new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 * 1024, perMessageDeflate: false }) : null;
  server.on('upgrade', async (req, socket, head) => {
    if (link && req.url === '/link') { if (sameWord(req.headers['x-door'], link)) doorWss.handleUpgrade(req, socket, head, (ws) => links.add(ws)); else socket.end('HTTP/1.1 401 Unauthorized\r\n\r\n'); return; }
    if ((req.url || '').split('?')[0] !== '/ws') { if (!middleware) socket.destroy(); return; }
    socket.on('error', () => {});
    try {
      if (!sameSite(req)) { socket.end('HTTP/1.1 403 Forbidden\r\n\r\n'); return; }
      const id = await auth.whoIs(db, req);
      if (!id) { socket.end('HTTP/1.1 401 Unauthorized\r\n\r\n'); return; }
      wss.handleUpgrade(req, socket, head, (ws) => connect(ws, id));
    } catch (e) { log('upgrade failed', e.message); socket.destroy(); }
  });
  async function connect(ws, id) {
    let p = null, count = 0, windowAt = Date.now(); const early = [];
    ws.on('error', () => {});
    ws.on('close', () => { if (p) game.leave(p).catch((e) => log('leave failed', e)); });
    ws.on('message', (raw) => {
      const now = Date.now(); if (now - windowAt > 1000) { windowAt = now; count = 0; } if (++count > 90) { if (count > 900) ws.close(1008, 'Too many messages'); return; } // after a pause many can arrive at once: skip those, and close only on a flood
      let m; try { m = JSON.parse(raw); } catch { return; }
      if (m?.t === 'ping') { ws.send(JSON.stringify({ t: 'pong', c: m.c, now })); return; }
      if (m?.t === 'see') { ws.see = seeFrom(m); return; }
      if (!p) { if (early.length < 20) early.push(m); return; } try { game.handle(p, m); } catch (e) { log('message failed', m?.t, e); }
    });
    ws.alive = true; ws.on('pong', () => { ws.alive = true; });
    try { const q = await game.join(id, ws); if (ws.readyState !== 1) { await game.leave(q); return; } p = q; early.forEach((m) => game.handle(p, m)); } catch (e) { log('join failed', e); ws.close(1011, 'Could not enter the city'); }
  }
  const links = new Links({ who: (cookie) => auth.whoIs(db, { headers: { cookie } }), connect, log }); game.links = links;
  const beat = setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } links.beat(); }, 20000);
  await new Promise((ok, no) => { server.once('error', no); server.listen(port, host, ok); });
  return { server, game, db, wss, port: server.address().port, async close() { clearInterval(beat); await game.stop(); links.close(); await new Promise((r) => { wss.close(); doorWss?.close(); server.close(r); server.closeAllConnections?.(); }); await db.close(); } };
}
