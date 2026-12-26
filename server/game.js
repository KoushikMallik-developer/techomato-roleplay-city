// The live city. The server owns everything that matters: who is where, what they own, which jobs are open and what they pay.
import { P, INNER, LANE, ROAD_HALF, PLACES, SPAWN, nodePos, nearNode, plotInfo, plotGate, plotAt, blockPlan, blockType, ringsFor, busyRings, placeName } from '../shared/city.js';
import { hold } from '../shared/edge.js';
import { DEPTS, TASKS, carOf, DESK_PAY, FEES, EMOTES, RULES, rankOf } from '../shared/jobs.js';
import { COUNCIL, fineFor } from '../shared/government.js';
import { WEARS, slowOf } from '../shared/goods.js';
import { ITEM, CAR_SPEC, CARS, LOOKS, CAR_SIZE, SEATS } from '../shared/catalog.js';
import { cleanPiece, problem, replaces } from '../shared/build.js';
import { BLUEPRINTS } from '../shared/blueprints.js';
import { show } from './crowd.js';
import * as bank from './bank.js';
import { Traffic } from './traffic.js';
import { SYSTEMS } from './systems/index.js';
import { Mailer } from './mail.js';
import { DEFAULTS } from '../shared/safety.js';

const { Refused } = bank;
const FOOT = 7.2; // fastest anyone runs, m/s
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const r2 = (v) => Math.round(v * 100) / 100;
const pickOf = (a) => a[Math.floor(Math.random() * a.length)];
const num = (v) => typeof v === 'number' && Number.isFinite(v);
const CASE_NAMES = ['Arjun Sen', 'Meera Das', 'Rahul Nair', 'Anita Roy', 'Kabir Shah', 'Leela Bose', 'Tara Pillai', 'Dev Malik', 'Nisha Rao', 'Omar Khan', 'Priya Iyer', 'Rohan Gupta'];
const CASE_KINDS = ['Building permit', 'Trading licence', 'Residence card', 'Parking permit'];

export class Game {
  constructor(db, { log = console.log, traffic = 1, mail } = {}) {
    this.mail = mail instanceof Mailer ? mail : new Mailer(mail); this.conf = { ...DEFAULTS }; this.policy = { ...COUNCIL };
    Object.assign(this, { db, log, trafficScale: traffic, players: new Map(), cars: new Map(), calls: new Map(), plots: new Map(), broken: new Set(), nextId: 1, tick: 0, spawnAt: {}, pop: 0, rings: 0, busy: 3 });
    this.traffic = new Traffic(this.broken);
  }
  // every part of the city beyond the basics lives in server/systems and joins in through these hooks
  async hook(name, ...a) { for (const s of SYSTEMS) if (s[name]) await s[name](this, ...a); }
  hookNow(name, ...a) { for (const s of SYSTEMS) if (s[name]) s[name](this, ...a); }
  async setConf(key, value) { await this.db.q('INSERT INTO settings (key, value) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO UPDATE SET value = $2::jsonb', [key, JSON.stringify(value)]); this.conf[key] = value; }
  async start(run = true) {
    for (const r of await this.db.q('SELECT key, value FROM settings')) this.conf[r.key] = r.value;
    await this.countCity(); await this.hook('start');
    this.last = Date.now();
    if (run) { this.timer = setInterval(() => { try { this.step(); } catch (e) { this.log('tick failed', e); } }, 100); this.saver = setInterval(() => this.saveAll().catch((e) => this.log('save failed', e.message)), 60000); }
    return this;
  }
  async stop() { clearInterval(this.timer); clearInterval(this.saver); await this.hook('stop'); await this.saveAll(); for (const p of this.players.values()) p.ws?.close(1001, 'The city is restarting'); }
  async countCity() {
    const [c] = await this.db.q('SELECT next_citizen, next_plot, treasury FROM city WHERE id = 1');
    this.pop = c.next_citizen - 1; this.plotCount = c.next_plot; this.treasury = c.treasury;
    const rings = ringsFor(this.plotCount);
    if (rings !== this.rings) { this.rings = rings; this.busy = busyRings(this.plotCount); this.all({ t: 'city', ...this.cityInfo() }); for (const p of this.players.values()) this.unstick(p); }
    this.traffic.resize(Math.round(0.8 * (2 * this.rings + 1) ** 2 * this.trafficScale), this.rings);
  }
  cityInfo() { return { ...this.govInfo(), rings: this.rings, pop: this.pop, treasury: this.treasury, plots: this.plotCount, duty: Object.fromEntries(Object.keys(DEPTS).map((d) => [d, this.onDuty(d).length])) }; }
  get now() { return Date.now() / 1000; }

  /* ---------- messages ---------- */
  send(p, m) { if (p.ws && p.ws.readyState === 1) p.ws.send(JSON.stringify(m)); }
  all(m, except) { const s = JSON.stringify(m); for (const p of this.players.values()) if (p !== except && p.ws?.readyState === 1 && !p.ws.door) p.ws.send(s); this.links?.cast(s, except?.ws); }
  toast(p, text, kind = 'info') { this.send(p, { t: 'toast', text, kind }); }
  notice(p, title, text) { this.send(p, { t: 'notice', title, text }); }
  // reaches a citizen now, or the next time they come in
  async tell(id, title, text) { const p = this.players.get(id); if (p) this.notice(p, title, text); else await this.db.q('INSERT INTO notices (citizen_id, title, body) VALUES ($1, $2, $3)', [id, title, text]); }
  // work for one citizen that must not overlap with their own messages
  later(p, fn, what = 'work') { p.queue = p.queue.then(fn).catch((e) => { if (e instanceof Refused) this.toast(p, e.message, 'bad'); else this.log(`${what} failed`, e); }); return p.queue; }
  card(p) { const c = { id: p.id, name: p.name, look: p.look, dept: p.dept, plot: p.plot, rank: p.dept ? rankOf(p.done[p.dept] || 0) : 0 }; this.hookNow('card', p, c); return c; }
  me(p) { const m = { t: 'me', money: p.money, hp: Math.round(p.hp), dept: p.dept, post: p.post || null, done: p.done, wanted: p.wanted, task: p.task, downed: p.downed ? { since: p.downed, helper: this.onDuty('medical').length > 0 } : null, cars: p.garage }; this.hookNow('me', p, m); this.send(p, m); }

  /* ---------- arriving and leaving ---------- */
  async join(id, ws) {
    const [c] = await this.db.q('SELECT c.*, p.idx AS plot, p.name AS home, p.locked FROM citizens c JOIN plots p ON p.citizen_id = c.id WHERE c.id = $1', [id]);
    if (!c || c.closed) throw new Refused('No such citizen');
    const old = this.players.get(id);
    if (old) { this.send(old, { t: 'bye', text: 'You signed in somewhere else' }); await this.leave(old, true); }
    const done = Object.fromEntries((await this.db.q('SELECT dept, done FROM service WHERE citizen_id = $1', [id])).map((s) => [s.dept, s.done]));
    const garage = await this.db.q('SELECT id, type, color, impounded FROM cars WHERE citizen_id = $1 ORDER BY id', [id]);
    const first = c.x === null;
    const p = { id, ws, name: c.name, look: c.look, money: c.money, hp: Math.max(20, c.hp), plot: c.plot, x: first ? SPAWN.x + (Math.random() - 0.5) * 10 : c.x, z: first ? SPAWN.z + Math.random() * 4 : c.z, y: 0, h: 0, a: 'idle', sp: 0, budget: 10, moved: Date.now(), dept: null, done, garage, wanted: Array.isArray(c.wanted) ? c.wanted : [], car: null, seat: 0, task: null, downed: 0, chat: [], queue: Promise.resolve(), fast: 0, seen: Date.now() };
    this.unstick(p); await this.hook('join', p, c);
    if (this.players.has(id)) await this.leave(this.players.get(id), true); // the same citizen came in twice at once
    this.players.set(id, p); ws.enter?.(id);
    if (id > this.pop) await this.countCity();
    this.send(p, { t: 'hello', now: Date.now(), you: { ...this.card(p), address: plotInfo(p.plot).address, x: p.x, z: p.z }, city: this.cityInfo(), people: [...this.players.values()].map((q) => this.card(q)), broken: [...this.broken], first, ...this.extra(p) });
    this.me(p); this.sendCalls(p); await this.hook('entered', p);
    this.all({ t: 'join', who: this.card(p) }, p);
    return p;
  }
  extra(p) { const o = {}; this.hookNow('hello', p, o); return o; }
  async leave(p, quiet) {
    if (this.players.get(p.id) !== p) return;
    this.hookNow('leave', p); this.players.delete(p.id);
    if (p.car) this.getOut(p);
    this.dropTask(p, 'left the city');
    for (const [k, v] of this.cars) if (v.owner === p.id) { this.emptyCar(v); this.cars.delete(k); }
    this.all({ t: 'left', id: p.id });
    if (p.dept) this.dutyChanged();
    await this.save(p).catch((e) => this.log('save failed', e.message));
    if (quiet) p.ws?.close(4001, 'Signed in elsewhere');
  }
  save(p) { return this.db.q('UPDATE citizens SET x = $2, z = $3, hp = $4, jail = $5, labour = $6, wanted = $7::jsonb, food = $8, drink = $9, seen = now() WHERE id = $1', [p.id, p.x, p.z, Math.round(Math.max(0, p.hp)), Math.round(p.jail || 0), p.labour || 0, JSON.stringify(p.wanted), p.food, p.drink]); }
  async saveAll() { for (const p of [...this.players.values()]) await this.save(p); for (const v of [...this.cars.values()]) await this.saveCar(v); }

  // one message at a time per citizen, so two quick clicks cannot race each other
  handle(p, m) {
    if (m?.t === 'mv') return this.move(p, m);
    p.seen = Date.now();
    p.backlog = (p.backlog || 0) + 1;
    if (p.backlog > 40) { p.backlog--; return null; }
    p.queue = p.queue.then(() => this.act(p, m)).catch((e) => {
      if (e instanceof Refused) this.toast(p, e.message, 'bad'); else { this.log('message failed', m?.t, e); this.toast(p, 'That did not work, please try again', 'bad'); }
      if (m?.n) this.send(p, { t: 'nak', n: m.n, text: e instanceof Refused ? e.message : 'Try again' });
    }).finally(() => { p.backlog--; });
    return p.queue;
  }
  async act(p, m) {
    const f = Object.hasOwn(ACTIONS, m?.t) && ACTIONS[m.t];
    if (!f || this.players.get(p.id) !== p) return;
    this.hookNow('before', p, m);
    if (p.downed && !WHEN_DOWN.has(m.t)) throw new Refused('You are hurt: wait for a medic or call the city ambulance');
    await f.call(this, p, m);
  }

  /* ---------- moving ---------- */
  move(p, m) {
    const now = Date.now(), dt = Math.min(1.5, (now - p.moved) / 1000);
    p.moved = now;
    if (!num(m.x) || !num(m.z) || !num(m.h)) return;
    if (p.downed || p.cuffed) return;
    if (p.pen && Math.hypot(m.x - p.pen.x, m.z - p.pen.z) > p.pen.r) { this.send(p, { t: 'fix', x: p.x, y: p.y, z: p.z, h: p.h }); return; }
    if (p.still > now || !this.mayPass(p, m)) { this.send(p, { t: 'fix', x: p.x, y: p.y, z: p.z, h: p.h }); return; }
    const v = p.car && this.cars.get(p.car), driving = v && p.seat === 0;
    if (v && !driving) { p.x = v.x; p.z = v.z; return; }
    if (!!m.v !== !!driving) return; // a message from before getting in or out
    const vmax = driving ? CAR_SPEC[v.type].vmax * 1.12 * slowOf(v.cond ?? 100) + (v.cond < 30 ? 4 : 0) : FOOT * 1.1;
    // a travel allowance that fills with time: lag is forgiven, teleporting is not
    p.budget = Math.min(p.budget + vmax * dt, vmax * 1.6 + 3);
    const d = Math.hypot(m.x - p.x, m.z - p.z), [ex, ez] = hold(m.x, m.z, this.rings, driving);
    if (d > p.budget + 0.5 || Math.hypot(m.x - ex, m.z - ez) > 0.6) { this.send(p, { t: 'fix', x: p.x, y: p.y, z: p.z, h: p.h }); p.fixes = (p.fixes || 0) + 1; return; }
    p.budget -= d; if (driving) this.wearDown(v, d * WEARS); p.x = m.x; p.z = m.z; p.h = m.h; p.y = num(m.y) ? Math.max(-1, Math.min(14, m.y)) : 0;
    p.sp = num(m.sp) ? Math.max(-15, Math.min(60, m.sp)) : 0;
    p.a = typeof m.a === 'string' && m.a.length < 10 ? m.a : 'idle';
    if (d > 0.05) p.seen = now;
    if (driving) { v.x = p.x; v.z = p.z; v.h = p.h; v.v = p.sp; v.st = num(m.st) ? Math.max(-1, Math.min(1, m.st)) : 0; v.used = now; v.real = (v.real ?? 0) * 0.7 + (dt > 0.02 ? Math.min(70, d / dt) : 0) * 0.3; }
  }
  // someone who left the game where a new street or building stands now is put on the pavement in front of it
  unstick(p) {
    if (p.car) return; let [x, z] = hold(p.x, p.z, this.rings); const i = Math.round(x / P), j = Math.round(z / P);
    if (Math.max(Math.abs(i), Math.abs(j)) <= this.rings && blockPlan(i, j).solid.some((s) => !s.low && !s.carOnly && s.y1 > 1 && x > s.x0 - 0.2 && x < s.x1 + 0.2 && z > s.z0 - 0.2 && z < s.z1 + 0.2)) { const u = x - i * P, v = z - j * P, e = INNER + 1.4; if (Math.abs(u) > Math.abs(v)) x = i * P + Math.sign(u) * e; else z = j * P + (Math.sign(v) || 1) * e; }
    if (x === p.x && z === p.z) return; if (this.players.get(p.id) === p) this.place(p, x, z, p.h); else { p.x = x; p.z = z; }
  }
  place(p, x, z, h = 0) { if (p.car) this.getOut(p); p.x = x; p.z = z; p.y = 0; p.hold = null; p.h = h; p.budget = 5; this.send(p, { t: 'fix', x, y: 0, z, h, hard: true }); }

  /* ---------- cars ---------- */
  addCar(o) { const v = { id: this.nextId++, v: 0, st: 0, siren: false, seats: Array(SEATS[o.type] || 2).fill(null), used: Date.now(), color: 0, ...o }; this.cars.set(v.id, v); return v; }
  emptyCar(v) { for (const id of v.seats) { const p = id && this.players.get(id); if (p) this.getOut(p); } }
  getOut(p) {
    const v = this.cars.get(p.car); const seat = p.seat;
    p.car = null; p.seat = 0; p.a = 'idle';
    if (v) { if (v.seats[seat] === p.id) v.seats[seat] = null; if (seat === 0) { v.v = 0; v.siren = false; } const s = (CAR_SIZE[v.type]?.[0] || 1.9) / 2 + 0.7, k = seat ? -1 : 1; p.x = v.x + Math.cos(v.h) * s * k; p.z = v.z - Math.sin(v.h) * s * k; p.h = v.h; }
    p.budget = 8; p.fast = 0;
    this.send(p, { t: 'out', x: p.x, z: p.z, h: p.h });
  }
  freeSpot(list) { return list.find((g) => ![...this.cars.values()].some((v) => dist(v, g) < 4.5)); }
  // the nearest kerb: the left edge of the lane beside the player
  kerb(p) {
    const nx = nodePos(nearNode(p.x)), nz = nodePos(nearNode(p.z)), byX = Math.abs(p.x - nx) < Math.abs(p.z - nz);
    for (let k = 0; k < 14; k++) {
      const o = (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 7;
      const g = byX ? { x: nx + Math.sign(p.x - nx || 1) * (ROAD_HALF - 1.2), z: p.z + o, h: p.x > nx ? 0 : Math.PI } : { x: p.x + o, z: nz + Math.sign(p.z - nz || 1) * (ROAD_HALF - 1.2), h: p.z > nz ? -Math.PI / 2 : Math.PI / 2 };
      const cross = byX ? Math.abs(g.z - nodePos(nearNode(g.z))) : Math.abs(g.x - nodePos(nearNode(g.x)));
      if (cross > ROAD_HALF + 5 && ![...this.cars.values(), ...this.traffic.cars].some((v) => dist(v, g) < 5.5)) return g;
    }
    return null;
  }

  /* ---------- jobs ---------- */
  onDuty(dept) { return [...this.players.values()].filter((p) => p.dept === dept); }
  dutyChanged() { this.all({ t: 'city', ...this.cityInfo() }); }
  callView(c) { return { id: c.id, kind: c.kind, dept: c.dept, x: r2(c.x), z: r2(c.z), step: c.step, taken: c.taken, place: c.place, note: c.note, at: c.at, who: c.who || null, look: c.look, a: c.a, hidden: c.hidden || false, y: c.y || 0, goal: c.goal && c.step ? c.goal : null, node: c.node, legs: c.legs?.length, leg: c.leg, on: c.on }; }
  sendCalls(p) { this.send(p, { t: 'calls', list: [...this.calls.values()].map((c) => this.callView(c)) }); }
  pushCall(c) { this.all({ t: 'call', c: this.callView(c) }); }
  addCall(kind, o) {
    const T = TASKS[kind], c = { id: this.nextId++, kind, dept: T.dept, step: 0, taken: null, at: Date.now(), a: 'idle', h: 0, ...o };
    c.place = o.place || placeName(c.x, c.z);
    this.calls.set(c.id, c); this.pushCall(c);
    for (const p of this.onDuty(c.dept)) if (!p.task && (!T.post || T.post === p.post)) this.toast(p, `${T.title}: ${c.place}`, 'call');
    return c;
  }
  endCall(c, why) {
    this.calls.delete(c.id);
    if (c.kind === 'light') { this.broken.delete(c.node); this.all({ t: 'broken', list: [...this.broken] }); }
    if (c.kind === 'reckless') { const t = this.traffic.cars.find((q) => q.id === c.target); if (t) t.flag = 0; }
    const p = c.taken && this.players.get(c.taken);
    if (p && p.task === c.id) { p.task = null; p.hold = null; this.me(p); }
    this.all({ t: 'uncall', id: c.id, why });
  }
  dropTask(p, why) { const c = p.task && this.calls.get(p.task); p.task = null; p.hold = null; if (c) { c.taken = null; c.step = 0; c.hidden = false; c.a = 'idle'; if (c.home) { c.x = c.home.x; c.z = c.home.z; } if (c.legs) { c.leg = 0; c.x = c.legs[0].x; c.z = c.legs[0].z; } if (c.kind === 'parcel') this.endCall(c, why); else this.pushCall(c); } }
  // a random point on the pavement, away from the city centre square
  pavement() { for (;;) { const R = this.busy, i = Math.floor(Math.random() * (2 * R + 1)) - R, j = Math.floor(Math.random() * (2 * R + 1)) - R, s = Math.random() < 0.5 ? -1 : 1, k = (Math.random() - 0.5) * 2 * (INNER - 6), e = INNER + 1.4; const q = Math.random() < 0.5 ? { x: i * P + k, z: j * P + s * e } : { x: i * P + s * e, z: j * P + k }; if (Math.hypot(q.x, q.z) > 60) return q; } }
  lanePoint() { for (;;) { const R = this.busy, n = Math.floor(Math.random() * (2 * R)) - R, i = Math.floor(Math.random() * (2 * R + 1)) - R, k = i * P + (Math.random() - 0.5) * 56, o = (Math.random() < 0.5 ? -1 : 1) * LANE, q = Math.random() < 0.5 ? { x: nodePos(n) + o, z: k } : { x: k, z: nodePos(n) + o }; if (![...this.calls.values()].some((c) => dist(c, q) < 25)) return q; } }
  makeCall(dept, post = null) {
    for (const s of SYSTEMS) { const c = s.makeCall?.(this, dept, post); if (c) return c; }
    if (dept === 'medical') { const q = this.pavement(); return this.addCall('patient', { ...q, home: q, look: pickOf(LOOKS), a: 'hurt', note: pickOf(['Slipped on the pavement', 'Feeling faint', 'Twisted ankle', 'Hit by a cyclist', 'Chest pain']) }); }
    if (dept === 'police') {
      if (Math.random() < 0.5) { const q = this.pavement(); return this.addCall('thief', { ...q, home: q, look: pickOf(LOOKS), note: pickOf(['Snatched a handbag', 'Shoplifting at the market', 'Stole a bicycle', 'Pickpocket']) }); }
      const t = pickOf(this.traffic.cars.filter((c) => !c.flag && Math.max(Math.abs(c.x), Math.abs(c.z)) < (this.busy + 0.5) * P)); if (!t) return null; t.flag = 1; return this.addCall('reckless', { x: t.x, z: t.z, target: t.id, progress: 0, note: 'Speeding and running red lights' });
    }
    if (dept === 'fire') { const spots = []; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (['market', 'offices', 'dealer'].includes(blockType(i, j))) for (const b of blockPlan(i, j).buildings) spots.push({ x: b.x + (Math.random() - 0.5) * b.w * 0.6, z: b.z + b.d / 2 + 0.4 }); const q = pickOf(spots.filter((s) => ![...this.calls.values()].some((c) => dist(c, s) < 20))); return q && this.addCall('blaze', { ...q, note: 'Smoke reported at the front' }); }
    if (dept === 'roads') {
      if (Math.random() < 0.22 && ![...this.calls.values()].some((c) => c.kind === 'bins' && !c.taken)) { const a = this.pavement(), i = Math.round(a.x / P) * P, j = Math.round(a.z / P) * P, e = INNER + 1.3, legs = [[-e, 10], [6, e], [e, -12], [-14, -e]].map(([x, z]) => ({ x: i + x, z: j + z })); return this.addCall('bins', { ...legs[0], legs, leg: 0, note: `${legs.length} bins to empty` }); }
      const k = Math.random();
      if (k < 0.4) { const R = this.busy, a = Math.floor(Math.random() * 2 * R) - R, b = Math.floor(Math.random() * 2 * R) - R, node = `${a},${b}`; if (this.broken.has(node)) return null; this.broken.add(node); this.all({ t: 'broken', list: [...this.broken] }); return this.addCall('light', { x: nodePos(a) + ROAD_HALF + 1.2, z: nodePos(b) + ROAD_HALF + 1.2, node, note: 'Signal is flashing amber' }); }
      return this.addCall(k < 0.75 ? 'pothole' : 'debris', { ...this.lanePoint(), note: k < 0.75 ? 'Deep hole in the lane' : 'Boxes fell off a truck' });
    }
    if (dept === 'gov') { const own = [...this.plots.values()].filter((q) => q.pieces?.length > 5), idx = own.length && Math.random() < 0.7 ? pickOf(own).idx : Math.floor(Math.random() * Math.max(this.plotCount, 24)), g = plotGate(idx); return this.addCall('inspect', { ...g, plot: idx, place: plotInfo(idx).address, note: 'Routine safety inspection' }); }
    if (dept === 'courier') { const idx = Math.floor(Math.random() * Math.max(this.plotCount, 60)), g = plotGate(idx), d = PLACES.courier.duty; return this.addCall('parcel', { x: d.x, z: d.z, goal: g, plot: idx, place: plotInfo(idx).address, bonus: Math.round(Math.hypot(g.x - d.x, g.z - d.z) * 0.22), note: `Parcel for ${plotInfo(idx).address}` }); }
    return null;
  }
  // services with more than one kind of post, like ambulance crews and the ward, each get their own calls
  feedCalls(now) {
    for (const [dept, post] of Object.entries(DEPTS).flatMap(([d, v]) => (v.posts ? Object.keys(v.posts).map((k) => [d, k]) : [[d, null]]))) {
      const key = post ? `${dept}:${post}` : dept, n = this.onDuty(dept).filter((p) => !post || p.post === post).length, open = [...this.calls.values()].filter((c) => c.dept === dept && (!post || (TASKS[c.kind].post || 'street') === post));
      const want = n ? Math.min(6, 2 + n) : ['medical:street', 'roads', 'fire', 'utility'].includes(key) && this.players.size ? 1 : 0;
      if (open.filter((c) => !c.taken).length < want && now > (this.spawnAt[key] || 0)) { this.makeCall(dept, post); this.spawnAt[key] = now + (n ? 5 : 45) * 1000; }
      // nobody on duty: the city's own crew gets there in the end, so the city never stops working
      for (const c of open) if (!c.taken && !c.who && c.shop === undefined && now - c.at > (n ? 600 : 240) * 1000) this.endCall(c, 'City crew dealt with it');
    }
  }
  async finish(p, c, extra = 0) {
    const T = TASKS[c.kind], d = c.dept;
    const quick = Math.max(0, 1 - (Date.now() - c.takenAt) / 240000); // up to 30% more for a fast answer
    const base = Math.round((T.pay + (c.bonus || 0) + extra) * (1 + 0.3 * quick));
    this.endCall(c, 'done'); await this.pay(p, d, base, T.title);
  }
  // wages: the mayor's pay and tax, the rank, and what the treasury can afford
  async pay(p, dept, base, title) {
    const before = rankOf(p.done[dept] || 0), w = await bank.wage(this.db, p.id, dept, Math.round(base * this.learned(p, dept)), `${title}, ${DEPTS[dept].name}`, this.policy); p.money = w.money; p.done[dept] = w.done; this.treasury = w.treasury; this.me(p); this.send(p, { t: 'paid', net: w.net, tax: w.tax, title, cut: w.cut < 1 ? w.cut : undefined });
    if (rankOf(w.done) > before) { this.toast(p, `Promoted to ${DEPTS[dept].ranks[rankOf(w.done)]}. You now earn ${rankOf(w.done) * 10}% more.`, 'good'); this.all({ t: 'who', who: this.card(p) }); } if (p.loan > 0) await this.payBack(p, w.net); return w;
  }
  spot(c) { const s = TASKS[c.kind].steps[c.step]; if (!s?.to) return c.goal && c.step ? c.goal : c; return PLACES[c.dept][s.to]; }
  // hold E: the server times it, checks the distance the whole way, then does what the hold was for
  startHold(p, h) { p.hold = { at: Date.now(), r: 3, ...h }; this.send(p, { t: 'hold', on: true, s: h.s, act: h.act }); }
  runHold(p, now) {
    const h = p.hold, q = h.spot();
    if (!q || dist(p, q) > h.r + 0.6 || Math.abs(p.sp) > 2.5 || p.downed || (h.task && p.task !== h.task)) { p.hold = null; this.send(p, { t: 'hold', on: false }); return; }
    if (now - h.at < h.s * 1000) return;
    p.hold = null; this.send(p, { t: 'hold', on: false }); this.later(p, () => h.done(), 'hold');
  }
  // one step of a call is finished
  async stepDone(p, c) {
    if (p.task !== c.id) return;
    if (c.kind === 'patient' && c.step === 0) { c.hidden = true; this.toast(p, 'The patient is in your ambulance. Drive to the hospital bay.', 'good'); }
    if (c.kind === 'thief' && c.step === 0) { c.hidden = true; this.toast(p, 'Arrested. Bring the thief to Police Headquarters.', 'good'); }
    if (c.kind === 'parcel' && c.step === 0) this.toast(p, `Parcel loaded. Deliver to ${c.place}.`, 'good');
    if (c.kind === 'downed') { const v = this.players.get(c.who); if (v?.downed) { v.downed = 0; v.hp = 60; this.toast(v, `${p.name} brought you back on your feet`, 'good'); this.me(v); } }
    if (c.kind === 'report') { const v = this.players.get(c.who); if (v) this.toast(v, `Officer ${p.name} took your statement`, 'good'); }
    if (c.legs && c.step === 0 && c.leg + 1 < c.legs.length && (await this.legDone(p, c)) !== false) { c.leg++; Object.assign(c, { x: c.legs[c.leg].x, z: c.legs[c.leg].z, place: c.legs[c.leg].name || c.place }); this.pushCall(c); this.me(p); return; }
    for (const s of SYSTEMS) if (s.stepDone && (await s.stepDone(this, p, c)) === false) return;
    if (c.step + 1 < TASKS[c.kind].steps.length) { c.step++; this.pushCall(c); this.me(p); return; }
    await this.finish(p, c);
  }
  async legDone(p, c) { for (const s of SYSTEMS) if (s.legDone && (await s.legDone(this, p, c)) === false) return false; return true; }
  runCalls(dt, now) {
    for (const c of this.calls.values()) {
      const p = c.taken && this.players.get(c.taken);
      if (c.kind === 'reckless') {
        const t = this.traffic.cars.find((q) => q.id === c.target);
        if (!t || !t.flag) { this.endCall(c, 'The car is gone'); continue; }
        c.x = t.x; c.z = t.z;
        if (p && c.step === 0) {
          const v = this.cars.get(p.car);
          if (v?.siren && v.type === 'police' && dist(p, t) < 17) c.progress += dt; else c.progress = Math.max(0, c.progress - dt * 0.5);
          if (c.progress > 3) { c.step = 1; t.flag = 2; this.pushCall(c); this.me(p); this.toast(p, 'The car is pulling over. Walk up and write the ticket.', 'good'); }
        } else if (!p) { t.flag = 1; c.progress = 0; }
      }
      if (c.kind === 'thief' && !c.hidden) {
        const cop = p && dist(p, c) < 40 ? p : null, v = p?.hold && dist(p, c) < 3.6 ? 0 : cop ? 5.4 : 1.4; // caught: stands still while being arrested
        if (!c.to || Math.hypot(c.to.x - c.x, c.to.z - c.z) < 1) {
          const i = Math.round(c.x / P), j = Math.round(c.z / P), e = INNER + 1.5, R = this.rings, cx = [i * P - e, i * P + e, (i + 1) * P - e, (i - 1) * P + e], cz = [j * P - e, j * P + e, (j + 1) * P - e, (j - 1) * P + e];
          const near = []; for (const x of cx) if (Math.abs(x - c.x) > 2) near.push({ x, z: cz.reduce((a, b) => (Math.abs(b - c.z) < Math.abs(a - c.z) ? b : a)) }); for (const z of cz) if (Math.abs(z - c.z) > 2) near.push({ z, x: cx.reduce((a, b) => (Math.abs(b - c.x) < Math.abs(a - c.x) ? b : a)) });
          const ok = near.filter((q) => (Math.abs(q.x - c.x) < 3 || Math.abs(q.z - c.z) < 3) && Math.max(Math.abs(q.x), Math.abs(q.z)) < (R + 0.4) * P);
          c.to = cop ? ok.sort((a, b) => score(b) - score(a))[0] : pickOf(ok);
          function score(q) { const l = Math.hypot(q.x - c.x, q.z - c.z) || 1, ux = (q.x - c.x) / l, uz = (q.z - c.z) / l; return dist(q, cop) - 1.2 * Math.max(0, ux * (cop.x - c.x) + uz * (cop.z - c.z)) + Math.random() * 6; }
          c.to ||= { ...c.home };
        }
        const l = Math.hypot(c.to.x - c.x, c.to.z - c.z) || 1; c.x += ((c.to.x - c.x) / l) * Math.min(l, v * dt); c.z += ((c.to.z - c.z) / l) * Math.min(l, v * dt); c.h = Math.atan2(c.to.x - c.x, c.to.z - c.z); c.a = !v ? 'idle' : cop ? 'run' : 'walk';
      }
      if (c.kind === 'downed') { const v = this.players.get(c.who); if (!v?.downed) { this.endCall(c, 'They are fine now'); continue; } c.x = v.x; c.z = v.z; }
      if (c.kind === 'report' && !this.players.has(c.who)) this.endCall(c, 'The caller left');
      if (c.kind === 'breakdown') { const v = this.cars.get(c.car); if (!v || v.cond >= 60) this.endCall(c, 'It runs again'); else { c.x = v.x; c.z = v.z; } }
    }
  }

  /* ---------- getting hurt, speeding ---------- */
  hurt(v, amount, by) {
    if (v.downed || v.car) return;
    v.hp -= amount;
    if (v.hp <= 0) { v.hp = 0; v.downed = Date.now(); v.a = 'down'; v.hold = null; this.addCall('downed', { x: v.x, z: v.z, who: v.id, look: null, hidden: true, note: `${v.name} (#${v.id}) needs a medic` }); this.toast(v, this.onDuty('medical').length ? 'You are badly hurt. A medic has been called.' : 'You are badly hurt. No medic is on duty: call the city ambulance.', 'bad'); }
    this.me(v); this.send(v, { t: 'hit' });
    if (by) this.offence(by, 'Hit a pedestrian', FEES.speeding);
  }
  offence(p, what, fine, jail = 0) { if (p.wanted.some((w) => w.what === what && Date.now() - w.at < 60000)) return; p.wanted.push({ what, fine: fineFor(fine, this.policy), jail, at: Date.now() }); if (p.wanted.length > 5) p.wanted.shift(); this.me(p); if (jail) this.all({ t: 'who', who: this.card(p) }); }
  checkRoads(dt, now) {
    for (const v of this.cars.values()) {
      const d = v.seats[0] && this.players.get(v.seats[0]);
      if (!d) continue;
      const sp = Math.min(Math.abs(v.v), v.real ?? 0); // what the driver says, but never more than they really covered
      if (sp > 5) for (const p of this.players.values()) {
        if (p.car || p.downed || p === d || p.y > 1.5) continue;
        const dx = p.x - v.x, dz = p.z - v.z, f = dx * Math.sin(v.h) + dz * Math.cos(v.h), s = dx * Math.cos(v.h) - dz * Math.sin(v.h), [w, l] = CAR_SIZE[v.type];
        if (Math.abs(f) < l / 2 + 0.5 && Math.abs(s) < w / 2 + 0.35 && now - (p.hitAt || 0) > 1500) { p.hitAt = now; this.hurt(p, Math.round((sp - 3) * 6), d); }
      }
      const excused = (v.siren && d.dept) || d.race?.kind === 'race';
      d.fast = sp > (this.policy.limit / 3.6) * 1.34 && !excused ? d.fast + dt : 0;
      if (d.fast > 1.5 && now - (d.ticketAt || 0) > 90000) {
        d.ticketAt = now;
        if (this.onDuty('police').length) { this.offence(d, 'Speeding', FEES.speeding); this.toast(d, 'You were caught speeding. Police can now fine you.', 'bad'); } else d.queue = d.queue.then(async () => { const r = await bank.feeUpTo(this.db, d.id, fineFor(FEES.camera, this.policy), 'Speed camera fine'); d.money = r.money; this.me(d); this.toast(d, `Speed camera: ${r.paid} fine`, 'bad'); }).catch((e) => this.log('fine failed', e));
      }
    }
  }

  /* ---------- the clock ---------- */
  step(now = Date.now()) {
    const dt = Math.min(0.5, (now - this.last) / 1000); this.last = now; this.tick++;
    const obst = [];
    for (const p of this.players.values()) if (!p.car) obst.push({ x: p.x, z: p.z, r: 0.5 });
    for (const v of this.cars.values()) obst.push({ x: v.x, z: v.z, r: 1.2 });
    for (const c of this.calls.values()) if (c.kind === 'pothole' || c.kind === 'debris') obst.push({ x: c.x, z: c.z, r: 0.3, call: true });
    this.traffic.step(dt, now / 1000, obst.filter((o) => !o.call));
    this.runCalls(dt, now); this.checkRoads(dt, now);
    for (const p of this.players.values()) {
      if (p.hold) this.runHold(p, now);
      if (!p.downed && p.hp < 100 && this.strong(p) && this.tick % 10 === 0) { p.hp = Math.min(100, p.hp + 0.7); if (this.tick % 100 === 0) this.me(p); }
      if (p.wanted.length && p.wanted.some((w) => now - w.at > (w.jail ? 1800000 : 600000))) { p.wanted = p.wanted.filter((w) => now - w.at <= (w.jail ? 1800000 : 600000)); this.me(p); }
      if (p.dept && now - p.seen > 600000) { this.toast(p, 'You were taken off duty after ten quiet minutes'); this.goOff(p); }
    }
    if (this.tick % 10 === 0) { this.feedCalls(now); for (const [k, v] of this.cars) if (!v.seats.some(Boolean) && !v.keep && now - v.used > 480000) this.cars.delete(k); }
    this.hookNow('tick', now, dt);
    if (this.tick % 300 === 0) this.countCity().catch((e) => this.log('count failed', e.message));
    this.snapshot(now);
  }
  snapshot(now) {
    const movers = [...this.calls.values()].filter((c) => ['thief', 'patient', 'ward', 'clinic', 'ride'].includes(c.kind) && !c.hidden);
    const g = {}; for (const p of this.players.values()) { const c = p.task && moving(this.calls.get(p.task)); if (c) g[p.id] = c; }
    const frame = { now, g,
      p: [...this.players.values()].map((q) => [q.id, r2(q.x), r2(q.y), r2(q.z), r2(q.h), q.downed ? 'down' : q.a, q.car || 0, q.seat]),
      v: [...this.cars.values()].map((v) => [v.id, v.type, v.color, r2(v.x), r2(v.z), r2(v.h), r2(v.v), r2(v.st), v.siren ? 1 : 0, v.seats[0] || 0, v.seats.every((s, i) => !i || s) ? 1 : 0, v.owner || 0, r2((v.cond ?? 100) / 10)]),
      n: this.traffic.cars.map((c) => [c.id, c.style, c.color, r2(c.x), r2(c.z), r2(c.h), r2(c.v), c.flag || 0]),
      m: movers.map((c) => [c.id, r2(c.x), r2(c.z), r2(c.h || 0), c.a, c.y || 0]),
    };
    this.links?.frame(frame); // the doors work out what their own players see
    const here = []; for (const p of this.players.values()) if (p.ws?.readyState === 1 && !p.ws.door && p.ws.bufferedAmount < 400000) { p.ws.id = p.id; here.push(p.ws); }
    if (here.length) show(frame, here, (ws, s) => ws.send(s));
  }
  goOff(p) { this.dropTask(p, 'went off duty'); for (const [k, v] of this.cars) if (v.work === p.id) { this.emptyCar(v); this.cars.delete(k); } p.dept = null; p.post = null; p.desk = null; this.hookNow('offDuty', p); this.me(p); this.all({ t: 'who', who: this.card(p) }); this.dutyChanged(); }

  /* ---------- homes ---------- */
  // a request to City Hall was decided, by a clerk or by the city office
  async decided(r, ok) {
    if (r.kind === 'trade') { await this.hook('trade', r, ok); return; }
    if (ok) { const [pl] = await this.db.q('UPDATE plots SET name = $2 WHERE citizen_id = $1 RETURNING idx, locked', [r.citizen_id, r.body]); const c = await this.plotData(pl.idx); c.name = r.body; this.tellPlot(c); }
    await this.tell(r.citizen_id, ok ? 'Your home has a name' : 'Your home name was turned down', ok ? `City Hall approved it: ${r.body}` : 'City Hall did not approve that name. You can ask for another one.');
  }
  async plotData(idx) {
    if (!Number.isInteger(idx) || idx < 0 || idx >= this.plotCount) return null;
    if (!this.plots.has(idx)) this.plots.set(idx, (async () => { const mates = await this.db.q('SELECT k.citizen_id AS id, k.build, c.name FROM homekeys k JOIN citizens c ON c.id = k.citizen_id WHERE k.plot = $1 ORDER BY c.id', [idx]), [o] = await this.db.q('SELECT p.idx, p.name, p.locked, c.id AS owner, c.name AS owner_name FROM plots p JOIN citizens c ON c.id = p.citizen_id WHERE p.idx = $1', [idx]); if (!o) return null; return { idx, name: o.name, locked: o.locked, owner: o.owner, ownerName: o.owner_name, mates, pieces: await bank.loadPieces(this.db, idx) }; })());
    const d = await this.plots.get(idx);
    if (d) this.plots.set(idx, d); else this.plots.delete(idx);
    return d;
  }
  // your own plot, or the home of someone who gave you a key and lets you build
  async ownPlot(p, m = {}) { const idx = Number.isInteger(m.plot) ? m.plot : p.plot; if (idx !== p.plot && !p.keys?.get(idx)?.build) throw new Refused('You can only build on your own plot'); const d = await this.plotData(idx); if (!d) throw new Refused('No such plot'); if (plotAt(p.x, p.z) !== idx && dist(p, plotInfo(idx)) > 45) throw new Refused('Go to your plot to build'); return d; }
  plotChange(d, gone, added, by, n) { d.pieces = d.pieces.filter((q) => !gone.includes(q.id)).concat(added); this.all({ t: 'pieces', plot: d.idx, gone, added, by: by.id, n }); }
}

const moving = (c) => (c && ['thief', 'reckless'].includes(c.kind) && !c.hidden ? [r2(c.x), r2(c.z)] : undefined); // where a call that moves about is now
const need = (ok, why) => { if (!ok) throw new Refused(why); };
const HOLDS = {}; // what E can do besides a job: filled by the systems
const WHEN_DOWN = new Set(['chat', 'taxiHospital', 'plots', 'duty']);
const ACTIONS = {
  async plots(p, m) { if (!Array.isArray(m.ids)) return; for (const idx of m.ids.slice(0, 60)) { const d = await this.plotData(idx); if (d) this.send(p, { t: 'plot', d: this.plotFor(p, d) }); } },
  async place(p, m) {
    const d = await this.ownPlot(p, m), list = Array.isArray(m.list) ? m.list.slice(0, 200).map(cleanPiece) : [];
    need(list.length && list.every(Boolean), 'That cannot be placed');
    const gone = [], work = [...d.pieces], fresh = [];
    for (const q of list) {
      const old = replaces(work, q);
      if (old) { if (old.t === q.t && old.c === q.c) continue; need(old.id > 0, 'Two pieces in one place'); need(d.owner === p.id, 'Only the owner can replace a wall or a floor'); work.splice(work.indexOf(old), 1); gone.push(old.id); }
      const why = problem(work, q); need(!why, why);
      const t = { ...q, id: -1 - fresh.length }; work.push(t); fresh.push(q);
    }
    need(fresh.length, 'That is there already');
    const r = await bank.buyPieces(this.db, p.id, d.idx, fresh, gone, `Built: ${ITEM[fresh[0].t].name}${fresh.length > 1 ? ` x${fresh.length}` : ''}`, p.bag);
    p.money = r.money; this.plotChange(d, gone, r.pieces, p, m.n); this.me(p); if (r.used) await this.reloadBag(p);
  },
  async shift(p, m) {
    const d = await this.ownPlot(p, m), old = d.pieces.find((q) => q.id === m.id), q = cleanPiece(m.p); need(old && q && q.t === old.t && q.w === old.w && q.d === old.d, 'That cannot be moved');
    const rest = d.pieces.filter((k) => k !== old); need(!replaces(rest, q), 'Something is there already'); const why = problem(rest, q); need(!why, why);
    await this.db.q('UPDATE pieces SET x = $3, z = $4, l = $5, r = $6, c = $7 WHERE plot = $1 AND id = $2', [d.idx, old.id, q.x, q.z, q.l, q.r, q.c]);
    this.plotChange(d, [old.id], [{ ...q, id: old.id, paid: old.paid }], p, m.n);
  },
  async sell(p, m) {
    const d = await this.ownPlot(p, m); need(d.owner === p.id, 'Only the owner can sell things here'); const ids = m.all ? d.pieces.map((q) => q.id) : [m.id].filter(Number.isInteger); need(ids.length, 'There is nothing to sell');
    const r = await bank.sellPieces(this.db, p.id, p.plot, ids, m.all ? 'Cleared the plot' : 'Sold a piece'); p.money = r.money; this.plotChange(d, r.ids, [], p, m.n); this.me(p); this.toast(p, `Sold for ${r.back}`);
  },
  async blueprint(p, m) {
    const d = await this.ownPlot(p, m); need(d.owner === p.id, 'Only the owner can do that'); const b = BLUEPRINTS.find((q) => q.id === m.id); need(b, 'No such home'); need(!d.pieces.length, 'Clear your plot first: a ready home needs an empty plot');
    const r = await bank.buyPieces(this.db, p.id, p.plot, b.pieces, [], `Built: ${b.name}`); p.money = r.money; this.plotChange(d, [], r.pieces, p, m.n); this.me(p); this.toast(p, `${b.name} built`, 'good');
  },
  async lock(p, m) { const d = await this.plotData(p.plot); await this.db.q('UPDATE plots SET locked = $2 WHERE idx = $1', [p.plot, !!m.on]); d.locked = !!m.on; this.tellPlot(d); this.toast(p, d.locked ? 'Your doors are locked' : 'Your doors are open to visitors'); },
  async nameHome(p, m) {
    const s = String(m.text ?? '').trim().replace(/\s+/g, ' ').normalize('NFC'); need(/^[\p{L}\p{M}\p{N}' .,&-]{3,24}$/u.test(s), 'Home names are 3 to 24 letters or numbers');
    const [o] = await this.db.q("SELECT id FROM requests WHERE citizen_id = $1 AND status = 'open' AND kind = 'homename'", [p.id]); need(!o, 'City Hall is still looking at your last request');
    p.money = await bank.fee(this.db, p.id, FEES.homeName, 'Home name application'); await this.db.q("INSERT INTO requests (citizen_id, kind, body) VALUES ($1, 'homename', $2)", [p.id, s]);
    this.me(p); this.toast(p, this.onDuty('gov').length ? 'A clerk at City Hall will look at it' : 'No clerk is on duty. The next one will look at it.');
  },

  enter(p, m) {
    need(!p.car, 'You are already in a car'); const v = this.cars.get(m.v); need(v && dist(p, v) < 6, 'Walk up to the car first');
    const mine = v.owner === p.id || v.work === p.id || (v.dept && v.dept === p.dept);
    const seat = !v.seats[0] && mine ? 0 : v.seats[0] ? v.seats.findIndex((s, i) => i && !s) : -1; need(seat >= 0, v.seats[0] ? 'The car is full' : 'This car is locked');
    v.seats[seat] = p.id; p.car = v.id; p.seat = seat; p.x = v.x; p.z = v.z; p.h = v.h; p.y = 0; p.budget = 6; p.hold = null; v.used = Date.now(); this.send(p, { t: 'in', v: v.id, seat, x: v.x, z: v.z, h: v.h, type: v.type, cond: v.cond === undefined ? undefined : Math.round(v.cond) }); this.hookNow('boarded', p, v);
  },
  exit(p) { need(p.car, 'You are not in a car'); this.getOut(p); },
  siren(p, m) { const v = this.cars.get(p.car); if (v && p.seat === 0 && (CAR_SPEC[v.type].siren || CAR_SPEC[v.type].beacon)) v.siren = !!m.on; },
  callCar(p, m) {
    need(!p.car, 'You are already in a car'); const g = p.garage.find((c) => c.id === m.id); need(g, 'That is not your car'); need(!g.impounded, 'The police have towed this car. Pay for it at the desk in Police Headquarters.');
    for (const [k, v] of this.cars) if (v.garage === g.id) { need(!v.seats.some(Boolean), 'Someone is sitting in it'); this.cars.delete(k); }
    const s = this.kerb(p); need(s, 'There is no room at the kerb here'); this.addCar({ type: g.type, color: g.color, ...s, owner: p.id, garage: g.id, cond: g.cond ?? 100 }); this.toast(p, g.cond < 5 ? 'Your car barely runs. Repair it, or call Roads & Traffic.' : 'Your car is at the kerb', g.cond < 5 ? 'bad' : 'good');
  },
  async buyCar(p, m) { need(dist(p, PLACES.dealer.duty) < 14, 'Visit Motor House to buy a car'); const r = await bank.buyCar(this.db, p.id, m.type, m.color); p.money = r.money; p.garage.push({ ...r.car, cond: 100 }); const s = this.freeSpot(PLACES.dealer.garage) || this.kerb(p); if (s) this.addCar({ type: r.car.type, color: r.car.color, ...s, owner: p.id, garage: r.car.id, cond: 100 }); this.me(p); this.toast(p, `The ${CARS[m.type].name} is yours. It is waiting outside.`, 'good'); },

  duty(p, m) {
    if (!m.dept) { need(p.dept, 'You are not on duty'); this.goOff(p); this.toast(p, 'You are off duty'); return; }
    need(Object.hasOwn(DEPTS, m.dept), 'No such service'); need(!p.downed, 'You are hurt'); need(!p.dept, 'Go off duty first'); need(dist(p, PLACES[m.dept].duty) < 8, `Report at ${DEPTS[m.dept].full}`);
    this.hookNow('beforeDuty', p, m.dept); const posts = DEPTS[m.dept].posts; p.dept = m.dept; p.post = posts ? (Object.hasOwn(posts, m.post) ? m.post : Object.keys(posts)[0]) : null; this.spawnAt[p.post ? `${m.dept}:${p.post}` : m.dept] = 0; this.me(p); this.all({ t: 'who', who: this.card(p) }); this.dutyChanged(); this.toast(p, `You are on duty: ${DEPTS[m.dept].ranks[rankOf(p.done[m.dept] || 0)]}`, 'good');
  },
  workCar(p) {
    need(p.dept, 'Go on duty first'); const type = carOf(p.dept, p.post); need(type, 'This service has no car'); need(!p.car, 'You are already in a car'); need(dist(p, PLACES[p.dept].duty) < 75, `Work cars are kept at ${DEPTS[p.dept].full}`);
    for (const [k, v] of this.cars) if (v.work === p.id) { need(!v.seats.some(Boolean), 'Someone is sitting in your work car'); this.cars.delete(k); }
    const s = this.freeSpot(type === 'taxi' ? PLACES.transport.rank : PLACES[p.dept].garage) || this.kerb(p); need(s, 'The garage is full, try again in a moment'); const v = this.addCar({ type, color: 0, ...s, work: p.id, dept: p.dept }); this.send(p, { t: 'mark', x: v.x, z: v.z, text: CAR_SPEC[v.type].name }); this.toast(p, `Your ${CAR_SPEC[v.type].name.toLowerCase()} is ready`, 'good');
  },
  take(p, m) { const c = this.calls.get(m.id); need(c, 'That call is closed'); need(p.dept === c.dept, `Only ${DEPTS[c.dept].name} can take that`); need(!TASKS[c.kind].post || TASKS[c.kind].post === p.post, 'That is for the other team at the hospital'); need(!c.taken, 'A colleague has it'); need(c.who !== p.id, 'You cannot answer your own call'); if (p.task) this.dropTask(p, 'changed task'); c.taken = p.id; c.takenAt = Date.now(); p.task = c.id; this.pushCall(c); this.me(p); },
  drop(p) { need(p.task, 'You have no task'); this.dropTask(p, 'dropped'); this.me(p); },
  async hold(p, m) {
    if (!m.on) { p.hold = null; return; }
    if (m.k) { need(Object.hasOwn(HOLDS, m.k), 'There is nothing to do here'); need(!p.car, 'Get out of the car first'); const h = await HOLDS[m.k].call(this, p, m); need(dist(p, h.spot()) <= (h.r || 3), 'Get closer'); this.startHold(p, h); return; }
    const c = this.calls.get(p.task), s = c && TASKS[c.kind].steps[c.step]; need(s && !s.auto, 'There is nothing to do here'); need(dist(p, this.spot(c)) <= s.r, 'Get closer');
    if (p.car) need(s.car, 'Get out of the car first');
    if (s.near) need([...this.cars.values()].some((v) => v.dept === p.dept && dist(v, p) < s.near), `Bring your ${CAR_SPEC[carOf(p.dept, p.post)].name.toLowerCase()} closer`);
    if (c.kind === 'patient' && c.step === 0) need([...this.cars.values()].some((v) => v.dept === 'medical' && dist(v, p) < 40), 'Bring your ambulance closer');
    this.hookNow('holdCheck', p, c);
    this.startHold(p, { act: s.act, s: s.hold, r: s.r, task: c.id, spot: () => (this.calls.has(c.id) ? this.spot(c) : null), done: () => this.stepDone(p, c) });
  },
  async help(p, m) {
    const kind = { medical: 'downed', police: 'report', roads: 'breakdown' }[m.dept]; need(kind, 'Choose a service'); need(kind !== 'downed', 'Medics are called by themselves when you are hurt');
    if (kind === 'breakdown') { const v = [...this.cars.values()].find((x) => x.owner === p.id && x.cond !== undefined && dist(p, x) < 8); need(v && v.cond < 40, 'Stand next to your broken car'); need(this.onDuty('roads').some((q) => q !== p), 'No road engineer is on duty. Market Row sells repair kits.'); need(![...this.calls.values()].some((c) => c.car === v.id), 'Help is on its way'); this.addCall('breakdown', { x: v.x, z: v.z, car: v.id, who: p.id, note: `${p.name} (#${p.id}) needs help with a car` }); this.toast(p, 'Roads & Traffic knows. Stay with your car.', 'good'); return; }
    need(Date.now() - (p.helpAt || 0) > 300000, 'You called a few minutes ago'); need(this.onDuty('police').some((q) => q !== p), 'No officer is on duty right now'); p.helpAt = Date.now();
    this.addCall('report', { x: p.x, z: p.z, who: p.id, hidden: true, note: `${p.name} (#${p.id}) asks for an officer` }); this.toast(p, 'Police are on their way. Stay close.', 'good');
  },
  async taxiHospital(p) {
    need(p.downed, 'You are fine'); const wait = this.onDuty('medical').some((q) => q !== p) ? 60 : 10; need(Date.now() - p.downed > wait * 1000, `A medic may still reach you. You can leave in ${Math.ceil(wait - (Date.now() - p.downed) / 1000)} s.`);
    const r = await bank.feeUpTo(this.db, p.id, FEES.hospital, 'City ambulance and treatment'); p.money = r.money; p.downed = 0; p.hp = 100; const b = PLACES.hospitalBed; this.place(p, b.x, b.z); this.me(p); this.toast(p, `Treated at City Hospital: ${r.paid}`);
  },
  async taxi(p, m) {
    need(!p.car, 'Leave the car first'); need(!p.task, 'Finish your task first'); const g = m.to === 'home' ? plotGate(p.plot) : Object.hasOwn(PLACES, m.to) && PLACES[m.to].door || null; need(g, 'The taxi does not go there'); const cost = (5 + Math.round(dist(p, g) * 0.03)) * (this.cabs(p) ? 2 : 1);
    p.money = await bank.fee(this.db, p.id, cost, 'Taxi'); this.place(p, g.x, g.z); this.me(p); this.toast(p, `Taxi: ${cost}`);
  },
  async fine(p, m) {
    need(p.dept === 'police', 'Only police can fine'); const q = this.players.get(m.id); need(q && q !== p && dist(p, q) < 8, 'Get closer'); need(q.wanted.length, `${q.name} has done nothing wrong`); need(q.wanted.some((w) => w.fine), 'That needs an arrest, not a fine'); need(Math.abs(q.sp) < 4, 'They have to stop first');
    const due = q.wanted.filter((w) => w.fine), total = due.reduce((s, w) => s + w.fine, 0), what = due.map((w) => w.what).join(', '); q.wanted = q.wanted.filter((w) => !w.fine); await this.record(q.id, what, 'fined', p.id);
    const r = await bank.feeUpTo(this.db, q.id, total, `Fine: ${what}`); q.money = r.money; this.me(q); this.toast(q, `Officer ${p.name} fined you ${r.paid}: ${what}`, 'bad'); await this.hook('fined', q, due);
    await this.pay(p, 'police', 60, 'Fine issued');
  },

  // City Hall desk: read an application, check it against the rules, decide. The server keeps the answer to itself.
  async deskNext(p) {
    need(p.dept === 'gov', 'Go on duty at City Hall first'); need(dist(p, PLACES.gov.desk) < 6, 'Go to the counter at City Hall');
    const [r] = await this.db.q("SELECT r.id, r.kind, r.body, r.citizen_id, c.name, (SELECT count(*)::int FROM offences o WHERE o.citizen_id = r.citizen_id AND o.at > now() - interval '3 days') AS record FROM requests r JOIN citizens c ON c.id = r.citizen_id WHERE r.status = 'open' AND r.citizen_id <> $1 ORDER BY r.id LIMIT 1", [p.id]);
    if (r) { p.desk = { real: r.id, at: Date.now() }; this.send(p, { t: 'desk', real: r.kind, kind: r.kind === 'trade' ? 'Trade licence' : 'Home name', name: r.name, citizen: r.citizen_id, body: r.body, record: r.record }); return; }
    const id = 100000 + Math.floor(Math.random() * 900000), feeDue = pickOf([80, 120, 150, 200]);
    const f = { name: pickOf(CASE_NAMES), age: 18 + Math.floor(Math.random() * 60), idNo: id, register: id, feeDue, feePaid: feeDue, cover: 15 + Math.floor(Math.random() * 45) };
    const bad = Math.random() < 0.5 ? Math.floor(Math.random() * 4) : -1;
    if (bad === 0) f.age = 15 + Math.floor(Math.random() * 3); if (bad === 1) { const s = String(id).split(''); const k = Math.floor(Math.random() * 5); [s[k], s[k + 1]] = [s[k + 1], s[k]]; f.idNo = +s.join(''); if (f.idNo === id) f.idNo = id + 9; } if (bad === 2) f.feePaid = feeDue - pickOf([10, 20, 40]); if (bad === 3) f.cover = 61 + Math.floor(Math.random() * 20);
    p.desk = { good: bad < 0, why: bad < 0 ? 'Everything was in order.' : RULES[bad], at: Date.now() }; this.send(p, { t: 'desk', kind: pickOf(CASE_KINDS), ...f });
  },
  async deskDecide(p, m) {
    const d = p.desk; need(d && p.dept === 'gov', 'Take an application first'); need(Date.now() - d.at > 2500, 'Read it first'); need(dist(p, PLACES.gov.desk) < 8, 'Go back to the counter'); p.desk = null;
    if (d.real) {
      const [r] = await this.db.q("UPDATE requests SET status = $2, decided_by = $3 WHERE id = $1 AND status = 'open' RETURNING citizen_id, body, kind", [d.real, m.ok ? 'approved' : 'rejected', p.id]); need(r, 'A colleague has just decided this one'); await this.decided(r, !!m.ok);
    }
    const right = d.real || !!m.ok === d.good;
    this.send(p, { t: 'deskDone', right, why: d.real ? 'Recorded in the city register.' : d.why });
    if (right) await this.pay(p, 'gov', DESK_PAY, 'Application decided');
  },

  chat(p, m) {
    const now = Date.now(); p.chat = p.chat.filter((t) => now - t < 10000); need(p.chat.length < 6, 'Slow down a little'); p.chat.push(now);
    this.speak(p); const text = this.mask(String(m.text ?? '').replace(/[\p{Cc}\p{Cf}]/gu, ' ').trim().slice(0, 200)); if (!text) return;
    const ch = ['near', 'city', 'dept'].includes(m.ch) ? m.ch : 'near'; need(ch !== 'dept' || p.dept, 'You are not on duty');
    const me = text.startsWith('/me '); const out = { t: 'chat', ch, id: p.id, name: p.name, dept: ch === 'dept' ? p.dept : null, me, text: me ? text.slice(4) : text };
    for (const q of this.players.values()) if (ch === 'city' || (ch === 'dept' && q.dept === p.dept) || (ch === 'near' && dist(p, q) < 45)) if (this.hears(q, p)) { this.send(q, out); q.heard.push({ at: now, id: p.id, name: p.name, ch, text }); if (q.heard.length > 80) q.heard.shift(); }
  },
  async pay(p, m) { const a = m.amount, to = m.to; need(Number.isSafeInteger(a) && Number.isInteger(to), 'Enter a whole amount'); const r = await bank.send(this.db, p.id, to, a); p.money = r.fromMoney; this.me(p); this.toast(p, `Sent ${a} to ${r.toName}`, 'good'); const q = this.players.get(to); if (q) { q.money = r.toMoney; this.me(q); this.toast(q, `${p.name} sent you ${a}`, 'good'); } },
  async ledger(p) { this.send(p, { t: 'ledger', list: await this.db.q('SELECT extract(epoch FROM at) * 1000 AS at, delta, balance, reason FROM ledger WHERE citizen_id = $1 ORDER BY id DESC LIMIT 30', [p.id]) }); },
  emote(p, m) { if (Object.hasOwn(EMOTES, m.e)) p.a = m.e; },
};
for (const s of SYSTEMS) { Object.assign(Game.prototype, s.methods); for (const [k, f] of Object.entries(s.actions || {})) { if (ACTIONS[k]) throw new Error(`Two actions called ${k}`); ACTIONS[k] = f; } for (const k of s.whenDown || []) WHEN_DOWN.add(k); Object.assign(HOLDS, s.holds); }
export const ACTION_NAMES = Object.keys(ACTIONS);
