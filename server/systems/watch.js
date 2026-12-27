// Keeps an eye on what cannot come from honest play, for the moderators. What is wrong is corrected at once elsewhere; here it is only counted.
// A bad connection makes a few odd messages, never a steady stream of them. So one line stands for a whole minute of them, and nobody is removed by the count, except for a flood no browser can send.
import { need, line } from './util.js';
import { staff } from './staff.js';

// kind: [how many in one minute count, what the moderators read]
export const ODD = {
  wall: [40, 'Tried to go through walls'], air: [30, 'Hung in the air'], far: [40, 'Moved faster than people or cars can'], speed: [1, 'Drove faster than their car said'], ram: [3, 'Said they hit cars they never touched'],
  flood: [300, 'Sent far more messages than playing needs'], course: [1, 'Ran the training course faster than people can'], shape: [6, 'Sent messages the game never sends'], page: [1, 'The page had a fault'], toil: [1, 'Worked for hours without any pause'],
};
const FLOOD = 3000, KEEP = 14; // dropped messages a minute no browser ever reaches; days a line is kept
const write = (g, p, kind, note) => g.db.q('INSERT INTO oddities (citizen_id, kind, day, n, note) VALUES ($1, $2, current_date, 1, $3) ON CONFLICT (citizen_id, kind, day) DO UPDATE SET n = oddities.n + 1, at = now(), note = coalesce(EXCLUDED.note, oddities.note)', [p.id, kind, note]).catch((e) => g.log('odd failed', e.message));
const PAUSE = 10 * 60000, LONG = 6 * 3600000; // people take a break now and then. A program does not
const methods = {
  toil(p, now = Date.now()) {
    const w = this.toils.get(p.id); if (!w || now - w.last > PAUSE) { this.toils.set(p.id, { from: now, last: now }); if (this.toils.size > 3000) for (const [k, v] of this.toils) if (now - v.last > PAUSE) this.toils.delete(k); return; }
    w.last = now; if (now - w.from > LONG) { w.from = now; this.odd(p, 'toil'); }
  },
  odd(p, kind, note = null) {
    const now = Date.now(), all = (p.odds ||= {}), o = (all[kind] ||= { at: now, n: 0 }); if (now - o.at > 60000) { o.at = now; o.n = 0; o.told = false; } o.n++; if (o.n >= ODD[kind][0] && !o.told) { o.told = true; write(this, p, kind, note); }
    if (kind === 'flood' && o.n === FLOOD) this.remove(p, 'Your browser sent thousands of messages a minute, so the connection was closed. You can come back in.').catch(() => {});
  },
};
export default {
  methods,
  start(g) { g.toils = new Map(); g.paces = new Map(); },
  newDay(g) { return g.db.q("DELETE FROM oddities WHERE day < current_date - $1::int", [KEEP]); },
  actions: {
    // something broke in somebody's page. It goes to the log of the server, for whoever builds the game
    oops(p, m) { const n = (p.oops = (p.oops || 0) + 1); if (n > 6) return; const t = `${line(m.where, 40)}: ${line(m.text, 200)}`; this.log('page fault', `#${p.id}`, t, line(m.at, 300)); this.odd(p, 'page', t); },
    async admOdd(p) {
      await staff(this, p, 'odd'); const l = await this.db.q("SELECT o.citizen_id AS id, c.name, c.role, o.kind, o.n, o.at, o.note FROM oddities o JOIN citizens c ON c.id = o.citizen_id WHERE o.day > current_date - 7 ORDER BY o.at DESC LIMIT 200");
      this.send(p, { t: 'admOdd', list: l.map((x) => ({ id: x.id, name: x.name, kind: x.kind, text: ODD[x.kind]?.[1] || x.kind, n: x.n, at: +new Date(x.at), note: x.note, here: this.players.has(x.id) })) });
    },
  },
};
