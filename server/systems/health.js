// Inside the hospital: ward rounds, patients who need a diagnosis, supplies that run out, and treatment for players.
import { PLACES } from '../../shared/city.js';
import { ILLS, FEES, TASKS } from '../../shared/jobs.js';
import { LOOKS } from '../../shared/catalog.js';
import * as bank from '../bank.js';
import { need, dist, pickOf } from './util.js';

const H = PLACES.medical, FULL = 100;
const use = async (g, n) => { const [r] = await g.db.q("UPDATE stock SET qty = qty - $1 WHERE place = 'hospital' AND item = 'medicine' AND qty >= $1 RETURNING qty", [n]); need(r, 'The hospital has run out of medicine. A courier has to bring more.'); g.medicine = r.qty; if (r.qty < 20) g.needSupplies(); g.all({ t: 'medicine', n: r.qty }); };
const methods = {
  needSupplies() { if (![...this.calls.values()].some((c) => c.kind === 'supplies')) { const d = PLACES.courier.duty; this.addCall('supplies', { x: d.x, z: d.z, goal: { x: H.stock.x, z: H.stock.z }, bonus: 20, place: 'City Hospital', note: `Only ${this.medicine} doses left at the hospital` }); } },
};
export default {
  methods,
  async start(g) { const [r] = await g.db.q("SELECT qty FROM stock WHERE place = 'hospital' AND item = 'medicine'"); g.medicine = r?.qty ?? 0; },
  hello(g, p, o) { o.medicine = g.medicine; },
  offDuty(g, p) { p.case = null; },
  makeCall(g, dept, post) {
    if (dept !== 'medical' || post !== 'ward') return null; const open = [...g.calls.values()];
    if (!open.some((c) => c.kind === 'clinic')) return g.addCall('clinic', { x: H.exam.x, z: H.exam.z, y: 0.78, h: 0, a: 'bed', look: pickOf(LOOKS), ill: Math.floor(Math.random() * ILLS.length), place: 'Treatment room', note: 'Waiting to see a doctor' });
    const bed = pickOf(H.beds.filter((b) => !open.some((c) => c.kind === 'ward' && c.x === b.x && c.z === b.z))); return bed && g.addCall('ward', { x: bed.x, z: bed.z, y: 0.72, h: bed.h, a: 'bed', look: pickOf(LOOKS), place: 'Ward', note: pickOf(['Painkillers are due', 'Needs a fresh dressing', 'Evening medicine', 'Blood pressure tablets']) });
  },
  holdCheck(g, p, c) { if (TASKS[c.kind].supply && c.step === 0) need(g.medicine > 0, 'The hospital has run out of medicine. A courier has to bring more.'); },
  async stepDone(g, p, c) {
    if (c.kind === 'ward') await use(g, 1);
    if (c.kind === 'supplies') { if (c.step === 0) g.toast(p, 'Boxes loaded. The hospital store is behind the treatment room.', 'good'); else { const [r] = await g.db.q("UPDATE stock SET qty = LEAST($1, qty + 40) WHERE place = 'hospital' AND item = 'medicine' RETURNING qty", [FULL]); g.medicine = r.qty; g.all({ t: 'medicine', n: r.qty }); } }
    if (c.kind === 'clinic' && c.step === 0) { const ill = ILLS[c.ill], other = ILLS.filter((i) => i !== ill).sort(() => Math.random() - 0.5).slice(0, 3); p.case = { id: c.id, cure: ill.cure, name: ill.name }; g.send(p, { t: 'case', signs: ill.signs, cures: [ill, ...other].map((i) => i.cure).sort(() => Math.random() - 0.5) }); }
    return true;
  },
  tick(g, now) { if (g.tick % 6000 === 0 && g.medicine < 30) g.db.q("UPDATE stock SET qty = qty + 5 WHERE place = 'hospital' AND item = 'medicine' RETURNING qty").then(([r]) => { g.medicine = r.qty; g.all({ t: 'medicine', n: r.qty }); }, (e) => g.log('restock failed', e.message)); },
  holds: {
    heal(p, m) {
      need(p.dept === 'medical', 'Only medical staff can do that'); const q = this.players.get(m.id); need(q && q !== p && !q.downed, 'Nobody to treat'); need(q.hp < 90, `${q.name} is fine`); need(Date.now() - (q.healedAt || 0) > 180000, `${q.name} was treated a moment ago`);
      return { act: `Treating ${q.name}`, s: 3, r: 3, spot: () => (this.players.has(q.id) ? q : null), done: async () => { need(q.hp < 90, 'They are fine'); await use(this, 1); q.hp = 100; q.healedAt = Date.now(); this.me(q); this.toast(q, `${p.name} treated you`, 'good'); await this.pay(p, 'medical', 70, `Treated ${q.name}`); } };
    },
  },
  actions: {
    async cure(p, m) {
      const k = p.case, c = k && this.calls.get(k.id); need(c && p.task === c.id, 'You have no patient'); need(dist(p, c) < 6, 'Go back to your patient'); p.case = null; const right = m.text === k.cure; this.send(p, { t: 'cured', right, name: k.name, cure: k.cure });
      if (right) { await use(this, 1); await this.finish(p, c); } else this.endCall(c, 'A colleague took over');
    },
    async clinicVisit(p) { need(dist(p, H.counter) < 6, 'Go to the hospital reception'); need(p.hp < 95, 'You are in good health'); p.money = await bank.fee(this.db, p.id, FEES.clinic, 'Treatment at City Hospital'); p.hp = 100; this.me(p); this.toast(p, 'Treated. Take care of yourself.', 'good'); },
  },
};
