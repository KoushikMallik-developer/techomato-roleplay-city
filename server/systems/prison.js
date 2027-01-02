// The prison: everybody with more than a few minutes to serve. A day there has work that makes it shorter, a meal, a call and visitors, and nobody else gets in.
import { PLACES } from '../../shared/city.js';
import { CHORE, CHORES, LINE, MEAL, TERM, VISIT_MINS, behindWall } from '../../shared/law.js';
import { isLaw } from '../../shared/orgs.js';
import { need, dist, free, level, pickOf, whole } from './util.js';

const P = PLACES.prison, { cells } = PLACES.police, near = (p, q, r) => dist(p, q) < r && level(p, q);
const inmate = (p) => p.jail > 0 && p.term?.place === 'prison', guard = (p) => isLaw(p.dept) || p.dept === 'medical';
const methods = {
  // takes somebody into custody for so many seconds: a short time in the cells of the police, a long one in the prison
  lockUp(p, seconds, o = {}) {
    if (p.dept) this.goOff(p); if (p.car) this.getOut(p); this.release(p); this.visitOver(p); p.jail = seconds; p.labour = 0; p.litter = null; const place = o.place || (seconds > TERM.cells * 60 ? 'prison' : 'cells');
    p.term = { id: null, place, total: seconds, worked: 0, by: o.by ?? null, what: o.what || '' }; this.intoCell(p); const t = p.term, id = p.id;
    this.db.tx(async (d) => { await d.q('UPDATE sentences SET done = now() WHERE citizen_id = $1 AND done IS NULL', [id]); const [r] = await d.q('INSERT INTO sentences (citizen_id, officer, what, secs, place) VALUES ($1, $2, $3, $4, $5) RETURNING id', [id, t.by, t.what, Math.round(seconds), place]); return r; }).then((r) => { t.id = r.id; }).catch((e) => this.log('sentence', e.message));
  },
  intoCell(p) {
    const inn = p.term.place === 'prison', l = inn ? P.cells : cells, load = l.map((c) => [...this.players.values()].filter((q) => q !== p && q.jail > 0 && q.cell === c).length), c = l[load.indexOf(Math.min(...load))]; p.cell = c; p.pen = null; this.place(p, c.x, c.z, c.h);
    if (!inn) p.pen = { x: c.x, z: c.z, r: 2.6 }; else if (!p.chore) this.nextChore(p); this.me(p); this.all({ t: 'who', who: this.card(p) });
  },
  nextChore(p) { const t = p.term; if (!t || t.worked >= t.total * CHORE.share) { p.chore = null; return; } const k = pickOf(Object.keys(CHORES).filter((x) => x !== p.chore?.k)), at = pickOf(CHORES[k].at); p.chore = { k, at: { x: at.x, y: at.y, z: at.z } }; },
  // out again: served, paid, let go by the staff, or off to clean the streets
  termOver(p) { const t = p.term; p.jail = 0; p.pen = null; p.cell = null; p.chore = null; p.line = 0; this.visitOver(p); p.term = null; if (t) this.db.q('UPDATE sentences SET done = now(), worked = $2 WHERE citizen_id = $1 AND done IS NULL', [p.id, Math.round(t.worked)]).catch((e) => this.log('sentence', e.message)); return t?.place === 'prison' ? P.free : PLACES.police.free; },
  /* visits at the glass */
  visitOver(p, why = 'The visit is over') {
    const v = this.visits?.find((x) => x.a === p.id || x.b === p.id); if (!v) return; this.visits.splice(this.visits.indexOf(v), 1); const a = this.players.get(v.a), b = this.players.get(v.b);
    if (b) { b.pen = null; if (inmate(b)) this.place(b, P.pass.in.x, P.pass.in.z, P.pass.in.h); this.me(b); this.toast(b, why); } if (a) { this.me(a); this.toast(a, why); }
  },
  visitOf(p) { return this.visits?.find((x) => x.a === p.id || x.b === p.id) || null; },
};
export default {
  methods,
  start(g) { g.visits = []; },
  async join(g, p) { p.term = null; p.chore = null; p.cell = null; p.line = 0; if (!(p.jail > 0)) { await g.db.q('UPDATE sentences SET done = now() WHERE citizen_id = $1 AND done IS NULL', [p.id]); return; } const [s] = await g.db.q('SELECT id, place, secs, worked, officer, what, complained FROM sentences WHERE citizen_id = $1 AND done IS NULL ORDER BY id DESC LIMIT 1', [p.id]); p.term = s ? { id: s.id, place: s.place, total: s.secs, worked: s.worked, by: s.officer, what: s.what, complained: s.complained } : null; },
  entered(g, p) { if (!(p.jail > 0)) { if (behindWall(p.x, p.z) && !p.in) g.place(p, P.free.x, P.free.z); return; } if (p.term) g.intoCell(p); else g.lockUp(p, p.jail); },
  leave(g, p) { g.visitOver(p); if (p.jail > 0 && p.term?.id) return g.db.q('UPDATE sentences SET worked = $2 WHERE id = $1', [p.term.id, Math.round(p.term.worked)]); return null; },
  me(g, p, m) { const v = g.visitOf(p), q = v && g.players.get(v.a === p.id ? v.b : v.a); m.term = p.jail > 0 && p.term ? { place: p.term.place, total: Math.round(p.term.total), worked: p.term.worked, what: p.term.what, by: p.term.by, chore: p.chore && { at: p.chore.at, k: p.chore.k }, ate: p.ateAt ? p.ateAt + MEAL.wait * 1000 : 0, line: p.line > Date.now() ? p.line : 0, rang: p.rangAt ? p.rangAt + LINE.wait * 1000 : 0 } : null; m.visit = v ? { name: q?.name, until: v.until } : null; },
  card(g, p, c) { if (inmate(p)) c.prison = 1; },
  tick(g, now) {
    if (g.tick % 10 !== 4) return;
    for (const v of [...g.visits]) { const a = g.players.get(v.a), b = g.players.get(v.b); if (!a || !b || now > v.until || a.downed || b.downed || dist(a, P.visit.visitor[v.i]) > 4) g.visitOver(a || b || { id: v.a }); }
    for (const p of g.players.values()) if (inmate(p) && !p.downed && !g.visitOf(p) && !behindWall(p.x, p.z)) { g.intoCell(p); g.odd(p, 'wall'); g.toast(p, 'You were taken back to your cell', 'bad'); }
  },
  holds: {
    chore(p) {
      need(inmate(p) && p.chore, 'There is no work for you'); const at = p.chore; need(dist(p, at.at) < 2.8, 'Go to your work first'); return { act: CHORES[at.k].do, s: CHORE.secs, r: 2.8, spot: () => (p.chore === at ? at.at : null), done: () => {
        const t = p.term; if (!inmate(p) || p.chore !== at) return; const off = Math.min(CHORE.off, Math.max(0, t.total * CHORE.share - t.worked), p.jail - 1); t.worked += off; p.jail -= off; this.nextChore(p); if (t.id) this.db.q('UPDATE sentences SET worked = $2 WHERE id = $1', [t.id, Math.round(t.worked)]).catch((e) => this.log('sentence', e.message)); this.me(p); this.toast(p, p.chore ? `${Math.round(off)} seconds less to go` : 'You worked as much as counts. The rest is waiting.', 'good');
      } };
    },
  },
  actions: {
    // what the day there brings, for the window
    prison(p) {
      need(inmate(p), 'You are not in prison'); const t = p.term, now = Date.now(), k = p.chore;
      this.send(p, { t: 'prison', left: Math.ceil(p.jail), all: Math.round(t.total), why: t.what || 'In custody', worked: Math.round(t.worked), most: Math.round(t.total * CHORE.share), call: Math.max(0, Math.ceil(((p.rangAt || 0) + LINE.wait * 1000 - now) / 1000)), line: p.line > now ? Math.ceil((p.line - now) / 1000) : 0, meal: Math.max(0, Math.ceil(((p.ateAt || 0) + MEAL.wait * 1000 - now) / 1000)), complained: !!t.complained, by: t.by,
        work: k ? [{ id: k.k, name: CHORES[k.k].name, does: CHORES[k.k].do, off: CHORE.off, x: k.at.x, z: k.at.z }] : [], visits: [...(p.asks?.values() || [])].filter((a) => a.about === 'visit' && a.until > now).map((a) => ({ id: a.from, name: this.players.get(a.from)?.name || '' })), charges: t.what ? t.what.split(', ').map((name) => ({ name })) : [] });
    },
    async visitYes(p, m) { const e = [...(p.asks?.entries() || [])].find(([, a]) => a.about === 'visit' && a.from === m.id); need(e, 'They have left'); this.send(p, { t: 'askGone', id: e[0] }); await this.answer(p, e[0], true); },
    // one complaint for each sentence: the staff reads it, and the head of the team hears of it
    async complain(p) {
      need(p.jail > 0 && p.term?.id && p.term.by, 'There is nobody to complain about'); const t = p.term; need(!t.complained, 'Your complaint is on its way'); const [o] = await this.db.q('UPDATE sentences SET complained = true WHERE id = $1 AND NOT complained RETURNING id', [t.id]); need(o, 'Your complaint is on its way'); t.complained = true;
      const [c] = await this.db.q('SELECT c.name, o.lead FROM citizens c LEFT JOIN members m ON m.citizen_id = c.id LEFT JOIN orgs o ON o.org = m.org WHERE c.id = $1', [t.by]); need(c, 'That officer has left the city'); await this.db.q("INSERT INTO reports (by_id, about, kind, body, evidence) VALUES ($1, $2, 'other', $3, '[]'::jsonb)", [p.id, t.by, `Complaint about an arrest. Charges: ${t.what || 'none'}. Time: ${Math.ceil(t.total / 60)} minutes.`.slice(0, 600)]);
      if (c.lead) await this.tell(c.lead, 'A complaint about an arrest', `${p.name} (#${p.id}) complains about the arrest by ${c.name}: ${t.what || 'no charge'}.`.slice(0, 400)); this.toast(p, 'Your complaint is on its way', 'good');
    },
    prisonMeal(p) { need(inmate(p) && near(p, P.canteen, 5), 'Go to the counter in the canteen'); const now = Date.now(); need(!(now - (p.ateAt || 0) < MEAL.wait * 1000), 'You had your meal. Come back in a few minutes.'); need(p.food < MEAL.to || p.drink < MEAL.to, 'You are not hungry'); p.ateAt = now; p.food = Math.max(p.food, MEAL.to); p.drink = Math.max(p.drink, MEAL.to); this.me(p); this.toast(p, 'Dal, rice and a glass of water', 'good'); },
    // a short call: for that time the phone works
    prisonCall(p) { need(inmate(p) && P.phones.some((q) => near(p, q, 3)), 'Go to the phones in the yard'); const now = Date.now(); need(!(p.line > now), 'You are on the phone already'); need(!(now - (p.rangAt || 0) < LINE.wait * 1000), 'You had your call. Others want to talk too.'); p.rangAt = now; p.line = now + LINE.secs * 1000; this.me(p); this.toast(p, `You have ${LINE.secs} seconds`, 'good'); },
    // officers and medics go in and out at the inner gate; everybody who is inside without a sentence can leave
    prisonGate(p) { need(!(p.jail > 0), 'You are in custody'); need(!p.car, 'On foot only'); if (near(p, P.pass.in, 4)) { this.place(p, P.pass.out.x, P.pass.out.z, P.pass.out.h); return; } need(near(p, P.pass.out, 4), 'Go to the inner gate'); need(guard(p) && !p.escort, p.escort ? 'Hand them over at the van gate' : 'Only officers and medics on duty go in'); this.place(p, P.pass.in.x, P.pass.in.z, P.pass.in.h); },
    visitList(p) { need(near(p, P.reception, 9) || P.visit.visitor.some((q) => near(p, q, 6)), 'Go to the reception of the prison'); this.send(p, { t: 'inmates', list: [...this.players.values()].filter((q) => inmate(q) && this.hears(q, p)).map((q) => ({ id: q.id, name: q.name, look: q.look, left: Math.ceil(q.jail), busy: !!this.visitOf(q) })).slice(0, 60) }); },
    visitAsk(p, m) {
      free(p); need(near(p, P.reception, 9) || P.visit.visitor.some((q) => near(p, q, 6)), 'Go to the reception of the prison'); const q = whole(m.id, 1, 2147483647) && this.players.get(m.id); need(q && inmate(q), 'They are not here'); need(this.hears(q, p), 'They cannot hear you'); need(!q.downed && !this.visitOf(q) && !this.visitOf(p), 'Not right now');
      this.ask(q, { from: p.id, about: 'visit', secs: 40, title: 'You have a visitor', text: `${p.name} would like to talk to you at the glass.`, yes: 'Go there', no: 'Not today', say: (by) => {
        free(by); need(inmate(q) && !q.downed && !this.visitOf(q) && !this.visitOf(by), 'Not right now'); need(near(by, P.reception, 14) || P.visit.visitor.some((s) => near(by, s, 8)), `${by.name} has left`); const i = P.visit.visitor.findIndex((_, k) => !this.visits.some((v) => v.i === k)); need(i >= 0, 'All places at the glass are taken. Try again in a moment.');
        const a = P.visit.visitor[i], b = P.visit.prisoner[i]; this.visits.push({ a: by.id, b: q.id, i, until: Date.now() + VISIT_MINS * 60000 }); q.hold = null; this.place(q, b.x, b.z, b.h); q.pen = { x: b.x, z: b.z, r: 1.3 }; this.place(by, a.x, a.z, a.h); this.me(q); this.me(by);
      } }); this.toast(p, `You asked ${q.name} to come to the glass`);
    },
    visitEnd(p) { need(this.visitOf(p), 'You have no visit'); this.visitOver(p); },
  },
};
export { inmate, guard };
