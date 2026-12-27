// The army: it watches the border, keeps its base closed, and trains its own people. Everyone in it is a citizen.
// It has no powers in the city: whoever stays in the border zone after a warning is reported to the police, and only an officer can fine them.
import { PLACES, fenceSpots, groundAt, setFence, tooDeep } from '../../shared/city.js';
import { COURSE, COURSE_PASS, LEGS, PRIZE, RANGE, SECTORS, VISIT, ZONE, courseLength, hitOf, inBase, inZone, sectorOf, watchOf } from '../../shared/army.js';
import { RUN } from './steps.js';
import { dist, need, pickOf, whole, r2 } from './util.js';

const A = PLACES.army, OUT = { x: A.gate.x, z: A.gate.z + 4 }, MIN = 60000, HELPERS = new Set(['medical', 'fire', 'police']);
const mine = (p) => p.org?.id === 'army', soldiers = (g) => g.onDuty('army'), num = (v) => typeof v === 'number' && Number.isFinite(v);
const on = (p) => need(p.dept === 'army', 'Report for duty at the army desk first');
const here = (p, q, r, why) => { need(!p.car && !p.dim && !p.downed && !p.cuffed, 'Not right now'); need(dist(p, q) < r && Math.abs((p.y ?? 0) - (q.y ?? 0)) < 5, why); };
const seconds = (ms) => (ms / 1000).toFixed(1);
const say = (g, text, body = '') => { g.border.log.unshift({ at: Date.now(), text, body }); g.border.log.length = Math.min(30, g.border.log.length); };

const methods = {
  // a piece of the border fence or one of its lamps, broken or whole again, here and on every screen
  setFence(id, broken) { if (!setFence(id, broken)) return; if (broken) this.holes.add(id); else this.holes.delete(id); this.all({ t: 'fence', id, broken }); },
  /* ---------- the closed base ---------- */
  mayBase(p) { return mine(p) || p.dept === 'army' || p.basePass > Date.now() || HELPERS.has(p.dept) || (!!p.role && p.role !== 'citizen'); },
  // nobody walks or drives into the base who may not. Whoever is inside already can always leave
  gateHolds(p, m) { if (p.dim || inBase(p.x, p.z) || !inBase(m.x, m.z) || this.mayBase(p)) return false; const now = Date.now(); if (now - (p.gateSaid || 0) > 6000) { p.gateSaid = now; this.toast(p, 'The army base is closed. Ask at the gate to be let in.', 'bad'); } return true; },
  letIn(p, by) { p.basePass = Date.now() + VISIT.stay * MIN; p.baseTold = false; this.border.visits.delete(p.id); this.me(p); this.toast(p, by ? `${by.name} lets you in for ${VISIT.stay} minutes. The reception is in the headquarters, straight ahead.` : `The gate is open for you for ${VISIT.stay} minutes. The reception is in the headquarters, straight ahead.`, 'good'); say(this, `${p.name} (#${p.id}) came in`, by ? `Let in by ${by.name}` : 'Nobody was at the gate'); },

  /* ---------- the border ---------- */
  watched(id) { this.border.seen[id] = Date.now(); },
  // the stretch that needs it most, a little by chance so that two patrols do not meet
  stretch() { const now = Date.now(), l = SECTORS.filter((s) => s.posts.length > 1).map((s) => ({ s, w: watchOf(this.border.seen[s.id], now) + Math.random() * 0.35 + ([...this.calls.values()].some((c) => c.sector === s.id) ? 0.6 : 0) })); return l.sort((a, b) => a.w - b.w)[0]?.s; },
  borderNews() { for (const q of soldiers(this)) if (q.tabApp === 'border') this.send(q, { t: 'tab', app: 'border', data: this.borderView(q) }); },
  borderView() {
    const now = Date.now(), b = this.border; return {
      sectors: SECTORS.map((s) => ({ id: s.id, w: Math.round(watchOf(b.seen[s.id], now) * 100) / 100, ago: b.seen[s.id] ? now - b.seen[s.id] : null })),
      visits: [...b.visits.values()].map((v) => ({ id: v.id, name: v.name, at: v.at })), log: b.log.slice(0, 14),
      inside: [...this.players.values()].filter((p) => p.basePass > now && !mine(p) && inBase(p.x, p.z)).map((p) => ({ id: p.id, name: p.name, until: p.basePass })),
    };
  },
  // someone has been in the border zone for a while: the towers have seen them
  sighted(p) {
    const c = [...this.calls.values()].find((x) => x.kind === 'crossing' && x.who === p.id); if (c) return c; const s = SECTORS[sectorOf(p.x, p.z)];
    say(this, `Somebody crossed the border track at ${s.name}`); return this.addCall('crossing', { x: r2(p.x), z: r2(p.z), y: p.y, who: p.id, sector: s.id, hidden: true, place: `Border, ${s.name}`, note: 'Seen from the towers. Check their papers.' });
  },

  /* ---------- training ---------- */
  async best(p, kind, value, less) { // keeps the better one. true: this is a new best
    const [r] = await this.db.q(`INSERT INTO records (citizen_id, kind, best) VALUES ($1, $2, $3) ON CONFLICT (citizen_id, kind) DO UPDATE SET best = $3, at = now() WHERE records.best ${less ? '>' : '<'} $3 RETURNING best`, [p.id, kind, value]); return !!r;
  },
  async trained(p, kind, value) {
    const k = kind === 'course' ? 'course' : 'range', better = await this.best(p, `army_${k}`, value, k === 'course'); if (better) p.army[k] = value; const pass = k === 'course' ? value <= COURSE_PASS * 1000 : value >= RANGE.pass;
    if (pass && p.dept === 'army') { const [f] = await this.db.q("INSERT INTO records (citizen_id, kind, best) VALUES ($1, $2, 1) ON CONFLICT (citizen_id, kind) DO UPDATE SET at = now() WHERE records.at < now() - interval '20 hours' RETURNING 1 AS y", [p.id, `army_${k}_paid`]); if (f) await this.pay(p, 'army', PRIZE[k], k === 'course' ? 'Training course' : 'Shooting range'); }
    this.me(p); if (mine(p) && p.org.rank === 0) await this.rise(p, 'army', 0); return { better, pass };
  },
  // a recruit becomes a soldier only with both exercises passed
  armyReady(p) { return p.army.course > 0 && p.army.course <= COURSE_PASS * 1000 && p.army.range >= RANGE.pass; },
  courseEnd(p, why) { if (!p.run) return; p.run = null; this.send(p, { t: 'course', i: null, why }); },
};

const LISTS = async (g, kind, less) => (await g.db.q(`SELECT r.citizen_id AS id, c.name, r.best FROM records r JOIN citizens c ON c.id = r.citizen_id WHERE r.kind = $1 AND NOT c.closed ORDER BY r.best ${less ? 'ASC' : 'DESC'}, r.at LIMIT 10`, [kind]));
export default {
  methods,
  start(g) { g.border = { seen: {}, log: [], visits: new Map() }; g.holes = new Set(); for (const s of fenceSpots()) setFence(s.id, false); },
  hello(g, p, m) { m.fence = [...g.holes]; },
  async join(g, p) { p.army = { course: 0, range: 0 }; for (const r of await g.db.q("SELECT kind, best FROM records WHERE citizen_id = $1 AND kind IN ('army_course', 'army_range')", [p.id])) p.army[r.kind.slice(5)] = r.best; },
  // whoever is found in the base without a right to be there, after a restart or a dismissal, stands at the gate
  entered(g, p) { if (!p.dim && !p.car && inBase(p.x, p.z) && !g.mayBase(p)) g.place(p, OUT.x, OUT.z, 0); },
  leave(g, p) { g.border.visits.delete(p.id); p.run = p.aim = null; },
  offDuty(g, p) { p.tabApp = null; },
  me(g, p, m) { if (mine(p) || p.army?.course || p.army?.range) m.army = { ...p.army, ready: g.armyReady(p) }; m.base = g.mayBase(p) ? 1 : 0; if (p.basePass > Date.now()) m.pass = p.basePass; },
  makeCall(g, dept) {
    if (dept !== 'army') return null; const s = g.stretch(); if (!s) return null; const k = Math.random(), bonus = (q) => Math.min(260, Math.round(dist(q, A.duty) * 0.055)), open = (kind) => [...g.calls.values()].filter((c) => c.kind === kind && !c.taken).length;
    if (k < 0.5 && open('border') < 2) { // four watch points in a row, from the end that is nearer to the base
      const l = s.posts.slice(), i = Math.floor(Math.random() * Math.max(1, l.length - LEGS + 1)), legs = l.slice(i, i + LEGS); if (dist(legs.at(-1), A.duty) < dist(legs[0], A.duty)) legs.reverse();
      return g.addCall('border', { ...legs[0], legs: legs.map((q, n) => ({ x: q.x, z: q.z, y: q.y, name: `${s.name}, watch point ${n + 1}` })), leg: 0, sector: s.id, bonus: bonus(legs[0]), place: `Border, ${s.name}`, note: `${legs.length} watch points along the border track` });
    }
    const q = pickOf(s.posts), spot = (d, a) => { const x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d; return { x: r2(x), z: r2(z), y: groundAt(x, z) }; };
    if (k < 0.7 && !open('tracks')) { // on foot, away from the track
      const a = Math.random() * 6.28, legs = [0, 1, 2].map((n) => spot(10 + n * 11, a + n * 0.35)); if (legs.every((l) => !tooDeep(l.x, l.z) && Math.abs(l.y - q.y) < 14)) return g.addCall('tracks', { ...legs[0], legs: legs.map((l, n) => ({ ...l, name: `${s.name}, footprints ${n + 1}` })), leg: 0, sector: s.id, bonus: bonus(q), place: `Border, ${s.name}`, note: 'Footprints beside the track. Follow them.' });
    }
    const kind = k < 0.88 ? 'fence' : 'beacon', what = kind === 'fence' ? 'fence' : 'lamp', o = pickOf(fenceSpots().filter((w) => w.kind === what && !w.broken && sectorOf(w.x, w.z) === s.id)); if (!o) return null; // a real piece of the fence comes down, or a real lamp goes out, for everybody to see
    g.setFence(o.id, true); return g.addCall(kind, { x: r2(o.x), z: r2(o.z), y: r2(o.y), spot: o.id, sector: s.id, bonus: bonus(o), place: `Border, ${s.name}`, note: kind === 'fence' ? 'The fence is down. People and cars can get through.' : 'A lamp on the fence has gone out' });
  },
  legDone(g, p, c) { if (c.sector !== undefined && c.kind === 'border') g.watched(c.sector); },
  async stepDone(g, p, c) {
    if (c.kind !== 'crossing') return; const q = g.players.get(c.who); if (!q) return;
    if (!q.warned || Date.now() - q.warned > 20 * MIN) { q.warned = Date.now(); q.zoneAt = Date.now() + ZONE.leave * 1000; g.toast(q, `${p.name} of the army checked your papers. Leave the border zone within a minute.`, 'bad'); g.toast(p, `${q.name} (#${q.id}) has been warned and has a minute to leave`, 'good'); say(g, `${q.name} (#${q.id}) was warned`, `Checked by ${p.name}`); }
    else { q.warned = null; q.zoneAt = Date.now() + ZONE.quiet * 1000; g.offence(q, 'Stayed in the border zone', ZONE.fine); g.toast(q, `${p.name} has reported you to the police for staying in the border zone.`, 'bad'); g.toast(p, `The police know about ${q.name} (#${q.id})`, 'good'); say(g, `${q.name} (#${q.id}) was reported to the police`, `By ${p.name}`); }
  },
  finished(g, p, c) { if (c.dept === 'army' && c.sector !== undefined) { g.watched(c.sector); g.borderNews(); } },
  tick(g, now) {
    if (g.tick % 10 === 5) for (const p of g.players.values()) { // once a second
      if (p.run && (p.car || p.downed || p.dim || now - p.run.at > COURSE.max * 1000 || dist(p, COURSE.points[p.run.i]) > 70)) g.courseEnd(p, 'The run is over');
      if (p.aim && now - p.aim.at > (RANGE.time + 3) * 1000) g.later(p, () => g.actEnd(p), 'range');
      if (p.basePass) { const left = p.basePass - now; if (left < 0) { p.basePass = 0; g.me(p); } else if (left < MIN && !p.baseTold) { p.baseTold = true; if (inBase(p.x, p.z)) g.toast(p, 'Your visit to the army base ends in a minute', 'call'); } }
      if (!p.dim && inBase(p.x, p.z) && !g.mayBase(p)) { const v = p.car && g.cars.get(p.car), d = v && g.players.get(v.seats[0]); if (d && d !== p && g.mayBase(d)) g.letIn(p, d); else { g.toast(p, 'You cannot stay in the army base without a visit', 'call'); g.place(p, OUT.x, OUT.z, 0); } } // whoever rides with a soldier is a guest
      const v = g.border.visits.get(p.id); if (v && (now - v.at > VISIT.wait * 1000 || !soldiers(g).some((q) => q !== p))) { g.letIn(p, null); g.borderNews(); }
    }
    if (g.tick % 20 === 7) for (const p of g.players.values()) { // the zone, every two seconds
      const z = !p.dim && !mine(p) && p.dept !== 'army' && !p.downed && !HELPERS.has(p.dept) && inZone(p.x, p.z);
      if (!z) { if (p.zone) { p.zone = null; p.zoneOff = now; } continue; }
      if (!p.zone) { p.zone = now; if (now - (p.zoneOff || 0) > 20000) g.toast(p, 'Border zone. The army watches this ground. Please turn back.', 'call'); }
      if (now - p.zone > ZONE.grace * 1000 && now > (p.zoneAt || 0) && soldiers(g).some((q) => q !== p)) { const c = g.sighted(p); if (now - (c.fresh || 0) > 6000) { c.fresh = now; c.x = r2(p.x); c.z = r2(p.z); c.y = p.y; g.pushCall(c); } }
    }
    if (g.tick % 20 === 12) for (const c of [...g.calls.values()]) if (c.kind === 'crossing') { const p = g.players.get(c.who); if (!p) g.endCall(c, 'They have left the city'); else if (!p.zone && now - (p.zoneOff || 0) > 25000) { p.zoneAt = now + 60000; g.endCall(c, 'They have left the border zone'); say(g, 'The border is clear again'); } }
  },
  actions: {
    // at the gate: somebody inside decides, and when nobody answers it opens by itself, so that the base never keeps a newcomer waiting
    gateAsk(p) {
      need(dist(p, A.gate) < 14, 'Go to the gate of the army base'); need(!this.mayBase(p), 'You may go in'); need(!(p.baseNo > Date.now()), 'They have said no. Try again in a few minutes.'); need(!p.wanted.some((w) => w.jail), 'Not while the police are looking for you'); need(!this.border.visits.has(p.id), 'They know that you are here');
      const l = soldiers(this).filter((q) => q !== p); if (!l.length) { this.letIn(p, null); return; } this.border.visits.set(p.id, { id: p.id, name: p.name, at: Date.now() }); this.toast(p, 'You have rung the bell. Somebody on duty answers in a moment.', 'call'); for (const q of l) this.toast(q, `${p.name} (#${p.id}) is at the gate. Your tablet shows the visit.`, 'call'); this.borderNews();
    },
    gateSay(p, m) {
      on(p); need(typeof m.yes === 'boolean' && whole(m.id, 1, 2 ** 31 - 1), 'Choose a visitor'); const v = this.border.visits.get(m.id), q = v && this.players.get(m.id); need(q, 'They are not at the gate any more');
      if (m.yes) this.letIn(q, p); else { this.border.visits.delete(q.id); q.baseNo = Date.now() + VISIT.no * MIN; this.toast(q, 'Not now. Try again in a few minutes, or call the army on the phone.', 'bad'); say(this, `${q.name} (#${q.id}) was turned away`, `By ${p.name}`); } this.borderNews();
    },
    gateOut(p, m) { on(p); need(this.rankIn(p, 'army') >= 1, 'You need a higher rank for that'); const q = whole(m.id, 1, 2 ** 31 - 1) && this.players.get(m.id); need(q && q.basePass > Date.now() && !mine(q), 'They are no visitor'); q.basePass = 1; q.baseNo = Date.now() + VISIT.no * MIN; say(this, `The visit of ${q.name} (#${q.id}) was ended`, `By ${p.name}`); this.borderNews(); },
    /* the training course */
    courseGo(p) { need(mine(p) || p.basePass > Date.now(), 'The course is for soldiers and their guests'); here(p, COURSE.start, 4, 'Go to the start of the course'); need(!p.run, 'You are running already'); p.aim = null; p.run = { i: 0, at: Date.now() + 3000 }; this.send(p, { t: 'course', i: 0, n: COURSE.points.length, wait: 3000, best: p.army.course || null }); },
    courseQuit(p) { this.courseEnd(p, null); },
    async armyBoard(p) { const [a, b] = await Promise.all([LISTS(this, 'army_course', true), LISTS(this, 'army_range', false)]); this.send(p, { t: 'armyBoard', course: a, range: b }); },
    /* the shooting range */
    rangeGo(p) {
      need(mine(p) || p.basePass > Date.now(), 'The range is for soldiers and their guests'); const k = A.range.lanes.findIndex((l) => dist(p, l) < RANGE.lane); need(k >= 0, 'Stand in one of the lanes'); here(p, A.range.lanes[k], RANGE.lane, 'Stand in one of the lanes'); need(![...this.players.values()].some((q) => q !== p && q.aim?.lane === k), 'Somebody is shooting in this lane'); need(!p.run, 'Finish the course first');
      p.aim = { lane: k, seed: Math.floor(Math.random() * 1e6), at: Date.now() + 2500, n: 0, last: -9, sum: 0, hits: [] }; this.send(p, { t: 'range', lane: k, seed: p.aim.seed, wait: 2500, best: p.army.range || null });
    },
    // the browser says where the gun pointed and when. How the hand shook, where the board was and what it is worth is worked out here
    async rangeShot(p, m) {
      const a = p.aim; need(a, 'Start in one of the lanes'); need(num(m.s) && num(m.yaw) && num(m.pitch), 'That shot did not count'); need(dist(p, A.range.lanes[a.lane]) < RANGE.lane + 0.6, 'You left the lane'); const real = (Date.now() - a.at) / 1000;
      need(m.s >= 0 && m.s <= real + 0.25 && m.s > real - 1.5 && m.s >= a.last + RANGE.gap && m.s <= RANGE.time, 'That shot did not count'); a.last = m.s; const h = hitOf(a.seed, a.lane, a.n, m.s, m.yaw, m.pitch); a.n++; a.sum += h.score; a.hits.push(h.score); this.send(p, { t: 'rangeHit', n: a.n, ...h, sum: a.sum }); for (const q of this.players.values()) if (q !== p && dist(p, q) < 90) this.send(q, { t: 'rangeBang', lane: a.lane });
      if (a.n >= RANGE.shots) await this.actEnd(p);
    },
    async rangeEnd(p) { if (p.aim) { if (p.aim.n) await this.actEnd(p); else p.aim = null; } },
    /* for soldiers: a meal and a check-up, for nothing */
    armyMeal(p) { need(mine(p), 'The canteen is for soldiers'); here(p, A.canteen.counter, 4, 'Go to the counter of the canteen'); need(Date.now() - (p.mealAt || 0) > 10 * MIN, 'You have just eaten'); need(p.food < 85 || p.drink < 85, 'You are not hungry'); p.mealAt = Date.now(); p.food = Math.max(p.food, 90); p.drink = Math.max(p.drink, 90); this.me(p); this.toast(p, pickOf(['Dal, rice and a cup of chai', 'Rajma, roti and buttermilk', 'Khichdi with curd and a banana']), 'good'); },
  },
  holds: {
    armyHeal(p) { need(mine(p), 'The medical centre of the base is for soldiers'); here(p, A.medical.exam, 4, 'Go to the couch in the medical centre'); need(p.hp < 95, 'You are in good health'); need(Date.now() - (p.healAt || 0) > 10 * MIN, 'You were here a few minutes ago'); return { act: 'Resting on the couch', s: 8, r: 3, spot: () => A.medical.exam, done: () => { p.healAt = Date.now(); p.hp = 100; this.me(p); this.toast(p, 'You feel fit again', 'good'); } }; },
  },
};
// one round is over: only a full round counts as a best
methods.actEnd = async function actEnd(p) {
  const a = p.aim; p.aim = null; if (!a) return; const full = a.n >= RANGE.shots, r = full ? await this.trained(p, 'range', a.sum) : { better: false, pass: false }; this.send(p, { t: 'rangeDone', sum: a.sum, hits: a.hits, full, ...r, best: p.army.range || null });
};
// every step on the course is held against the points, in the order they come
methods.onCourse = function onCourse(p) {
  const r = p.run, now = Date.now(); if (!r) return; if (now < r.at) { if (dist(p, COURSE.start) > 4.5) this.courseEnd(p, 'Too early. Start again.'); return; }
  while (r.i < COURSE.points.length && dist(p, COURSE.points[r.i]) < COURSE.r) { r.i++; if (r.i < COURSE.points.length) this.send(p, { t: 'course', i: r.i, n: COURSE.points.length, ms: now - r.at }); }
  if (r.i < COURSE.points.length) return; const ms = now - r.at; p.run = null; if (ms < (courseLength / (RUN + 0.6)) * 1000) { this.odd(p, 'course'); this.send(p, { t: 'course', i: null, why: 'That run did not count' }); return; }
  this.later(p, async () => { const o = await this.trained(p, 'course', ms); this.send(p, { t: 'course', i: null, ms, ...o, best: p.army.course }); this.toast(p, `Training course in ${seconds(ms)} seconds${o.better ? ', your best' : ''}. ${o.pass ? 'Passed.' : `Under ${COURSE_PASS} seconds is a pass.`}`, o.pass ? 'good' : 'call'); }, 'course');
};
