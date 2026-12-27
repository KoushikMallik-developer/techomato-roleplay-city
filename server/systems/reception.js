// Receptions: who is on duty, calling someone from the team, and a message for the leader. The receptionist stands only in the shared plan, never among the players.
import { DEPTS } from '../../shared/jobs.js';
import { RECEPTIONS, RING, atReception } from '../../shared/reception.js';
import { need, para } from './util.js';

const desk = (p, id) => { need(typeof id === 'string' && Object.hasOwn(RECEPTIONS, id), 'There is no such reception'); need(!p.dim && !p.car && atReception(id, p), 'Go to the reception'); return RECEPTIONS[id]; };
const FROM = 'From a visitor: ';
export default {
  methods: {
    showDesk(p, id) { const r = RECEPTIONS[id], d = r.org; this.send(p, { t: 'reception', id, duty: d ? this.onDuty(d).filter((q) => q !== p).slice(0, 8).map((q) => ({ id: q.id, name: q.name, look: q.look, rank: DEPTS[d].ranks[this.rankIn(q, d)] })) : [], lead: d ? this.leaderOf(d)?.name || null : null, mine: !!d && p.org?.id === d, rung: Math.max(0, Math.ceil((RING.wait * 1000 - (Date.now() - (p.rungAt || 0))) / 1000)) }); },
  },
  actions: {
    recAsk(p, m) { desk(p, m.id); this.showDesk(p, m.id); },
    recCall(p, m) {
      const r = desk(p, m.id); need(r.org, 'Nobody can be called here'); need(p.dept !== r.org, 'You are on duty here yourself'); const team = this.onDuty(r.org).filter((q) => q !== p && !q.downed); need(team.length, `Nobody from ${r.title} is on duty right now. Leave a message instead.`); const wait = RING.wait * 1000 - (Date.now() - (p.rungAt || 0)); need(wait <= 0, `They have heard you. Give them ${Math.ceil(wait / 1000)} seconds.`); p.rungAt = Date.now();
      for (const q of team) if (this.hears(q, p)) { this.toast(q, `${p.name} (#${p.id}) asks for you at the reception of ${r.title}`, 'call'); this.send(q, { t: 'mark', x: r.to.x, z: r.to.z, text: `Visitor at ${r.title}` }); } this.toast(p, `${team.length === 1 ? team[0].name : `${team.length} people`} from ${r.title} got your call`, 'good'); this.showDesk(p, m.id);
    },
    // kept with the reports of the team, and the leader hears of it, also when they are away
    async recNote(p, m) {
      const r = desk(p, m.id); need(r.org, 'Nobody reads messages here'); this.speak(p); const body = this.mask(para(m.body, RING.note)); need(body.length > 9, 'Write a sentence or two'); const [n] = await this.db.q("SELECT count(*)::int AS n FROM teamreports WHERE by_id = $1 AND body LIKE $2 AND at > now() - interval '1 day'", [p.id, `${FROM}%`]); need(n.n < RING.notes, `You can leave ${RING.notes} messages a day`);
      await this.db.q('INSERT INTO teamreports (org, by_id, body) VALUES ($1, $2, $3)', [r.org, p.id, FROM + body]); const l = this.leaderOf(r.org); if (l && l.id !== p.id) await this.tell(l.id, `A visitor of ${r.title} wrote to you`, `${p.name} (#${p.id}): ${body}`); this.toast(p, l ? `${r.name} gives it to ${l.name}` : `${r.name} puts it with the team’s reports`, 'good');
    },
  },
};
