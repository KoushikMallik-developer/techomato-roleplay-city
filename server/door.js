// A door of the city: serves the game's files, keeps players' connections open and tells each one what is around them, so the
// city itself only has to run the city. Start them with DOORS=4 npm start, or on another computer with npm run door.
import { addressOf, atHome, group, judge, trustOf, vouched } from './visitors.js';
import http from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { HEADERS, file } from './files.js';
import { show, seeFrom } from './crowd.js';
import { Pipe } from './links.js';

const DROP = new Set(['x-door', 'x-room', 'x-seen', 'x-forwarded-for', 'x-forwarded-proto', 'connection', 'upgrade', 'keep-alive', 'transfer-encoding']);
export async function openDoor({ city, secret, port = 3000, host = '0.0.0.0', behindProxy = process.env.TRUST_PROXY, log = console.log }) {
  const inside = new Map(), base = new URL(city); let link = null, pipe = null, next = 1, closed = false, lead = -Infinity, tries = 0, again;
  const text = (res, code, s) => { if (res.headersSent) return res.destroy(); res.writeHead(code, { ...HEADERS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify({ error: s })); };
  const trust = trustOf(behindProxy), ip = (req) => group(addressOf(req, trust)), safe = (req) => vouched(req, trust) && req.headers['x-forwarded-proto'] === 'https';
  const server = http.createServer((req, res) => { try { answer(req, res); } catch (e) { log('request failed', e.message); text(res, 500, 'Something went wrong'); } });
  function answer(req, res) {
    if (safe(req)) res.setHeader('Strict-Transport-Security', 'max-age=15552000');
    const url = (req.url || '/').split('?')[0];
    if (url === '/health' && link?.readyState !== 1) return text(res, 503, 'The city is not open');
    if (url !== '/health' && !url.startsWith('/api/')) return file(req, res, url);
    const headers = Object.fromEntries(Object.entries(req.headers).filter(([k]) => !DROP.has(k))); headers['x-door'] = secret; headers['x-forwarded-for'] = ip(req); if (trust.n && atHome(ip(req))) headers['x-room'] = '1'; if (url === '/api/gate') headers['x-seen'] = JSON.stringify(judge(req, trust)); if (safe(req)) headers['x-forwarded-proto'] = 'https';
    const to = http.request({ host: base.hostname, port: base.port || 80, method: req.method, path: req.url, headers, timeout: 20000 }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
    to.on('timeout', () => to.destroy(new Error('slow'))); to.on('error', () => text(res, 503, 'The city is not open just now. Try again in a moment.')); req.on('error', () => to.destroy()); req.pipe(to);
  }
  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
  const refuse = (socket, code) => socket.end(`HTTP/1.1 ${code} ${http.STATUS_CODES[code]}\r\n\r\n`);
  server.on('upgrade', (req, socket, head) => {
    socket.on('error', () => {}); if ((req.url || '').split('?')[0] !== '/ws') { socket.destroy(); return; }
    let same = false; try { same = new URL(req.headers.origin).host === req.headers.host; } catch { /* no origin */ }
    if (!same) return refuse(socket, 403); if (link?.readyState !== 1) return refuse(socket, 503);
    const key = String(next++), s = { key, req, socket, head, ws: null, id: 0 }; inside.set(key, s); socket.on('close', () => { if (inside.delete(key)) pipe?.line(`x${key}`); });
    pipe.line(`o${key} ${JSON.stringify(req.headers.cookie || '')}`);
  });
  function come(s) {
    wss.handleUpgrade(s.req, s.socket, s.head, (ws) => {
      s.ws = ws; s.req = s.head = null; ws.alive = true; let count = 0, windowAt = Date.now(); ws.on('pong', () => { ws.alive = true; }); ws.on('error', () => {});
      ws.on('message', (raw) => {
        const now = Date.now(); if (now - windowAt > 1000) { windowAt = now; count = 0; } if (++count > 90) { if (count > 900) ws.close(1008, 'Too many messages'); return; } // after a pause many can arrive at once: skip those, and close only on a flood
        let m; try { m = JSON.parse(raw); } catch { return; }
        if (m?.t === 'ping') { ws.send(JSON.stringify({ t: 'pong', c: m.c, now: now + (lead === -Infinity ? 0 : lead) })); return; } // always the city's clock
        if (m?.t === 'see') { s.see = seeFrom(m); return; }
        pipe?.line(`m${s.key} ${JSON.stringify(m)}`);
      });
    });
  }
  function hear(l) {
    const i = l.indexOf(' '), key = l.slice(1, i < 0 ? undefined : i), rest = i < 0 ? '' : l.slice(i + 1), s = inside.get(key), kind = l[0];
    if (kind === 'f') { const f = JSON.parse(rest), d = f.now - Date.now(); lead = d > lead ? d : lead - 0.02; show(f, [...inside.values()].filter((q) => q.id && q.ws?.readyState === 1 && q.ws.bufferedAmount < 400000), (q, t) => q.ws.send(t)); return; }
    if (kind === 'a') { for (const q of inside.values()) if (q.id && q.key !== key && q.ws?.readyState === 1) q.ws.send(rest); return; }
    if (!s) return;
    if (kind === 's') { if (s.ws?.readyState === 1) s.ws.send(rest); } else if (kind === 'i') s.id = +rest; else if (kind === 'y') come(s);
    else if (kind === 'n') { inside.delete(key); refuse(s.socket, +rest || 401); } else if (kind === 'c') { inside.delete(key); const j = rest.indexOf(' '); if (s.ws) s.ws.close(+rest.slice(0, j), rest.slice(j + 1)); else s.socket.destroy(); }
  }
  function join() {
    const u = new URL('/link', base); u.protocol = 'ws:'; const w = (link = new WebSocket(u, { headers: { 'x-door': secret }, perMessageDeflate: false, maxPayload: 64 * 1024 * 1024 }));
    w.on('open', () => { tries = 0; pipe = new Pipe(w); lead = -Infinity; }); w.on('message', (raw) => { for (const l of String(raw).split('\n')) { try { hear(l); } catch (e) { log('door line failed', e.message); } } });
    w.on('error', (e) => { if (tries % 10 === 0) log('the door cannot reach the city:', e.message); });
    w.on('close', () => { pipe = null; for (const s of inside.values()) if (s.ws) s.ws.close(1012, 'The city is restarting'); else s.socket.destroy(); inside.clear(); if (!closed) again = setTimeout(join, Math.min(5000, 300 * 2 ** tries++)); });
  }
  join();
  const beat = setInterval(() => { for (const { ws } of inside.values()) { if (!ws) continue; if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 20000);
  await new Promise((ok, no) => { server.once('error', no); server.listen(port, host, ok); });
  return { server, port: server.address().port, inside, ready: () => link?.readyState === 1, async close() { closed = true; clearInterval(beat); clearTimeout(again); link?.close(); await new Promise((r) => { wss.close(); server.close(r); server.closeAllConnections?.(); }); } };
}

if (process.argv[1] && import.meta.filename === process.argv[1]) {
  const { CITY_URL, LINK_SECRET } = process.env; if (!CITY_URL || !LINK_SECRET) { console.error('A door needs CITY_URL (where the city runs, such as http://192.168.1.5:3000) and LINK_SECRET (the same words as the city has).'); process.exit(1); }
  if (!CITY_URL.startsWith('http://')) { console.error('CITY_URL starts with http:// . Keep the city and its doors on one private network.'); process.exit(1); }
  const d = await openDoor({ city: CITY_URL, secret: LINK_SECRET, port: Number(process.env.PORT) || 3000 }).catch((e) => { console.error(e.message); process.exit(1); });
  if (!process.send) console.log(`A door of the city is open on port ${d.port}`);
  for (const s of ['SIGINT', 'SIGTERM', 'disconnect']) process.on(s, () => { if (s === 'SIGINT' && process.send) return; d.close().finally(() => process.exit(0)); });
}
