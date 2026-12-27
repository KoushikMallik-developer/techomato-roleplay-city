// The way in: addresses nobody can make up, guessing that leads nowhere, names that fool nobody, and headers that keep other sites out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { city } from './helpers.js';
import { addressOf, atHome, group, hopsOf, Limiter, Turnstile } from '../server/visitors.js';
import { citizenName } from '../server/auth.js';

const from = (peer, xff, hops, more = {}) => addressOf({ socket: { remoteAddress: peer }, headers: { ...(xff && { 'x-forwarded-for': xff }), ...more } }, hops);
test('where a visitor comes from is what the proxy next to us wrote, not what the visitor sent', () => {
  assert.equal(from('10.0.0.2', '1.2.3.4', 0), '10.0.0.2', 'without a proxy the header means nothing'); assert.equal(from('10.0.0.2', '1.2.3.4', 1), '1.2.3.4'); assert.equal(from('10.0.0.2', '6.6.6.6, 1.2.3.4', 1), '1.2.3.4', 'a made-up first entry'); assert.equal(from('10.0.0.2', '1.2.3.4, 172.18.0.5', 1), '1.2.3.4', 'a second program on the same machine'); assert.equal(from('10.0.0.2', '6.6.6.6, 1.2.3.4, 162.158.1.1', 2), '1.2.3.4', 'two proxies');
  assert.equal(from('10.0.0.2', '172.18.0.5', 1, { 'cf-connecting-ip': '1.2.3.4' }), '1.2.3.4'); assert.equal(from('10.0.0.2', '172.18.0.5', 1), '172.18.0.5'); assert.equal(from('::ffff:10.0.0.2', '', 1), '10.0.0.2'); assert.equal(from('10.0.0.2', 'rubbish, <b>', 1), '10.0.0.2'); assert.deepEqual([undefined, '', '0', '1', '2', 'yes', true, '99', '-1', '1.5'].map(hopsOf), [0, 0, 0, 1, 2, 0, 1, 5, 0, 0]);
  assert.equal(group('2001:db8:1:2:3:4:5:6'), group('2001:db8:1:2::9')); assert.notEqual(group('2001:db8:1:2::9'), group('2001:db8:1:3::9')); assert.equal(group('9.9.9.9'), '9.9.9.9'); for (const a of ['127.0.0.1', '10.1.1.1', '192.168.1.9', '172.20.0.1', '::1', 'fd00::1']) assert.ok(atHome(a), a); for (const a of ['8.8.8.8', '172.40.0.1', '2001:db8::1']) assert.ok(!atHome(a), a);
});
test('limits forget the old, never grow, and heavy work waits in line', async () => {
  const l = new Limiter(3, 60000); assert.deepEqual([1, 2, 3, 4, 5].map(() => l.hit('a')), [true, true, true, false, false]); for (let k = 0; k < 1000; k++) l.hit('a'); assert.ok(l.m.get('a').length <= 4); assert.ok(l.hit('b')); l.clear('a'); assert.ok(l.hit('a'));
  const t = new Turnstile(2, 3); let now = 0, most = 0; const job = async () => { most = Math.max(most, ++now); await new Promise((r) => setTimeout(r, 10)); now--; return 1; }, r = await Promise.allSettled(Array.from({ length: 8 }, () => t.through(job, new Error('full')))); assert.equal(most, 2); assert.equal(r.filter((x) => x.status === 'fulfilled').length, 5); assert.equal(t.busy, 0); assert.equal(await t.through(job, null), 1);
});
const send = (c, path, body, headers = {}) => fetch(c.base + path, { method: 'POST', headers: { Origin: c.base, ...headers }, body: JSON.stringify(body) }), cookies = (r) => r.headers.getSetCookie().map((k) => k.split(';')[0]).join('; ');
test('guessing at one account from many places ends, and its owner still gets in from a device they used', async () => {
  const c = await city({ behindProxy: '1', limits: { guesses: 8 } }), who = { username: 'victim', password: 'correct horse' }, r = await send(c, '/api/register', { ...who, name: 'Vic Tim', look: 'citizen_m1', agree: true }, { 'X-Forwarded-For': '5.5.5.5' }), known = cookies(r); assert.match(known, /tc_known=1\./); let n = 0, at = 0;
  for (let k = 0; k < 14; k++) { const x = await send(c, '/api/login', { ...who, password: `guess ${k}` }, { 'X-Forwarded-For': `7.7.7.${k}` }); if (x.status === 429) at ||= k; else n++; } assert.equal(n, 8); assert.equal(at, 8);
  assert.equal((await send(c, '/api/login', who, { 'X-Forwarded-For': '7.7.8.1' })).status, 429, 'also with the right word, so a guesser learns nothing'); assert.equal((await send(c, '/api/login', who, { 'X-Forwarded-For': '7.7.8.2', Cookie: 'tc_known=1.' + 'A'.repeat(43) })).status, 429); const ok = await send(c, '/api/login', who, { 'X-Forwarded-For': '7.7.8.3', Cookie: known }); assert.equal(ok.status, 200);
  for (const k of ok.headers.getSetCookie()) assert.match(k, /HttpOnly; SameSite=(Lax|Strict)/); await c.app.close();
});
test('one place cannot try the whole city, or make citizens without end', async () => {
  const c = await city({ behindProxy: '1', limits: { wide: 6, signUps: 3 } }), h = { 'X-Forwarded-For': '6.6.6.6' }; const l = []; for (let k = 0; k < 9; k++) l.push((await send(c, '/api/login', { username: `user${k}`, password: 'summer time' }, h)).status); assert.deepEqual(l, [400, 400, 400, 400, 400, 400, 429, 429, 429]);
  const s = []; for (let k = 0; k < 5; k++) s.push((await send(c, '/api/register', { username: `many${k}`, password: 'correct horse', name: 'Many Faces', look: 'citizen_m1', agree: true }, { 'X-Forwarded-For': `2001:db8:1:1::${k}` })).status); assert.deepEqual(s, [200, 200, 200, 429, 429]); await c.app.close();
});
test('names that fool nobody', () => {
  for (const n of ['Asha Rao', "D'Arcy O'Neil", 'José Álvarez', 'आशा राव', 'বিশ্বজিৎ', 'Анна Петрова', 'Li Wei', 'Mo Mod', 'Olive Owner', 'நந்தினி']) assert.equal(citizenName(n), n.normalize('NFC'));
  for (const n of ['Admin', 'City Owner', 'The Moderator', 'moderator', 'Techomato Support', 'Аdmin Rao', 'ㅤㅤㅤ', 'As\u200Dha Rao', 'Z\u0310\u0310\u0310\u0310\u0310algo', '\u0301\u0301\u0301\u0301', 'A..', '   ', 'x'.repeat(40), 'Bob\u202Eevil', '<b>Bob</b>', null, {}]) assert.throws(() => citizenName(n), undefined, String(n));
});
test('passwords everybody guesses are refused, and every answer carries the headers', async () => {
  const c = await city(), reg = (password, username = 'pia_rao') => send(c, '/api/register', { username, password, name: 'Pia Rao', look: 'citizen_f1', agree: true }).then((r) => r.status); for (const p of ['password1', '12345678', 'aaaaaaaa', 'pia_rao1', 'QWERTY123', 'short']) assert.equal(await reg(p), 400, p); assert.equal(await reg('blue tram 7'), 200);
  for (const u of ['/', '/api/me', '/assets/ui/icon.svg', '/nothing.js']) { const r = await fetch(c.base + u); assert.match(r.headers.get('content-security-policy'), /script-src 'self'/); assert.equal(r.headers.get('x-content-type-options'), 'nosniff'); assert.equal(r.headers.get('strict-transport-security'), null); }
  for (const [ua, on] of [['Mozilla/5.0 (iPhone; CPU iPhone OS 15_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6 Mobile/15E148 Safari/604.1', true], ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1', false], ['Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36', false]]) assert.equal(/'unsafe-eval'/.test((await fetch(`${c.base}/`, { headers: { 'User-Agent': ua } })).headers.get('content-security-policy')), on, ua); await c.app.close();
  const s = await city({ behindProxy: '1' }), r = await fetch(`${s.base}/`, { headers: { 'X-Forwarded-Proto': 'https' } }); assert.match(r.headers.get('strict-transport-security'), /max-age/); await s.app.close();
});
test('a city whose proxy is not named yet still lets a crowd in, and says what to do', async () => {
  const said = [], c = await city({ limits: { wide: 2 }, log: (...a) => said.push(a.join(' ')) }), l = []; for (let k = 0; k < 6; k++) l.push((await send(c, '/api/login', { username: `user${k}`, password: 'summer time' }, { 'X-Forwarded-For': `9.9.9.${k}` })).status); assert.deepEqual(new Set(l), new Set([400])); assert.equal(said.filter((x) => /TRUST_PROXY=1/.test(x)).length, 1); await c.app.close();
});
