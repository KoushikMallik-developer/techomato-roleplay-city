// The city staff on duty. Off duty they are citizens like everybody else: no panel, no powers. On duty they have the tools of their rank, they cannot work, trade or rob,
// and every power they switch on is written down. Flying, staying out of sight and watching somebody are decided here, never by a browser.
import { ROLE_NAMES, STAFF_CARS, above, level } from '../../shared/ranks.js';
import { CAR_SPEC } from '../../shared/catalog.js';
import { groundAt, standY } from '../../shared/city.js';
import { hold } from '../../shared/edge.js';
import { heightAt } from '../../shared/ground.js';
import { roleOf } from '../auth.js';
import { act, fresh, log, staff, targetOf } from './staff.js';
import { walled } from './steps.js';
import { carRow } from './parking.js';
import { dist, need, whole } from './util.js';

const FLY = 75, SKY = 500, FREEZE = 600000, CLEAN = 60000; // metres a second, metres up, and how long somebody can be held still
const NOT = new Set(['duty', 'take', 'dealAsk', 'dealYes', 'joinMatch', 'eventJoin', 'lap', 'rent', 'buyCar', 'bid']); // what nobody does while they are on staff duty
const HELD = new Set(['rob']); // and what they cannot hold the button for
const SWITCH = { fly: 'flying', hidden: 'out of sight', safe: 'cannot be hurt' };
const num = Number.isFinite;
const nameOf = (v) => CAR_SPEC[v.type]?.name || v.type;
// the car somebody sits in, or the nearest one within reach
const carBy = (g, p, id) => { const v = whole(id, 1, 2 ** 31) ? g.cars.get(id) : p.car ? g.cars.get(p.car) : [...g.cars.values()].filter((c) => !p.dim && dist(p, c) < 10).sort((a, b) => dist(p, a) - dist(p, b))[0]; need(v, 'No car close by'); return v; };
// the owner of a car may have a higher rank: then it stays as it is
async function mayTouch(g, p, owner) { if (!owner || owner === p.id) return; const [c] = await g.db.q('SELECT id, role, username_key FROM citizens WHERE id = $1', [owner]); need(!c || above(p.role, roleOf(c)), 'It belongs to somebody with your rank or above'); }
const free = (g, v, why = 'Someone is sitting in it') => need(!v.seats.some(Boolean) && !v.recall && !v.filling, why);
const gone = (g, v) => { if (v.garage) return g.putAway(v); g.emptyCar(v); g.cars.delete(v.id); return true; };
const ahead = (p, d) => { const [x, z] = hold(p.x + Math.sin(p.h) * d, p.z + Math.cos(p.h) * d); return { x, z, h: p.h + Math.PI / 2, y: heightAt(x, z, p.y + 1.5) }; };
const CAR = {
  // a car of the city for this duty: it goes when the duty ends. Nobody else can drive it, and it can never be sold or kept
  async spawn(p, m) {
    need(typeof m.type === 'string' && Object.hasOwn(CAR_SPEC, m.type), 'Choose a vehicle'); need(!p.dim && !p.in, 'Go outside first'); need([...this.cars.values()].filter((v) => v.staff === p.id).length < STAFF_CARS, `Not more than ${STAFF_CARS} at once. Remove one first.`);
    const s = ahead(p, 5); need(!walled(this, s.x, s.z, s.y) && ![...this.cars.values()].some((v) => dist(v, s) < 3.5), 'There is no room in front of you'); this.addCar({ type: m.type, color: whole(m.color, 0, 11) ? m.color : 0, ...s, staff: p.id, cond: 100, tank: 100 }); return CAR_SPEC[m.type].name;
  },
  async fix(p, m) { const v = carBy(this, p, m.v); await mayTouch(this, p, v.owner); this.makeWhole(v); if (this.hasTank?.(v)) this.setTank(v, 100); return [nameOf(v), v.owner]; },
  async right(p, m) { const v = carBy(this, p, m.v); need(!v.seats.some(Boolean), 'Everybody has to get out first'); await mayTouch(this, p, v.owner); v.over = false; v.v = 0; v.y = heightAt(v.x, v.z, (v.y ?? 0) + 1.5); return [nameOf(v), v.owner]; },
  // owned cars go into the garage of their owner, all others are gone. Nobody loses a car this way
  async away(p, m) { const v = carBy(this, p, m.v); await mayTouch(this, p, v.owner); need(!v.seats.some((id) => id && id !== p.id), 'Someone is sitting in it'); need(!v.recall && !v.filling, 'One moment'); gone(this, v); return [`${nameOf(v)}${v.garage ? `, car ${v.garage}, into the garage of its owner` : ''}`, v.owner]; },
  async here(p, m) {
    need(whole(m.car, 1, 2147483647), 'Choose a car'); need(!p.dim && !p.in, 'Go outside first'); const v = this.outCar(m.car); need(v, 'It is not out in the city. Only its owner can take it out.'); await mayTouch(this, p, v.owner); free(this, v); const s = ahead(p, 5); need(!walled(this, s.x, s.z, s.y) && ![...this.cars.values()].some((o) => o !== v && dist(o, s) < 3.5), 'There is no room in front of you');
    Object.assign(v, s, { v: 0, free: null }); return [`${nameOf(v)}, car ${v.garage}`, v.owner];
  },
  async goto(p, m) { need(whole(m.car, 1, 2147483647), 'Choose a car'); const v = this.outCar(m.car); need(v, 'It is not out in the city'); this.place(p, v.x + Math.cos(v.h) * 2, v.z - Math.sin(v.h) * 2, v.h); return [`${nameOf(v)}, car ${v.garage}`, v.owner]; },
};
const SELF = {
  heal(p) { p.hp = 100; p.food = p.drink = 100; p.downed = 0; p.weak = 0; this.me(p); this.all({ t: 'who', who: this.card(p) }); return 'healed'; },
  clear(p) { need(p.wanted.length || p.loot, 'Nobody is looking for you'); p.wanted = []; p.loot = null; this.me(p); this.all({ t: 'who', who: this.card(p) }); return 'wanted list cleared'; },
  way(p, m) { need(num(m.x) && num(m.z), 'Set a marker on the map first'); need(!p.cuffed && !(p.jail > 0), 'Not right now'); const [x, z] = hold(m.x, m.z), y = standY(x, z, groundAt(x, z) + 2.6), q = walled(this, x, z, y) ? this.streetBeside(x, z) : { x, z, y }; this.place(p, q.x, q.z, p.h, q.y); return `to the marker, ${Math.round(q.x)}, ${Math.round(-q.z)}`; },
};
const methods = {
  // back to being a citizen: on the ground, in sight, and the cars of the duty are gone
  endStaff(p) {
    if (!p.staffOn) return; const w = p.pow; p.staffOn = false; p.pow = null; for (const v of [...this.cars.values()]) if (v.staff === p.id) { this.emptyCar(v); this.cars.delete(v.id); }
    if (w?.fly || w?.watch) this.landed(p); if (this.players.get(p.id) === p) { this.me(p); this.all({ t: 'who', who: this.card(p) }); }
  },
  landed(p) { if (p.in || p.dim || p.car) { this.send(p, { t: 'fix', x: p.x, y: p.y, z: p.z, h: p.h, hard: true }); return; } const y = standY(p.x, p.z, (p.y ?? 0) + 0.5); if (walled(this, p.x, p.z, y)) { const q = this.streetBeside(p.x, p.z); this.put(p, q.x, q.z, p.h, q.y); } else this.put(p, p.x, p.z, p.h, y); },
  // true when the staff's own way of moving took the message
  flies(p, m, dt) {
    const w = p.pow; if (!w) return false; if (w.watch) return true; if (!w.fly || p.car || p.in) return false;
    const [x, z] = hold(m.x, m.z), d = Math.hypot(m.x - p.x, m.z - p.z), y = num(m.y) ? m.y : p.y; p.budget = Math.max(p.budget, Math.min(p.budget + FLY * dt, FLY * 2)); if (Math.hypot(x - m.x, z - m.z) > 0.6 || d > p.budget + 1 || y > groundAt(m.x, m.z) + SKY || y < groundAt(m.x, m.z) - 8) { this.send(p, { t: 'fix', x: p.x, y: p.y, z: p.z, h: p.h }); return true; }
    p.budget -= d; p.x = m.x; p.z = m.z; p.y = y; p.h = m.h; p.sp = 0; p.a = 'idle'; p.air = null; p.base = y; p.seen = Date.now(); p.at = p.seen; return true;
  },
  hides(p) { return !!(p.pow?.hidden || p.pow?.watch); },
  stopWatch(p, text) { if (!p.pow?.watch) return; p.pow.watch = 0; this.me(p); this.landed(p); if (text) this.toast(p, text, 'info'); },
};
// what they can do to somebody else, next to the tools in admin.js
export const MORE = {
  freeze(p, c) { const q = this.players.get(c.id); need(q, `${c.name} is not in the city now`); q.frozen = q.still = Date.now() + FREEZE; if (q.car) { const v = this.cars.get(q.car); if (v && v.seats[0] === q.id) v.v = 0; } this.me(q); this.toast(q, `${p.name} from the city staff asks you to wait. They will talk to you.`, 'info'); return 'for ten minutes at most'; },
  unfreeze(p, c) { const q = this.players.get(c.id); need(q?.frozen > Date.now(), 'They can move'); q.frozen = q.still = 0; this.me(q); this.toast(q, 'You can move again', 'good'); return ''; },
  down(p, c) { const q = this.players.get(c.id); need(q, `${c.name} is not in the city now`); need(!q.downed, 'They are knocked out already'); need(!q.in && !q.dim, 'They are inside'); this.knockOut(q, 'The city staff'); this.me(q); this.all({ t: 'who', who: this.card(q) }); return ''; },
};
export const TOOLS = { SWITCH, SELF, CAR };
export default {
  methods,
  before(g, p, m) { if (p.staffOn) need(!NOT.has(m.t) && !(m.t === 'hold' && m.on && HELD.has(m.k)), 'You are on staff duty. End it first, then you play like everybody else.'); if (p.pow?.watch) need(/^adm|^mod|^chat$|^plots$|^voice|^vsig|^mapSee$/.test(m.t), 'You are watching somebody. Stop that first.'); },
  me(g, p, m) { if (level(p.role) > 0) m.staff = { on: !!p.staffOn, fly: !!p.pow?.fly, hidden: !!p.pow?.hidden, safe: !!p.pow?.safe, watch: p.pow?.watch ? { id: p.pow.watch, name: g.players.get(p.pow.watch)?.name || '' } : null }; if (p.frozen > Date.now()) m.frozen = Math.ceil((p.frozen - Date.now()) / 1000); },
  card(g, p, c) { if (p.staffOn && !g.hides(p)) c.staff = ROLE_NAMES[p.role]; },
  leave(g, p) { if (p.pow?.fly) { const y = standY(p.x, p.z, (p.y ?? 0) + 0.5); p.y = y; } for (const v of [...g.cars.values()]) if (v.staff === p.id) { g.emptyCar(v); g.cars.delete(v.id); } p.staffOn = false; p.pow = null; },
  tick(g, now) {
    if (g.tick % 10 === 3) for (const p of g.players.values()) {
      if (p.frozen && p.frozen <= now) { p.frozen = 0; g.me(p); } if (!p.staffOn) continue; if (!level(p.role)) { g.endStaff(p); continue; }
      if (p.pow?.safe && !p.downed) { p.hp = 100; if (p.food < 50) p.food = 100; if (p.drink < 50) p.drink = 100; }
      if (p.pow?.watch) { const q = g.players.get(p.pow.watch); if (!q) g.stopWatch(p, 'They left the city'); else if (q.in || q.dim) g.stopWatch(p, `${q.name} went inside`); else if (!above(p.role, q.role || 'citizen')) g.stopWatch(p); }
    }
  },
  actions: {
    async admDuty(p, m) {
      await fresh(this, p); need(level(p.role) > 0, 'Only the city staff can do that'); const on = !!m.on; if (on === !!p.staffOn) { this.me(p); return; }
      if (on) { need(!p.downed && !p.cuffed && !(p.jail > 0) && !(p.labour > 0), 'Not right now'); need(!p.race && !p.run && !p.loot && !p.deal, 'Finish what you are doing first'); if (p.dept) this.goOff(p); p.staffOn = true; p.pow = { fly: false, hidden: false, safe: false, watch: 0 }; this.me(p); this.all({ t: 'who', who: this.card(p) }); } else this.endStaff(p);
      await log(this, p, null, on ? 'staffOn' : 'staffOff');
    },
    async admSelf(p, m) {
      need(typeof m.what === 'string' && (Object.hasOwn(SWITCH, m.what) || Object.hasOwn(SELF, m.what)), 'No such tool');
      await act(this, p, `self:${m.what}`, async () => {
        if (Object.hasOwn(SELF, m.what)) { const note = SELF[m.what].call(this, p, m); await log(this, p, null, `self: ${m.what}`, note); this.toast(p, 'Done', 'good'); return; }
        const on = !!m.on; if (on === !!p.pow[m.what]) return; if (on && m.what === 'fly') { need(!p.in && !p.dim && !p.car, 'Go outside and get out of the car first'); need(!p.downed && !p.cuffed, 'Not right now'); } p.pow[m.what] = on; if (!on && m.what === 'fly') this.landed(p); this.me(p); if (m.what === 'hidden') this.all({ t: 'who', who: this.card(p) }); await log(this, p, null, `self: ${m.what}`, `${SWITCH[m.what]}: ${on ? 'on' : 'off'}`);
      });
    },
    async admWatch(p, m) {
      if (!m.id) { this.stopWatch(p); return; }
      await act(this, p, 'watch', async () => { const c = await targetOf(this, p, m.id), q = this.players.get(c.id); need(q, `${c.name} is not in the city now`); need(!q.in && !q.dim, 'They are inside. You can watch them in the open city.'); need(!p.in && !p.dim && !p.car && !p.downed && !p.cuffed && !(p.jail > 0), 'Go outside and get out of the car first'); p.pow.watch = q.id; this.me(p); await log(this, p, q.id, 'watch'); });
    },
    async admCar(p, m) {
      need(typeof m.what === 'string' && Object.hasOwn(CAR, m.what), 'No such tool'); await act(this, p, `car:${m.what}`, async () => { const r = await CAR[m.what].call(this, p, m), [note, about = null] = Array.isArray(r) ? r : [r]; await log(this, p, about && about !== p.id ? about : null, `car: ${m.what}`, note); }); this.toast(p, 'Done', 'good'); if (whole(m.car, 1, 2147483647)) await this.findCar(p, m.car);
    },
    // a car by its number: whose it is and where it stands
    async admCarFind(p, m) { need(whole(m.car, 1, 2147483647), 'Type the number of a car'); await staff(this, p, 'car:find'); await this.findCar(p, m.car); },
    // what stands around with nobody in it: owned cars go home, the rest is gone
    async admClean(p, m) {
      await act(this, p, 'car:clean', async () => {
        const near = m.all ? null : 120, now = Date.now(); let n = 0; for (const v of [...this.cars.values()]) { if (v.seats.some(Boolean) || v.recall || v.filling || v.work || v.slot || now - v.used < CLEAN || (near && (p.dim || dist(p, v) > near))) continue; gone(this, v); n++; }
        need(n, 'Nothing stands around here'); await log(this, p, null, 'car: clean', `${n} ${n === 1 ? 'car' : 'cars'}, ${near ? 'nearby' : 'the whole city'}`); this.toast(p, `${n} ${n === 1 ? 'car is' : 'cars are'} put away`, 'good');
      });
    },
  },
};
methods.findCar = async function findCar(p, id) {
  const [r] = await this.db.q('SELECT a.*, c.name AS owner_name, c.role, c.username_key FROM cars a JOIN citizens c ON c.id = a.citizen_id WHERE a.id = $1', [id]); need(r, 'There is no car with that number'); const g = carRow(r), v = this.outCar(id), d = v && this.players.get(v.seats[0]);
  this.send(p, { t: 'admCar', c: { id, type: g.type, color: g.color, cond: Math.round(v?.cond ?? g.cond ?? 100), tank: Math.round(v?.tank ?? g.tank ?? 100), impounded: !!g.impounded, owner: { id: r.citizen_id, name: r.owner_name }, out: v ? { x: Math.round(v.x), z: Math.round(v.z), driver: d ? { id: d.id, name: d.name } : null } : null, may: r.citizen_id === p.id || above(p.role, roleOf(r)) } });
};
