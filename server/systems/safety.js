// Safe to open: roles, muting and removing, blocking, reports with the lines the reporter really saw, and city settings.
import { REPORTS, DEFAULTS } from '../../shared/safety.js';
import { ROLES, ROLE_NAMES, ROLE_TEXT, above, can, level, mayGive } from '../../shared/ranks.js';
import { act, staff, log, lines, reason, targetOf, tellOwner, article, notAbove } from './staff.js';
import { citizenName, linkFor, ownerKey, roleOf } from '../auth.js';
import { need, line, para, whole, Refused } from './util.js';

const words = (g) => (Array.isArray(g.conf.words) ? g.conf.words : []).filter((w) => w.length > 1);
const mins = (m) => (m < 60 ? `${m} minutes` : m < 1440 ? `${Math.round(m / 60)} hours` : `${Math.round(m / 1440)} days`);
const reportRow = (r) => ({ id: r.id, by: r.by_id, byName: r.by_name, about: r.about, aboutName: r.about_name, kind: r.kind, body: r.body, evidence: r.evidence, at: +new Date(r.at) });
// a report about someone on the staff is seen only by those above them. The owner sees all.
const mayRead = (p, role) => p.role === 'owner' || above(p.role, role);
async function openReports(g) { g.openAbout = (await g.db.q("SELECT c.id, c.username_key, c.role FROM reports r JOIN citizens c ON c.id = r.about WHERE r.status = 'open'")).map(roleOf); }
const waiting = (g, p) => g.openAbout.filter((r) => mayRead(p, r)).length;
export async function tellStaff(g) { await openReports(g); for (const q of g.players.values()) if (level(q.role)) g.me(q); }

const POWERS = {
  async warn(p, c, m) { const why = line(m.note, 300); need(why.length > 2, 'Say what the warning is about'); await this.tell(c.id, 'A warning from a moderator', why); return why; },
  async mute(p, c, m) {
    need(whole(m.mins, 1, 43200), 'Choose for how long'); if (c.muted) await notAbove(this, p, c.id, 'mute'); const until = Date.now() + m.mins * 60000; await this.db.q('UPDATE citizens SET muted_until = $2 WHERE id = $1', [c.id, new Date(until)]);
    const q = await this.nowHere(c.id); if (q) q.mutedUntil = until; await this.tell(c.id, `You are muted for ${mins(m.mins)}`, line(m.note, 300) || 'You can still play, but nobody hears you until then.'); return `${mins(m.mins)}. ${line(m.note, 300)}`;
  },
  async unmute(p, c) { if (c.muted) await notAbove(this, p, c.id, 'mute'); await this.db.q('UPDATE citizens SET muted_until = NULL WHERE id = $1', [c.id]); const q = await this.nowHere(c.id); if (q) { q.mutedUntil = 0; this.toast(q, 'You can speak again', 'good'); } return ''; },
  async ban(p, c, m) {
    need(whole(m.mins, 0, 525600), 'Choose for how long'); if (!m.mins) await staff(this, p, 'banForever'); if (c.banned) await notAbove(this, p, c.id, 'ban'); const why = line(m.note, 300); need(why.length > 2, 'Say why. They will see it.');
    await this.db.tx(async (t) => { await t.q('UPDATE citizens SET banned_until = $2, ban_reason = $3 WHERE id = $1', [c.id, m.mins ? new Date(Date.now() + m.mins * 60000) : new Date('9999-01-01'), why]); await t.q('DELETE FROM sessions WHERE citizen_id = $1', [c.id]); await t.q('DELETE FROM tokens WHERE citizen_id = $1', [c.id]); });
    const q = await this.nowHere(c.id); if (q) await this.remove(q, `You were removed from the city${m.mins ? ` for ${mins(m.mins)}` : ''}: ${why}`); if (!m.mins) await tellOwner(this, p, 'Someone was removed for good', `${ROLE_NAMES[p.role]} ${p.name} (#${p.id}) removed ${c.name} (#${c.id}) for good: ${why}`); return `${m.mins ? mins(m.mins) : 'for good'}. ${why}`;
  },
  async unban(p, c) { if (c.banned) await notAbove(this, p, c.id, 'ban'); await this.db.q('UPDATE citizens SET banned_until = NULL, ban_reason = NULL WHERE id = $1', [c.id]); return ''; },
  async rename(p, c, m) {
    const name = citizenName(line(m.name, 24)); await this.db.q('UPDATE citizens SET name = $2 WHERE id = $1', [c.id, name]);
    const q = await this.nowHere(c.id); if (q) { q.name = name; this.all({ t: 'who', who: this.card(q) }); this.send(q, { t: 'renamed', name }); } for (const d of this.plots.values()) if (d.owner === c.id) d.ownerName = name; await this.tell(c.id, 'Your name was changed', `A moderator changed your name in the city to ${name}.`); return `${c.name} is now ${name}`;
  },
  async renameHome(p, c) { for (const pl of await this.db.q('UPDATE plots SET name = NULL WHERE citizen_id = $1 RETURNING idx', [c.id])) { const d = await this.plotData(pl.idx); d.name = null; this.tellPlot(d); } await this.tell(c.id, 'Your home name was removed', 'A moderator took the name off your sign. You can ask City Hall for another one.'); return ''; },
  async link(p, c, m) { const why = reason('link', m.note); this.send(p, { t: 'link', name: c.name, path: await linkFor(this.db, c.id, 'reset', 24) }); if (level(c.role)) await tellOwner(this, p, 'A password link for the staff', `${ROLE_NAMES[p.role]} ${p.name} (#${p.id}) made a password link for ${c.name} (#${c.id}), ${article(c.role)}: ${why}`); return why; },
  // the gate has already made sure that the person is below you. The new rank has to be below you as well, so only the owner makes a chief admin.
  async role(p, c, m) {
    need(typeof m.role === 'string' && Object.hasOwn(ROLES, m.role) && m.role !== 'owner', 'Choose a rank'); need(mayGive(p.role).includes(m.role), m.role === 'chief' ? 'Only the city owner makes a chief admin' : 'You can only give ranks below your own'); need(m.role !== c.role, `${c.name} has that rank already`); const why = reason('role', m.note);
    // a password link that was made before is no way into the new rank
    await this.db.tx(async (t) => { await t.q('UPDATE citizens SET role = $2 WHERE id = $1', [c.id, m.role]); await t.q("DELETE FROM tokens WHERE citizen_id = $1 AND kind = 'reset'", [c.id]); });
    const q = await this.nowHere(c.id); if (q) { q.role = m.role; this.all({ t: 'who', who: this.card(q) }); this.me(q); } await tellStaff(this);
    await this.tell(c.id, m.role === 'citizen' ? 'You are no longer on the city staff' : `You are ${article(m.role)} now`, m.role === 'citizen' ? 'Thank you for your help.' : `Open Admin in the menu. ${ROLE_TEXT[m.role]} Everything you do there is written down.`);
    await tellOwner(this, p, 'A staff rank was changed', `${ROLE_NAMES[p.role]} ${p.name} (#${p.id}) made ${c.name} (#${c.id}) ${m.role === 'citizen' ? 'a citizen without a staff rank' : article(m.role)}, before that ${article(c.role)}: ${why}`); return `${ROLE_NAMES[c.role]} to ${ROLE_NAMES[m.role]}. ${why}`;
  },
};

const methods = {
  waitingFor(p) { return waiting(this, p); },
  hears(q, p) { return q === p || !(q.blocks.has(p.id) || p.blocks.has(q.id)); },
  speak(p) { if (p.mutedUntil > Date.now()) throw new Refused(`You are muted for another ${Math.ceil((p.mutedUntil - Date.now()) / 60000)} minutes`); },
  mask(text) { let s = text; for (const w of words(this)) s = s.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu'), (x) => '*'.repeat([...x].length)); return s; },
  async remove(q, text) { this.send(q, { t: 'bye', text }); await this.leave(q); q.ws?.close(4001, 'Removed'); },
};

export default {
  methods,
  async start(g) { await openReports(g); const o = ownerKey(); if (o && !(await g.db.q('SELECT 1 AS x FROM citizens WHERE username_key = $1', [o])).length && g.pop > 0) console.warn('  OWNER is a username that nobody has, so nobody runs the city. Sign up first, then set OWNER to that username.'); },
  async join(g, p, c) {
    if (c.banned_until && new Date(c.banned_until) > new Date()) throw new Refused('Removed from the city');
    Object.assign(p, { role: roleOf(c), mutedUntil: c.muted_until ? +new Date(c.muted_until) : 0, heard: [], blocks: new Set((await g.db.q('SELECT other FROM blocks WHERE citizen_id = $1', [p.id])).map((r) => r.other)), email: c.email, emailOk: c.email_ok });
  },
  async again(g, p) { const [c] = await g.db.q('SELECT id, username_key, name, look, role, muted_until FROM citizens WHERE id = $1', [p.id]); if (c) Object.assign(p, { name: c.name, look: c.look, role: roleOf(c), mutedUntil: c.muted_until ? +new Date(c.muted_until) : 0 }); },
  async entered(g, p) { for (const n of await g.db.q('DELETE FROM notices WHERE citizen_id = $1 RETURNING id, title, body', [p.id])) g.notice(p, n.title, n.body); },
  card(g, p, c) { if (p.role !== 'citizen') c.role = p.role; },
  me(g, p, m) { m.role = p.role; m.blocks = [...p.blocks]; m.muted = p.mutedUntil > Date.now() ? p.mutedUntil : 0; if (level(p.role)) m.reports = waiting(g, p); },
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
      const [c] = await this.db.q('SELECT id, name, username_key, role FROM citizens WHERE id = $1 AND NOT closed', [m.id]); need(c, 'There is no citizen with that number'); p.reported.push(now);
      const evidence = p.heard.filter((l) => (l.id === m.id || l.id === p.id) && now - l.at < 1800e3).slice(-30);
      await this.db.q('INSERT INTO reports (by_id, about, kind, body, evidence) VALUES ($1, $2, $3, $4, $5::jsonb)', [p.id, m.id, m.kind, body, JSON.stringify(evidence)]);
      this.toast(p, 'Thank you. A moderator will look at your report.', 'good'); await tellStaff(this); for (const q of this.players.values()) if (level(q.role) && mayRead(q, roleOf(c))) this.toast(q, `New report about ${c.name} (#${m.id})`, 'call');
    },
    async modOpen(p) {
      await staff(this, p, 'reports'); const see = lines(p, 1), list = (await this.db.q("SELECT r.*, a.name AS by_name, b.name AS about_name, b.role, b.username_key FROM reports r JOIN citizens a ON a.id = r.by_id JOIN citizens b ON b.id = r.about WHERE r.status = 'open' ORDER BY (r.kind = 'danger') DESC, r.id LIMIT 300")).filter((r) => mayRead(p, roleOf({ id: r.about, role: r.role, username_key: r.username_key }))).slice(0, 50);
      const acts = await this.db.q(`SELECT l.id, l.action, l.note, l.at, l.about, a.name AS by_name, b.name AS about_name FROM modlog l LEFT JOIN citizens a ON a.id = l.by_id LEFT JOIN citizens b ON b.id = l.about WHERE ${see.sql} ORDER BY l.id DESC LIMIT 40`, see.args);
      this.send(p, { t: 'mod', reports: list.map(reportRow), log: acts.map((a) => ({ ...a, at: +new Date(a.at) })), conf: can(p.role, 'cityRules') ? { minAge: this.conf.minAge, words: this.conf.words, rules: this.conf.rules } : null });
    },
    async modClose(p, m) {
      need(Number.isSafeInteger(m.id), 'Choose a report'); await act(this, p, 'reports', async () => {
        const answer = line(m.answer, 300), [o] = await this.db.q("SELECT c.id, c.role, c.username_key FROM reports r JOIN citizens c ON c.id = r.about WHERE r.id = $1 AND r.status = 'open'", [m.id]); need(o && (p.role === 'owner' || (o.id !== p.id && mayRead(p, roleOf(o)))), 'That report is closed, or not yours to look at');
        const [r] = await this.db.q("UPDATE reports SET status = 'closed', closed_by = $2, answer = $3, closed_at = now() WHERE id = $1 AND status = 'open' RETURNING by_id, about", [m.id, p.id, answer]); need(r, 'That report is closed');
        await log(this, p, r.about, 'closed a report', answer); await this.tell(r.by_id, 'Your report was looked at', answer || 'A moderator looked at your report and dealt with it. Thank you.'); await tellStaff(this);
      }); await this.act(p, { t: 'modOpen' });
    },
    async modFind(p, m) {
      await staff(this, p, 'see'); const see = lines(p, 2), s = line(m.q, 40), n = /^#?\d+$/.test(s) ? Number(s.replace('#', '')) : 0;
      const rows = await this.db.q("SELECT id, name, username, username_key, role, created, seen, muted_until, banned_until, ban_reason FROM citizens WHERE NOT closed AND (id = $1 OR ($2 <> '' AND name ILIKE '%' || $2 || '%')) ORDER BY id LIMIT 20", [n > 2e9 ? 0 : n, n ? '' : s.replace(/[\\%_]/g, '\\$&')]);
      const found = []; for (const c of rows) { const h = await this.db.q(`SELECT l.action, l.note, l.at FROM modlog l WHERE l.about = $1 AND ${see.sql} ORDER BY l.id DESC LIMIT 8`, [c.id, ...see.args]); found.push({ id: c.id, name: c.name, role: roleOf(c), online: this.players.has(c.id), created: +new Date(c.created), seen: +new Date(c.seen), muted: c.muted_until && new Date(c.muted_until) > new Date() ? +new Date(c.muted_until) : 0, banned: c.banned_until && new Date(c.banned_until) > new Date() ? { until: +new Date(c.banned_until), why: c.ban_reason } : null, history: h.map((x) => ({ ...x, at: +new Date(x.at) })) }); }
      this.send(p, { t: 'found', list: found });
    },
    async modAct(p, m) {
      need(typeof m.what === 'string' && Object.hasOwn(POWERS, m.what), 'No such tool'); await act(this, p, m.what, async () => { const c = await targetOf(this, p, m.id), note = await POWERS[m.what].call(this, p, c, m); await log(this, p, c.id, m.what, note); });
      this.toast(p, 'Done', 'good'); if (m.see === 'one') await this.act(p, { t: 'admSee', id: m.id }); else if (m.see === 'staff') await this.act(p, { t: 'admStaff' });
    },
    async cityRules(p, m) {
      await act(this, p, 'cityRules', async () => {
        const rules = (Array.isArray(m.rules) ? m.rules : []).map((r) => line(r, 200)).filter(Boolean).slice(0, 20), list = (Array.isArray(m.words) ? m.words : []).map((w) => line(w, 30).toLowerCase()).filter((w) => w.length > 1).slice(0, 500); need(rules.length, 'Write at least one rule'); need(whole(m.minAge, 13, 21), 'The lowest age can be 13 to 21');
        await this.setConf('rules', rules); await this.setConf('words', [...new Set(list)]); await this.setConf('minAge', m.minAge); await log(this, p, null, 'changed the city rules', `${rules.length} rules, ${list.length} words, lowest age ${m.minAge}`); this.all({ t: 'rules', rules });
      }); this.toast(p, 'The rules are saved', 'good');
    },
    async announce(p, m) { const text = line(m.text, 240); need(text.length > 2, 'Write the announcement'); await act(this, p, 'announce', async () => { this.all({ t: 'announce', text, from: p.name }); await log(this, p, null, 'announced', text); }); },
  },
};
export { DEFAULTS, POWERS };
