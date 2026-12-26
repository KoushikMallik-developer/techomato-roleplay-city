// Safe to open: roles, muting and removing, blocking, reports with the lines the reporter really saw, and city settings.
import { ROLES, REPORTS, ROLE_NAMES, DEFAULTS } from '../../shared/safety.js';
import { NAME_RE, linkFor, roleOf } from '../auth.js';
import { need, line, para, whole, Refused } from './util.js';

const words = (g) => (Array.isArray(g.conf.words) ? g.conf.words : []).filter((w) => w.length > 1);
const mins = (m) => (m < 60 ? `${m} minutes` : m < 1440 ? `${Math.round(m / 60)} hours` : `${Math.round(m / 1440)} days`);
const staff = (p, min = 'mod') => need(ROLES[p.role] >= ROLES[min], 'Only moderators can do that');
const log = (g, p, about, action, note = '') => g.db.q('INSERT INTO modlog (by_id, about, action, note) VALUES ($1, $2, $3, $4)', [p.id, about, action, note]);
async function targetOf(g, p, id) {
  need(Number.isInteger(id), 'Choose a citizen'); need(id !== p.id, 'That is you');
  const [c] = await g.db.q('SELECT id, name, username, username_key, role, closed FROM citizens WHERE id = $1', [id]); need(c && !c.closed, 'There is no citizen with that number');
  c.role = roleOf(c); need(ROLES[c.role] < ROLES[p.role], `${c.name} is a ${ROLE_NAMES[c.role].toLowerCase()}, so you cannot do that`); return c;
}
const reportRow = (r) => ({ id: r.id, by: r.by_id, byName: r.by_name, about: r.about, aboutName: r.about_name, kind: r.kind, body: r.body, evidence: r.evidence, at: +new Date(r.at) });
async function tellStaff(g) { const [n] = await g.db.q("SELECT count(*)::int AS n FROM reports WHERE status = 'open'"); g.openReports = n.n; for (const q of g.players.values()) if (ROLES[q.role]) g.me(q); }

const POWERS = {
  async warn(p, c, m) { const why = line(m.note, 300); need(why.length > 2, 'Say what the warning is about'); await this.tell(c.id, 'A warning from a moderator', why); return why; },
  async mute(p, c, m) {
    need(whole(m.mins, 1, 43200), 'Choose for how long'); const until = Date.now() + m.mins * 60000; await this.db.q('UPDATE citizens SET muted_until = $2 WHERE id = $1', [c.id, new Date(until)]);
    const q = this.players.get(c.id); if (q) q.mutedUntil = until; await this.tell(c.id, `You are muted for ${mins(m.mins)}`, line(m.note, 300) || 'You can still play, but nobody hears you until then.'); return `${mins(m.mins)}. ${line(m.note, 300)}`;
  },
  async unmute(p, c) { await this.db.q('UPDATE citizens SET muted_until = NULL WHERE id = $1', [c.id]); const q = this.players.get(c.id); if (q) { q.mutedUntil = 0; this.toast(q, 'You can speak again', 'good'); } return ''; },
  async ban(p, c, m) {
    need(whole(m.mins, 0, 525600), 'Choose for how long'); need(m.mins || p.role === 'admin', 'Only the city owner can remove someone for good'); const why = line(m.note, 300); need(why.length > 2, 'Say why. They will see it.');
    await this.db.tx(async (t) => { await t.q('UPDATE citizens SET banned_until = $2, ban_reason = $3 WHERE id = $1', [c.id, m.mins ? new Date(Date.now() + m.mins * 60000) : new Date('9999-01-01'), why]); await t.q('DELETE FROM sessions WHERE citizen_id = $1', [c.id]); await t.q('DELETE FROM tokens WHERE citizen_id = $1', [c.id]); });
    const q = this.players.get(c.id); if (q) await this.remove(q, `You were removed from the city${m.mins ? ` for ${mins(m.mins)}` : ''}: ${why}`); return `${m.mins ? mins(m.mins) : 'for good'}. ${why}`;
  },
  async unban(p, c) { await this.db.q('UPDATE citizens SET banned_until = NULL, ban_reason = NULL WHERE id = $1', [c.id]); return ''; },
  async rename(p, c, m) {
    const name = line(m.name, 24); need(NAME_RE.test(name), 'Citizen names are 3 to 24 letters'); await this.db.q('UPDATE citizens SET name = $2 WHERE id = $1', [c.id, name]);
    const q = this.players.get(c.id); if (q) { q.name = name; this.all({ t: 'who', who: this.card(q) }); this.send(q, { t: 'renamed', name }); } for (const d of this.plots.values()) if (d.owner === c.id) d.ownerName = name; await this.tell(c.id, 'Your name was changed', `A moderator changed your name in the city to ${name}.`); return `${c.name} is now ${name}`;
  },
  async renameHome(p, c) { const [pl] = await this.db.q('UPDATE plots SET name = NULL WHERE citizen_id = $1 RETURNING idx, locked', [c.id]); const d = await this.plotData(pl.idx); d.name = null; this.tellPlot(d); await this.tell(c.id, 'Your home name was removed', 'A moderator took the name off your sign. You can ask City Hall for another one.'); return ''; },
  async goto(p, c) { const q = this.players.get(c.id); need(q, `${c.name} is not in the city now`); this.place(p, q.x + 2, q.z + 1); return ''; },
  async link(p, c) { need(p.role === 'admin', 'Only the city owner can do that'); this.send(p, { t: 'link', name: c.name, path: await linkFor(this.db, c.id, 'reset', 24) }); return ''; },
  async role(p, c, m) { need(p.role === 'admin', 'Only the city owner can do that'); need(['citizen', 'mod'].includes(m.role), 'Choose a role'); await this.db.q('UPDATE citizens SET role = $2 WHERE id = $1', [c.id, m.role]); const q = this.players.get(c.id); if (q) { q.role = m.role; this.all({ t: 'who', who: this.card(q) }); this.me(q); } await this.tell(c.id, m.role === 'mod' ? 'You are a moderator now' : 'You are no longer a moderator', m.role === 'mod' ? 'Open Moderate in the menu to see reports. Thank you for looking after the city.' : 'Thank you for your help.'); return m.role; },
};

const methods = {
  hears(q, p) { return q === p || !(q.blocks.has(p.id) || p.blocks.has(q.id)); },
  speak(p) { if (p.mutedUntil > Date.now()) throw new Refused(`You are muted for another ${Math.ceil((p.mutedUntil - Date.now()) / 60000)} minutes`); },
  mask(text) { let s = text; for (const w of words(this)) s = s.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu'), (x) => '*'.repeat([...x].length)); return s; },
  async remove(q, text) { this.send(q, { t: 'bye', text }); await this.leave(q); q.ws?.close(4001, 'Removed'); },
};

export default {
  methods,
  whenDown: ['report', 'block', 'modAct', 'modOpen', 'modClose', 'modFind'],
  async start(g) { const [n] = await g.db.q("SELECT count(*)::int AS n FROM reports WHERE status = 'open'"); g.openReports = n.n; },
  async join(g, p, c) {
    if (c.banned_until && new Date(c.banned_until) > new Date()) throw new Refused('Removed from the city');
    Object.assign(p, { role: roleOf(c), mutedUntil: c.muted_until ? +new Date(c.muted_until) : 0, heard: [], blocks: new Set((await g.db.q('SELECT other FROM blocks WHERE citizen_id = $1', [p.id])).map((r) => r.other)), email: c.email, emailOk: c.email_ok });
  },
  async entered(g, p) { for (const n of await g.db.q('DELETE FROM notices WHERE citizen_id = $1 RETURNING id, title, body', [p.id])) g.notice(p, n.title, n.body); },
  card(g, p, c) { if (p.role !== 'citizen') c.role = p.role; },
  me(g, p, m) { m.role = p.role; m.blocks = [...p.blocks]; m.muted = p.mutedUntil > Date.now() ? p.mutedUntil : 0; if (ROLES[p.role]) m.reports = g.openReports; },
  hello(g, p, o) { o.rules = g.conf.rules; o.account = { email: p.email, ok: p.emailOk, mail: g.mail.on }; },
  actions: {
    async block(p, m) {
      need(Number.isInteger(m.id) && m.id !== p.id, 'Choose a citizen'); const [c] = await this.db.q('SELECT name FROM citizens WHERE id = $1', [m.id]); need(c, 'There is no citizen with that number');
      if (m.on) { need(p.blocks.size < 500, 'Your block list is full'); await this.db.q('INSERT INTO blocks VALUES ($1, $2) ON CONFLICT DO NOTHING', [p.id, m.id]); p.blocks.add(m.id); } else { await this.db.q('DELETE FROM blocks WHERE citizen_id = $1 AND other = $2', [p.id, m.id]); p.blocks.delete(m.id); }
      this.me(p); this.toast(p, m.on ? `You and ${c.name} no longer hear each other` : `You hear ${c.name} again`);
    },
    async report(p, m) {
      need(Object.hasOwn(REPORTS, m.kind), 'Choose what happened'); need(Number.isInteger(m.id) && m.id !== p.id, 'Choose a citizen'); const body = para(m.text, 600); need(body.length > 4, 'Say in a few words what happened');
      const now = Date.now(); p.reported = (p.reported || []).filter((t) => now - t < 3600e3); need(p.reported.length < 6, 'You sent several reports already. A moderator will look at them.');
      const [c] = await this.db.q('SELECT name FROM citizens WHERE id = $1 AND NOT closed', [m.id]); need(c, 'There is no citizen with that number'); p.reported.push(now);
      const evidence = p.heard.filter((l) => (l.id === m.id || l.id === p.id) && now - l.at < 1800e3).slice(-30);
      await this.db.q('INSERT INTO reports (by_id, about, kind, body, evidence) VALUES ($1, $2, $3, $4, $5::jsonb)', [p.id, m.id, m.kind, body, JSON.stringify(evidence)]);
      this.toast(p, 'Thank you. A moderator will look at your report.', 'good'); await tellStaff(this); for (const q of this.players.values()) if (ROLES[q.role]) this.toast(q, `New report about ${c.name} (#${m.id})`, 'call');
    },
    async modOpen(p) {
      staff(p); const list = await this.db.q("SELECT r.*, a.name AS by_name, b.name AS about_name FROM reports r JOIN citizens a ON a.id = r.by_id JOIN citizens b ON b.id = r.about WHERE r.status = 'open' ORDER BY (r.kind = 'danger') DESC, r.id LIMIT 50");
      const acts = await this.db.q('SELECT l.id, l.action, l.note, l.at, l.about, a.name AS by_name, b.name AS about_name FROM modlog l LEFT JOIN citizens a ON a.id = l.by_id LEFT JOIN citizens b ON b.id = l.about ORDER BY l.id DESC LIMIT 40');
      this.send(p, { t: 'mod', reports: list.map(reportRow), log: acts.map((a) => ({ ...a, at: +new Date(a.at) })), conf: p.role === 'admin' ? { minAge: this.conf.minAge, words: this.conf.words, rules: this.conf.rules } : null });
    },
    async modClose(p, m) {
      staff(p); need(Number.isInteger(m.id), 'Choose a report'); const answer = line(m.answer, 300); const [r] = await this.db.q("UPDATE reports SET status = 'closed', closed_by = $2, answer = $3, closed_at = now() WHERE id = $1 AND status = 'open' AND about <> $2 RETURNING by_id, about", [m.id, p.id, answer]); need(r, 'That report is closed, or it is about you');
      await log(this, p, r.about, 'closed a report', answer); await this.tell(r.by_id, 'Your report was looked at', answer || 'A moderator looked at your report and dealt with it. Thank you.'); await tellStaff(this); await this.act(p, { t: 'modOpen' });
    },
    async modFind(p, m) {
      staff(p); const s = line(m.q, 40), n = /^#?\d+$/.test(s) ? Number(s.replace('#', '')) : 0;
      const rows = await this.db.q("SELECT id, name, username, username_key, role, created, seen, muted_until, banned_until, ban_reason FROM citizens WHERE NOT closed AND (id = $1 OR ($2 <> '' AND name ILIKE '%' || $2 || '%')) ORDER BY id LIMIT 20", [n > 2e9 ? 0 : n, n ? '' : s.replace(/[\\%_]/g, '\\$&')]);
      const found = []; for (const c of rows) { const h = await this.db.q('SELECT action, note, at FROM modlog WHERE about = $1 ORDER BY id DESC LIMIT 8', [c.id]); found.push({ id: c.id, name: c.name, role: roleOf(c), online: this.players.has(c.id), created: +new Date(c.created), seen: +new Date(c.seen), muted: c.muted_until && new Date(c.muted_until) > new Date() ? +new Date(c.muted_until) : 0, banned: c.banned_until && new Date(c.banned_until) > new Date() ? { until: +new Date(c.banned_until), why: c.ban_reason } : null, history: h.map((x) => ({ ...x, at: +new Date(x.at) })) }); }
      this.send(p, { t: 'found', list: found });
    },
    async modAct(p, m) { staff(p); need(Object.hasOwn(POWERS, m.what), 'No such tool'); const c = await targetOf(this, p, m.id); const note = await POWERS[m.what].call(this, p, c, m); if (m.what !== 'goto') await log(this, p, c.id, m.what, note); this.toast(p, 'Done', 'good'); },
    async cityRules(p, m) {
      staff(p, 'admin'); const rules = (Array.isArray(m.rules) ? m.rules : []).map((r) => line(r, 200)).filter(Boolean).slice(0, 20), list = (Array.isArray(m.words) ? m.words : []).map((w) => line(w, 30).toLowerCase()).filter((w) => w.length > 1).slice(0, 500); need(rules.length, 'Write at least one rule'); need(whole(m.minAge, 13, 21), 'The lowest age can be 13 to 21');
      await this.setConf('rules', rules); await this.setConf('words', [...new Set(list)]); await this.setConf('minAge', m.minAge); await log(this, p, null, 'changed the city rules'); this.all({ t: 'rules', rules }); this.toast(p, 'The rules are saved', 'good');
    },
    async announce(p, m) { staff(p, 'admin'); const text = line(m.text, 240); need(text.length > 2, 'Write the announcement'); this.all({ t: 'announce', text, from: p.name }); await log(this, p, null, 'announced', text); },
  },
};
export { DEFAULTS };
