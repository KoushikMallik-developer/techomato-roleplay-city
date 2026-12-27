// Inside the hospital: citizens who ask for a doctor, textbook cases to learn from, first-aid boxes in the streets, and supplies that run out.
import { PLACES, STOPS, landY } from '../../shared/city.js';
import { ILLS, FEES, TASKS, CASE_PAY } from '../../shared/jobs.js';
import * as bank from '../bank.js';
import { need, dist, pickOf } from './util.js';

const H = PLACES.medical, FULL = 100;
const use = async (g, n) => { const [r] = await g.db.q("UPDATE stock SET qty = qty - $1 WHERE place = 'hospital' AND item = 'medicine' AND qty >= $1 RETURNING qty", [n]); need(r, 'The hospital has run out of medicine. A courier has to bring more.'); g.medicine = r.qty; if (r.qty < 20) g.needSupplies(); g.all({ t: 'medicine', n: r.qty }); };
const methods = {
  // signs to read and four treatments to choose from: for a citizen, or from the textbook
  openCase(p, id, who = null) { const ill = pickOf(ILLS), other = ILLS.filter((i) => i !== ill).sort(() => Math.random() - 0.5).slice(0, 3); p.case = { id, cure: ill.cure, name: ill.name, at: Date.now() }; this.send(p, { t: 'case', who, signs: ill.signs, cures: [ill, ...other].map((i) => i.cure).sort(() => Math.random() - 0.5) }); },
  needSupplies() { if (![...this.calls.values()].some((c) => c.kind === 'supplies')) { const d = PLACES.courier.duty; this.addCall('supplies', { x: d.x, z: d.z, goal: { x: H.stock.x, z: H.stock.z }, bonus: 20, place: 'City Hospital', note: `Only ${this.medicine} doses left at the hospital` }); } },
};
export default {
  methods,
  async start(g) { const [r] = await g.db.q("SELECT qty FROM stock WHERE place = 'hospital' AND item = 'medicine'"); g.medicine = r?.qty ?? 0; },
  hello(g, p, o) { o.medicine = g.medicine; },
  offDuty(g, p) { p.case = null; },
  makeCall(g, dept, post) {
    if (dept !== 'medical' || post === 'ward') return null; // the ward waits for real citizens
    const open = [...g.calls.values()].filter((c) => c.kind === 'aidbox'); if (open.filter((c) => !c.taken).length > 2) return null;
    const s = pickOf(STOPS.filter((q) => !open.some((c) => dist(c, q.wait) < 12))); if (!s) return null; const x = s.wait.x + (landY(s.wait.x + 1.6, s.wait.z) ? 1.6 : -1.6); return g.addCall('aidbox', { x, z: s.wait.z, place: s.name, note: 'Plasters and bandages are running out' });
  },
  holdCheck(g, p, c) { if (TASKS[c.kind].supply && c.step === 0) need(g.medicine > 0, 'The hospital has run out of medicine. A courier has to bring more.'); },
  async stepDone(g, p, c) {
    if (c.kind === 'aidbox') await use(g, 1);
    if (c.kind === 'supplies') { if (c.step === 0) g.toast(p, 'Boxes loaded. The hospital store is behind the treatment room.', 'good'); else { const [r] = await g.db.q("UPDATE stock SET qty = LEAST($1, qty + 40) WHERE place = 'hospital' AND item = 'medicine' RETURNING qty", [FULL]); g.medicine = r.qty; g.all({ t: 'medicine', n: r.qty }); } }
    if (c.kind === 'clinic' && c.step === 0) g.openCase(p, c.id, g.players.get(c.who)?.name);
    return true;
  },
  tick(g, now) { if (g.tick % 6000 === 0 && g.medicine < 30) g.db.q("UPDATE stock SET qty = qty + 5 WHERE place = 'hospital' AND item = 'medicine' RETURNING qty").then(([r]) => { g.medicine = r.qty; g.all({ t: 'medicine', n: r.qty }); }, (e) => g.log('restock failed', e.message)); },
  holds: {
    heal(p, m) {
      need(p.dept === 'medical', 'Only medical staff can do that'); const q = this.players.get(m.id); need(q && q !== p && !q.downed, 'Nobody to treat'); need(q.hp < 90, `${q.name} is fine`); need(Date.now() - (q.healedAt || 0) > 180000, `${q.name} was treated a moment ago`);
      return { act: `Treating ${q.name}`, s: 3, r: 3, spot: () => (this.players.has(q.id) ? q : null), done: async () => { need(q.hp < 90, 'They are fine'); await use(this, 1); q.hp = 100; q.healedAt = Date.now(); await this.treated(q.id, p.id, 'Treated on the street'); this.me(q); this.toast(q, `${p.name} treated you`, 'good'); await this.pay(p, 'medical', 70, `Treated ${q.name}`); } };
    },
  },
  actions: {
    async cure(p, m) {
      const k = p.case; need(k, 'You have no patient'); const right = m.text === k.cure, c = k.id && this.calls.get(k.id);
      if (!k.id) { need(dist(p, H.exam) < 9, 'Go back to the treatment room'); need(Date.now() - k.at > 2500, 'Read the notes first'); p.case = null; this.send(p, { t: 'cured', right, name: k.name, cure: k.cure, book: true }); if (right) await this.pay(p, 'medical', CASE_PAY, 'Textbook case solved', 12); return; }
      need(c && p.task === c.id, 'Your patient has left'); need(dist(p, c) < 6, 'Go back to your patient'); const q = this.players.get(c.who); p.case = null; this.send(p, { t: 'cured', right, name: k.name, cure: k.cure });
      if (!right) { this.toast(q, `${p.name} is not sure yet and looks again`); c.step = 0; this.pushCall(c); this.me(p); return; }
      await use(this, 1); q.hp = 100; q.healedAt = Date.now(); await this.treated(q.id, p.id, `${k.name}: ${k.cure.toLowerCase()}`); await this.finish(p, c); this.me(q); this.toast(q, `${p.name} treated you: ${k.name.toLowerCase()}. You feel much better.`, 'good');
    },
    // a doctor with nobody waiting studies cases, and is paid for it
    textbook(p) { need(p.dept === 'medical', 'Only medical staff can do that'); need(!p.task, 'Finish your task first'); need(dist(p, H.exam) < 8, 'Go to the treatment room'); need(Date.now() - (p.bookAt || 0) > 8000, 'Take a breath first'); p.bookAt = Date.now(); this.openCase(p, null); },
    // a citizen asks for a doctor instead of the treatment machine
    doctor(p) {
      need(dist(p, H.counter) < 6, 'Go to the hospital reception'); need(p.hp < 95, 'You are in good health'); need(this.onDuty('medical').some((q) => q !== p && q.post === 'ward'), 'No doctor is on duty. The treatment machine helps you at once.'); need(![...this.calls.values()].some((c) => c.kind === 'clinic' && c.who === p.id), 'A doctor knows about you already');
      this.addCall('clinic', { x: p.x, z: p.z, who: p.id, hidden: true, place: 'City Hospital', note: `${p.name} (#${p.id}) feels ill` }); this.toast(p, 'A doctor is coming to you. Wait near the reception.', 'good');
    },
    async clinicVisit(p) { need(dist(p, H.counter) < 6, 'Go to the hospital reception'); need(p.hp < 95, 'You are in good health'); p.money = await bank.fee(this.db, p.id, FEES.clinic, 'Treatment machine at City Hospital'); p.hp = 100; await this.treated(p.id, null, 'Treatment machine'); this.me(p); this.toast(p, 'The machine has patched you up. Take care of yourself.', 'good'); },
  },
};
