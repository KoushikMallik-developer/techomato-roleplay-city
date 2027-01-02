// Knocked out: the timer, the call for a medic, being brought back by a medic or by anyone with a medikit, and waking up in hospital.
import { PLACES, placeName } from '../../shared/city.js';
import { AUTO_CALL, REVIVE, MEDIKIT_MAX } from '../../shared/care.js';
import { TASKS } from '../../shared/jobs.js';
import * as bank from '../bank.js';
import { give, take } from './goods.js';
import { need, dist } from './util.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const callOf = (g, p) => [...g.calls.values()].find((c) => c.kind === 'downed' && c.who === p.id);
const methods = {
  // someone's health is gone. why: a few words for their screen
  knockOut(p, why) {
    if (p.pow?.safe || p.pow?.fly) { p.hp = Math.max(p.hp, 1); return; }
    if (p.in) this.leaveRoom(p); if (p.car) this.getOut(p); if (p.deal) this.endDeal(p.deal, `The trade ended: ${p.name} is knocked out`); for (const c of [...this.calls.values()]) if (c.kind === 'cabcall' && c.who === p.id && !c.over) this.endCall(c, 'The passenger is knocked out'); if (p.task) this.dropTask(p, 'dropped'); if (p.escort) this.release(p); p.hp = 0; p.downed = Date.now(); p.downLeft = this.conf.downSecs; p.downWhy = why; p.downCall = 0; p.weak = 0; p.a = 'down'; p.sp = 0; p.hold = null; this.hold2(p, null); this.all({ t: 'who', who: this.card(p) });
    for (const q of this.players.values()) if (q !== p && !q.downed && q.bag?.medikit > 0 && dist(p, q) < 40) this.toast(q, `${p.name} is knocked out near you. Your medikit can help.`, 'call');
  },
  medicCall(p) { if (callOf(this, p)) return; p.downCall = Date.now(); this.addCall('downed', { x: p.x, z: p.z, who: p.id, look: null, hidden: true, place: placeName(p.x, p.z), note: `${p.name} (#${p.id}) is knocked out` }); this.me(p); },
  // back on their feet, still shaky for a moment
  standUp(p, hp = REVIVE.hp) { p.downed = 0; p.downLeft = 0; p.downCall = 0; p.hp = hp; p.a = 'idle'; p.weak = this.conf.weakSecs > 0 ? Date.now() + this.conf.weakSecs * 1000 : 0; this.me(p); this.all({ t: 'who', who: this.card(p) }); },
  async wakeUp(p) {
    if (!p.downed) return; const c = callOf(this, p); if (c) this.endCall(c, 'They are in hospital now'); const r = this.conf.hospitalBill ? await bank.feeUpTo(this.db, p.id, this.conf.hospitalBill, 'Treatment at City Hospital') : { paid: 0, money: p.money };
    p.money = r.money; await this.treated(p.id, null, 'Brought in after being knocked out'); this.standUp(p, 100); p.weak = 0; if (!(p.jail > 0)) { if (p.car) this.getOut(p); const b = [PLACES.hospitalBed, ...PLACES.hospitalBed.more].find((q) => ![...this.players.values()].some((o) => o !== p && !o.in && dist(o, q) < 0.9)) || PLACES.hospitalBed; this.place(p, b.x, b.z, b.h, b.y); } this.me(p);
    this.notice(p, 'You woke up in City Hospital', r.paid ? `The treatment cost ${r.paid.toLocaleString('en-US')}. You are healthy again.` : 'You are healthy again.');
  },
  downState(p) { const c = callOf(this, p), m = c?.taken && this.players.get(c.taken), by = p.reviver && this.players.get(p.reviver); return { left: Math.max(0, Math.ceil(p.downLeft)), all: this.conf.downSecs, why: p.downWhy || 'You are badly hurt', called: !!c, auto: c ? null : Math.max(0, Math.ceil(AUTO_CALL - (Date.now() - p.downed) / 1000)), medics: this.onDuty('medical').filter((q) => q !== p && !q.downed).length, medic: m ? { name: m.name, d: Math.round(flat(m, p)) } : null, by: by?.name || null, bill: this.conf.hospitalBill }; },
};
export default {
  methods,
  join(g, p, c) { p.weak = 0; p.reviver = null; p.downLeft = 0; if (c.down_left > 0) { p.downed = Date.now(); p.downLeft = c.down_left; p.downWhy = c.down_why; p.downCall = 0; p.hp = 0; p.a = 'down'; } },
  card(g, p, c) { if (p.downed) c.down = 1; }, // the others switch their voice off
  me(g, p, m) { m.downed = p.downed ? g.downState(p) : null; const w = p.weak ? Math.ceil((p.weak - Date.now()) / 1000) : 0; m.weak = w > 0 ? w : 0; },
  tick(g, now, dt) {
    const helped = new Map(); for (const q of g.players.values()) { const h = q.hold; if (!h) continue; const id = h.revive || (h.task && g.calls.get(h.task)?.kind === 'downed' ? g.calls.get(h.task).who : 0); if (id) helped.set(id, q.id); }
    for (const p of g.players.values()) {
      if (p.weak && now > p.weak) { p.weak = 0; g.me(p); }
      if (!p.downed) { p.reviver = null; continue; } const by = helped.get(p.id) || null; if (by !== p.reviver) { p.reviver = by; p.downTold = 0; } if (!(p.downLeft > 0) && p.downLeft !== 0) p.downLeft = g.conf.downSecs;
      if (!by) p.downLeft = Math.max(0, p.downLeft - dt); if (!p.downCall && now - p.downed > AUTO_CALL * 1000) g.medicCall(p);
      if (p.downLeft <= 0 && !by && !p.waking) { p.waking = true; g.later(p, () => g.wakeUp(p), 'waking up').finally(() => { p.waking = false; }); }
      else if (now - (p.downTold || 0) >= 1000) { p.downTold = now; g.send(p, { t: 'down', ...g.downState(p) }); }
    }
  },
  holds: {
    // anyone with a medikit, and medics on duty without one
    revive(p, m) {
      const q = this.players.get(m.id), medic = p.dept === 'medical', near = () => { need(q && this.players.has(q.id) && q.downed, 'They are on their feet again'); need(medic || p.bag.medikit > 0, 'You need a medikit. City Hospital sells them.'); }; need(q !== p, 'You cannot do that yourself'); near(); need(!q.reviver || q.reviver === p.id, 'Someone is helping them already');
      return { act: `Reviving ${q.name}`, s: REVIVE.secs, r: REVIVE.r, revive: q.id, spot: () => (this.players.has(q.id) && q.downed ? q : null), done: async () => {
        near(); if (!medic) { await this.db.tx((t) => take(t, p.id, 'medikit', 1)); await this.reloadBag(p); } need(q.downed, 'They are on their feet again'); const c = callOf(this, q); this.standUp(q); if (c) this.endCall(c, medic && c.taken === p.id ? 'done' : 'They are fine now');
        await this.treated(q.id, p.id, medic ? 'Brought back to their feet' : 'Brought back with a medikit'); this.toast(q, `${p.name} brought you back. Take it slowly for a moment.`, 'good'); this.toast(p, `${q.name} is back on their feet`, 'good'); if (medic) await this.pay(p, 'medical', TASKS.downed.pay, TASKS.downed.title);
      } };
    },
  },
  actions: {
    callMedic(p) { need(p.downed, 'You are fine'); need(!callOf(this, p), 'The medical staff know already'); this.medicCall(p); this.toast(p, this.onDuty('medical').some((q) => q !== p) ? 'The medical staff can see where you are' : 'Nobody from the hospital is on duty. Anyone with a medikit can help you too.', 'good'); },
    // the one place in the city where medikits come from
    async medikit(p) {
      need(dist(p, PLACES.medical.counter) < 6, 'Go to the reception of City Hospital'); need((p.bag.medikit || 0) < MEDIKIT_MAX, `You can carry ${MEDIKIT_MAX} medikits`); this.roomFor(p, 1); const cost = this.conf.medikitPrice;
      p.money = await this.db.tx(async (t) => { const v = await bank.change(t, p.id, -cost, 'Medikit, City Hospital'); await bank.treasury(t, cost, 'fees'); await give(t, p.id, 'medikit', 1); return v; }); await this.reloadBag(p); this.me(p); this.toast(p, 'A medikit is in your inventory. Stand next to someone who is knocked out and hold E.', 'good');
    },
  },
};
