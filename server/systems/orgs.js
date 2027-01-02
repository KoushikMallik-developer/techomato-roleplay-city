// Organisations: who belongs to which, who leads it, the ranks its head makes, what each rank may do, hiring face to face, and the salary for time on duty.
// Every change to one organisation waits for the one before it: the row of the organisation is locked, and the rights are read again behind that lock.
import { DEPTS, rankOf } from '../../shared/jobs.js';
import { BOSS, GANG_COLORS, HIRE, LADDER, LOG_DAYS, ORGS, RIGHTS, SHIFT, STARTER, YARDS, isGang, isOrg, jobRank, rightsOf, salaryOf } from '../../shared/orgs.js';
import { COURSE_PASS, RANGE } from '../../shared/army.js';
import * as bank from '../bank.js';
import { need, dist, level, line, whole } from './util.js';

const known = (g, d) => typeof d === 'string' && Object.hasOwn(g.orgs, d);
const methods = {
  orgLog(org, id, body, kind = 'team') { return this.db.q('INSERT INTO orglog (org, citizen_id, body, kind) VALUES ($1, $2, $3, $4)', [org, id, String(body).slice(0, 300), kind]); },
  // one statement, so ranks and people belong to the same moment, and one look after the other, so an older one never comes last
  loadOrgs() {
    const now = (this.orgLoad || Promise.resolve()).catch(() => {}).then(async () => {
      const [q] = await this.db.q(`SELECT (SELECT json_agg(x) FROM (SELECT o.org, o.lead, o.notice, o.name AS own, o.color, o.base, c.name FROM orgs o LEFT JOIN citizens c ON c.id = o.lead WHERE o.gone IS NULL ORDER BY o.made_at, o.org) x) AS rows,
        (SELECT json_agg(x) FROM (SELECT org, n, name, rights FROM orgranks ORDER BY org, n) x) AS ranks, (SELECT json_agg(x) FROM (SELECT org, rank, count(*)::int AS n FROM members GROUP BY org, rank) x) AS count, (SELECT json_agg(x) FROM (SELECT citizen_id AS id, org, rank FROM members WHERE citizen_id = ANY($1::int[])) x) AS here`, [[...this.players.keys()]]), o = {};
      for (const r of q.rows || []) if (isOrg(r.org) || isGang(r.org)) {
        const gang = isGang(r.org), D = DEPTS[r.org]; o[r.org] = { id: r.org, gang, name: gang ? r.own : D.name, full: gang ? r.own : D.full, color: gang ? r.color : D.color, head: gang ? BOSS : ORGS[r.org].head, base: r.base, lead: r.lead ? { id: r.lead, name: r.name } : null, notice: r.notice || '', n: 0, ranks: (q.ranks || []).filter((x) => x.org === r.org).map((x) => ({ n: x.n, name: x.name, rights: x.rights.filter((k) => Object.hasOwn(RIGHTS, k)), count: 0 })) };
      }
      for (const x of q.count || []) if (o[x.org]) { o[x.org].n += x.n; const k = o[x.org].ranks[x.rank]; if (k) k.count = x.n; } this.orgs = o; for (const x of q.here || []) { const p = this.players.get(x.id); if (p?.org?.id === x.org) p.org.rank = x.rank; }
    }); this.orgLoad = now; return now;
  },
  async orgsChanged(d = null) { await this.loadOrgs(); this.dutyChanged(); if (d) await this.orgNews(d); },
  // what everybody may know. Gangs are nobody's business
  orgList() { return Object.fromEntries(Object.entries(this.orgs || {}).filter(([, o]) => !o.gang).map(([d, o]) => [d, { n: o.n, lead: o.lead && { id: o.lead.id, name: o.lead.name } }])); },
  // the colour a yard is painted in, for everybody to see. Whose it is, is not said
  yardColors() { return Object.fromEntries(Object.values(this.orgs || {}).filter((o) => o.gang && o.base).map((o) => [o.base, o.color])); },
  isLead(p, d = p.org?.id) { return !!d && this.orgs[d]?.lead?.id === p.id; },
  // may this person do that in their organisation? The head may do everything
  may(p, right, d = p.org?.id) { if (!d || p.org?.id !== d || !Object.hasOwn(RIGHTS, right)) return false; return this.isLead(p, d) || !!this.orgs[d]?.ranks[p.org.rank]?.rights.includes(right); },
  // the step on the ladder in an organisation, or on a plain job the one that finished jobs have earned
  rankIn(p, d) { return isOrg(d) || isGang(d) ? (p.org?.id !== d ? 0 : this.isLead(p, d) ? this.orgs[d].ranks.length : p.org.rank) : rankOf(p.done[d] || 0); },
  titleIn(p, d) { const o = this.orgs[d]; return !o ? jobRank(d, p.done[d]) : p.org?.id !== d ? '' : this.isLead(p, d) ? o.head : o.ranks[p.org.rank]?.name || o.ranks[0]?.name || ''; },
  // two people can decide about the same member in the same moment, or the member comes back just then. What the records say in the end is what counts, one look after the other
  inStep(id) {
    const now = (this.steps.get(id) || Promise.resolve()).catch(() => {}).then(async () => {
      await this.joining.get(id)?.catch(() => {}); const p = this.players.get(id); if (!p) return; const was = p.org?.id; await ownPlace(this, p);
      if (isOrg(p.dept) && p.dept !== p.org?.id) this.goOff(p); if (was !== p.org?.id) p.shift = 0; this.me(p); this.all({ t: 'who', who: this.card(p) });
    }); this.steps.set(id, now); return now.finally(() => { if (this.steps.get(id) === now) this.steps.delete(id); });
  },
  // changes something in the organisation of p, one change after the other. fn(t, me) gets the step of p on the ladder as it is behind the lock; the head stands above all of it
  async order(p, right, fn) {
    const d = p.org?.id; need(d && known(this, d), 'You belong to no organisation'); const back = await this.db.tx(async (t) => {
      const [o] = await t.q('SELECT lead FROM orgs WHERE org = $1 AND gone IS NULL FOR UPDATE', [d]), [m] = await t.q('SELECT rank FROM members WHERE citizen_id = $1 AND org = $2', [p.id, d]); need(o && m, 'You belong to no organisation'); const head = o.lead === p.id, ranks = await t.q('SELECT n, name, rights FROM orgranks WHERE org = $1 ORDER BY n', [d]);
      need(head || (right && ranks[m.rank]?.rights.includes(right)), right ? 'Your rank may not do that' : 'Only the head can do that'); return fn(t, { d, head, step: head ? Infinity : m.rank, ranks, lead: o.lead });
    }); await this.loadOrgs(); return { d, back };
  },
  /* ---------- people ---------- */
  // straight into the team, by order of the city staff
  async welcome(id, d, by, rank = 0) {
    const p = this.players.get(id), was = await this.db.tx(async (t) => {
      const [o] = await t.q('SELECT 1 AS y FROM orgs WHERE org = $1 AND gone IS NULL FOR UPDATE', [d]); need(o, 'No such organisation'); const [l] = await t.q('SELECT org FROM orgs WHERE lead = $1 AND org <> $2', [id, d]); need(!l, 'They lead another organisation. End that first.'); const [h] = await t.q('SELECT org FROM members WHERE citizen_id = $1 FOR UPDATE', [id]);
      const [n] = await t.q('SELECT count(*)::int AS n FROM orgranks WHERE org = $1', [d]); need(rank < n.n, 'No such rank'); await t.q('INSERT INTO members (citizen_id, org, rank) VALUES ($1, $2, $3) ON CONFLICT (citizen_id) DO UPDATE SET org = $2, rank = $3, at = now()', [id, d, rank]); return h?.org;
    }); if (p && isOrg(p.dept) && p.dept !== d) this.goOff(p); await this.inStep(id); const [c] = await this.db.q('SELECT name FROM citizens WHERE id = $1', [id]), o = this.orgs[d], r = o.ranks[rank].name;
    if (was && was !== d) await this.orgLog(was, id, `${c.name} left the team`); await this.orgLog(d, by?.id ?? null, was === d ? `${c.name} is now ${r}, set by the city staff` : `${c.name} joined as ${r}, brought in by the city staff`); await this.orgsChanged(d); if (was && was !== d) await this.orgNews(was); return r;
  },
  async dismiss(id, d, body, by = null) {
    await this.db.tx(async (t) => { await t.q('SELECT 1 AS y FROM orgs WHERE org = $1 FOR UPDATE', [d]); await t.q('UPDATE orgs SET lead = NULL WHERE org = $1 AND lead = $2', [d, id]); await t.q('DELETE FROM members WHERE citizen_id = $1 AND org = $2', [id, d]); });
    await this.inStep(id); await this.orgLog(d, by, body); await this.orgsChanged(d);
  },
  // the city staff names the head. Whoever led before stays in the team, at the top of the ladder
  async appoint(id, d, by) {
    need(known(this, d), 'No such organisation'); const [c] = await this.db.q('SELECT name FROM citizens WHERE id = $1 AND NOT closed', [id]); need(c, 'There is no citizen with that number'); need(this.orgs[d].lead?.id !== id, 'They lead it already'); const o = this.orgs[d]; let was = null;
    const h = await this.db.tx(async (t) => { const [w] = await t.q('SELECT lead FROM orgs WHERE org = $1 AND gone IS NULL FOR UPDATE', [d]), [r] = await t.q('SELECT count(*)::int AS n FROM orgranks WHERE org = $1', [d]), top = r.n - 1; /* as they are behind the lock: the ladder may just have changed */ need(w, 'No such organisation'); need(w.lead !== id, 'They lead it already'); was = w.lead; const [l] = await t.q('SELECT org FROM orgs WHERE lead = $1', [id]); need(!l, `${c.name} leads another organisation. End that first.`); const [m] = await t.q('SELECT org FROM members WHERE citizen_id = $1', [id]); await t.q('INSERT INTO members (citizen_id, org, rank) VALUES ($1, $2, $3) ON CONFLICT (citizen_id) DO UPDATE SET org = $2, rank = $3, at = now()', [id, d, top]); if (was) await t.q('UPDATE members SET rank = $3 WHERE citizen_id = $1 AND org = $2', [was, d, top]); await t.q('UPDATE orgs SET lead = $2, lead_at = now() WHERE org = $1', [d, id]); return m?.org; });
    await this.loadOrgs(); await this.inStep(id); if (was) await this.inStep(was); if (h && h !== d) await this.orgLog(h, id, `${c.name} left the team`); await this.orgLog(d, by.id, `${c.name} was named ${o.head.toLowerCase()} by the city staff`); await this.orgsChanged(d);
    await this.tell(id, `You lead ${o.full}`, `${by.name} from the city staff named you ${o.head.toLowerCase()}. You make the ranks, say what each one may do, and hire people. ${o.gang ? 'Your gang is in the menu.' : 'Everything is on the tablet, and in the menu under Organisation.'}`); if (was) await this.tell(was, `You no longer lead ${o.full}`, `${c.name} leads it now. You stay in the team.`); return c.name;
  },
  // without its head an organisation has nobody: the whole team is let go, and a gang can be closed for good
  async dissolve(d, by, close = false) {
    need(known(this, d), 'No such organisation'); const o = this.orgs[d], ids = await this.db.tx(async (t) => { await t.q('SELECT 1 AS y FROM orgs WHERE org = $1 FOR UPDATE', [d]); const l = await t.q('DELETE FROM members WHERE org = $1 RETURNING citizen_id AS id', [d]); await t.q("UPDATE orgs SET lead = NULL, notice = '', base = CASE WHEN $2 THEN NULL ELSE base END, gone = CASE WHEN $2 THEN now() ELSE NULL END WHERE org = $1", [d, close]); return l.map((x) => x.id); });
    await this.orgLog(d, by.id, `${close ? 'Closed' : 'The whole team was let go'} by the city staff`); await this.orgsChanged(); for (const id of ids) { await this.inStep(id); await this.tell(id, close ? `${o.name} is no more` : `${o.full} let everybody go`, `The city staff ${close ? 'closed it' : 'ended the lead, and with it the whole team'}. You are free to join another organisation.`); } for (const q of this.players.values()) if (q.orgOpen === d) { q.orgOpen = null; this.send(q, { t: 'org', id: d, gone: true }); } return ids.length;
  },
  async gangName(name, but = '') { const n = line(name, LADDER.name); need(n.length > 2, 'A name has at least three letters'); need(this.mask(n) === n, 'Choose another name'); const [h] = await this.db.q('SELECT 1 AS y FROM orgs WHERE gone IS NULL AND org <> $2 AND lower(name) = lower($1)', [n, but]); need(!h && !Object.values(this.orgs).some((o) => o.id !== but && [o.name, o.full].some((x) => x.toLowerCase() === n.toLowerCase())), 'That name is taken'); return n; },
  async gangBase(base, but = '') { if (!base) return null; need(typeof base === 'string' && Object.hasOwn(YARDS, base), 'No such yard'); const o = Object.values(this.orgs).find((x) => x.base === base && x.id !== but); need(!o, `${o?.name} has that yard`); return base; },
  async foundGang(p, m) {
    const name = await this.gangName(m.name), base = await this.gangBase(m.base); need(GANG_COLORS.includes(m.color), 'Choose a colour'); const d = await this.db.tx(async (t) => { const [n] = await t.q("SELECT nextval('gangs')::int AS n"), k = `gang${n.n}`; await t.q('INSERT INTO orgs (org, name, color, base, made_by) VALUES ($1, $2, $3, $4, $5)', [k, name, m.color, base, p.id]); for (const [i, [r, rights]] of STARTER.entries()) await t.q('INSERT INTO orgranks (org, n, name, rights) VALUES ($1, $2, $3, $4)', [k, i, r, rights.filter((x) => rightsOf(k).includes(x))]); return k; });
    await this.orgLog(d, p.id, 'Founded by the city staff'); await this.orgsChanged(); return d;
  },
  async gangSet(d, m) { need(isGang(d) && known(this, d), 'No such gang'); const o = this.orgs[d], name = m.name === undefined ? o.name : await this.gangName(m.name, d), base = m.base === undefined ? o.base : await this.gangBase(m.base, d), color = m.color === undefined ? o.color : m.color; need(GANG_COLORS.includes(color), 'Choose a colour'); await this.db.q('UPDATE orgs SET name = $2, color = $3, base = $4 WHERE org = $1 AND gone IS NULL', [d, name, color, base]); await this.orgsChanged(d); for (const q of this.players.values()) if (q.org?.id === d) this.me(q); return name; },
  /* ---------- the window ---------- */
  async showOrg(p, d) {
    const o = this.orgs[d], mine = p.org?.id === d; need(o, 'No such organisation'); need(!o.gang || mine, 'No such organisation'); p.orgOpen = d;
    if (!mine) { this.send(p, { t: 'org', id: d, mine: false, name: o.name, full: o.full, color: o.color, head: o.head, lead: o.lead && { ...o.lead, here: this.players.has(o.lead.id) }, n: o.n, duty: this.inSight(d).map((q) => ({ id: q.id, name: q.name, title: this.titleIn(q, d) })).slice(0, 12) }); return; }
    const list = await this.db.q('SELECT m.citizen_id AS id, m.rank, m.at, c.name, c.look, c.seen, coalesce(s.done, 0)::int AS done FROM members m JOIN citizens c ON c.id = m.citizen_id LEFT JOIN service s ON s.citizen_id = m.citizen_id AND s.dept = m.org WHERE m.org = $1 ORDER BY (m.citizen_id = $2) DESC, m.rank DESC, c.name LIMIT 200', [d, o.lead?.id ?? 0]), log = this.may(p, 'log', d) ? (await this.db.q('SELECT l.body, l.at, l.kind, c.name AS by FROM orglog l LEFT JOIN citizens c ON c.id = l.citizen_id WHERE l.org = $1 ORDER BY l.id DESC LIMIT 80', [d])).map((l) => ({ ...l, at: +new Date(l.at) })) : null;
    const fit = d === 'army' ? new Set((await this.db.q("SELECT citizen_id AS id FROM records WHERE (kind = 'army_course' AND best <= $1) OR (kind = 'army_range' AND best >= $2) GROUP BY citizen_id HAVING count(*) = 2", [COURSE_PASS * 1000, RANGE.pass])).map((r) => r.id)) : null; if (p.org?.id !== d) return;
    this.send(p, { t: 'org', id: d, mine: true, gang: o.gang, name: o.name, full: o.full, color: o.color, head: o.head, base: o.base && YARDS[o.base], lead: o.lead && { ...o.lead, here: this.players.has(o.lead.id) }, notice: o.notice, ranks: o.ranks, can: rightsOf(d), log, members: list.map((m) => { const q = this.players.get(m.id); return { id: m.id, name: m.name, look: m.look, rank: m.rank, done: m.done, at: +new Date(m.at), here: !!q, duty: q?.dept === d, seen: +new Date(m.seen), ...(fit && { fit: fit.has(m.id) }) }; }) });
  },
  // everybody who has the window open sees the change
  async orgNews(d) { for (const q of [...this.players.values()]) if (q.orgOpen === d) { if (this.orgs[d]?.gang && q.org?.id !== d) { q.orgOpen = null; this.send(q, { t: 'org', id: d, gone: true }); } else await this.showOrg(q, d).catch((e) => this.log('window of an organisation', e.message)); } },
  // paid for time on duty, so an evening without calls is still worth it
  async salary(p) { const d = p.dept; if (!d) return; const base = isOrg(d) ? salaryOf(p.org?.id === d ? p.org.rank : 0, this.isLead(p, d)) : salaryOf(rankOf(p.done[d] || 0)); const w = await bank.salary(this.db, p.id, Math.round((base * (this.policy[`pay_${d}`] ?? 100)) / 100), `Salary, ${DEPTS[d].name}`, this.policy); p.money = w.money; this.treasury = w.treasury; this.me(p); this.send(p, { t: 'paid', net: w.net, tax: w.tax, title: 'Salary', cut: w.cut < 1 ? w.cut : undefined }); if (p.loan > 0) await this.payBack(p, w.net); },
  // on duty at an organisation: only for its members. Plain jobs are open to everybody
  mayWork(p, d) { if (!isOrg(d) || p.org?.id === d) return; need(!(p.jail > 0) && !(p.labour > 0), 'Not while you are in custody'); need(false, `Only the team works here. ${this.orgs[d].lead ? 'Ask somebody from the team to hire you.' : 'It has no head yet. The city staff names one.'}`); },
  // after a job: more experience, more pay
  rise(p, d, before) { const now = rankOf(p.done[d] || 0); if (now <= before) return; this.toast(p, isOrg(d) ? `${p.done[d]} jobs done for ${DEPTS[d].name}. You now earn ${now * 10}% more.` : `You work as ${jobRank(d, p.done[d]).toLowerCase()} now and earn ${now * 10}% more.`, 'good'); this.all({ t: 'who', who: this.card(p) }); },
};
const ownPlace = async (g, p) => { const [m] = await g.db.q('SELECT org, rank, at FROM members WHERE citizen_id = $1', [p.id]); p.org = m && (isOrg(m.org) || isGang(m.org)) ? { id: m.org, rank: m.rank, at: +new Date(m.at) } : null; };
const who = async (t, d, id) => { need(whole(id, 1, 2147483647), 'Choose a member'); const [m] = await t.q('SELECT m.rank, c.name FROM members m JOIN citizens c ON c.id = m.citizen_id WHERE m.citizen_id = $1 AND m.org = $2 FOR UPDATE OF m', [id, d]); need(m, 'They do not belong to the team any more'); return m; };
const below = (me, n) => need(n < me.step, 'That is not below your own rank');
const rank = (me, n) => { need(whole(n, 0, me.ranks.length - 1), 'No such rank'); below(me, n); return me.ranks[n]; };
const free = (q) => !(q.jail > 0) && !(q.labour > 0) && !q.cuffed && !q.escort && !q.downed;
export default {
  methods,
  async start(g) { g.steps = new Map(); await g.loadOrgs(); },
  async join(g, p) { await ownPlace(g, p); p.shift = 0; p.orgOpen = null; },
  again: (g, p) => ownPlace(g, p),
  me(g, p, m) {
    const d = p.org?.id, o = d && g.orgs[d]; m.org = o ? { id: d, name: o.name, full: o.full, color: o.color, gang: o.gang, base: o.base, rank: p.org.rank, title: g.titleIn(p, d), lead: g.isLead(p, d), rights: g.isLead(p, d) ? rightsOf(d) : o.ranks[p.org.rank]?.rights || [], notice: o.notice } : null;
    m.rank = p.dept ? g.rankIn(p, p.dept) : 0; m.title = p.dept ? g.titleIn(p, p.dept) : ''; m.shift = p.dept ? p.shift || 0 : null;
  },
  card(g, p, c) { const secret = p.dept && !c.dept; if (c.dept) { c.rank = g.rankIn(p, p.dept); c.title = g.titleIn(p, p.dept); } const d = p.org?.id; if (isOrg(d) && !secret) { c.org = d; if (g.isLead(p, d)) c.lead = 1; } }, // that somebody is in a gang is never sent to others
  offDuty(g, p) { p.shift = p.shift || 0; },
  tick(g, now) {
    if (g.tick % 600 === 300) for (const p of g.players.values()) { // once a minute
      if (!p.dept || now - p.seen > 60000 || p.downed) continue; p.shift = (p.shift || 0) + 1; if (p.shift >= SHIFT) { p.shift = 0; g.later(p, () => g.salary(p), 'salary'); } else g.me(p);
    }
  },
  async newDay(g) { await g.db.q("DELETE FROM orglog WHERE at < now() - $1 * interval '1 day'", [LOG_DAYS]); },
  actions: {
    async org(p, m) { need(known(this, m.id), 'No such organisation'); await this.showOrg(p, m.id); },
    orgShut(p) { p.orgOpen = null; },
    // face to face: the other person gets a question, and nothing happens without their yes
    orgHire(p, m) {
      const d = p.org?.id, o = this.orgs[d], q = whole(m.id, 1, 2147483647) && this.players.get(m.id); need(o, 'You belong to no organisation'); need(this.may(p, 'hire'), 'Your rank may not hire'); const near = (a) => a && a !== p && dist(p, a) < HIRE.r && level(p, a); need(near(q), 'Stand next to them'); need(!q.org, q.org?.id === d ? `${q.name} is in your team already` : `${q.name} belongs to an organisation`); need(free(q), 'Not right now'); need(this.hears(q, p), 'They cannot hear you');
      this.ask(q, { from: p.id, about: 'hire', secs: HIRE.secs, title: o.full, text: `${p.name} asks you to join as ${o.ranks[0].name}.`, yes: 'Join', no: 'No, thank you', say: async (by) => {
        need(by.org?.id === d && dist(by, q) < HIRE.r * 2 && level(by, q), `Stand next to ${by.name}`); need(free(q), 'Not right now'); const { back } = await this.order(by, 'hire', async (t, me) => { const [n] = await t.q('SELECT count(*)::int AS n FROM members WHERE org = $1', [d]); need(n.n < LADDER.team, 'The team is full'); const [r] = await t.q('INSERT INTO members (citizen_id, org, rank) VALUES ($1, $2, 0) ON CONFLICT (citizen_id) DO NOTHING RETURNING rank', [q.id, d]); need(r, 'You belong to an organisation already'); return me.ranks[0].name; });
        await this.inStep(q.id); await this.orgLog(d, by.id, `Hired ${q.name} (#${q.id})`); await this.orgsChanged(d); this.toast(by, `${q.name} is in the team`, 'good'); this.toast(q, `Welcome to ${o.full}. You start as ${back}.${o.gang ? '' : ' Report at the desk to go on duty.'}`, 'good');
      } }); this.toast(p, `You asked ${q.name} to join`);
    },
    async orgLeave(p) { const d = p.org?.id, o = this.orgs[d]; need(o, 'You belong to no organisation'); need(!this.isLead(p), 'The head cannot leave. Ask the city staff to name somebody else.'); await this.dismiss(p.id, d, `${p.name} left the team`, p.id); this.toast(p, `You left ${o.name}`); await (o.gang ? null : this.showOrg(p, d)); },
    // one step up or down, always below one's own
    async orgStep(p, m) {
      const { d, back } = await this.order(p, 'members', async (t, me) => { const q = await who(t, me.d, m.id); need(m.id !== p.id && m.id !== me.lead, 'Not that one'); below(me, q.rank); const n = q.rank + (m.up === true ? 1 : -1); need(n >= 0 && n < me.ranks.length, m.up === true ? 'That is the highest rank below the head' : 'That is the lowest rank'); below(me, n); await t.q('UPDATE members SET rank = $3 WHERE citizen_id = $1 AND org = $2', [m.id, me.d, n]); return { name: q.name, r: me.ranks[n].name }; });
      await this.inStep(m.id); await this.orgLog(d, p.id, `${back.name} is now ${back.r}`); await this.orgsChanged(d); const w = this.players.get(m.id), o = this.orgs[d]; if (w) this.toast(w, `${o.name}: you are ${back.r} now`, m.up === true ? 'good' : 'info'); else await this.tell(m.id, `${o.full}: ${back.r}`, `${p.name} changed your rank.`);
    },
    async orgOut(p, m) { const { d, back } = await this.order(p, 'members', async (t, me) => { const q = await who(t, me.d, m.id); need(m.id !== p.id && m.id !== me.lead, 'Not that one'); below(me, q.rank); await t.q('DELETE FROM members WHERE citizen_id = $1 AND org = $2', [m.id, me.d]); return q.name; }); const o = this.orgs[d]; await this.inStep(m.id); await this.orgLog(d, p.id, `Let ${back} (#${m.id}) go`); await this.orgsChanged(d); await this.tell(m.id, `${o.full} let you go`, `${p.name} ended your place in the team.`); },
    async orgNotice(p, m) { this.speak(p); const text = this.mask(line(m.text, LADDER.notice)); const { d } = await this.order(p, 'notice', (t, me) => t.q('UPDATE orgs SET notice = $2 WHERE org = $1', [me.d, text])); await this.orgLog(d, p.id, text ? `New notice: ${text}` : 'Took the notice down'); await this.orgsChanged(d); for (const q of this.players.values()) if (q.org?.id === d) { this.me(q); if (text && q !== p) this.toast(q, `${this.orgs[d].name}: ${text}`, 'call'); } },
    /* the ladder */
    async rankNew(p, m) { const name = this.mask(line(m.name, LADDER.name)); need(name.length > 1, 'Give the rank a name'); const { d } = await this.order(p, 'ranks', async (t, me) => { need(me.ranks.length < LADDER.max, `An organisation has ${LADDER.max} ranks at most`); need(!me.ranks.some((r) => r.name.toLowerCase() === name.toLowerCase()), 'There is a rank with that name'); await moveUp(t, me.d, 0); await t.q('INSERT INTO orgranks (org, n, name) VALUES ($1, 0, $2)', [me.d, name]); }); await this.orgLog(d, p.id, `New rank: ${name}`); await ladderMoved(this, d); },
    async rankName(p, m) { const name = this.mask(line(m.name, LADDER.name)); need(name.length > 1, 'Give the rank a name'); const { d, back } = await this.order(p, 'ranks', async (t, me) => { const r = rank(me, m.n); need(!me.ranks.some((x) => x.n !== m.n && x.name.toLowerCase() === name.toLowerCase()), 'There is a rank with that name'); await t.q('UPDATE orgranks SET name = $3 WHERE org = $1 AND n = $2', [me.d, m.n, name]); return r.name; }); await this.orgLog(d, p.id, `${back} is called ${name} now`); await ladderMoved(this, d); },
    // only rights one has oneself
    async rankRight(p, m) { need(typeof m.right === 'string' && Object.hasOwn(RIGHTS, m.right) && typeof m.on === 'boolean', 'No such right'); const { d, back } = await this.order(p, 'ranks', async (t, me) => { const r = rank(me, m.n); need(rightsOf(me.d).includes(m.right), 'Your organisation does not have that'); need(me.head || me.ranks[me.step].rights.includes(m.right), 'You cannot give what you do not have'); const l = r.rights.filter((x) => x !== m.right); if (m.on) l.push(m.right); await t.q('UPDATE orgranks SET rights = $3 WHERE org = $1 AND n = $2', [me.d, m.n, l]); return r.name; }); await this.orgLog(d, p.id, `${back}: ${RIGHTS[m.right].name.toLowerCase()} ${m.on ? 'allowed' : 'not allowed any more'}`); await ladderMoved(this, d); },
    // two ranks change places, and the people on them go along
    async rankMove(p, m) { const { d, back } = await this.order(p, 'ranks', async (t, me) => { const r = rank(me, m.n), k = m.n + (m.up === true ? 1 : -1); need(k >= 0 && k < me.ranks.length, 'It is at the end already'); below(me, k); await t.q('UPDATE orgranks SET n = -1 WHERE org = $1 AND n = $2', [me.d, m.n]); await t.q('UPDATE orgranks SET n = $3 WHERE org = $1 AND n = $2', [me.d, k, m.n]); await t.q('UPDATE orgranks SET n = $2 WHERE org = $1 AND n = -1', [me.d, k]); await t.q('UPDATE members SET rank = CASE rank WHEN $2 THEN $3::int ELSE $2 END WHERE org = $1 AND rank IN ($2, $3)', [me.d, m.n, k]); return r.name; }); await this.orgLog(d, p.id, `Moved ${back} ${m.up === true ? 'up' : 'down'}`); await ladderMoved(this, d); },
    async rankGone(p, m) { const { d, back } = await this.order(p, 'ranks', async (t, me) => { const r = rank(me, m.n); need(me.ranks.length > 1, 'One rank has to stay'); const [n] = await t.q('SELECT count(*)::int AS n FROM members WHERE org = $1 AND rank = $2 AND citizen_id <> $3', [me.d, m.n, me.lead ?? 0]); need(!n.n, `${n.n} ${n.n === 1 ? 'person has' : 'people have'} that rank. Move them first.`); await t.q('DELETE FROM orgranks WHERE org = $1 AND n = $2', [me.d, m.n]); for (let k = m.n + 1; k < me.ranks.length; k++) await t.q('UPDATE orgranks SET n = n - 1 WHERE org = $1 AND n = $2', [me.d, k]); await t.q('UPDATE members SET rank = greatest(0, rank - 1) WHERE org = $1 AND (rank > $2 OR rank = $3)', [me.d, m.n, me.ranks.length - 1]); return r.name; }); await this.orgLog(d, p.id, `Took the rank ${back} away`); await ladderMoved(this, d); },
  },
};
// makes room at the bottom, from the top down, so that no two ranks ever have the same place
async function moveUp(t, d) { for (const r of await t.q('SELECT n FROM orgranks WHERE org = $1 ORDER BY n DESC', [d])) await t.q('UPDATE orgranks SET n = n + 1 WHERE org = $1 AND n = $2', [d, r.n]); await t.q('UPDATE members SET rank = rank + 1 WHERE org = $1', [d]); }
async function ladderMoved(g, d) { for (const q of [...g.players.values()]) if (q.org?.id === d) await g.inStep(q.id); await g.orgsChanged(d); }
