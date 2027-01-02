// The live city. The server owns everything that matters: who is where, what they own, which jobs are open and what they pay.
import { P, SITE_NAMES, isOpen, openGate, gatesOpen, LAND, PLACES, SPAWN, SHOPFRONTS, plotInfo, plotAt, placeName, setOpened, solidsNear, inBox, surface, standY, tooDeep, groundAt, roadNear, lane, someStreet, pavementAt, laneAt, nearJunction, onRoad, inCell } from '../shared/city.js';
import { hasLights } from '../shared/roadside.js';
import { netsAhead } from '../shared/world.js';
import { hold } from '../shared/edge.js';
import { DOWN_MAY } from '../shared/care.js';
import { SHOWS } from '../shared/moves.js';
import { DEPTS, TASKS, carOf, DESK_PAY, FEES, EMOTES, RULES, rankOf } from '../shared/jobs.js';
import { COUNCIL, fineFor } from '../shared/government.js';
import { isGang, isLaw, isOrg } from '../shared/orgs.js';
import { WEARS, slowOf } from '../shared/goods.js';
import { CRASH, FALLS, crashOf, crewLoss, doorOf, strength } from '../shared/harm.js';
import { ITEM, CAR_SPEC, CARS, CAR_SIZE, SEATS, isTwo, soldAt } from '../shared/catalog.js';
import { limitAt } from '../shared/limits.js';
import { craftOf } from '../shared/craft.js';
import { cleanPiece, replaces } from '../shared/build.js';
import { BLUEPRINTS } from '../shared/blueprints.js';
import { show } from './crowd.js';
import * as bank from './bank.js';
import { SYSTEMS } from './systems/index.js';
import { dist, far } from './systems/util.js';
import { HOTEL, SETS, floorOf, isFlat, flatDim, homeInfo, homeGate, fits } from '../shared/homes.js';
import { Mailer } from './mail.js';
import { DEFAULTS } from '../shared/safety.js';
import { inside, craftHeight } from './systems/roads.js';
import { handling } from '../shared/vehicles.js';
import { heightAt } from '../shared/ground.js';
import { GOES, stepOut } from '../shared/parking.js';
import { RUN, footing, heightFor, carHeight, mayStep, walled } from './systems/steps.js';

const { Refused } = bank;
const SP = {};
const CLIMB = 80; // metres between where somebody fell into the water and where they climb out again
const WORLD = 2; // which map saved places belong to
const BREATH = { most: 60, each: 15 }; // messages of one player: so many at once, so many a second
// what a citizen who comes back in the same hour still has to wait for, and what the police still look for
const SIGHT = 6 * P; // homes further away than this are nobody's business: no browser draws them
const KEPT = ['robAt', 'helpAt', 'studied', 'bookAt', 'aidAt', 'healedAt', 'strangers', 'reported', 'reportAt', 'looks', 'chat', 'loot', 'askedAt', 'fightAt', 'ticketAt', 'findAt', 'breath', 'breathAt'];
const FOOT = RUN * 1.04; // how fast the allowance of someone on foot fills, m/s
const r2 = (v) => Math.round(v * 100) / 100;
const pickOf = (a) => a[Math.floor(Math.random() * a.length)];
const num = (v) => typeof v === 'number' && Number.isFinite(v);
// bills the city has to check: what was ordered, and for which service
const BILLS = [['Street lamps', 'Roads & Traffic', 180], ['Road signs', 'Roads & Traffic', 45], ['Fire hoses', 'Fire Station', 95], ['Bandages, one case', 'City Hospital', 38], ['Library books', 'City School', 12], ['Water pipes', 'Water & Power', 64], ['Park benches', 'City Hall', 120], ['Uniform jackets', 'Police Headquarters', 55], ['Paving stones, one pallet', 'Roads & Traffic', 140], ['Office chairs', 'City Hall', 70]];
// buildings a parcel can go to, besides the homes of citizens
const DOORS = ['gov', 'medical', 'police', 'fire', 'bank', 'school', 'sports', 'dealer', 'roads', 'utility', 'transport'].filter((k) => PLACES[k]?.door);

export const knows = () => Object.keys(ACTIONS); // every kind of message a citizen can send
export class Game {
  constructor(db, { log = console.log, mail } = {}) {
    this.mail = mail instanceof Mailer ? mail : new Mailer(mail); this.conf = { ...DEFAULTS }; this.policy = { ...COUNCIL };
    Object.assign(this, { db, log, purses: new bank.Purses(db), joining: new Map(), leaving: new Map(), kept: new Map(), players: new Map(), cars: new Map(), calls: new Map(), plots: new Map(), broken: new Set(), nextId: 1, tick: 0, spawnAt: {}, pop: 0 });
  }
  // every part of the city beyond the basics lives in server/systems and joins in through these hooks
  async hook(name, ...a) { for (const s of SYSTEMS) if (s[name]) await s[name](this, ...a); }
  hookNow(name, ...a) { for (const s of SYSTEMS) if (s[name]) s[name](this, ...a); }
  async setConf(key, value) { await this.db.q('INSERT INTO settings (key, value) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO UPDATE SET value = $2::jsonb', [key, JSON.stringify(value)]); this.conf[key] = value; }
  async start(run = true) {
    for (const r of await this.db.q('SELECT key, value FROM settings')) this.conf[r.key] = r.value;
    await this.countCity(); await this.newWorld(); await this.hook('start');
    this.last = Date.now();
    if (run) { const ahead = netsAhead(); this.warm = setInterval(() => { const t = performance.now(); while (performance.now() - t < 3) if (ahead.next().done) { clearInterval(this.warm); break; } }, 50).unref(); this.timer = setInterval(() => { try { this.step(); } catch (e) { this.log('tick failed', e); } }, 100); this.saver = setInterval(() => this.saveAll().catch((e) => this.log('save failed', e.message)), 60000); }
    return this;
  }
  // the city closes for a moment: nobody new comes in, what is going on is finished, and everyone leaves in the ordinary way, so nothing is lost and nobody gains by it
  async stop() {
    this.stopping = true; clearInterval(this.timer); clearInterval(this.saver); clearInterval(this.warm); await Promise.allSettled([...this.joining.values()]); await this.saveAll(); for (const s of SYSTEMS) if (s.stop) await Promise.resolve(s.stop(this)).catch((e) => this.log('stop failed', e));
    // whoever is in handcuffs goes first: once the officer has left, they would be free
    const all = [...this.players.values()].sort((a, b) => (b.cuffed ? 1 : 0) - (a.cuffed ? 1 : 0)); for (let k = 0; k < all.length; k += 16) await Promise.allSettled(all.slice(k, k + 16).map((p) => { const ws = p.ws; return this.leave(p).finally(() => ws?.close(1012, 'The city is restarting')); }));
  }
  async countCity() {
    const [c] = await this.db.q('SELECT next_citizen, next_plot, treasury FROM city WHERE id = 1');
    this.pop = c.next_citizen - 1; this.plotCount = c.next_plot; this.treasury = c.treasury;
    if (this.plotCount !== this.opened) { this.opened = this.plotCount; setOpened(this.plotCount); this.all({ t: 'city', ...this.cityInfo() }); }
  }
  // the streets moved once. Everybody who was somewhere in the old city wakes up at their gate, or in front of the hotel
  async newWorld() {
    if (this.conf.world === WORLD) return; const l = await this.db.q('SELECT id, home FROM citizens WHERE x IS NOT NULL');
    await this.db.tx(async (t) => { for (const c of l) { const g = c.home === null ? SPAWN : homeGate(c.home); await t.q('UPDATE citizens SET x = $2, z = $3, y = $4 WHERE id = $1', [c.id, g.x, g.z, g.y]); } await t.q("UPDATE cars SET x = NULL, z = NULL, place = CASE WHEN place LIKE 'home:%' THEN place END"); /* the old car parks are gone: each car goes to the one nearest to its owner's home */ await t.q("INSERT INTO settings (key, value) VALUES ('world', $1::jsonb) ON CONFLICT (key) DO UPDATE SET value = $1::jsonb", [JSON.stringify(WORLD)]); }); this.conf.world = WORLD;
  }
  // a bonus event set by the staff
  bonus() { const b = this.conf.boost; return b && b.until > Date.now() ? b.pay : 1; }
  cityInfo() { return { ...this.govInfo(), hour: this.conf.hour, boost: this.bonus() > 1 ? this.conf.boost : null, orgs: this.orgList(), yards: this.yardColors(), gates: gatesOpen(), medikit: this.conf.medikitPrice, carsOut: this.conf.carsOut, carWeak: this.conf.carWeak, pop: this.pop, treasury: this.treasury, plots: this.plotCount, duty: Object.fromEntries(Object.keys(DEPTS).map((d) => [d, this.inSight(d).length])) }; }
  get now() { return Date.now() / 1000; }

  /* ---------- messages ---------- */
  send(p, m) { if (p.ws && p.ws.readyState === 1) p.ws.send(JSON.stringify(m)); }
  all(m, except) { if (this.stopping) return; const s = JSON.stringify(m); for (const p of this.players.values()) if (p !== except && p.ws?.readyState === 1 && !p.ws.door) p.ws.send(s); this.links?.cast(s, except?.ws); }
  toast(p, text, kind = 'info') { this.send(p, { t: 'toast', text, kind }); }
  notice(p, title, text) { this.send(p, { t: 'notice', title, text }); }
  // reaches a citizen now, or the next time they come in
  async tell(id, title, text) { const p = this.players.get(id); if (p) this.notice(p, title, text); else await this.db.q('INSERT INTO notices (citizen_id, title, body) VALUES ($1, $2, $3)', [id, title, text]); }
  // work for one citizen that must not overlap with their own messages
  later(p, fn, what = 'work') { p.queue = p.queue.then(fn).catch((e) => { if (e instanceof Refused) this.toast(p, e.message, 'bad'); else this.log(`${what} failed`, e); }); return p.queue; }
  card(p) { const c = { id: p.id, name: p.name, look: p.look, dept: DEPTS[p.dept]?.plain?.includes(p.post) ? null : p.dept, plot: p.plot, rank: 0 }; this.hookNow('card', p, c); return c; }
  me(p) { const m = { t: 'me', money: p.money, hp: Math.round(p.hp), dept: p.dept, post: p.post || null, done: p.done, wanted: p.wanted, task: p.task, cars: p.garage }; this.hookNow('me', p, m); this.send(p, m); }

  /* ---------- arriving and leaving ---------- */
  // one at a time for each citizen: whoever was here before leaves first and everything about them is written down, then it is read again
  join(id, ws) { const before = this.joining.get(id) || Promise.resolve(), now = before.catch(() => {}).then(() => this.comeIn(id, ws)); this.joining.set(id, now); return now.finally(() => { if (this.joining.get(id) === now) this.joining.delete(id); }); }
  async comeIn(id, ws) {
    const old = this.players.get(id);
    if (old) { this.send(old, { t: 'bye', text: 'You signed in somewhere else' }); await this.leave(old, true); }
    await this.leaving.get(id); await this.purses.open(this.db, id);
    const [c] = await this.db.q('SELECT * FROM citizens WHERE id = $1', [id]);
    if (!c || c.closed) throw new Refused('No such citizen');
    const done = Object.fromEntries((await this.db.q('SELECT dept, done FROM service WHERE citizen_id = $1', [id])).map((s) => [s.dept, s.done]));
    const garage = await this.carsOf(id);
    const first = c.x === null;
    const p = { id, ws, name: c.name, look: c.look, hp: Math.max(20, c.hp), plot: null, plots: new Set(), dim: 0, in: null, x: first ? SPAWN.x + (Math.random() - 0.5) * 10 : c.x, z: first ? SPAWN.z + Math.random() * 4 : c.z, y: first ? SPAWN.y : c.y ?? Infinity, h: 0, a: 'idle', sp: 0, fresh: true, budget: 10, moved: Date.now(), dept: null, done, garage, wanted: Array.isArray(c.wanted) ? c.wanted : [], car: null, seat: 0, task: null, downed: 0, chat: [], queue: Promise.resolve(), fast: 0, seen: Date.now() };
    const purses = this.purses; Object.defineProperty(p, 'money', { enumerable: true, get: () => purses.of(id), set(v) { if (purses.open_) purses.m.get(id).money = v; } }); Object.defineProperty(p, 'savings', { enumerable: true, get: () => purses.bank(id), set(v) { if (purses.open_) purses.m.get(id).savings = v; } }); Object.defineProperty(p, 'funds', { get: () => purses.of(id) + purses.bank(id) }); // only the bank changes it. Tests may
    p.newHere = first; this.unstick(p); await this.hook('join', p, c); { const [n] = await this.db.q('SELECT banned_until > now() AS banned FROM citizens WHERE id = $1', [id]); if (n?.banned) throw new Refused('Removed from the city'); } const kept = this.kept.get(id); if (kept) Object.assign(p, kept.o); this.kept.delete(id); if (this.stopping) throw new Refused('The city is restarting');
    this.players.set(id, p); ws.enter?.(id);
    await this.hook('again', p); // from here on every change reaches them. What somebody else changed while all this was read is read once more
    if (this.players.get(id) !== p) throw new Refused('You left the city');
    if (id > this.pop) await this.countCity();
    this.send(p, { t: 'hello', now: Date.now(), you: { ...this.card(p), address: p.plot === null ? null : homeInfo(p.plot).address, x: p.x, y: p.y, z: p.z }, city: this.cityInfo(), people: [...this.players.values()].map((q) => this.card(q)), broken: [...this.broken], first, ...this.extra(p) });
    this.me(p); const all = SYSTEMS.map((s) => s.entered?.(this, p)); this.sendCalls(p); await Promise.all(all); // a cell or a hotel room at once, before they can do anything else
    this.all({ t: 'join', who: this.card(p) }, p);
    return p;
  }
  extra(p) { const o = {}; this.hookNow('hello', p, o); return o; }
  // the citizen with this number, once nobody is on their way in or out under it. For changes that were just written down: whoever comes in at that very moment may have read the old state
  async nowHere(id) { for (let k = 0; k < 5 && (this.joining.has(id) || this.leaving.has(id)); k++) await Promise.allSettled([this.joining.get(id), this.leaving.get(id)]); return this.players.get(id) || null; }
  // a change to somebody, here or not: to the person if they are in the city, otherwise in the records, and to the person after all if they came in meanwhile
  async either(id, live, stored) { let q = await this.nowHere(id); if (!q) { await stored(); q = await this.nowHere(id); } if (q) live(q); return q; }
  leave(p, quiet) {
    if (this.players.get(p.id) !== p) return this.leaving.get(p.id) || Promise.resolve();
    const now = this.goOut(p, quiet).finally(() => { if (this.leaving.get(p.id) === now) this.leaving.delete(p.id); }); this.leaving.set(p.id, now); return now;
  }
  async goOut(p, quiet) {
    this.hookNow('leave', p); this.players.delete(p.id);
    if (p.car) this.getOut(p);
    this.dropTask(p, 'left the city');
    for (const [k, v] of this.cars) if (v.owner === p.id && !v.garage) { this.emptyCar(v); this.cars.delete(k); }
    this.all({ t: 'left', id: p.id });
    if (p.dept) this.dutyChanged();
    // whatever they were in the middle of is finished first, so what is written down is how it ended
    const o = {}; for (const k of KEPT) if (p[k] !== undefined && p[k] !== null) o[k] = p[k]; this.kept.set(p.id, { o, at: Date.now() });
    await Promise.race([p.queue, new Promise((ok) => { setTimeout(ok, 3000).unref?.(); })]); await this.hook('left', p).catch((e) => this.log('leave failed', e)); await this.save(p).catch((e) => this.log('save failed', e.message));
    if (!this.players.has(p.id) && !this.joining.has(p.id)) this.purses.close(p.id);
    if (quiet) p.ws?.close(4001, 'Signed in elsewhere');
  }
  save(p) { return this.db.q('UPDATE citizens SET x = $2, z = $3, hp = $4, jail = $5, labour = $6, wanted = $7::jsonb, food = $8, drink = $9, down_left = $10, down_why = $11, y = $12, seen = now() WHERE id = $1', [p.id, p.in ? p.in.back.x : p.x, p.in ? p.in.back.z : p.z, Math.round(Math.max(0, p.hp)), Math.round(p.jail || 0), p.labour || 0, JSON.stringify(p.wanted), p.food, p.drink, p.downed ? Math.max(1, Math.ceil(p.downLeft)) : null, p.downed ? p.downWhy : null, p.in ? p.in.back.y ?? null : p.y]); }
  // a few at a time, and one that cannot be written never holds up the others
  async saveAll() { const all = [...[...this.players.values()].map((p) => () => this.save(p)), ...[...this.cars.values()].map((v) => () => this.saveCar(v))]; for (let k = 0; k < all.length; k += 16) for (const r of await Promise.allSettled(all.slice(k, k + 16).map((f) => f()))) if (r.status === 'rejected') this.log('save failed', r.reason?.message); }

  // one message at a time per citizen, so two quick clicks cannot race each other
  handle(p, m) {
    const now = Date.now();
    if (m?.t === 'mv') { p.steps = Math.min(150, (p.steps ?? 150) + ((now - (p.stepsAt || now)) / 1000) * 30); p.stepsAt = now; if (p.steps < 1) { this.odd(p, 'flood'); return null; } p.steps--; return this.move(p, m); }
    if (m?.t === 'oops') { if (sound(m)) ACTIONS.oops.call(this, p, m); return null; }
    p.seen = now;
    // far more than any person can press; a program that goes on and on is not heard
    p.breath = Math.min(BREATH.most, (p.breath ?? BREATH.most) + ((now - (p.breathAt || now)) / 1000) * BREATH.each); p.breathAt = now; if (p.breath < 1) { if (m?.n) this.send(p, { t: 'nak', n: m.n, text: 'Slow down a little' }); this.odd(p, 'flood'); return null; } p.breath--;
    p.backlog = (p.backlog || 0) + 1;
    if (p.backlog > 40) { p.backlog--; return null; }
    p.queue = p.queue.then(() => this.act(p, m)).catch((e) => {
      if (e instanceof Refused) this.toast(p, e.message, 'bad'); else { this.log('message failed', m?.t, e); this.toast(p, 'That did not work, please try again', 'bad'); }
      if (m?.n) this.send(p, { t: 'nak', n: m.n, text: e instanceof Refused ? e.message : 'Try again' });
    }).finally(() => { p.backlog--; });
    return p.queue;
  }
  async act(p, m) {
    if (!sound(m)) this.odd(p, 'shape'); if (!sound(m)) throw new Refused('That did not work, please try again');
    const f = Object.hasOwn(ACTIONS, m?.t) && ACTIONS[m.t];
    if (!f || this.players.get(p.id) !== p) return;
    if (p.downed && !DOWN_MAY.has(m.t)) throw new Refused('You are knocked out. You can only call the medical staff.');
    this.hookNow('before', p, m);
    await f.call(this, p, m);
  }

  /* ---------- moving ---------- */
  move(p, m) {
    const now = Date.now(), dt = Math.max(0, Math.min(2.2, (now - p.moved) / 1000));
    p.moved = now;
    if (!num(m.x) || !num(m.z) || !num(m.h)) return;
    if (p.downed || p.cuffed) return;
    if (p.pow && this.flies(p, m, dt)) return;
    if (p.pen && Math.hypot(m.x - p.pen.x, m.z - p.pen.z) > p.pen.r) { this.send(p, { t: 'fix', x: p.x, y: p.y, z: p.z, h: p.h }); return; }
    if (p.in) { if (!this.inRoom(p, m, dt)) return; }
    else if (p.still > now) { this.send(p, { t: 'fix', x: p.x, y: p.y, z: p.z, h: p.h }); return; }
    const v = p.car && this.cars.get(p.car), driving = v && p.seat === 0;
    if (!v && !p.in && num(m.y)) { // nobody walks along the bottom of the river. Whoever falls in climbs out where they last stood
      if (tooDeep(m.x, m.z, m.y, 0.15) && surface(m.x, m.z, m.y, SP).water > m.y + 0.9) { this.ashore(p); return; }
      if (p.dry && Math.abs(m.y - p.dry.y) < 1.5 && dist(m, p.dry) < 3 && dist(p, p.dry) < CLIMB && tooDeep(p.x, p.z, p.y) && !tooDeep(m.x, m.z, m.y)) { Object.assign(p, p.dry); p.fresh = true; p.budget = Math.max(p.budget, 5); } // their own game has done it already
    }
    if (v && !driving) { p.x = v.x; p.y = v.y; p.z = v.z; return; }
    if (!!m.v !== !!driving) return; // a message from before getting in or out
    if (!driving && p.fallen > now) { p.a = p.fallen - now > FALLS.up ? 'down' : 'up'; p.sp = 0; if (Math.hypot(m.x - p.x, m.z - p.z) > 0.8) this.send(p, { t: 'fix', x: p.x, y: p.y, z: p.z, h: p.h }); return; } // lying on the road
    const kind = driving ? craftOf(v.type) : null; let vmax = FOOT; if (driving) { const weak = this.conf.carWeak, power = this.isDry(v) ? 0 : strength(v.cond ?? 100, { ...CRASH, weak }), fell = kind ? 0 : Math.max(0, p.y - (num(m.y) ? m.y : p.y)); if (power) v.dying = null; else { v.dying ??= (v.real ?? 0) + 6; v.dying = Math.max(2.4, Math.sqrt(v.dying ** 2 + 19.6 * Math.min(3, fell)) - 0.25 * dt); } const top = power ? CAR_SPEC[v.type].vmax * 1.12 * slowOf(v.cond ?? 100, weak) + (v.cond < weak ? 5 : 0) : v.dying + (v.pushed && now - v.pushed.at < 4000 ? v.pushed.v : 0); v.lim = Math.min(v.lim ?? 14, (v.real ?? 0) + 15) + handling(v.type).pull * 1.7 * dt; const down = v.wasUp === undefined || kind ? 0 : Math.max(-12, Math.min(12, v.wasUp - p.y)); v.wasUp = p.y; v.lim += Math.max(0, down) * 0.7; v.downhill = Math.max(0, Math.min(80, (v.downhill || 0) * Math.exp(-dt / 8) + down)); /* metres it came down lately: whoever rolls down a hill gets faster than its motor alone. Going up takes it away again, so hopping gains nothing */ vmax = Math.min(Math.sqrt(top * top + 19.6 * (v.downhill || 0)), v.lim); if (inside(m.x, m.z, kind ? (num(m.y) ? m.y : p.y) : heightAt(m.x, m.z, Math.min(num(m.y) ? m.y : p.y, p.y + 9)))) { this.send(p, { t: 'fix', x: p.x, y: p.y, z: p.z, h: p.h }); return; } } // a car needs time to get fast
    // a travel allowance that fills with time: lag is forgiven, teleporting is not
    p.budget = Math.max(p.budget, Math.min(p.budget + vmax * dt, driving ? vmax * 1.6 + 6 : vmax * 2.2 + 1));
    const d = Math.hypot(m.x - p.x, m.z - p.z), [ex, ez] = p.in ? [m.x, m.z] : hold(m.x, m.z);
    if (d > p.budget + 0.5 || Math.hypot(m.x - ex, m.z - ez) > 0.6) { this.send(p, { t: 'fix', x: p.x, y: p.y, z: p.z, h: p.h }); p.fixes = (p.fixes || 0) + 1; this.odd(p, 'far'); return; }
    // the way there has to be free, and nobody hangs in the air
    let y; if (p.in) { const f = floorOf(SETS[p.in.set]); y = num(m.y) ? Math.max(f - 1, Math.min(f + 4, m.y)) : f; } else if (driving) { if (p.fresh) p.fly = null; y = kind ? craftHeight(this, p, v, m, dt) : carHeight(p, m, now); if (y === null) { this.send(p, { t: 'fix', x: p.x, y: p.y, z: p.z, h: p.h }); return; } /* a boat needs water */ } else { if (p.fresh) { p.y = num(m.y) ? Math.max(groundAt(m.x, m.z) - 0.6, Math.min(m.y, p.y + 2.5, footing(this, m.x, m.z, Math.min(m.y, p.y + 2.5) + 0.3))) : standY(m.x, m.z, p.y + 0.6); p.air = p.base = null; } y = heightFor(this, p, m, now); }
    if (!p.in && this.gateHolds(p, m)) { this.send(p, { t: 'fix', x: p.x, y: p.y, z: p.z, h: p.h }); return; }
    if (!p.in && d > 0.01 && (!mayStep(this, p, m, y, driving ? d * 1.3 + 2 : Math.max(d * 1.2 + 0.4, FOOT * dt + 0.8), !!driving) || !this.mayPass(p, m))) { this.send(p, { t: 'fix', x: p.x, y: p.y, z: p.z, h: p.h }); this.odd(p, 'wall'); return; } p.fresh = false;
    if (!p.in && !driving && num(m.y) && Math.abs(y - m.y) > 1) { this.send(p, { t: 'fix', x: m.x, y, z: m.z, h: m.h }); } // both have to agree whether they are on the bridge or below it
    p.at = num(m.ts) ? Math.max(p.at || 0, now - 1500, Math.min(now, m.ts)) : now; /* when it was measured, by the clock of the city. It only decides how smoothly others see it */ p.budget -= d; if (driving) this.wearDown(v, d * WEARS); p.x = m.x; p.z = m.z; p.h = m.h; p.y = y; if (!p.in && !driving) { this.inOrOut(p); if (p.run) this.onCourse(p); }
    p.sp = num(m.sp) ? (driving ? Math.max(-15, Math.min(95, m.sp)) : Math.max(0, Math.min(RUN + 0.4, m.sp))) : 0;
    p.a = SHOWS.has(m.a) || (m.a === 'aimlong' && p.aim) ? m.a : 'idle';
    if (d > 0.05) p.seen = now;
    if (!p.in && !driving && !p.air && !tooDeep(p.x, p.z, p.y)) p.dry = { x: p.x, y: p.y, z: p.z };
    if (driving) { v.x = p.x; v.y = p.y; v.z = p.z; v.h = p.h; v.v = p.sp; v.st = num(m.st) ? Math.max(-1, Math.min(1, m.st)) : 0; v.used = now; v.at = p.at; for (let i = 1; i < v.seats.length; i++) { const q = v.seats[i] && this.players.get(v.seats[i]); if (q) { q.x = v.x; q.y = v.y; q.z = v.z; q.seen = now; } } /* whoever rides along is where the car is */ v.real = Math.min(105, (v.real ?? 0) * Math.exp(-dt / 0.6) + d / 0.6); /* metres a second, over about half a second. Messages that arrive all at once count just the same */ this.hookNow('drove', p, v, m, d, dt); }
  }
  // how high they are. On foot nobody stays in the air for longer than a jump or a fall takes, and nobody is below the ground
  // someone who left the game where a new street or building stands now is put on the pavement in front of it
  unstick(p) {
    if (p.car || p.in) return; const [x, z] = hold(p.x, p.z); p.y = standY(x, z, Number.isFinite(p.y) ? p.y + 0.5 : groundAt(x, z) + 2.6); if (inCell(x, z)) { this.moveTo(p, SPAWN); return; }
    const wet = tooDeep(x, z, p.y + 0.3), stuck = solidsNear(x, z, 0.4).some((s) => !s.low && !s.carOnly && s.y1 > p.y + 1 && s.y0 < p.y + 1.5 && inBox(s, x, z, 0.2)); if (!wet && !stuck) { if (x !== p.x || z !== p.z) this.moveTo(p, { x, z, y: p.y }); return; }
    this.moveTo(p, this.streetBeside(x, z));
  }
  ashore(p) { const q = p.dry && dist(p, p.dry) < CLIMB ? p.dry : this.streetBeside(p.x, p.z); this.place(p, q.x, q.z, p.h, q.y); this.toast(p, 'You climbed out of the water', 'info'); }
  moveTo(p, q) { if (this.players.get(p.id) === p) this.place(p, q.x, q.z, p.h, q.y); else { p.x = q.x; p.z = q.z; p.y = q.y; } }
  // the pavement closest to a place
  streetBeside(x, z) { const o = roadNear(x, z, 9000, (r) => !r.air && r.kind !== 'highway' && r.kind !== 'dirt'), { r } = o, e = Math.min(14, r.len / 2), s = Math.max((r.t0 || 0) + 2, Math.min(r.len - (r.t1 || 0) - 2, Math.max(e, Math.min(r.len - e, o.s)))); return pavementAt({ r, s, way: o.side }); }
  // behind the wheel or on another seat
  sit(p, v, seat) {
    if (seat === 0) { v.last = p.id; v.over = false; } // who drove it last, for the police
    v.seats[seat] = p.id; p.car = v.id; p.seat = seat; p.x = v.x; p.z = v.z; p.h = v.h; p.y = v.y; p.budget = 6; p.hold = null; v.used = Date.now(); this.send(p, { t: 'in', v: v.id, seat, x: v.x, y: v.y, z: v.z, h: v.h, go: v.free && !seat ? +v.v.toFixed(1) : 0, type: v.type, cond: v.cond === undefined ? undefined : Math.round(v.cond) }); this.hookNow('boarded', p, v);
  }
  // puts someone somewhere in the open city. A room they were in is left behind
  place(p, x, z, h = p.h || 0, y = undefined) { if (p.in) this.outOfRoom(p); else if (p.dim) this.toStreet(p); this.put(p, x, z, h, y); }
  put(p, x, z, h = p.h || 0, y = p.in ? floorOf(SETS[p.in.set]) : standY(x, z, groundAt(x, z) + 2.6)) { if (p.car) this.getOut(p); p.x = x; p.z = z; p.y = y; p.fresh = true; p.air = p.base = null; p.hold = null; p.h = h; p.budget = 5; p.dry = p.in || tooDeep(x, z, y) ? null : { x, y, z }; p.moved = Date.now(); /* a step from before, still on its way, is not a way back */ this.send(p, { t: 'fix', x, y, z, h, hard: true }); }

  /* ---------- cars ---------- */
  addCar(o) { const v = { id: this.nextId++, v: 0, st: 0, siren: false, seats: Array(SEATS[o.type] || 2).fill(null), used: Date.now(), color: 0, base: { x: o.x, z: o.z }, ...o }; v.y ??= heightAt(v.x, v.z); this.cars.set(v.id, v); if (v.garage) (this.outs ||= new Map()).set(v.garage, v); return v; }
  emptyCar(v) { for (const id of v.seats) { const p = id && this.players.get(id); if (p) this.getOut(p); } }
  // where somebody stands after getting out: beside their own door, or wherever there is room, and never on the other side of a wall
  // where whoever leaves this boat can stand: on a jetty, or on dry land close by. Nobody steps out into deep water
  landing(v) { const q = stepOut(v); if (q) return q; const r = (CAR_SIZE[v.type]?.[1] || 5) / 2; for (const e of [r + 1, r + 3, r + 5]) for (let a = 0; a < 12; a++) { const x = v.x + Math.sin(v.h + a * 0.5236) * e, z = v.z + Math.cos(v.h + a * 0.5236) * e, y = standY(x, z, (v.y || 0) + 1); if (!tooDeep(x, z, y, -0.5) && Math.abs(y - (v.y || 0)) < 1.6 && !walled(this, x, z, y)) return { x, y, z }; } return null; }
  besideCar(p, v, side) {
    const [w = 1.9, l = 4.4] = CAR_SIZE[v.type] || [], s = w / 2 + 0.7, e = l / 2 + 0.7, c = Math.cos(v.h), n = Math.sin(v.h), y = v.y || 0, at = { x: v.x, z: v.z, y }; Object.assign(p, at);
    for (const [a, b] of [[side * s, 0], [-side * s, 0], [0, -e], [0, e]]) { const x = v.x + c * a + n * b, z = v.z - n * a + c * b, m = { x, z, y }; if (!walled(this, x, z, y) && mayStep(this, at, m, y, Math.hypot(a, b) + 0.01) && this.mayPass(p, m)) return [x, z]; } return [v.x, v.z];
  }
  getOut(p) {
    const v = this.cars.get(p.car); const seat = p.seat;
    p.car = null; p.seat = 0; p.a = 'idle'; p.belt = false;
    if (v) { this.passDoor(v, seat); if (v.seats[seat] === p.id) v.seats[seat] = null; if (seat === 0) { this.rollOn(v); if (!v.free) v.v = 0; v.hand = 0; v.lim = v.was = v.top = v.odo = v.lies = undefined; v.siren = false; } if (craftOf(v.type) === 'boat') { const q = this.landing(v) || this.streetBeside(v.x, v.z); Object.assign(p, { x: q.x, z: q.z, y: q.y ?? groundAt(q.x, q.z), h: q.h ?? v.h }); } else { [p.x, p.z] = this.besideCar(p, v, doorOf(v.type, seat) % 2 ? -1 : 1); p.y = standY(p.x, p.z, (v.y ?? p.y) + 0.5); p.h = v.h; } }
    p.budget = 8; p.fast = 0; p.fresh = true;
    this.send(p, { t: 'out', x: p.x, y: p.y, z: p.z, h: p.h, fell: p.fallen > Date.now() ? p.fallen - Date.now() : undefined });
  }
  freeSpot(list) { return list.find((g) => ![...this.cars.values()].some((v) => dist(v, g) < 4.5)); }
  // the nearest kerb: a free place at the left edge of the street beside the player
  kerb(p) {
    const o = roadNear(p.x, p.z, 150, (r) => !r.air && r.kind !== 'highway' && r.kind !== 'dirt'); if (!o) return null; const { r } = o, a = (r.t0 || 0) + 7, b = r.len - (r.t1 || 0) - 7;
    for (let k = 0; k < 14; k++) { const s = o.s + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 7; if (s < a || s > b) continue; for (const way of [o.side, -o.side]) { const g = lane(r, s, way, r.half - 1.2); if (![...this.cars.values()].some((v) => dist(v, g) < 5.5)) return { x: g.x, y: g.y, z: g.z, h: g.h }; } }
    return null;
  }

  /* ---------- jobs ---------- */
  // who can be seen on duty. Agents in plain clothes never are
  inSight(dept) { return this.onDuty(dept).filter((p) => !DEPTS[dept].plain?.includes(p.post)); }
  onDuty(dept) { return [...this.players.values()].filter((p) => p.dept === dept); }
  law() { return [...this.players.values()].filter((p) => isLaw(p.dept)); } // police and FIB on duty
  // open or lock one of the locked doors, such as 'bank.vault', for everybody
  setGate(id, on) { if (isOpen(id) === !!on) return; openGate(id, !!on); this.all({ t: 'city', ...this.cityInfo() }); }
  dutyChanged() { this.all({ t: 'city', ...this.cityInfo() }); }
  callView(c) { return { id: c.id, kind: c.kind, dept: c.dept, x: r2(c.x), z: r2(c.z), step: c.step, taken: c.taken, place: c.place, note: c.note, at: c.at, who: c.who || null, look: c.look, a: c.a, hidden: c.hidden || false, y: c.y || 0, goal: c.goal && c.step ? c.goal : null, node: c.node, legs: c.legs?.length, leg: c.leg, on: c.on, spot: c.spot, bonus: c.bonus || undefined }; }
  sendCalls(p) { this.send(p, { t: 'calls', list: [...this.calls.values()].filter((c) => this.hearsOf(p, c)).map((c) => this.callView(c)) }); }
  // a fire or a pothole can be seen by everyone. Where a person needs help is told to the service, and to that person
  hearsOf(p, c) { return !c.who || c.who === p.id || p.dept === c.dept || c.taken === p.id; }
  pushCall(c) { const m = { t: 'call', c: this.callView(c) }; if (!c.who) this.all(m); else if (!this.stopping) for (const p of this.players.values()) if (this.hearsOf(p, c)) this.send(p, m); }
  addCall(kind, o) {
    const T = TASKS[kind], c = { id: this.nextId++, kind, dept: T.dept, step: 0, taken: null, at: Date.now(), a: 'idle', h: 0, ...o };
    c.y ??= standY(c.x, c.z, groundAt(c.x, c.z) + 2.6); c.place = o.place || placeName(c.x, c.z);
    this.calls.set(c.id, c); this.pushCall(c);
    for (const p of this.onDuty(c.dept)) if (!p.task && !p.downed && (!T.post || T.post === p.post)) this.toast(p, `${T.title}: ${c.place}`, 'call');
    return c;
  }
  endCall(c, why) {
    this.calls.delete(c.id);
    if (c.kind === 'light') { this.broken.delete(c.node); this.all({ t: 'broken', list: [...this.broken] }); }
    if (c.spot) this.setFence(c.spot, false); // mended, or closed from the control room
    const p = c.taken && this.players.get(c.taken);
    if (p && p.task === c.id) { p.task = null; p.hold = null; this.me(p); }
    this.all({ t: 'uncall', id: c.id, why });
  }
  dropTask(p, why) { const c = p.task && this.calls.get(p.task); p.task = null; p.hold = null; if (c) { c.taken = null; c.step = 0; c.hidden = false; c.a = 'idle'; if (c.home) { c.x = c.home.x; c.z = c.home.z; c.y = c.home.y ?? c.y; } if (c.legs) { c.leg = 0; Object.assign(c, { x: c.legs[0].x, y: c.legs[0].y, z: c.legs[0].z }); } if (c.kind === 'parcel') this.endCall(c, why); else this.pushCall(c); } }
  // where work turns up: some street around the building of a service, with a pavement
  pavement(dept = 'gov', reach = 700) { const at = PLACES[dept].duty; for (let n = 0; ; n++) { const q = pavementAt(someStreet(at, reach)); if (n > 20 || (Math.hypot(q.x - at.x, q.z - at.z) > 50 && !tooDeep(q.x, q.z))) return q; } }
  lanePoint(dept = 'roads', reach = 900) { for (let n = 0; ; n++) { const q = laneAt(someStreet(PLACES[dept].duty, reach)); if (n > 30 || ![...this.calls.values()].some((c) => dist(c, q) < 25)) return q; } }
  makeCall(dept, post = null) {
    for (const s of SYSTEMS) { const c = s.makeCall?.(this, dept, post); if (c) return c; }
    if (dept === 'police') {
      if ([...this.calls.values()].filter((c) => c.kind === 'patrol' && !c.taken).length > 1) return null;
      const legs = [this.pavement('police')]; for (let n = 0; n < 60 && legs.length < 4; n++) { const q = this.pavement('police'); if (legs.every((l) => dist(l, q) > 110) && dist(legs.at(-1), q) < 420) legs.push(q); } return this.addCall('patrol', { ...legs[0], legs: legs.map((l) => ({ ...l, name: placeName(l.x, l.z) })), leg: 0, note: `${legs.length} places to check` });
    }
    if (dept === 'fire') { const at = PLACES.fire.duty, near = SHOPFRONTS.filter((q) => Math.hypot(q.x - at.x, q.z - at.z) < 1100 && ![...this.calls.values()].some((c) => dist(c, q) < 20)), q = pickOf(near); return q && this.addCall('blaze', { x: q.x, z: q.z, y: q.y, note: 'Smoke reported at the front' }); }
    if (dept === 'roads') {
      if (Math.random() < 0.22 && ![...this.calls.values()].some((c) => c.kind === 'bins' && !c.taken)) { const a = this.pavement('roads'), legs = [a]; for (let n = 0; n < 60 && legs.length < 4; n++) { const o = roadNear(a.x + (Math.random() - 0.5) * 260, a.z + (Math.random() - 0.5) * 260, 60, (r) => !r.air && r.walk > 1.2 && r.kind !== 'highway'); if (!o || o.s < (o.r.t0 || 0) + 4 || o.s > o.r.len - (o.r.t1 || 0) - 4) continue; const q = pavementAt({ r: o.r, s: o.s, way: o.side }); if (legs.every((l) => dist(l, q) > 25)) legs.push(q); } return this.addCall('bins', { ...legs[0], legs, leg: 0, note: `${legs.length} bins to empty` }); }
      const k = Math.random();
      if (k < 0.4) { const at = this.pavement('roads', 1100), n = nearJunction(at.x, at.z); if (n && hasLights(n) && !this.broken.has(n.id)) { const [arm] = n.arms, r = arm.r, s = arm.out > 0 ? (r.t0 || 0) + 1 : r.len - (r.t1 || 0) - 1, q = lane(r, s, arm.out > 0 ? 1 : -1, r.half + 0.9); this.broken.add(n.id); this.all({ t: 'broken', list: [...this.broken] }); return this.addCall('light', { x: q.x, z: q.z, y: q.y, node: n.id, note: 'Signal is flashing amber' }); } }
      return this.addCall(k < 0.75 ? 'pothole' : 'debris', { ...this.lanePoint(), note: k < 0.75 ? 'Deep hole in the lane' : 'Boxes fell off a truck' });
    }
    if (dept === 'gov') { const own = [...this.plots.values()].filter((q) => q.owner && q.pieces?.length > 5); if (own.length && Math.random() < 0.6) { const idx = pickOf(own).idx; return this.addCall('inspect', { ...homeGate(idx), plot: idx, place: homeInfo(idx).address, note: 'Routine safety inspection of a home' }); } const d = PLACES[pickOf(DOORS)].door; if ([...this.calls.values()].some((c) => c.kind === 'inspect' && dist(c, d) < 5)) return null; return this.addCall('inspect', { x: d.x, z: d.z, y: d.y, note: 'Fire exits, steps and lights at the entrance' }); }
    if (dept === 'courier') { const idx = this.owned.size && Math.random() < Math.min(0.75, this.owned.size / 30) ? pickOf([...this.owned]) : -1, to = idx < 0 ? PLACES[pickOf(DOORS)].door : homeGate(idx), g = { x: to.x, y: to.y, z: to.z }, d = PLACES.courier.duty, place = idx < 0 ? placeName(g.x, g.z) : homeInfo(idx).address; return this.addCall('parcel', { x: d.x, z: d.z, y: d.y, goal: g, place, bonus: Math.round(Math.hypot(g.x - d.x, g.z - d.z) * 0.22), note: `Parcel for ${place}` }); }
    return null;
  }
  // services with more than one kind of post, like ambulance crews and the ward, each get their own calls
  feedCalls(now) {
    for (const [dept, post] of Object.entries(DEPTS).flatMap(([d, v]) => (v.posts && !v.plain ? Object.keys(v.posts).map((k) => [d, k]) : [[d, null]]))) {
      const key = post ? `${dept}:${post}` : dept, n = this.onDuty(dept).filter((p) => !post || p.post === post).length, open = [...this.calls.values()].filter((c) => c.dept === dept && (!post || (TASKS[c.kind].post || 'street') === post));
      const want = n ? Math.min(6, 2 + n) : ['roads', 'fire', 'utility'].includes(key) && this.players.size ? 1 : 0;
      if (open.filter((c) => !c.taken).length < want && now > (this.spawnAt[key] || 0)) { this.makeCall(dept, post); this.spawnAt[key] = now + (n ? 5 : 45) * 1000; }
      // nobody took it: it is closed from the control room in the end, so the city never stops working
      for (const c of open) if (!c.taken && !c.who && c.shop === undefined && now - c.at > (n ? 600 : 240) * 1000) this.endCall(c, 'Closed from the control room');
    }
  }
  async finish(p, c, extra = 0, share = 1) {
    const T = TASKS[c.kind], d = c.dept;
    const quick = Math.max(0, 1 - (Date.now() - c.takenAt) / 240000); // up to 30% more for a fast answer
    const base = Math.round((T.pay * share + (c.bonus || 0) + extra) * (1 + 0.3 * quick * share));
    this.endCall(c, 'done'); await this.pay(p, d, base, T.title); await this.hook('finished', p, c);
  }
  // wages: the mayor's pay and tax, the rank, and what the treasury can afford
  // secs: how long this work takes a quick and careful person. Whoever is done sooner earns for the time it took, so clicking without reading, or a program that does it, is worth nothing extra
  paced(p, title, secs) { const k = `${p.id} ${title}`, now = Date.now(), last = this.paces.get(k) || 0; this.paces.set(k, now); if (this.paces.size > 5000) for (const [x, t] of this.paces) if (now - t > 600000) this.paces.delete(x); return Math.min(1, (now - last) / (secs * 1000)); }
  async pay(p, dept, full, title, secs = 0) {
    const base = secs ? Math.max(1, Math.round(full * this.paced(p, title, secs))) : full; this.toil(p);
    const before = rankOf(p.done[dept] || 0), w = await bank.wage(this.db, p.id, dept, Math.round(base * this.learned(p, dept) * this.bonus()), `${title}, ${DEPTS[dept].name}`, this.policy); p.money = w.money; p.done[dept] = w.done; this.treasury = w.treasury; this.me(p); this.send(p, { t: 'paid', net: w.net, tax: w.tax, title, cut: w.cut < 1 ? w.cut : undefined });
    await this.rise(p, dept, before); if (p.loan > 0) await this.payBack(p, w.net); return w;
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
    if (c.kind === 'parcel' && c.step === 0) this.toast(p, `Parcel loaded. Deliver to ${c.place}.`, 'good');
    if (c.kind === 'downed') { const v = this.players.get(c.who); if (v?.downed) { this.standUp(v); this.toast(v, `${p.name} brought you back. Take it slowly for a moment.`, 'good'); } }
    if (c.kind === 'report') { const v = this.players.get(c.who); if (v) this.toast(v, `Officer ${p.name} took your statement`, 'good'); }
    if (c.legs && c.step === 0 && c.leg + 1 < c.legs.length && (await this.legDone(p, c)) !== false) { c.leg++; Object.assign(c, { x: c.legs[c.leg].x, y: c.legs[c.leg].y, z: c.legs[c.leg].z, place: c.legs[c.leg].name || c.place }); this.pushCall(c); this.me(p); return; }
    for (const s of SYSTEMS) if (s.stepDone && (await s.stepDone(this, p, c)) === false) return;
    if (c.step + 1 < TASKS[c.kind].steps.length) { c.step++; this.pushCall(c); this.me(p); return; }
    await this.finish(p, c);
  }
  async legDone(p, c) { for (const s of SYSTEMS) if (s.legDone && (await s.legDone(this, p, c)) === false) return false; return true; }
  runCalls(dt, now) {
    for (const c of this.calls.values()) {
      if (c.kind === 'downed') { const v = this.players.get(c.who); if (!v?.downed) { this.endCall(c, 'They are fine now'); continue; } c.x = v.x; c.y = v.y; c.z = v.z; }
      if (c.kind === 'clinic') { const v = this.players.get(c.who); if (!v || v.downed || v.hp >= 95 || dist(v, PLACES.medical.counter) > 34) this.endCall(c, 'The patient left'); else { c.x = v.x; c.y = v.y; c.z = v.z; } }
      if (c.kind === 'report' && !this.players.has(c.who)) this.endCall(c, 'The caller left');
      if (c.kind === 'breakdown') { const v = this.cars.get(c.car); if (!v) this.endCall(c, 'The owner has called the car home'); else if (v.cond >= 60 && this.tankOf(v) >= 3) this.endCall(c, 'It runs again'); else { c.x = v.x; c.y = v.y; c.z = v.z; } }
    }
  }

  /* ---------- getting hurt, speeding ---------- */
  hurt(v, amount, by, why = by ? `Hit by the car of ${by.name}` : 'You are badly hurt') {
    if (v.downed || v.car || v.pow?.safe || v.pow?.fly) return;
    v.hp -= amount;
    if (v.hp <= 0) this.knockOut(v, why);
    this.me(v); this.send(v, { t: 'hit' });
    if (by) this.offence(by, 'Hit a pedestrian', FEES.speeding);
  }
  offence(p, what, fine, jail = 0, by = null) { if (p.wanted.some((w) => w.what === what && Date.now() - w.at < 60000)) return; p.wanted.push({ what, fine: fineFor(fine, this.policy), jail, at: Date.now(), ...(by && { by }) }); if (p.wanted.length > 5) p.wanted.shift(); this.me(p); if (jail) this.all({ t: 'who', who: this.card(p) }); }
  checkRoads(dt, now) {
    for (const v of this.cars.values()) {
      const d = v.seats[0] && this.players.get(v.seats[0]);
      if (!d) continue;
      if (craftOf(v.type)) d.fast = 0;
      const sp = v.lies ? v.lies.v : Math.min(Math.abs(v.v), v.real ?? 0); // what the driver says, but never more than they really covered
      if (sp > 5) for (const p of this.players.values()) {
        if (p.car || p.downed || p === d || Math.abs(p.y - (v.y ?? p.y)) > 1.75 || p.dim) continue;
        const dx = p.x - v.x, dz = p.z - v.z, f = dx * Math.sin(v.h) + dz * Math.cos(v.h), s = dx * Math.cos(v.h) - dz * Math.sin(v.h), [w, l] = CAR_SIZE[v.type];
        if (Math.abs(f) < l / 2 + 0.5 && Math.abs(s) < w / 2 + 0.35 && now - (p.hitAt || 0) > 1500) { p.hitAt = now; this.hurt(p, Math.round((sp - 3) * 6), d); }
      }
      if (craftOf(v.type)) continue; // no speed cameras in the air or on the water
      const excused = (v.siren && d.dept) || d.race?.kind === 'race';
      d.fast = sp > (this.policy.limit / 3.6) * 1.34 && !excused && sp > (limitAt(v.x, v.z, this.policy.limit) / 3.6) * 1.34 ? d.fast + dt : 0;
      if (d.fast > 1.5 && now - (d.ticketAt || 0) > 90000) {
        d.ticketAt = now;
        if (this.law().length) { this.offence(d, 'Speeding', FEES.speeding); this.toast(d, 'You were caught speeding. Police can now fine you.', 'bad'); } else d.queue = d.queue.then(async () => { const r = await bank.feeUpTo(this.db, d.id, fineFor(FEES.camera, this.policy), 'Speed camera fine'); d.money = r.money; this.me(d); this.toast(d, `Speed camera: ${r.paid} fine`, 'bad'); }).catch((e) => this.log('fine failed', e));
      }
    }
  }

  /* ---------- the clock ---------- */
  step(now = Date.now()) {
    const began = performance.now(); try { this.work(now); } finally { this.stepMs = (this.stepMs || 0) * 0.98 + (performance.now() - began) * 0.02; }
  }
  work(now) {
    const dt = Math.min(0.5, (now - this.last) / 1000); this.last = now; this.tick++;
    this.runCalls(dt, now); this.checkRoads(dt, now);
    for (const p of this.players.values()) {
      if (p.hold) this.runHold(p, now);
      if (!p.downed && p.hp < 100 && this.strong(p) && this.tick % 10 === 0) { p.hp = Math.min(100, p.hp + 0.7); if (this.tick % 100 === 0) this.me(p); }
      if (p.wanted.length && p.wanted.some((w) => now - w.at > (w.jail ? 1800000 : 600000))) { p.wanted = p.wanted.filter((w) => now - w.at <= (w.jail ? 1800000 : 600000)); this.me(p); }
      if (p.dept && now - p.seen > 600000) { this.toast(p, 'You were taken off duty after ten quiet minutes'); this.goOff(p); }
    }
    if (this.tick % 10 === 0) { this.feedCalls(now); for (const [k, v] of this.cars) if (!v.seats.some(Boolean) && !v.keep && !v.garage && now - v.used > 480000) this.cars.delete(k); }
    this.hookNow('tick', now, dt);
    if (this.tick % 600 === 0) for (const [id, k] of this.kept) if (now - k.at > 3600000) this.kept.delete(id);
    if (this.tick % 300 === 0) this.countCity().catch((e) => this.log('count failed', e.message));
    this.snapshot(now);
  }
  snapshot(now) {
    const g = {}; for (const p of this.players.values()) { const c = p.task && moving(this.calls.get(p.task)); if (c) g[p.id] = c; }
    const d = {}; for (const p of this.players.values()) if (p.dim) d[p.id] = p.dim;
    const x = []; for (const p of this.players.values()) if (this.hides(p)) { x.push(p.id); const w = p.pow.watch && this.players.get(p.pow.watch); if (w) { if (w.dim) d[p.id] = w.dim; else delete d[p.id]; } }
    const frame = { now, g, d, ...(x.length && { x }), // x: staff out of sight, whom nobody is told about. Whoever watches somebody sees what there is around that person
      p: [...this.players.values()].map((p) => { const w = p.pow?.watch && this.players.get(p.pow.watch); return w ? { id: p.id, x: w.x, y: w.y, z: w.z, h: w.h, a: 'idle', seat: 0 } : p; }).map((q) => [q.id, r2(q.x), r2(q.y), r2(q.z), r2(q.h), q.downed ? 'down' : q.a, q.car || 0, q.seat, ...(q.at && now - q.at > 0 ? [Math.min(2000, now - q.at)] : [])]),
      v: [...this.cars.values()].map((v) => [v.id, v.type, v.color, r2(v.x), r2(v.z), r2(v.h), r2(v.v), r2(v.st), (v.siren ? 1 : 0) | (v.hand ? 2 : 0) | (v.over ? 4 : 0), v.seats[0] || 0, v.seats.every((s, i) => !i || s) ? 1 : 0, v.owner || 0, r2((v.cond ?? 100) / 10), v.dents || 0, r2(v.y ?? heightAt(v.x, v.z)), v.garage || 0, ...(v.seats[0] && v.at && now > v.at ? [v.open || 0, v.harm || 0, Math.min(2000, now - v.at)] : v.open || v.harm ? [v.open || 0, v.harm || 0] : [])]),
    };
    this.links?.frame(frame); // the doors work out what their own players see
    const here = []; for (const p of this.players.values()) if (p.ws?.readyState === 1 && !p.ws.door && p.ws.bufferedAmount < 400000) { p.ws.id = p.id; here.push(p.ws); }
    if (here.length) show(frame, here, (ws, s) => ws.send(s));
  }
  goOff(p) { this.dropTask(p, 'went off duty'); for (const [k, v] of this.cars) if (v.work === p.id) { this.emptyCar(v); this.cars.delete(k); } p.dept = null; p.post = null; p.desk = null; this.hookNow('offDuty', p); this.me(p); this.sendCalls(p); this.all({ t: 'who', who: this.card(p) }); this.dutyChanged(); }

  /* ---------- homes ---------- */
  // a request to City Hall was decided, by a clerk or by the city office
  async decided(r, ok) {
    if (r.kind === 'trade') { await this.hook('trade', r, ok); return; }
    if (ok) { const [pl] = await this.db.q('UPDATE plots SET name = $2 WHERE citizen_id = $1 AND idx = (SELECT home FROM citizens WHERE id = $1) RETURNING idx', [r.citizen_id, r.body]); if (!pl) return; const c = await this.plotData(pl.idx); c.name = r.body; this.tellPlot(c); }
    await this.tell(r.citizen_id, ok ? 'Your home has a name' : 'Your home name was turned down', ok ? `City Hall approved it: ${r.body}` : 'City Hall did not approve that name. You can ask for another one.');
  }
  // is there such a home? To be asked before anything is worked out from a number that came from a page
  isHome(idx) { return Number.isInteger(idx) && idx >= 0 && (idx < this.plotCount || isFlat(idx)); }
  async plotData(idx) {
    if (!this.isHome(idx)) return null;
    if (!this.plots.has(idx)) this.plots.set(idx, (async () => { const mates = await this.db.q('SELECT k.citizen_id AS id, k.build, c.name FROM homekeys k JOIN citizens c ON c.id = k.citizen_id WHERE k.plot = $1 ORDER BY c.id', [idx]), [o] = await this.db.q('SELECT p.idx, p.name, p.locked, c.id AS owner, c.name AS owner_name FROM plots p LEFT JOIN citizens c ON c.id = p.citizen_id WHERE p.idx = $1', [idx]); if (!o) return isFlat(idx) ? { idx, name: null, locked: false, owner: null, ownerName: null, mates: [], pieces: [] } : null; return { idx, name: o.name, locked: o.locked, owner: o.owner, ownerName: o.owner_name, mates, pieces: await bank.loadPieces(this.db, idx) }; })());
    const d = await this.plots.get(idx);
    if (d) this.plots.set(idx, d); else this.plots.delete(idx);
    return d;
  }
  // your own plot, or the home of someone who gave you a key and lets you build
  async ownPlot(p, m = {}) { const idx = Number.isInteger(m.plot) ? m.plot : p.plot; if (idx === null) throw new Refused('You have no plot yet. Plots are sold at auction.'); if (!p.lives.has(idx) && !p.keys?.get(idx)?.build) throw new Refused(p.plots.has(idx) ? 'Someone rents this home from you, so nothing changes in there without them' : 'You can only build on your own plot'); if (this.lotOn(idx)?.bid && !this.leaseOn(idx)) throw new Refused('Someone has bid for this home. Nothing can change until the auction is over.'); const d = await this.plotData(idx); if (!d) throw new Refused('No such plot'); if (isFlat(idx)) { if (p.dim !== flatDim(idx)) throw new Refused('Go into your flat to furnish it'); } else if (p.in || (plotAt(p.x, p.z) !== idx && far(p, plotInfo(idx)) > 45)) throw new Refused('Go to your plot to build'); return d; }
  plotChange(d, gone, added, by, n) { this.plan(d); const was = d.outer; d.pieces = d.pieces.filter((q) => !gone.includes(q.id)).concat(added); const lot = this.lotOn(d.idx); if (lot) lot.pieces = d.pieces.length; const m = { t: 'pieces', plot: d.idx, gone, added, by: by.id, n }; if (isFlat(d.idx)) { for (const q of this.inside(flatDim(d.idx))) this.send(q, m); } else if (!this.stopping) this.tellPieces(d, was, m, by); }
}

const moving = (c) => (c?.who && !c.step && ['downed', 'clinic', 'breakdown'].includes(c.kind) ? [r2(c.x), r2(c.z)] : undefined); // where the citizen who called is now
const need = (ok, why) => { if (!ok) throw new Refused(why); };
// what a message may look like at all, whatever kind it is: short, plain values, and lists only where a list belongs. Everything after this can rely on it
const LISTS = new Set(['list', 'ids', 'p', 'offer', 'a', 'set', 'rules', 'words', 'd']), NUMBERED = new Set(['id', 'who', 'to', 'by', 'v', 'car', 'plot']);
export const sound = (m) => { if (!m || typeof m !== 'object' || Array.isArray(m) || typeof m.t !== 'string') return false; for (const k in m) { const v = m[k]; if (v && typeof v === 'object' && !LISTS.has(k)) return false; if (typeof v === 'string' && v.length > 4000) return false; if (typeof v === 'number' && NUMBERED.has(k) && Math.abs(v) > 2147483647) return false; } return true; };
const HOLDS = {}; // what E can do besides a job: filled by the systems
const ACTIONS = {
  async plots(p, m) { if (!Array.isArray(m.ids)) return; for (const idx of m.ids.slice(0, 60)) { if (!this.isHome(idx)) continue; if (isFlat(idx) ? p.dim !== flatDim(idx) : !(far(p, homeInfo(idx)) < SIGHT)) continue; const d = await this.plotData(idx); if (d) this.sendPlot(p, d); } },
  async place(p, m) {
    const d = await this.ownPlot(p, m), list = Array.isArray(m.list) ? m.list.slice(0, 200).map(cleanPiece) : [], tenant = this.leaseOn(d.idx)?.tenant || null;
    need(list.length && list.every(Boolean), 'That cannot be placed');
    const gone = [], work = [...d.pieces], fresh = [];
    for (const q of list) {
      const old = replaces(work, q);
      if (old) { if (old.t === q.t && old.c === q.c) continue; need(!tenant, 'The walls and floors belong to the owner'); need(old.id > 0, 'Two pieces in one place'); need(d.owner === p.id, 'Only the owner can replace a wall or a floor'); work.splice(work.indexOf(old), 1); gone.push(old.id); }
      const why = fits(d.idx, work, q, !!tenant); need(!why, why);
      const t = { ...q, id: -1 - fresh.length }; work.push(t); fresh.push(q);
    }
    need(fresh.length, 'That is there already');
    const r = await bank.buyPieces(this.db, p.id, d.idx, fresh, gone, `Built: ${ITEM[fresh[0].t].name}${fresh.length > 1 ? ` x${fresh.length}` : ''}`, p.bag, tenant);
    p.money = r.money; this.plotChange(d, gone, r.pieces, p, m.n); this.me(p); if (r.used) await this.reloadBag(p);
  },
  async shift(p, m) {
    const d = await this.ownPlot(p, m), old = d.pieces.find((q) => q.id === m.id), q = cleanPiece(m.p); need(old && q && q.t === old.t && q.w === old.w && q.d === old.d, 'That cannot be moved'); const tenant = this.leaseOn(d.idx)?.tenant || null; need(!tenant || old.who === tenant, 'That belongs to the owner');
    const rest = d.pieces.filter((k) => k !== old); need(!replaces(rest, q), 'Something is there already'); const why = fits(d.idx, rest, q, !!tenant); need(!why, why);
    await this.db.q('UPDATE pieces SET x = $3, z = $4, l = $5, r = $6, c = $7 WHERE plot = $1 AND id = $2', [d.idx, old.id, q.x, q.z, q.l, q.r, q.c]);
    this.plotChange(d, [old.id], [{ ...q, id: old.id, paid: old.paid, ...(old.who && { who: old.who }) }], p, m.n);
  },
  async sell(p, m) {
    const d = await this.ownPlot(p, m); const tenant = this.leaseOn(d.idx)?.tenant || null; need(this.livesIn(d) === p.id, 'Only the owner can sell things here'); const mine = tenant ? d.pieces.filter((q) => q.who === tenant) : d.pieces, ids = m.all ? mine.map((q) => q.id) : [m.id].filter(Number.isInteger); need(m.all || mine.some((q) => q.id === m.id) || !tenant, 'That belongs to the owner'); need(ids.length, 'There is nothing to sell');
    const r = await bank.sellPieces(this.db, p.id, d.idx, ids, m.all ? 'Cleared the plot' : 'Sold a piece'); p.money = r.money; this.plotChange(d, r.ids, [], p, m.n); this.me(p); this.toast(p, `Sold for ${r.back}`);
  },
  async blueprint(p, m) {
    const d = await this.ownPlot(p, m); need(d.owner === p.id && !isFlat(d.idx) && !this.leaseOn(d.idx), 'Only the owner can do that'); const b = BLUEPRINTS.find((q) => q.id === m.id); need(b, 'No such home'); need(!d.pieces.length, 'Clear your plot first: a ready home needs an empty plot');
    const r = await bank.buyPieces(this.db, p.id, d.idx, b.pieces, [], `Built: ${b.name}`); p.money = r.money; this.plotChange(d, [], r.pieces, p, m.n); this.me(p); this.toast(p, `${b.name} built`, 'good');
  },
  async lock(p, m) { const d = await this.myHome(p, m); await this.db.q('UPDATE plots SET locked = $2 WHERE idx = $1', [d.idx, !!m.on]); d.locked = !!m.on; if (isFlat(d.idx)) this.clearFlat(d, 'The doors were locked'); else this.clearHouse(d, 'The doors were locked'); this.tellPlot(d); this.toast(p, d.locked ? 'Your doors are locked' : 'Your doors are open to visitors'); },
  async nameHome(p, m) {
    need(p.plot !== null && p.plots.has(p.plot), 'You can name a home of your own, when it is your main home');
    const s = String(m.text ?? '').trim().replace(/\s+/g, ' ').normalize('NFC'); need(/^[\p{L}\p{M}\p{N}' .,&-]{3,24}$/u.test(s), 'Home names are 3 to 24 letters or numbers'); need(this.mask(s) === s, 'City Hall does not allow that name');
    const [o] = await this.db.q("SELECT id FROM requests WHERE citizen_id = $1 AND status = 'open' AND kind = 'homename'", [p.id]); need(!o, 'City Hall is still looking at your last request');
    p.money = await bank.fee(this.db, p.id, FEES.homeName, 'Home name application'); await this.db.q("INSERT INTO requests (citizen_id, kind, body) VALUES ($1, 'homename', $2)", [p.id, s]);
    this.me(p); this.toast(p, this.onDuty('gov').length ? 'A clerk at City Hall will look at it' : 'No clerk is on duty. The office decides in about ten minutes.');
  },

  enter(p, m) {
    need(!p.car, 'You are already in a car'); const v = this.cars.get(m.v); need(v && dist(p, v) < Math.max(6, (CAR_SIZE[v.type]?.[1] || 0) / 2 + (craftOf(v.type) === 'boat' ? 5.5 : 2.5)) && Math.abs(p.y - (v.y ?? p.y)) < 3.5, 'Walk up to it first'); need(!(p.fallen > Date.now()), 'Get up first'); need(!v.recall, 'Its owner is calling it home');
    const mine = v.owner === p.id || v.keys?.has(p.id) || v.work === p.id || v.staff === p.id || this.drives(p, v);
    const seat = !v.seats[0] && mine ? 0 : v.seats[0] ? v.seats.findIndex((s, i) => i && !s) : -1; need(seat >= 0, v.seats[0] ? 'The car is full' : 'This car is locked');
    this.sit(p, v, seat);
  },
  exit(p) { need(p.car, 'You are not in a car'); const v = this.cars.get(p.car); need(!v || !this.flying(v), 'Land first'); if (v && craftOf(v.type) === 'boat') { need(Math.abs(v.v) < 2, 'Stop the boat first'); need(this.landing(v), 'Go to a jetty or the shore first'); } if (v && isTwo(v.type) && (v.real ?? 0) > 4 && Math.abs(v.v) > 4) { const f = Math.min(v.real, Math.abs(v.v)); if (p.seat) { p.fallen = Date.now() + FALLS.ms; this.shaken(p, crewLoss(f * 0.7, p.belt, crashOf(this.conf))); if (p.car) { this.getOut(p); p.a = 'down'; } } else { this.throwOff(v, crewLoss(f * 0.7, p.belt, crashOf(this.conf))); } return; } this.getOut(p); }, // who jumps off a moving motorcycle falls
  siren(p, m) { const v = this.cars.get(p.car); if (v && p.seat === 0 && (CAR_SPEC[v.type].siren || CAR_SPEC[v.type].beacon)) v.siren = !!m.on; },
  async buyCar(p, m) { const at = soldAt(Object.hasOwn(CARS, String(m.type)) ? m.type : ''), shop = PLACES[at]; need(dist(p, shop.duty) < 14, `Visit ${SITE_NAMES[at]} to buy that`); const r = await bank.buyCar(this.db, p.id, m.type, m.color), g = { ...r.car, cond: 100 }; p.money = r.money; p.garage.push(g); const q = this.players.get(p.id); if (q !== p) { const w = await this.nowHere(p.id); if (w && !w.garage.some((x) => x.id === g.id)) { w.garage.push(g); this.me(w); } return; } const k = CARS[m.type].for, out = !k && this.bringOut(p, g, shop.garage); this.me(p); this.toast(p, out ? `The ${CARS[m.type].name} is yours. It is waiting outside.` : k ? `The ${CARS[m.type].name} is yours. Take it out at ${GOES[k]}.` : `The ${CARS[m.type].name} is yours. It is in your garage: take it out at any car park.`, 'good'); },

  async duty(p, m) {
    if (!m.dept) { need(p.dept, 'You are not on duty'); this.goOff(p); this.toast(p, 'You are off duty'); return; }
    need(Object.hasOwn(DEPTS, m.dept), 'No such service'); need(!p.downed, 'You are hurt'); need(!p.dept, 'Go off duty first'); need(!p.cuffed && !p.escort, 'Not right now'); need(dist(p, PLACES[m.dept].duty) < 8, `Report at ${DEPTS[m.dept].full}`);
    this.hookNow('beforeDuty', p, m.dept); await this.mayWork(p, m.dept); const posts = DEPTS[m.dept].posts; p.dept = m.dept; p.post = posts ? (Object.hasOwn(posts, m.post) ? m.post : Object.keys(posts)[0]) : null; this.sendCalls(p); this.spawnAt[p.post ? `${m.dept}:${p.post}` : m.dept] = this.spawnAt[m.dept] = 0; this.me(p); this.all({ t: 'who', who: this.card(p) }); this.dutyChanged(); this.toast(p, `You are on duty: ${this.titleIn(p, m.dept) || DEPTS[m.dept].role}`, 'good');
  },
  workCar(p) {
    need(p.dept, 'Go on duty first'); need(!isOrg(p.dept), 'Your vehicles stand at the headquarters. The tablet shows which one is free.'); const type = carOf(p.dept, p.post); need(type, 'This service has no car'); need(!p.car, 'You are already in a car'); need(dist(p, PLACES[p.dept].duty) < 75, `Work cars are kept at ${DEPTS[p.dept].full}`);
    for (const [k, v] of this.cars) if (v.work === p.id) { need(!v.seats.some(Boolean), 'Someone is sitting in your work car'); this.cars.delete(k); }
    const s = this.freeSpot(type === 'taxi' ? PLACES.transport.rank : PLACES[p.dept].garage) || this.kerb(p); need(s, 'The garage is full, try again in a moment'); const v = this.addCar({ type, color: DEPTS[p.dept].paint || 0, ...s, work: p.id, dept: p.dept }); this.send(p, { t: 'mark', x: v.x, z: v.z, text: CAR_SPEC[v.type].name }); this.toast(p, `Your ${CAR_SPEC[v.type].name.toLowerCase()} is ready`, 'good');
  },
  take(p, m) { const c = this.calls.get(m.id); need(c, 'That call is closed'); need(p.dept === c.dept, `Only ${DEPTS[c.dept].name} can take that`); need(!TASKS[c.kind].post || TASKS[c.kind].post === p.post, 'That is for the other team at the hospital'); need(!c.taken, 'A colleague has it'); need(c.who !== p.id, 'You cannot answer your own call'); if (p.task) this.dropTask(p, 'changed task'); c.taken = p.id; c.takenAt = Date.now(); p.task = c.id; this.pushCall(c); this.me(p); },
  drop(p) { need(p.task, 'You have no task'); this.dropTask(p, 'dropped'); this.me(p); },
  async hold(p, m) {
    if (!m.on) { p.hold = null; return; }
    if (m.k) { need(Object.hasOwn(HOLDS, m.k), 'There is nothing to do here'); need(!p.car, 'Get out of the car first'); const h = await HOLDS[m.k].call(this, p, m); const at = h.spot(); need(at, 'There is nothing to do here any more'); need(dist(p, at) <= (h.r || 3), 'Get closer'); need(!p.car && !p.downed && !p.cuffed, 'Not right now'); this.startHold(p, h); return; }
    const c = this.calls.get(p.task), s = c && TASKS[c.kind].steps[c.step]; need(s && !s.auto, 'There is nothing to do here'); need(dist(p, this.spot(c)) <= s.r, 'Get closer');
    if (p.car) need(s.car, 'Get out of the car first');
    if (s.near) need([...this.cars.values()].some((v) => v.dept === p.dept && dist(v, p) < s.near), `Bring your ${CAR_SPEC[carOf(p.dept, p.post)].name.toLowerCase()} closer`);
    this.hookNow('holdCheck', p, c);
    this.startHold(p, { act: s.act, s: s.hold, r: s.r, task: c.id, spot: () => (this.calls.has(c.id) ? this.spot(c) : null), done: () => this.stepDone(p, c) });
  },
  async help(p, m) {
    const kind = { medical: 'downed', police: 'report', roads: 'breakdown' }[m.dept]; need(kind, 'Choose a service'); need(kind !== 'downed', 'Medics are called by themselves when you are hurt');
    if (kind === 'breakdown') { const v = [...this.cars.values()].find((x) => x.owner === p.id && x.cond !== undefined && dist(p, x) < 8); const out = v && this.tankOf(v) < 3; need(v && (v.cond < 40 || out), 'Stand next to your broken car'); need(this.onDuty('roads').some((q) => q !== p), out ? 'No road engineer is on duty. The general store sells fuel cans, and any bay brings your car back.' : 'No road engineer is on duty. Market Row sells repair kits.'); need(![...this.calls.values()].some((c) => c.car === v.id), 'Help is on its way'); this.addCall('breakdown', { x: v.x, z: v.z, car: v.id, who: p.id, note: `${p.name} (#${p.id}) ${out ? 'has run out of fuel' : 'needs help with a car'}` }); this.toast(p, 'Roads & Traffic knows. Stay with your car.', 'good'); return; }
    need(Date.now() - (p.helpAt || 0) > 300000, 'You called a few minutes ago'); need(this.law().some((q) => q !== p), 'No officer is on duty right now'); p.helpAt = Date.now();
    this.addCall('report', { x: p.x, z: p.z, who: p.id, hidden: true, note: `${p.name} (#${p.id}) asks for an officer` }); this.toast(p, 'Police are on their way. Stay close.', 'good');
  },
  async taxi(p, m) {
    need(!p.car, 'Leave the car first'); need(!p.task, 'Finish your task first'); const g = m.to === 'home' ? this.homeGate(p, m.plot) : m.to === 'hotel' ? HOTEL.door : Object.hasOwn(PLACES, m.to) && PLACES[m.to].door || null; need(g, 'The taxi does not go there'); const cost = (5 + Math.round(dist(p, g) * 0.03)) * (this.cabs(p) ? 2 : 1);
    p.money = await bank.fee(this.db, p.id, cost, 'Taxi'); this.place(p, g.x, g.z, g.h); this.me(p); this.toast(p, `Taxi: ${cost}`);
  },
  async fine(p, m) {
    need(isLaw(p.dept), 'Only police can fine'); const q = this.players.get(m.id); need(q && q !== p && dist(p, q) < 8, 'Get closer'); need(q.wanted.length, `${q.name} has done nothing wrong`); need(q.wanted.some((w) => w.fine), 'That needs an arrest, not a fine'); need(Math.abs(q.sp) < 4, 'They have to stop first');
    const due = q.wanted.filter((w) => w.fine), total = due.reduce((s, w) => s + w.fine, 0), what = due.map((w) => w.what).join(', '); q.wanted = q.wanted.filter((w) => !w.fine); await this.record(q.id, what, 'fined', p.id);
    const r = await bank.feeUpTo(this.db, q.id, total, `Fine: ${what}`); q.money = r.money; this.me(q); this.toast(q, `Officer ${p.name} fined you ${r.paid}: ${what}`, 'bad'); await this.hook('fined', q, due);
    if (r.paid > 0) await this.pay(p, p.dept, Math.min(60, r.paid), 'Fine issued');
  },

  // City Hall desk: read an application, check it against the rules, decide. The server keeps the answer to itself.
  async deskNext(p) {
    need(p.dept === 'gov', 'Go on duty at City Hall first'); need(dist(p, PLACES.gov.desk) < 6, 'Go to the counter at City Hall');
    const [r] = await this.db.q("SELECT r.id, r.kind, r.body, r.citizen_id, c.name, (SELECT count(*)::int FROM offences o WHERE o.citizen_id = r.citizen_id AND o.at > now() - interval '3 days') AS record FROM requests r JOIN citizens c ON c.id = r.citizen_id WHERE r.status = 'open' AND r.citizen_id <> $1 ORDER BY r.id LIMIT 1", [p.id]);
    if (r) { p.desk = { real: r.id, at: Date.now() }; this.send(p, { t: 'desk', real: r.kind, kind: r.kind === 'trade' ? 'Trade licence' : 'Home name', name: r.name, citizen: r.citizen_id, body: r.body, record: r.record }); return; }
    const id = 100000 + Math.floor(Math.random() * 900000);
    const [item, service, price] = pickOf(BILLS), n = 2 + Math.floor(Math.random() * 9), f = { item, service, price, billNo: id, orderNo: id, billed: n, came: n, total: n * price, budget: n * price + 50 * (1 + Math.floor(Math.random() * 20)) };
    const bad = Math.random() < 0.5 ? Math.floor(Math.random() * 4) : -1;
    if (bad === 0) { const s = String(id).split(''), k = Math.floor(Math.random() * 5); [s[k], s[k + 1]] = [s[k + 1], s[k]]; f.billNo = +s.join(''); if (f.billNo === id) f.billNo = id + 9; } if (bad === 1) f.came = n - 1 - Math.floor(Math.random() * Math.min(3, n - 1)); if (bad === 2) f.total += pickOf([10, 20, price]); if (bad === 3) f.budget = f.total - pickOf([5, 10, 40]);
    p.desk = { good: bad < 0, why: bad < 0 ? 'Everything was in order.' : RULES[bad], at: Date.now() }; this.send(p, { t: 'desk', kind: 'Bill to the city', ...f });
  },
  async deskDecide(p, m) {
    const d = p.desk; need(d && p.dept === 'gov', 'Take a paper first'); need(Date.now() - d.at > 2500, 'Read it first'); need(dist(p, PLACES.gov.desk) < 8, 'Go back to the counter'); p.desk = null;
    if (d.real) {
      const [r] = await this.db.q("UPDATE requests SET status = $2, decided_by = $3 WHERE id = $1 AND status = 'open' RETURNING citizen_id, body, kind", [d.real, m.ok ? 'approved' : 'rejected', p.id]); need(r, 'A colleague has just decided this one'); await this.decided(r, !!m.ok);
    }
    const right = d.real || !!m.ok === d.good;
    this.send(p, { t: 'deskDone', right, why: d.real ? 'Recorded in the city register.' : d.why });
    if (right) await this.pay(p, 'gov', DESK_PAY, 'Paper decided', 12);
  },

  chat(p, m) {
    const now = Date.now(); p.chat = p.chat.filter((t) => now - t < 10000); need(p.chat.length < 6, 'Slow down a little'); p.chat.push(now);
    this.speak(p); const text = this.mask(String(m.text ?? '').replace(/[\p{Cc}\p{Cf}]/gu, ' ').trim().slice(0, 200)); if (!text) return;
    const ch = ['near', 'city', 'dept', 'org'].includes(m.ch) ? m.ch : 'near', gang = ch === 'org' && isGang(p.org?.id) ? p.org.id : null; need(ch !== 'dept' || p.dept, 'You are not on duty'); need(ch !== 'org' || gang, 'You are in no gang');
    const me = text.startsWith('/me '); const out = { t: 'chat', ch, id: p.id, name: p.name, dept: ch === 'dept' ? p.dept : null, me, text: me ? text.slice(4) : text };
    for (const q of this.players.values()) if (ch === 'city' || (ch === 'dept' && q.dept === p.dept) || (gang && q.org?.id === gang) || (ch === 'near' && dist(p, q) < 45)) if (this.hears(q, p)) { this.send(q, out); q.heard.push({ at: now, id: p.id, name: p.name, ch, text }); if (q.heard.length > 80) q.heard.shift(); }
  },
  async pay(p, m) { const a = m.amount, to = m.to; need(Number.isSafeInteger(a) && Number.isInteger(to), 'Enter a whole amount'); const r = await bank.send(this.db, p.id, to, a, this.conf.gifts); p.money = r.fromMoney; this.me(p); this.toast(p, `Sent ${a} to ${r.toName}`, 'good'); const q = this.players.get(to); if (q) { q.money = r.toMoney; this.me(q); this.toast(q, `${p.name} sent ${a} to your account`, 'good'); } },
  async ledger(p) { this.send(p, { t: 'ledger', list: await this.db.q('SELECT extract(epoch FROM at) * 1000 AS at, delta, bank, balance, reason FROM ledger WHERE citizen_id = $1 ORDER BY id DESC LIMIT 30', [p.id]) }); },
  emote(p, m) { if (Object.hasOwn(EMOTES, m.e)) p.a = m.e; },
};
for (const s of SYSTEMS) { Object.assign(Game.prototype, s.methods); for (const [k, f] of Object.entries(s.actions || {})) { if (ACTIONS[k]) throw new Error(`Two actions called ${k}`); ACTIONS[k] = f; } Object.assign(HOLDS, s.holds); }
export const ACTION_NAMES = Object.keys(ACTIONS);
