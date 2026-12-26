import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import net from 'node:net'; import os from 'node:os'; import path from 'node:path';
import { city, Client, enter, put, bad } from './helpers.js';
import { openDb } from '../server/db.js';
import { MIGRATIONS } from '../server/migrations.js';

// a mail server that only listens and remembers
const inbox = []; let refuse = false;
const smtp = net.createServer((s) => { let data = null, m = {}; s.setEncoding('utf8'); s.on('error', () => {}); s.write('220 test\r\n'); let buf = ''; s.on('data', (d) => { buf += d; for (let i; (i = buf.indexOf('\r\n')) >= 0;) { const l = buf.slice(0, i); buf = buf.slice(i + 2); if (data) { if (l === '.') { m.body = data.join('\n'); m.text = Buffer.from(m.body.split('\n\n').slice(1).join(''), 'base64').toString(); inbox.push(m); m = {}; data = null; s.write('250 ok\r\n'); } else data.push(l); } else if (/^EHLO/.test(l)) s.write('250-test\r\n250 SIZE 1000000\r\n'); else if (/^RCPT/.test(l)) { m.to = l; s.write(refuse ? '550 no\r\n' : '250 ok\r\n'); } else if (/^DATA/.test(l)) { data = []; s.write('354 go\r\n'); } else if (/^QUIT/.test(l)) s.end('221 bye\r\n'); else s.write('250 ok\r\n'); } }); });
const mailFor = async (to) => { for (let k = 0; k < 60; k++) { const i = inbox.findIndex((m) => m.to.includes(to)); if (i >= 0) return inbox.splice(i, 1)[0]; await new Promise((r) => setTimeout(r, 50)); } throw new Error(`no mail for ${to}`); };
const tokenIn = (m) => /#(?:reset|verify)=([\w-]+)/.exec(m.text)[1];
let c, owner; const notice = (m) => m.t === 'notice';
before(async () => { await new Promise((r) => smtp.listen(0, '127.0.0.1', r)); c = await city({ mail: { url: `smtp://127.0.0.1:${smtp.address().port}`, from: 'The City <city@example.org>', site: 'https://city.example.org' } }); owner = await enter(c, 'owner', 'Own Er'); });
after(async () => { await c.app.close(); smtp.close(); });
const act = (k, o) => k.ask({ t: 'modAct', ...o }, (m) => m.t === 'toast' && (m.kind === 'good' || m.kind === 'bad'));

test('joining needs the rules accepted and a sensible email', async () => {
  assert.equal((await c.signUp('no_rules', 'No Rules', { agree: false })).status, 400); assert.equal((await c.signUp('bad_mail', 'Bad Mail', { email: 'x@y' })).status, 400); assert.equal((await c.signUp('bad_mail', 'Bad Mail', { email: 'a@b.com\r\nBcc: z@z.com' })).status, 400);
});
test('email: confirmed by link, then a forgotten password is replaced once and old sessions end', async () => {
  const k = await enter(c, 'mailer', 'Mai Ler'); const acc = (b) => c.post('/api/account', b, { Cookie: k.cookie });
  assert.equal((await acc({ what: 'email', email: 'mai@example.com', password: 'nope' })).status, 400); assert.equal((await c.post('/api/account', { what: 'close' })).status, 401);
  assert.equal((await acc({ what: 'email', email: 'mai@example.com', password: 'correct horse' })).status, 200); const v = await mailFor('mai@example.com'); assert.match(v.body, /^From: The City <city@example.org>/); assert.match(v.text, /https:\/\/city\.example\.org\/#verify=/);
  await c.post('/api/forgot', { who: 'mailer' }); await new Promise((r) => setTimeout(r, 200)); assert.equal(inbox.length, 0, 'no password mail to an address nobody confirmed');
  const told = k.wait('account'); assert.equal((await c.post('/api/verify', { token: tokenIn(v) })).status, 200); assert.equal((await told).ok, true); assert.equal((await c.post('/api/verify', { token: tokenIn(v) })).status, 400);
  for (const who of ['MAILER', 'mai@example.com', 'nobody at all']) assert.deepEqual((await c.post('/api/forgot', { who })).body, { ok: true });
  await mailFor('mai@example.com'); const r2 = await mailFor('mai@example.com'); const token = tokenIn(r2); const [row] = await c.db.q("SELECT hash FROM tokens WHERE kind = 'reset'"); assert.notEqual(row.hash, token);
  assert.equal((await c.post('/api/reset', { token, password: 'short' })).status, 400); const bye = k.closed; assert.equal((await c.post('/api/reset', { token, password: 'battery staple' })).status, 200); assert.equal(await bye, 4001); assert.equal((await c.post('/api/reset', { token, password: 'another one' })).status, 400);
  assert.equal((await c.post('/api/login', { username: 'mailer', password: 'correct horse' })).status, 400); assert.equal((await c.post('/api/login', { username: 'mailer', password: 'battery staple' })).status, 200); await assert.rejects(new Client(c.base, k.cookie).open, /401/);
});
test('two citizens cannot both confirm one address', async () => {
  const a = await c.signUp('twin_a', 'Twin Aa', { email: 'twin@example.com' }), b = await c.signUp('twin_b', 'Twin Bb', { email: 'Twin@example.com' }); assert.equal(a.status + b.status, 400); const m = [await mailFor('twin@example.com'), await mailFor('Twin@example.com')];
  assert.equal((await c.post('/api/verify', { token: tokenIn(m[0]) })).status, 200); assert.equal((await c.post('/api/verify', { token: tokenIn(m[1]) })).status, 400);
});
test('changing the password signs other devices out; closing the account erases who it was', async () => {
  const r = await c.signUp('leaver', 'Lea Ver', { email: 'lea@example.com' }); const other = (await c.post('/api/login', { username: 'leaver', password: 'correct horse' })).cookie, acc = (b) => c.post('/api/account', b, { Cookie: r.cookie }); assert.equal((await acc({ what: 'password', password: 'correct horse', next: 'new password 1' })).status, 200);
  const me = async (cookie) => (await (await fetch(`${c.base}/api/me`, { headers: { Cookie: cookie } })).json()).me; assert.equal(await me(other), null); assert.equal((await me(r.cookie)).name, 'Lea Ver');
  assert.equal((await acc({ what: 'close', password: 'new password 1' })).status, 200); assert.equal(await me(r.cookie), null); const [row] = await c.db.q('SELECT name, username, email FROM citizens WHERE id = $1', [r.body.id]); assert.deepEqual(row, { name: 'Former citizen', username: `closed ${r.body.id}`, email: null }); assert.equal((await c.signUp('leaver', 'New Leaver')).status, 200);
  assert.equal((await c.post('/api/account', { what: 'close', password: 'correct horse' }, { Cookie: owner.cookie })).status, 400);
});
test('blocking works both ways, for near, city and team chat', async () => {
  const a = await enter(c, 'blocker', 'Blo Cker'), b = await enter(c, 'pest', 'Pe St'); put(c, a, 0, 30); put(c, b, 1, 30);
  await b.ask({ t: 'chat', text: 'one' }, 'chat'); await a.ask({ t: 'block', id: b.id, on: true }, (m) => m.t === 'me' && m.blocks.includes(b.id)); const n = a.log.filter((m) => m.t === 'chat').length;
  for (const ch of ['near', 'city']) { await b.ask({ t: 'chat', text: 'two', ch }, 'chat'); await a.ask({ t: 'chat', text: 'three', ch }, 'chat'); } assert.equal(a.log.filter((m) => m.t === 'chat' && m.id === b.id).length, n); assert.ok(!b.log.some((m) => m.text === 'three'));
  await a.close(); const r = await c.post('/api/login', { username: 'blocker', password: 'correct horse' }), a2 = new Client(c.base, r.cookie), me = a2.wait('me'); await a2.open; assert.deepEqual((await me).blocks, [b.id], 'kept after coming back'); await a2.ask({ t: 'block', id: b.id, on: false }, (m) => m.t === 'me' && !m.blocks.length); await a2.close(); await b.close();
});
test('reports reach the moderators with the lines the reporter saw, and the reporter gets an answer', async () => {
  const a = await enter(c, 'victim', 'Vic Tim'), b = await enter(c, 'rude', 'Ru De'), far = await enter(c, 'far', 'Fa Raway'); put(c, a, 0, 30); put(c, b, 1, 30); put(c, far, 200, 200);
  await a.ask({ t: 'modOpen' }, bad); b.send({ t: 'chat', text: 'You smell' }); await a.wait('chat'); await far.ask({ t: 'chat', text: 'private talk' }, 'chat');
  await a.ask({ t: 'report', id: b.id, kind: 'insult', text: 'x' }, bad); await a.ask({ t: 'report', id: 9999, kind: 'insult', text: 'who is this' }, bad); await a.ask({ t: 'report', id: b.id, kind: '__proto__', text: 'who is this' }, bad);
  const ping = owner.wait((m) => m.t === 'me' && m.reports === 1); await a.ask({ t: 'report', id: b.id, kind: 'insult', text: 'Rude for no reason' }, (m) => m.t === 'toast' && m.kind === 'good'); await ping;
  const mod = await owner.ask({ t: 'modOpen' }, 'mod'); assert.equal(mod.reports.length, 1); assert.deepEqual(mod.reports[0].evidence.map((l) => l.text), ['You smell']); const got = a.wait(notice); owner.send({ t: 'modClose', id: mod.reports[0].id, answer: 'We spoke to them.' }); assert.equal((await got).text, 'We spoke to them.');
  await a.close(); await b.close(); await far.close();
});
test('moderators: warn, mute, rename, remove; never each other, and only the owner appoints them', async () => {
  const m = await enter(c, 'helper', 'Hel Per'), m2 = await enter(c, 'helper2', 'Hel Pertwo'), b = await enter(c, 'trouble', 'Trou Ble'); assert.equal((await act(m, { what: 'warn', id: b.id, note: 'stop that' })).kind, 'bad');
  for (const k of [m, m2]) { const up = k.wait((q) => q.t === 'me' && q.role === 'mod'); await act(owner, { what: 'role', id: k.id, role: 'mod', note: 'Helps a lot' }); await up; }
  assert.equal((await act(m, { what: 'role', id: b.id, role: 'mod' })).kind, 'bad'); assert.equal((await act(m, { what: 'mute', id: m2.id, mins: 10 })).kind, 'bad'); assert.equal((await act(m, { what: 'ban', id: owner.id, mins: 10, note: 'coup' })).kind, 'bad'); assert.equal((await act(m, { what: 'link', id: b.id })).kind, 'bad'); assert.equal((await act(m, { what: 'constructor', id: b.id })).kind, 'bad');
  const w = b.wait(notice); await act(m, { what: 'warn', id: b.id, note: 'Please stop shouting' }); assert.equal((await w).text, 'Please stop shouting');
  await act(m, { what: 'mute', id: b.id, mins: 10 }); assert.match((await b.ask({ t: 'chat', text: 'hey' }, bad)).text, /muted/); await act(m, { what: 'unmute', id: b.id }); await b.ask({ t: 'chat', text: 'hey' }, 'chat');
  const rn = b.wait('renamed'); await act(m, { what: 'rename', id: b.id, name: 'Calm Person' }); assert.equal((await rn).name, 'Calm Person'); assert.equal((await act(m, { what: 'ban', id: b.id, mins: 0, note: 'for ever' })).kind, 'bad');
  const gone = b.closed; await act(m, { what: 'ban', id: b.id, mins: 60, note: 'Kept shouting' }); assert.equal(await gone, 4001); const l = await c.post('/api/login', { username: 'trouble', password: 'correct horse' }); assert.equal(l.status, 400); assert.match(l.body.error, /Kept shouting/); await assert.rejects(new Client(c.base, b.cookie).open, /401/);
  await act(m, { what: 'unban', id: b.id }); assert.equal((await c.post('/api/login', { username: 'trouble', password: 'correct horse' })).status, 200);
  const f = await m.ask({ t: 'modFind', q: 'Calm' }, 'found'); assert.equal(f.list[0].id, b.id); assert.ok(f.list[0].history.length >= 5); assert.ok(!('pass' in f.list[0]) && !('email' in f.list[0])); assert.equal((await m.ask({ t: 'modFind', q: '%' }, 'found')).list.length, 0);
  const link = await owner.ask({ t: 'modAct', what: 'link', id: b.id, note: 'Forgot it' }, 'link'); assert.equal((await c.post('/api/reset', { token: link.path.split('=')[1], password: 'fresh password' })).status, 200); await m.close(); await m2.close();
});
test('word list: hidden in chat, refused in names; the owner writes the rules', async () => {
  const a = await enter(c, 'talker', 'Tal Ker'); await a.ask({ t: 'cityRules', rules: ['x'], words: [], minAge: 18 }, bad); const r = a.wait('rules'); owner.send({ t: 'cityRules', rules: ['Be nice', ''], words: ['Turnip', '('], minAge: 16 }); assert.deepEqual((await r).rules, ['Be nice']);
  assert.equal((await a.ask({ t: 'chat', text: 'you TURNIP (really)' }, 'chat')).text, 'you ****** (really)'); assert.equal((await c.signUp('mr_turnip', 'Fine Name')).status, 400); const me = await (await fetch(`${c.base}/api/me`)).json(); assert.equal(me.city.minAge, 16); await a.close();
});
test('a city saved by the first version opens with everything in it, and opens again', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-old-')); const { PGlite } = await import('@electric-sql/pglite'); fs.mkdirSync(dir, { recursive: true }); const old = await PGlite.create(path.join(dir, 'city')); await old.exec(MIGRATIONS[0]);
  await old.exec("INSERT INTO citizens (id, username, username_key, pass, name, look, money, x, z) VALUES (1, 'First', 'first', 'a:b', 'First One', 'citizen_f1', 4321, 12, 30); INSERT INTO plots (idx, citizen_id, name) VALUES (0, 1, 'Mango Villa'); INSERT INTO pieces (plot, t, x, z, l, r, c, w, d, paid) VALUES (0, 'wall_brick', 1, 1, 0, 0, 0, 0, 0, 32); UPDATE city SET next_citizen = 2, next_plot = 1;"); await old.close();
  for (let k = 0; k < 2; k++) { const db = await openDb({ url: '', dir }); const [r] = await db.q('SELECT c.money, c.role, p.name FROM citizens c JOIN plots p ON p.citizen_id = c.id'); assert.deepEqual(r, { money: 4321, role: 'citizen', name: 'Mango Villa' }); assert.equal((await db.q('SELECT id FROM migrations')).length, MIGRATIONS.length); await db.close(); } fs.rmSync(dir, { recursive: true });
});
