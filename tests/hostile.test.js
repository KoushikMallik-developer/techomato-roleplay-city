// Visitors who send nonsense: the city answers, or hangs up on them, and goes on for everyone else.
import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { openDoor } from '../server/door.js';
import { city, enter, until } from './helpers.js';

const raw = (port, bytes) => new Promise((ok) => { const s = net.connect(port, '127.0.0.1', () => s.write(bytes)); let d = ''; s.on('data', (x) => { d += x; }); s.on('error', () => {}); s.on('close', () => ok(d.split('\r\n')[0])); setTimeout(() => { s.destroy(); ok(d.split('\r\n')[0] || 'no answer'); }, 3000).unref(); });
const get = (port, path, how = 'GET') => raw(port, `${how} ${path} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`);
// every character once, alone and inside a path, short names and very long ones
const PATHS = ['/', '//', '/.', '/..', '/api/', '/api/__proto__', '/assets/', '/js/', '*', '/health/x', ...Array.from({ length: 256 }, (_, i) => `/%${i.toString(16).padStart(2, '0')}`), ...['', '/assets', '/js', '/api', '/ws'].flatMap((a) => [`${a}/%2e%2e/%2e%2e/package.json`, `${a}/x%00.png`, `${a}/${'n'.repeat(200)}`, `${a}/${'n'.repeat(4000)}.js`, `${a}/${'d/'.repeat(2500)}x`])];

test('no address on the web server stops the city, and none leads out of its folders', async (t) => {
  const faults = [], on = (e) => faults.push(e); process.on('uncaughtException', on); const c = await city({ link: 'a word that only this test uses' }), door = await openDoor({ city: c.base, secret: 'a word that only this test uses', port: 0, host: '127.0.0.1', log: () => {} }); await until(() => door.ready()); t.after(async () => { process.off('uncaughtException', on); await door.close(); await c.app.close(); });
  for (const port of [c.app.port, door.port]) for (let i = 0; i < PATHS.length; i += 40) { const got = await Promise.all(PATHS.slice(i, i + 40).map((p) => get(port, p))); got.forEach((g, k) => assert.match(g, /^HTTP\/1\.1 (200|400|404|405|403|431|503)/, `${PATHS[i + k].slice(0, 60)}: ${g}`)); }
  for (const how of ['HEAD', 'POST', 'PUT', 'DELETE', 'OPTIONS']) assert.match(await get(c.app.port, '/x', how), /^HTTP\/1\.1 \d/);
  const text = await (await fetch(`${c.base}/%2e%2e/%2e%2e/package.json`)).text(); assert.ok(!text.includes('"techomato-citizens"')); assert.equal((await fetch(`${c.base}/health`)).status, 200); assert.deepEqual(faults, []);
});
