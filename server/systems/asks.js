// A question from one citizen to another that needs a yes: joining an organisation, showing papers. It stands for a short time, and only the one who was asked can answer.
import { need, whole } from './util.js';

let next = 1;
export default {
  methods: {
    // about: what it is, so that the same thing is never asked twice at once. say(ok): what happens then
    async answer(p, id, ok) { const a = p.asks?.get(id); need(a && a.until > Date.now(), 'That is over'); p.asks.delete(id); const by = this.players.get(a.from); need(by, 'They have left'); if (!ok) { this.toast(by, `${p.name} said no`); return; } await a.say(by); },
    ask(q, o) {
      q.asks ||= new Map(); need(q.asks.size < 3 && ![...q.asks.values()].some((a) => a.about === o.about && a.from === o.from), `${q.name} has to answer first`);
      const id = next++; q.asks.set(id, { ...o, until: Date.now() + o.secs * 1000 }); this.send(q, { t: 'ask', id, title: o.title, text: o.text, yes: o.yes || 'Yes', no: o.no || 'No', ms: o.secs * 1000 }); return id;
    },
  },
  leave(g, p) { p.asks?.clear(); for (const q of g.players.values()) for (const [id, a] of q.asks || []) if (a.from === p.id) { q.asks.delete(id); g.send(q, { t: 'askGone', id }); } },
  tick(g, now) { if (g.tick % 5 === 1) for (const q of g.players.values()) if (q.asks?.size) for (const [id, a] of q.asks) if (now > a.until || q.downed) { q.asks.delete(id); g.send(q, { t: 'askGone', id }); const p = g.players.get(a.from); if (p) g.toast(p, `${q.name} did not answer`); } },
  actions: {
    async askSay(p, m) { need(whole(m.id, 1, 2 ** 40), 'That is over'); await this.answer(p, m.id, m.ok === true); },
  },
};
