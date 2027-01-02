// Papers from City Hall: the driving test with theory and a real drive, penalty points, and the trade licence for a shop.
import { isLaw } from '../../shared/orgs.js';
import { PLACES, leftLoop, loopPoints, wayPoints, roadNear, along, JUNCTIONS } from '../../shared/city.js';
import { lightAt, hasLights } from '../../shared/roadside.js';
import { LICENCE as L, THEORY, ASK, PASS } from '../../shared/government.js';
import * as bank from '../bank.js';
import { need, dist, line } from './util.js';

const S = PLACES.school, C = PLACES.gov.licence, SHOP_RE = /^[\p{L}\p{M}\p{N}' .,&-]{3,20}$/u;
const shuffle = (a) => a.map((v) => [Math.random(), v]).sort((p, q) => p[0] - q[0]).map((v) => v[1]);
// the test drive: from the school to the lake, once around the blocks there with their traffic lights
export const COURSE = (() => { const loop = loopPoints(leftLoop(149, 1), 130); return [...wayPoints(S.garage[0], loop[0], 160), ...loop]; })();
const save = (db, id, kind, state, points = 0, name = null) => db.q('INSERT INTO licences (citizen_id, kind, state, points, name) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (citizen_id, kind) DO UPDATE SET state = $3, points = $4, name = $5, at = now()', [id, kind, state, points, name]);
const words = (p) => (p.driving?.state === 'active' ? `Driving licence, ${p.driving.points} of ${L.limit} points` : p.driving?.state === 'suspended' ? 'Driving licence taken away' : 'No driving licence');
const methods = {
  fault(p, text) { const t = p.test; if (!t || Date.now() - (t.last[text] || 0) < 6000) return; t.last[text] = Date.now(); t.faults.push(text); this.toast(p, `Fault ${t.faults.length}: ${text}`, 'bad'); if (t.faults.length > L.faults) this.endTest(p, false, 'Too many faults. Take a breath and try again.'); else this.me(p); },
  endTest(p, ok, text) {
    const t = p.test; if (!t) return; p.test = null; const v = this.cars.get(t.car); if (v) { this.emptyCar(v); this.cars.delete(v.id); }
    if (ok) this.later(p, async () => { await save(this.db, p.id, 'driving', 'active'); p.driving = { state: 'active', points: 0 }; this.me(p); this.notice(p, 'You passed', `You have your driving licence, with ${t.faults.length} ${t.faults.length === 1 ? 'fault' : 'faults'}. Drive safely.`); }); else if (text) this.notice(p, 'Not this time', text);
    this.me(p);
  },
};
export default {
  methods,
  async join(g, p) { const r = Object.fromEntries((await g.db.q('SELECT kind, state, points, name FROM licences WHERE citizen_id = $1', [p.id])).map((x) => [x.kind, { state: x.state, points: x.points, name: x.name }])); p.driving = r.driving || null; p.trade = r.trade || null; p.test = null; p.theory = null; },
  async again(g, p) { for (const k of ['driving', 'trade']) { const [x] = await g.db.q('SELECT state, points, name FROM licences WHERE citizen_id = $1 AND kind = $2', [p.id, k]); p[k] = x || null; } },
  leave(g, p) { if (p.test) { const v = g.cars.get(p.test.car); p.test = null; if (v) { g.emptyCar(v); g.cars.delete(v.id); } } },
  me(g, p, m) { const t = p.test; m.driving = p.driving; m.trade = p.trade; m.test = t ? { k: t.k, n: COURSE.length, faults: t.faults, next: COURSE[t.k], until: t.until, car: t.car } : null; },
  record(g, id, o) { return g.db.q('SELECT kind, state, points, name FROM licences WHERE citizen_id = $1', [id]).then((l) => { const d = l.find((x) => x.kind === 'driving'), t = l.find((x) => x.kind === 'trade' && x.state === 'active'); o.licence = `${words({ driving: d })}. ${t ? `Trade licence: ${t.name}.` : 'No trade licence.'}`; }); },
  async fined(g, p, due) {
    const n = due.reduce((s, w) => s + (L.points[w.what] || 0), 0); if (!n || p.driving?.state !== 'active') return; p.driving.points += n; const gone = p.driving.points >= L.limit; if (gone) p.driving.state = 'suspended';
    await save(g.db, p.id, 'driving', p.driving.state, p.driving.points); g.me(p); if (gone) g.notice(p, 'Your driving licence is gone', `You reached ${L.limit} points. Take the test again at City Hall to drive your own car.`); else g.toast(p, `${n} penalty points. You have ${p.driving.points} of ${L.limit}.`, 'bad');
  },
  async trade(g, r, ok) { const p = g.players.get(r.citizen_id); if (ok) { await save(g.db, r.citizen_id, 'trade', 'active', 0, r.body); if (p) { p.trade = { state: 'active', points: 0, name: r.body }; g.me(p); } } await g.tell(r.citizen_id, ok ? 'You may open a shop' : 'No trade licence yet', ok ? `City Hall gave ${r.body} a trade licence. Rent a shop on Market Row, at its till.` : 'City Hall turned your application down. You can apply again with another name.'); },
  tick(g, now, dt) {
    // no clerk on duty: the office decides trade licences by itself after ten minutes
    if (g.tick % 600 === 0 && !g.onDuty('gov').length) g.db.q("UPDATE requests SET status = CASE WHEN kind = 'trade' AND (SELECT count(*) FROM offences o WHERE o.citizen_id = requests.citizen_id AND o.at > now() - interval '3 days') > 2 THEN 'rejected' ELSE 'approved' END WHERE kind IN ('trade', 'homename') AND status = 'open' AND at < now() - interval '10 minutes' RETURNING citizen_id, body, kind, status").then(async (l) => { for (const r of l) await g.decided(r, r.status === 'approved'); }).catch((e) => g.log('office failed', e));
    for (const p of g.players.values()) {
      const t = p.test; if (!t) continue; const v = g.cars.get(t.car);
      if (!v || p.downed) { g.endTest(p, false, 'The test car is gone, so the test is over.'); continue; } if (now > t.until) { g.endTest(p, false, 'You ran out of time.'); continue; }
      if (p.car !== v.id) { if (now - t.left > 45000) g.endTest(p, false, 'You left the car for too long.'); continue; } t.left = now;
      const next = COURSE[t.k], sp = Math.min(Math.abs(v.v), v.real ?? 0); if (dist(v, next) < 7) { t.k++; if (t.k === COURSE.length) { g.endTest(p, true); continue; } g.me(p); }
      t.fast = sp > (g.policy.limit / 3.6) * 1.12 ? t.fast + dt : 0; if (t.fast > 1.2) { t.fast = 0; g.fault(p, 'Too fast'); if (!p.test) continue; }
      const o = roadNear(v.x, v.z, 14); if (!o) { t.at = null; continue; } const { r } = o, q = along(r, o.s), way = Math.sin(v.h) * q.dx + Math.cos(v.h) * q.dz >= 0 ? 1 : -1, off = o.d * o.side * way, box = o.s < (r.t0 || 0) || o.s > r.len - (r.t1 || 0);
      // the light of the street the car came along, when it enters the junction at its end
      if (box && t.at && sp > 3 && v.v > 0) { const e = JUNCTIONS.find((n) => n.e.includes(t.at.r) && Math.hypot(n.x - v.x, n.z - v.z) < 26 && hasLights(n)), arm = e?.arms.find((a) => a.r === t.at.r && (a.out > 0 ? -1 : 1) === t.at.way); if (arm && !g.broken.has(e.id) && lightAt(e, arm, now / 1000) === 'r' && lightAt(e, arm, now / 1000 - 0.7) === 'r') g.fault(p, 'Went through a red light'); } t.at = box ? null : { r, way }; if (!p.test) continue;
      // on a street, away from the junctions: the car belongs on its own side, the left
      const along2 = !box && o.s > (r.t0 || 0) + 6 && o.s < r.len - (r.t1 || 0) - 6 && o.d < r.half && r.lanes !== undefined; t.wrong = along2 && sp > 4 && off < -0.8 ? t.wrong + dt : 0; if (t.wrong > 2) { t.wrong = 0; g.fault(p, 'On the wrong side of the road'); }
    }
  },
  actions: {
    async theory(p) {
      need(dist(p, C) < 6, 'Go to Licences in City Hall'); need(p.driving?.state !== 'active', 'You have a driving licence already'); need(p.driving?.state !== 'theory', 'You passed the theory. The drive starts at City School.'); p.money = await bank.fee(this.db, p.id, L.theory, 'Driving theory test');
      const q = shuffle(THEORY).slice(0, ASK).map(([text, a]) => ({ text, a: shuffle(a), right: a[0] })); p.theory = q; this.me(p); this.send(p, { t: 'theory', list: q.map(({ text, a }) => ({ text, a })) });
    },
    async theoryDone(p, m) {
      const q = p.theory; need(q && Array.isArray(m.a), 'Start the test first'); need(dist(p, C) < 8, 'Stay at the counter'); p.theory = null; const good = q.filter((x, k) => m.a[k] === x.right).length, ok = good >= PASS; if (ok) { await save(this.db, p.id, 'driving', 'theory'); p.driving = { state: 'theory', points: 0 }; this.me(p); }
      this.send(p, { t: 'theoryDone', ok, good, n: q.length, wrong: q.filter((x, k) => m.a[k] !== x.right).map((x) => ({ text: x.text, right: x.right })) });
    },
    async drivingTest(p) {
      need(dist(p, S.duty) < 6, 'Go to the desk in City School'); need(p.driving?.state === 'theory', p.driving?.state === 'active' ? 'You have a driving licence already' : 'Pass the theory test at City Hall first'); need(!p.test, 'You are taking the test already'); need(!p.dept, 'Go off duty first'); const s = this.freeSpot(S.garage); need(s, 'Both school cars are out. Try again in a moment.');
      p.money = await bank.fee(this.db, p.id, L.lesson, 'Driving test'); const v = this.addCar({ type: 'school', color: 5, ...s, work: p.id, keep: true }); p.test = { car: v.id, k: 0, faults: [], last: {}, until: Date.now() + L.minutes * 60000, left: Date.now(), fast: 0, wrong: 0, at: null }; this.me(p); this.send(p, { t: 'mark', x: v.x, z: v.z, text: 'School car' });
      this.notice(p, 'Your driving test', `Get into the yellow school car and follow the yellow line past ${COURSE.length} points. Keep left, stop at red, and stay under ${this.policy.limit} km/h. More than ${L.faults} faults end the test.`);
    },
    stopTest(p) { need(p.test, 'You are not taking a test'); this.endTest(p, false, ''); },
    async tradeApply(p, m) {
      need(dist(p, C) < 6, 'Go to Licences in City Hall'); need(p.trade?.state !== 'active', 'You have a trade licence already'); const name = line(m.text, 20); need(SHOP_RE.test(name) && this.mask(name) === name, 'Business names are 3 to 20 letters or numbers'); const [o] = await this.db.q("SELECT id FROM requests WHERE citizen_id = $1 AND status = 'open' AND kind = 'trade'", [p.id]); need(!o, 'City Hall is still looking at your application');
      p.money = await bank.fee(this.db, p.id, L.trade, 'Trade licence application'); await this.db.q("INSERT INTO requests (citizen_id, kind, body) VALUES ($1, 'trade', $2)", [p.id, name]); this.me(p); this.toast(p, this.onDuty('gov').length ? 'A clerk will look at it soon' : 'No clerk is on duty. The office decides in about ten minutes.', 'good');
    },
    async papers(p, m) {
      need(isLaw(p.dept), 'Only police can do that'); const q = this.players.get(m.id); need(q && q !== p && dist(p, q) < 8, 'Get closer'); const v = q.car && this.cars.get(q.car); need(!v || Math.abs(v.v) < 3, 'The car has to stop first'); const driving = v && q.seat === 0 && v.garage; this.toast(q, `Officer ${p.name} is checking your papers`);
      if (driving && q.driving?.state !== 'active') { this.offence(q, 'Driving without a licence', L.none); this.toast(p, `${q.name}: ${words(q)}. You can fine them.`, 'call'); } else this.toast(p, `${q.name}: ${words(q)}`, 'good');
    },
  },
};
