// The real page against a real server: sign up, enter the city, open every window, press every tab. Anything that breaks on the way fails the test.
// React runs in jsdom and the graphics card is a pretend one (visual/fakegl.js), so this finds broken code, not ugly pictures.
import { unpackLook } from '../shared/looks.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { JSDOM } from 'jsdom';
import { build } from 'esbuild';
import WebSocket from 'ws';
import { city, Client, until } from './helpers.js';
import { fakeCanvas } from './visual/fakegl.js';
import { PLACES } from '../shared/city.js';
import { DEPTS } from '../shared/jobs.js';
import { SHOPS } from '../server/systems/goods.js';

const ROOT = path.join(import.meta.dirname, '..'), wait = (ms) => new Promise((r) => setTimeout(r, ms)), errors = [];
const c = await city(), g = c.game; let S, game, set, jar = '';

/* ---------- a page without a browser ---------- */
const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: `${c.base}/`, pretendToBeVisual: false }), win = dom.window, doc = win.document;
const pen = () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'measureText' ? (t) => ({ width: String(t).length * 8 }) : k === 'getImageData' || k === 'createImageData' ? (a, b, w, h) => ({ width: w || a, height: h || b, data: new Uint8ClampedArray((w || a) * (h || b) * 4) }) : /^create/.test(String(k)) ? () => ({ addColorStop() {} }) : k === 'isPointInPath' ? () => false : () => undefined), set: (o, k, v) => { o[k] = v; return true; } });
win.Path2D = globalThis.Path2D = class { constructor() { return new Proxy(this, { get: (o, k) => (k in o ? o[k] : () => {}) }); } };
win.HTMLCanvasElement.prototype.getContext = function (t) { if (t === '2d') return (this._pen ||= Object.assign(pen(), { canvas: this })); this._gl ||= fakeCanvas(1280, 720).context; return this._gl; };
win.HTMLCanvasElement.prototype.toDataURL = () => 'data:,'; win.HTMLCanvasElement.prototype.requestPointerLock = () => Promise.resolve(); doc.exitPointerLock = () => {}; win.scrollTo = () => {};
Object.defineProperties(win, { innerWidth: { value: 1280 }, innerHeight: { value: 720 } });
for (const k of ['document', 'HTMLElement', 'HTMLIFrameElement', 'HTMLCanvasElement', 'Node', 'Element', 'Event', 'MouseEvent', 'KeyboardEvent', 'localStorage', 'sessionStorage', 'location', 'history', 'MutationObserver', 'HTMLInputElement', 'getComputedStyle', 'navigator', 'CustomEvent', 'ProgressEvent']) Object.defineProperty(globalThis, k, { value: win[k], configurable: true, writable: true });
globalThis.window = win; globalThis.self = globalThis; globalThis.ImageData ??= class { constructor(d, w, h) { Object.assign(this, { data: d, width: w, height: h }); } };
const img = { width: 4, height: 4, data: new Uint8ClampedArray(64), close() {} }; globalThis.createImageBitmap = async () => img; const make = doc.createElementNS.bind(doc); doc.createElementNS = (ns, n) => { const e = make(ns, n); if (n === 'img') { Object.defineProperties(e, { width: { value: 4 }, height: { value: 4 }, complete: { value: true } }); queueMicrotask(() => setTimeout(() => e.dispatchEvent(new win.Event('load')), 0)); } return e; };
globalThis.Image = class { width = 1; height = 1; complete = true; set src(v) { queueMicrotask(() => this.onload?.()); } }; const warn = console.warn; console.warn = (...a) => { if (!/image is incomplete/.test(String(a[0]))) warn(...a); };
globalThis.requestAnimationFrame = win.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 16); globalThis.cancelAnimationFrame = win.cancelAnimationFrame = clearTimeout;
globalThis.Request = class { constructor(u, o) { this.url = String(u?.url || u); Object.assign(this, o); } }; const real = globalThis.fetch;
globalThis.fetch = win.fetch = async (u, o = {}) => { const url = String(u?.url || u); if (url.startsWith('/assets')) { const f = path.join(ROOT, 'public', decodeURIComponent(url.split('?')[0])); if (!fs.existsSync(f)) { errors.push(`missing file ${url}`); return new Response('', { status: 404 }); } return new Response(fs.readFileSync(f)); } const r = await real(new URL(url, c.base), { ...o, headers: { ...o.headers, Cookie: jar, Origin: c.base } }); const k = r.headers.getSetCookie()[0]; if (k && url.startsWith('/')) jar = k.split(';')[0]; /* only what the page itself asks for */ return r; };
globalThis.WebSocket = class extends WebSocket { constructor(u) { super(u, { headers: { Cookie: jar, Origin: c.base } }); } };
const say = console.error; console.error = (...a) => { errors.push(a.map((x) => String(x?.stack || x)).join(' ').slice(0, 900)); }; win.addEventListener('error', (e) => errors.push(`page: ${e.message}`)); process.on('unhandledRejection', (e) => errors.push(`promise: ${e?.stack || e}`));

/* ---------- hands and eyes ---------- */
const $ = (q, t) => [...doc.querySelectorAll(q)].find((e) => !t || e.textContent.includes(t)), press = (e) => { e.dispatchEvent(new win.MouseEvent('mousedown', { bubbles: true })); e.dispatchEvent(new win.MouseEvent('mouseup', { bubbles: true })); e.click(); };
const type = (e, v) => { Object.getOwnPropertyDescriptor(win[e.tagName === 'TEXTAREA' ? 'HTMLTextAreaElement' : 'HTMLInputElement'].prototype, 'value').set.call(e, v); e.dispatchEvent(new win.Event('input', { bubbles: true })); };
const clean = (what) => { const l = errors.splice(0).filter((e) => !/^Not implemented: navigation/.test(e)); assert.deepEqual(l, [], what); };
const show = async (panel, target = null, more = {}) => { set({ panel, target, ...more }); await wait(45); const e = doc.querySelector('.veil, .panel, .tablet, .phone'); clean(`window ${panel} ${JSON.stringify(target)}`); assert.equal(S.panel, panel, `window ${panel} closed by itself: ${S.toasts.map((t) => t.text).join()}`); return e; };
// every tab and every row that opens something, but nothing that buys, sends or signs out
const tabs = async (what) => { const seen = new Set(); for (let k = 0; k < 24; k++) { const b = [...doc.querySelectorAll('[role=tab], .tabs button, .apps button, .panel nav button, .tablet nav button')].find((e) => !e.closest('.dock') && !seen.has(e.textContent) && !e.disabled); if (!b) break; seen.add(b.textContent); press(b); await wait(40); clean(`${what}, tab ${b.textContent}`); } return seen.size; };

test('a new citizen signs up and the city opens', { timeout: 60000 }, async () => {
  const out = path.join(ROOT, 'node_modules', `.screens-${process.pid}.mjs`); await build({ stdin: { contents: "export { state, set } from './client/src/store.js'; import { Game } from './client/src/game.js'; import './client/src/main.jsx'; const f = Game.prototype.start; Game.prototype.start = function () { globalThis.THE_GAME = this; f.call(this); }; export { WINDOWS } from './client/src/ui/Panels.jsx';", resolveDir: ROOT, loader: 'js' }, bundle: true, format: 'esm', platform: 'browser', outfile: out, jsx: 'automatic', loader: { '.css': 'empty', '.woff2': 'empty', '.woff': 'empty' }, define: { 'import.meta.env': '{}' }, logLevel: 'error' });
  let m; try { m = await import(out); } finally { fs.rmSync(out, { force: true }); } S = m.state; set = m.set; globalThis.WINDOWS = m.WINDOWS;
  await until(() => $('.gate'), 'the gate', 15000); clean('the gate'); // a look of one's own, made in the mirror before there is a city
  press($('.mylook .btn')); await until(() => $('.panel.mirror'), 'the mirror'); await until(() => !$('.stagewait'), 'the studio', 15000); for (const t of [...doc.querySelectorAll('.mirror .tabs button')]) { press(t); await wait(25); clean(`the mirror at the gate, ${t.textContent}`); } press($('.mirror .tabs button', 'Clothes')); press(await until(() => $('.mirror .heads button[aria-label="Hoodie"]'), 'the clothes')); await wait(30); press($('.mirror footer .btn', 'Surprise')); await wait(60); assert.ok(!$('.mirror footer .btn', 'Undo').disabled); press($('.mirror footer .btn', 'That is me')); await until(() => !$('.gateglass'), 'back at the form', 15000); await wait(60); clean('the mirror at the gate');
  const f = doc.querySelectorAll('.door input'); type(f[0], 'Olive Owner'); type(f[1], 'oliveowner'); type(f[2], 'correct horse'); press($('.agree input')); await wait(30); press($('.door .btn.big')); await until(() => { game = globalThis.THE_GAME; return S.loading >= 100; }, 'the city', 45000); await wait(200); clean('entering'); assert.equal(S.you.id, 1); assert.match(S.you.look, /^m[0-9a-z]+$/); assert.equal(S.you.wear.t, 'hoodie'); assert.ok(doc.querySelector('.hud')); assert.ok($('.panel h2', 'Welcome'));
});
test('every window opens, and every tab in it', { timeout: 60000 }, async () => {
  const p = g.players.get(1), b = await c.signUp('second', 'Sara Second'), k = new Client(c.base, b.cookie); await k.wait('calls'); const two = b.body.id; g.leaveRoom(p); p.role = 'owner'; await g.givePlot(1); await g.givePlot(1); await c.db.q("INSERT INTO items VALUES (1, 'bread', 3), (1, 'medikit', 1) ON CONFLICT DO NOTHING"); await g.reloadBag(p); await wait(100); clean('a home');
  const AIM = { person: two, report: two, duty: 'police', org: 'medical', homes: 'lots', room: null }; let n = 0;
  for (const w of Object.keys(globalThis.WINDOWS)) { await show(w, AIM[w] ?? null); n++; await tabs(`window ${w}`); if (w !== 'help') await show(w, null); set({ panel: null, target: null }); await wait(15); } assert.ok(n >= 35, `${n} windows`);
  // the places where the server answers first
  for (const [at, msg, w] of [[SHOPS[0].front, { t: 'shop', id: 0 }, 'shop'], [PLACES.agency.desk, { t: 'agency', kind: 'flats', page: 0 }, 'agency'], [PLACES.gov.licence, { t: 'cityhall' }, 'city']]) { g.place(p, at.x, at.z); game.net.send(msg); await wait(120); await show(w); await tabs(w); }
  for (const w of ['mod', 'phone']) { await show(w); await wait(120); await tabs(w); if (w === 'mod') { game.net.send({ t: 'admSee', id: two }); await wait(150); clean('a citizen in the admin panel'); } } set({ panel: null }); await k.close();
});
test('the mirror in the city: a new look is paid, shown to all, and closes the mirror', { timeout: 30000 }, async () => {
  const p = g.players.get(1), was = S.you.look, cash = p.money; g.leaveRoom(p); g.place(p, PLACES.gov.licence.x, PLACES.gov.licence.z); await wait(100); await show('mirror'); await until(() => game.booth, 'the studio'); assert.ok($('.mirror footer .btn', 'Look like this').disabled); press($('.mirror .tabs button', 'Hair')); const other = unpackLook(was).hair === 'mohawk' ? 'Quiff' : 'Mohawk'; /* first looks are drawn by lot, so it may be there already */ press(await until(() => $(`.mirror .heads button[aria-label="${other}"]`), 'the hair')); await until(() => !$('.mirror footer .btn', 'Look like this').disabled, 'a new look to pay'); press($('.mirror footer .btn', 'Look like this')); await until(() => S.panel === null, 'the mirror closes'); assert.notEqual(S.you.look, was); assert.equal(p.look, S.you.look); assert.equal(p.money, cash - 250); await until(() => game.booth === null, 'the studio closes'); clean('a new look');
});
test('the coordinate line shows on the play screen and never over a window', { timeout: 30000 }, async () => {
  set({ panel: null, target: null, coords: true }); await until(() => $('.coords'), 'the line'); assert.match($('.coords').textContent, /X -?\d+\.\d .*Y -?\d+\.\d .*Z -?\d+\.\d/s);
  for (const w of ['map', 'garage', 'mod']) { await show(w); assert.equal($('.coords'), undefined, `over ${w}`); set({ panel: null }); await wait(30); assert.ok($('.coords'), `back after ${w}`); }
  const was = S.me; set({ me: { ...S.me, role: 'citizen' } }); await wait(30); assert.equal($('.coords'), undefined, 'not for citizens'); set({ me: was, coords: false }); clean('coordinates');
});
test('the owner reads in Admin whether the city can tell players apart', async () => { await show('mod'); await until(() => $('.adm section h4', 'told apart'), 'the line about addresses'); assert.ok($('.adm section .note', 'TRUST_PROXY')); set({ panel: null }); clean('the line about addresses'); });
test('the trunk: things go over with a press, both ways', { timeout: 30000 }, async () => {
  const p = g.players.get(1); g.leaveRoom(p); await c.db.q("INSERT INTO items VALUES (1, 'bread', 3) ON CONFLICT (citizen_id, item) DO UPDATE SET qty = 3"); await g.reloadBag(p); const [r] = await c.db.q("INSERT INTO cars (citizen_id, type, color) VALUES (1, 'suv', 2) RETURNING id"); p.garage = await g.carsOf(1); await g.loadKeys(p); const v = g.carOnRoad(p, p.garage.find((x) => x.id === Number(r.id)), { x: 0, z: 40, h: 0 }); g.place(p, 0, 40 - 2.6); await wait(200);
  await show('trunk', { v: v.id }); await until(() => S.trunk && $('.stow'), 'the trunk'); const side = (n) => $(`.stow[aria-label="${n}"]`); press([...side('Your inventory').querySelectorAll('.square')].find((b) => b.textContent.includes('Fresh bread'))); await until(() => S.trunk.items.bread === 1, 'one in'); press($('.choices button', 'All of it')); await wait(30); press([...side('Your inventory').querySelectorAll('.square')].find((b) => b.textContent.includes('Fresh bread'))); await until(() => S.trunk.items.bread === 3 && !S.bag.bread, 'all in'); press(side('Trunk').querySelector('.square')); await until(() => S.bag.bread === 3, 'all out'); clean('the trunk');
  g.place(p, 0, 80); await until(() => S.panel === null, 'it closes when one walks away'); set({ plea: { v: v.id, by: 2, name: 'Cop', car: 'Norvik', left: 5000 } }); await until(() => $('.ask', 'look into the trunk')); press($('.ask button', 'No')); await wait(40); assert.equal(S.plea, null); set({ trunk: { key: 'car 1', name: 'A car', items: { bread: 2 }, space: 30, search: 'order' }, panel: 'trunk', target: null }); await wait(40); assert.ok($('.stow .square').disabled); set({ panel: null }); await wait(20); g.putAway(v); await wait(40); S.toasts.length = 0; clean('the police');
});
test('every service: its desk, its tablet and every page on it', { timeout: 60000 }, async () => {
  const p = g.players.get(1); for (const d of Object.keys(DEPTS)) { const q = PLACES[d].duty; p.breath = 60; g.place(p, q.x, q.z); await show('duty', d); game.net.send({ t: 'duty', dept: d }); await until(() => S.me.dept === d, `on duty: ${d}`); await wait(40); clean(`on duty: ${d}`); await show('jobs'); await tabs(`tablet of ${d}`); await show('org', d); set({ panel: null }); p.breath = 60; game.net.send({ t: 'duty' }); await until(() => !S.me.dept, 'off duty'); await c.db.q('DELETE FROM members WHERE citizen_id = 1'); p.org = null; } clean('all services');
});
test('trading, building, a car, a room and being knocked out', { timeout: 60000 }, async () => {
  const p = g.players.get(1), b = await c.signUp('third', 'Tom Third'), k = new Client(c.base, b.cookie); await k.wait('calls'); const q = g.players.get(b.body.id); g.leaveRoom(q); g.place(p, 0, 30); g.place(q, 1.5, 30); await wait(150);
  k.send({ t: 'dealAsk', id: 1 }); await until(() => S.deal, 'a trade'); await wait(40); clean('asked to trade'); game.net.send({ t: 'dealYes' }); await until(() => S.deal?.live, 'trading'); await wait(1000); clean('trading'); press($('.panel .btn', 'I agree')); await wait(80); clean('agreeing'); assert.equal(S.deal?.ok, true); game.net.send({ t: 'dealNo' }); await until(() => !S.deal, 'the end of it');
  const v = g.addCar({ type: 'hatch', x: 47.5, z: 40, h: 0, owner: 1 }); g.place(p, 45.5, 40); await wait(100); game.net.send({ t: 'enter', v: v.id }); await until(() => game.drive, 'driving'); game.key('KeyW', true); await wait(600); await until(() => Math.hypot(v.x - 47.5, v.z - 40) > 0.3, 'the car moved'); game.key('KeyW', false); clean('driving'); game.net.send({ t: 'exit' }); await until(() => !game.drive, 'out');
  const h = [...p.plots][0], { homeGate } = await import('../shared/homes.js'), at = homeGate(h); g.place(p, at.x, at.z); await wait(300); set({ panel: null }); game.openBuild(h); await until(() => S.build, 'building'); await wait(120); clean('building'); await tabs('building'); game.closeBuild?.(); set({ build: null }); await wait(60); clean('done building');
  g.hurt(p, 500, null, 'a test'); await until(() => S.me.downed, 'knocked out'); await wait(150); clean('knocked out'); await k.close();
});
test('a window that breaks closes with a word, and the game goes on', { timeout: 20000 }, async () => {
  await g.setConf; const p = g.players.get(1); p.downLeft = 0.01; await until(() => !S.me.downed, 'the hospital', 8000); const logged = [], log = g.log; g.log = (...a) => logged.push(a.join(' ')); set({ panel: 'wallet', ledger: [{ get reason() { throw new Error('made up fault'); } }] }); await wait(120); assert.equal(S.panel, null); assert.ok(S.toasts.some((t) => /had a problem/.test(t.text))); assert.ok(errors.splice(0).some((e) => /made up fault/.test(e))); assert.ok(doc.querySelector('.hud')); await until(() => logged.some((l) => /made up fault/.test(l)), 'told the city'); g.log = log; set({ ledger: [] }); await show('wallet'); set({ panel: null });
  game.on({ t: 'chat', get id() { throw new Error('made up message'); } }); const t = game.t; await wait(150); assert.ok(game.t > t, 'the picture goes on'); assert.ok(errors.splice(0).every((e) => /made up/.test(e)));
});
test('round the city again and again: what was left behind is given back', { timeout: 60000 }, async () => {
  const p = g.players.get(1), spots = [['gov', 'door'], ['medical', 'door'], ['police', 'door'], ['fire', 'door'], ['school', 'door'], ['roads', 'duty'], ['utility', 'duty'], ['transport', 'duty']].map(([k, d]) => PLACES[k][d] || PLACES[k].duty), info = () => { const o = { ...game.renderer.info.memory, things: 0 }; game.scene.traverse(() => o.things++); return o; }, l = []; g.leaveRoom(p);
  for (let round = 0; round < 4; round++) { for (const s of spots) { g.place(p, s.x, s.z); await wait(260); } g.place(p, 0, 30); for (let k = 0, was = -1; k < 30 && (was !== game.renderer.info.memory.geometries || game.city.jobs.list.length); k++) { was = game.renderer.info.memory.geometries; await wait(400); } l.push(info()); } clean('round the city'); if (process.env.SAY) say(JSON.stringify(l));
  for (const k of ['geometries', 'textures', 'things']) assert.ok(l[3][k] <= Math.max(l[0][k], l[1][k]) * 1.1 + 20, `${k}: ${l.map((x) => x[k])}`);
});
test.after(async () => { console.error = say; game?.stop?.(); await c.app.close(); setTimeout(() => process.exit(), 300).unref(); });
