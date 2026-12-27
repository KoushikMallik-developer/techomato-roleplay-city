// Organisations: who belongs to which service, who leads it, how new people come in, how ranks rise, and the salary for time on duty.
import { DEPTS, RANKS, rankOf } from '../../shared/jobs.js';
import { ORGS, isOrg, openWork, TOP, AUTO, SENIOR, LEAD_RANK, SHIFT, salaryOf, OPEN_SALARY, AWAY, GONE, ANSWER, BAR, PITCH, NOTICE, TEAM_MAX, MODES } from '../../shared/orgs.js';
import * as bank from '../bank.js';
import { need, line, whole } from './util.js';
import { act, log, targetOf } from './staff.js';

const DAY = 86400e3, HOUR = 3600e3;
const names = (d) => DEPTS[d].name;
const methods = {
  orgLog(org, id, body) { return this.db.q('INSERT INTO orglog (org, citizen_id, body) VALUES ($1, $2, $3)', [org, id, body]); },
  async loadOrgs() {
    const rows = await this.db.q('SELECT o.org, o.lead, o.mode, o.notice, c.name, c.seen FROM orgs o LEFT JOIN citizens c ON c.id = o.lead'), count = await this.db.q('SELECT org, count(*)::int AS n FROM members GROUP BY org'), apps = await this.db.q('SELECT org, count(*)::int AS n FROM applications GROUP BY org');
    this.orgs = Object.fromEntries(Object.keys(ORGS).map((d) => { const r = rows.find((x) => x.org === d); return [d, { lead: r?.lead ? { id: r.lead, name: r.name, seen: +new Date(r.seen) } : null, mode: r?.mode || (openWork(d) ? 'open' : 'apply'), notice: r?.notice || '', n: count.find((x) => x.org === d)?.n || 0, apps: apps.find((x) => x.org === d)?.n || 0 }]; }));
  },
  async orgsChanged() { await this.loadOrgs(); this.dutyChanged(); },
  orgList() { return Object.fromEntries(Object.entries(this.orgs || {}).map(([d, o]) => [d, { n: o.n, mode: o.mode, lead: o.lead && { id: o.lead.id, name: o.lead.name } }])); },
  // a leader who comes to the city decides; one who has been away for a week does not hold everybody up
  leaderOf(d) { const l = this.orgs[d]?.lead; return l && (this.players.has(l.id) || Date.now() - l.seen < AWAY * DAY) ? l : null; },
  isLead(p, d = p.org?.id) { return !!d && this.orgs[d]?.lead?.id === p.id; },
  // the rank someone works with: the one in their organisation, or for open work the one their jobs earned
  rankIn(p, d) { return p.org?.id === d ? (this.isLead(p, d) ? TOP : p.org.rank) : isOrg(d) && !openWork(d) ? 0 : rankOf(p.done[d] || 0); },
  async addMember(t, id, d, rank) { await t.q('INSERT INTO members (citizen_id, org, rank) VALUES ($1, $2, $3) ON CONFLICT (citizen_id) DO UPDATE SET org = $2, rank = $3, at = now()', [id, d, rank]); await t.q('DELETE FROM applications WHERE citizen_id = $1', [id]); },
  // two people can decide about the same member in the same moment, or the member comes back just then. What the records say in the end is what counts, one look after the other
  inStep(id) {
    const now = (this.steps.get(id) || Promise.resolve()).catch(() => {}).then(async () => {
      await this.joining.get(id)?.catch(() => {}); const [m] = await this.db.q('SELECT org, rank, at FROM members WHERE citizen_id = $1', [id]), p = this.players.get(id); if (!p) return; const was = p.org; p.org = m && isOrg(m.org) ? { id: m.org, rank: m.rank, at: +new Date(m.at) } : null;
      if (p.dept && isOrg(p.dept) && !openWork(p.dept) && p.dept !== p.org?.id) this.goOff(p); if (was?.id !== p.org?.id) p.shift = 0; this.me(p); this.all({ t: 'who', who: this.card(p) });
    }); this.steps.set(id, now); return now.finally(() => { if (this.steps.get(id) === now) this.steps.delete(id); });
  },
  // comes in with the rank earned earlier. Works for people who are not in the city too
  async welcome(id, d, by = null) {
    const p = this.players.get(id), [s] = await this.db.q('SELECT done FROM service WHERE citizen_id = $1 AND dept = $2', [id, d]), rank = rankOf(s?.done || 0), was = p?.org?.id;
    if (p?.dept && p.dept !== d) this.goOff(p);
    await this.db.tx((t) => this.addMember(t, id, d, rank)); await this.inStep(id);
    const [c] = await this.db.q('SELECT name FROM citizens WHERE id = $1', [id]); await this.orgLog(d, id, `${c.name} joined as ${DEPTS[d].ranks[rank]}`); if (was && was !== d) await this.orgLog(was, id, `${c.name} left for ${names(d)}`); await this.orgsChanged();
    if (p && !by) this.toast(p, `Welcome to ${DEPTS[d].full}. You start as ${DEPTS[d].ranks[rank]}.`, 'good'); else await this.tell(id, `Welcome to ${DEPTS[d].full}`, `${by ? `${by.name} let you in. ` : 'Your application was accepted. '}You start as ${DEPTS[d].ranks[rank]}. Report at the desk to go on duty. You earn for every job, and a salary for your time.`);
  },
  mayJoin(p, d) {
    need(isOrg(d), 'No such organisation'); need(p.org?.id !== d, `You work for ${names(d)} already`); need(!this.isLead(p), 'You lead an organisation. Hand it over first.');
    need(!(p.jail > 0) && !(p.labour > 0), 'Not while you are in custody');
  },
  async notBarred(p, d) {
    const [b] = await this.db.q('SELECT until FROM orgbars WHERE citizen_id = $1 AND org = $2 AND until > now()', [p.id, d]); need(!b, `${names(d)} let you go. You can come back in ${Math.ceil((+new Date(b?.until) - Date.now()) / DAY)} days.`);
  },
  async mayJoinDb(p, d) {
    await this.notBarred(p, d);
    if (ORGS[d].needs === 'clean') { need(!p.wanted.length, 'Not while the police are looking for you'); const [o] = await this.db.q("SELECT count(*)::int AS n FROM offences WHERE citizen_id = $1 AND at > now() - interval '3 days'", [p.id]); need(!o.n, `${names(d)} needs three days without an entry in the police register`); }
    const [n] = await this.db.q('SELECT count(*)::int AS n FROM members WHERE org = $1', [d]); need(n.n < TEAM_MAX, 'The team is full');
  },
  async dismiss(id, d, why, by) {
    const p = this.players.get(id); if (p?.dept === d) this.goOff(p); await this.db.q('DELETE FROM members WHERE citizen_id = $1 AND org = $2', [id, d]); await this.inStep(id);
    const [c] = await this.db.q('SELECT name FROM citizens WHERE id = $1', [id]); await this.orgLog(d, by, why === 'left' ? `${c.name} left the team` : `${c.name} was let go`); await this.orgsChanged();
  },
  // the city owner names a leader, also someone who does not work there yet
  async appoint(id, d, by) {
    const [c] = await this.db.q('SELECT name FROM citizens WHERE id = $1 AND NOT closed', [id]); need(c, 'There is no citizen with that number'); const [l] = await this.db.q('SELECT org FROM orgs WHERE lead = $1', [id]); need(l?.org !== d, 'They lead it already'); need(!l, `${c.name} leads ${names(l?.org || d)}. End that first.`);
    const [m] = await this.db.q('SELECT org FROM members WHERE citizen_id = $1', [id]); if (m?.org !== d) await this.welcome(id, d, by); await this.setLead(d, id, `${by.name} named ${c.name} as head`, by.id); await this.tell(id, `You lead ${DEPTS[d].full}`, `${by.name} named you. Applications, ranks and the team notice are yours now.`); return c.name;
  },
  async setLead(d, id, why, by = null) {
    await this.db.q('INSERT INTO orgs (org, lead, lead_at, mode) VALUES ($1, $2, now(), $3) ON CONFLICT (org) DO UPDATE SET lead = $2, lead_at = now()', [d, id, this.orgs[d]?.mode || 'apply']); const was = this.orgs[d]?.lead?.id; await this.orgLog(d, by ?? id, why); await this.orgsChanged();
    for (const k of new Set([was, id])) { const p = k && this.players.get(k); if (p) { this.me(p); this.all({ t: 'who', who: this.card(p) }); } }
  },
  // after a job: a rank that finished jobs have earned
  async rise(p, d, before) {
    const now = rankOf(p.done[d] || 0); if (now <= before) return;
    if (d === 'army' && p.org?.id === d && p.org.rank === 0 && !this.armyReady(p)) { this.toast(p, 'You have done enough jobs for your first rank. Pass the training course and the shooting range as well.', 'call'); return; }
    if (openWork(d) && p.org?.id !== d) { this.toast(p, `Promoted to ${DEPTS[d].ranks[now]}. You now earn ${now * 10}% more.`, 'good'); this.all({ t: 'who', who: this.card(p) }); return; }
    if (p.org?.id !== d || p.org.rank >= now) return; const l = this.leaderOf(d);
    if (now > AUTO && l && l.id !== p.id) { this.toast(p, `You have earned the rank of ${DEPTS[d].ranks[now]}. ${l.name} has to confirm it.`, 'good'); const q = this.players.get(l.id); if (q) this.toast(q, `${p.name} has earned the rank of ${DEPTS[d].ranks[now]}. Confirm it in your team list.`, 'call'); return; }
    await this.setRank(p.id, d, now); this.toast(p, `Promoted to ${DEPTS[d].ranks[now]}. You now earn ${now * 10}% more.`, 'good');
  },
  async setRank(id, d, rank) { await this.db.q('UPDATE members SET rank = $3 WHERE citizen_id = $1 AND org = $2', [id, d, rank]); await this.inStep(id); },
  async showOrg(p, d) {
    const seen = await this.db.q('SELECT m.citizen_id AS id, m.rank, m.at, c.name, c.look, c.seen, coalesce(s.done, 0)::int AS done FROM members m JOIN citizens c ON c.id = m.citizen_id LEFT JOIN service s ON s.citizen_id = m.citizen_id AND s.dept = m.org WHERE m.org = $1 ORDER BY (m.citizen_id = $2) DESC, m.rank DESC, s.done DESC NULLS LAST, m.citizen_id LIMIT 200', [d, this.orgs[d].lead?.id ?? 0]), o = this.orgs[d], mine = p.org?.id === d, boss = this.isLead(p, d), senior = boss || (mine && p.org.rank >= SENIOR);
    const apps = senior ? (await this.db.q("SELECT a.citizen_id AS id, a.body, a.at, c.name, c.look, coalesce(s.done, 0)::int AS done, (SELECT count(*)::int FROM offences f WHERE f.citizen_id = a.citizen_id AND f.at > now() - interval '30 days') AS record, m.org AS now FROM applications a JOIN citizens c ON c.id = a.citizen_id LEFT JOIN service s ON s.citizen_id = a.citizen_id AND s.dept = a.org LEFT JOIN members m ON m.citizen_id = a.citizen_id WHERE a.org = $1 AND a.citizen_id <> $2 ORDER BY a.at LIMIT 50", [d, p.id])).map((a) => ({ ...a, at: +new Date(a.at) })) : [];
    const [my] = await this.db.q('SELECT at FROM applications WHERE citizen_id = $1 AND org = $2', [p.id, d]), log = mine || this.mayor?.id === p.id ? (await this.db.q('SELECT body, at FROM orglog WHERE org = $1 ORDER BY id DESC LIMIT 25', [d])).map((l) => ({ body: l.body, at: +new Date(l.at) })) : [];
    this.send(p, { t: 'org', id: d, lead: o.lead && { id: o.lead.id, name: o.lead.name, here: this.players.has(o.lead.id) }, away: !!o.lead && !this.leaderOf(d), mode: o.mode, notice: o.notice, mine, boss, senior, applied: my ? +new Date(my.at) : null, apps, log, members: seen.map((m) => { const q = this.players.get(m.id); return { id: m.id, name: m.name, look: m.look, rank: m.rank, done: m.done, earned: rankOf(m.done), at: +new Date(m.at), here: !!q, duty: q?.dept === d, seen: +new Date(m.seen) }; }) });
  },
  // leaders who never come back, and applications nobody answers
  async runOrgs(now = Date.now()) {
    await this.loadOrgs();
    for (const [d, o] of Object.entries(this.orgs)) if (o.lead && !this.players.has(o.lead.id) && now - o.lead.seen > GONE * DAY) await this.setLead(d, null, `${o.lead.name} has been away for ${GONE} days. The lead is free.`, o.lead.id);
    for (const a of await this.db.q('SELECT a.citizen_id AS id, a.org FROM applications a JOIN citizens c ON c.id = a.citizen_id WHERE a.at < $1 AND NOT c.closed ORDER BY a.at LIMIT 20', [new Date(now - ANSWER * HOUR)])) {
      const [m] = await this.db.q('SELECT 1 AS y FROM orgs WHERE lead = $1', [a.id]); if (m) { await this.db.q('DELETE FROM applications WHERE citizen_id = $1', [a.id]); continue; } await this.welcome(a.id, a.org);
    }
  },
  // paid for time on duty, so an evening without calls is still worth it
  async salary(p) { const d = p.dept; if (!d) return; const rank = this.rankIn(p, d), base = p.org?.id === d ? salaryOf(rank, this.isLead(p, d)) : OPEN_SALARY; const w = await bank.salary(this.db, p.id, Math.round((base * (this.policy[`pay_${d}`] ?? 100)) / 100), `Salary, ${names(d)}`, this.policy); p.money = w.money; this.treasury = w.treasury; this.me(p); this.send(p, { t: 'paid', net: w.net, tax: w.tax, title: 'Salary', cut: w.cut < 1 ? w.cut : undefined }); if (p.loan > 0) await this.payBack(p, w.net); },
  // on duty at an organisation: only for members. With no leader to ask, reporting for duty is enough to join
  async mayWork(p, d) {
    if (p.org?.id === d) return; if (openWork(d)) { await this.notBarred(p, d); return; } this.mayJoin(p, d); need(!p.org, `You work for ${names(p.org?.id || d)}. Leave there first.`); need(!this.leaderOf(d) || this.orgs[d].mode === 'open', `${DEPTS[d].full} takes new people by application`); await this.mayJoinDb(p, d); await this.welcome(p.id, d);
  },
};
const boss = (g, p) => { need(g.isLead(p), 'Only the leader can do that'); return p.org.id; };
const member = async (g, d, id) => { need(Number.isInteger(id), 'Choose a member'); const [m] = await g.db.q('SELECT m.rank, c.name, coalesce(s.done, 0)::int AS done FROM members m JOIN citizens c ON c.id = m.citizen_id LEFT JOIN service s ON s.citizen_id = m.citizen_id AND s.dept = m.org WHERE m.citizen_id = $1 AND m.org = $2', [id, d]); need(m, 'They do not work here any more'); return m; };
const ownPlace = async (g, p) => { const [m] = await g.db.q('SELECT org, rank, at FROM members WHERE citizen_id = $1', [p.id]); p.org = m && isOrg(m.org) ? { id: m.org, rank: m.rank, at: +new Date(m.at) } : null; };
export default {
  methods,
  async start(g) { g.steps = new Map(); await g.loadOrgs(); },
  async join(g, p) { await ownPlace(g, p); p.shift = 0; },
  again: (g, p) => ownPlace(g, p),
  entered(g, p) { if (p.org && g.isLead(p)) { const n = g.orgs[p.org.id].apps; if (n) g.toast(p, `${n} ${n === 1 ? 'person wants' : 'people want'} to join ${names(p.org.id)}`, 'call'); } },
  leave(g, p) { for (const o of Object.values(g.orgs)) if (o.lead?.id === p.id) o.lead.seen = Date.now(); },
  me(g, p, m) { m.org = p.org ? { id: p.org.id, rank: g.rankIn(p, p.org.id), lead: g.isLead(p), apps: g.isLead(p) || p.org.rank >= SENIOR ? g.orgs[p.org.id].apps : 0 } : null; m.rank = p.dept ? g.rankIn(p, p.dept) : 0; m.shift = p.dept ? p.shift || 0 : null; },
  card(g, p, c) { if (p.dept) c.rank = g.rankIn(p, p.dept); if (p.org) { c.org = p.org.id; if (g.isLead(p)) c.lead = 1; } },
  offDuty(g, p) { p.shift = p.shift || 0; },
  tick(g, now) {
    if (g.tick % 600 === 300) for (const p of g.players.values()) { // once a minute
      if (!p.dept || now - p.seen > 60000 || p.downed) continue; p.shift = (p.shift || 0) + 1; if (p.shift >= SHIFT) { p.shift = 0; g.later(p, () => g.salary(p), 'salary'); } else g.me(p);
    }
    if (g.tick % 6000 === 900 && !g.orgBusy) g.orgBusy = g.runOrgs(now).catch((e) => g.log('organisations failed', e)).finally(() => { g.orgBusy = null; });
  },
  async stop(g) { await g.orgBusy; },
  actions: {
    async org(p, m) { need(isOrg(m.id), 'No such organisation'); await this.showOrg(p, m.id); },
    async orgJoin(p, m) {
      this.mayJoin(p, m.id); await this.mayJoinDb(p, m.id); const l = this.leaderOf(m.id);
      if (!l || this.orgs[m.id].mode === 'open') await this.welcome(p.id, m.id);
      else {
        this.speak(p); const body = this.mask(line(m.text, PITCH)); need(body.length > 9, 'Write a sentence about why you want to join'); const [n] = await this.db.q('SELECT count(*)::int AS n FROM applications WHERE citizen_id = $1 AND org <> $2', [p.id, m.id]); need(n.n < 2, 'You have two applications waiting already');
        await this.db.q('INSERT INTO applications (citizen_id, org, body) VALUES ($1, $2, $3) ON CONFLICT (citizen_id, org) DO UPDATE SET body = $3', [p.id, m.id, body]); await this.loadOrgs(); this.toast(p, `Your application is with ${l.name}. Without an answer you are in after ${ANSWER} hours.`, 'good');
        for (const q of this.players.values()) if (q.org?.id === m.id && (this.isLead(q) || q.org.rank >= SENIOR)) { this.toast(q, `${p.name} wants to join ${names(m.id)}`, 'call'); this.me(q); }
      }
      await this.showOrg(p, m.id);
    },
    async orgTakeBack(p, m) { need(isOrg(m.id), 'No such organisation'); await this.db.q('DELETE FROM applications WHERE citizen_id = $1 AND org = $2', [p.id, m.id]); await this.loadOrgs(); await this.showOrg(p, m.id); },
    async orgAnswer(p, m) {
      const d = p.org?.id; need(d && (this.isLead(p) || p.org.rank >= SENIOR), 'Only senior members can do that'); need(Number.isInteger(m.id), 'Choose an application'); const [a] = await this.db.q('DELETE FROM applications WHERE citizen_id = $1 AND org = $2 RETURNING citizen_id', [m.id, d]); need(a, 'A colleague was faster');
      const [l] = await this.db.q('SELECT org FROM orgs WHERE lead = $1', [m.id]); if (m.ok) { need(!l, 'They lead another organisation now'); await this.welcome(m.id, d, p); } else { await this.loadOrgs(); await this.tell(m.id, `No place at ${DEPTS[d].full}`, `${p.name} did not take your application this time. You can write again.`); await this.orgLog(d, p.id, `${p.name} turned an application down`); }
      this.me(p); await this.showOrg(p, d);
    },
    async orgLeave(p) { const d = p.org?.id; need(d, 'You do not belong to an organisation'); need(!this.isLead(p), 'Hand over the lead or step down first'); await this.dismiss(p.id, d, 'left', p.id); this.toast(p, `You left ${names(d)}. Your rank waits for you if you come back.`); await this.showOrg(p, d); },
    async orgLead(p) { const d = p.org?.id; need(d, 'Join an organisation first'); need(!this.orgs[d].lead, `${this.orgs[d].lead?.name} leads ${names(d)}`); need(p.org.rank >= LEAD_RANK, `You need the rank of ${DEPTS[d].ranks[LEAD_RANK]} to lead`); await this.setLead(d, p.id, `${p.name} took the lead`); this.all({ t: 'announce', from: DEPTS[d].full, text: `${p.name} (#${p.id}) now leads ${DEPTS[d].full}.` }); await this.showOrg(p, d); },
    async orgStepDown(p) { const d = boss(this, p); await this.setLead(d, null, `${p.name} stepped down`); this.toast(p, 'You stepped down. You keep your rank.'); await this.showOrg(p, d); },
    async orgHandOver(p, m) { const d = boss(this, p); need(m.id !== p.id, 'You lead already'); const q = await member(this, d, m.id); await this.setLead(d, m.id, `${p.name} handed the lead to ${q.name}`, p.id); await this.tell(m.id, `You lead ${DEPTS[d].full}`, `${p.name} handed it over to you. Applications, ranks and the team notice are yours now.`); await this.showOrg(p, d); },
    async orgRank(p, m) {
      const d = boss(this, p); need(m.id !== p.id, 'Not your own rank'); need(whole(m.rank, 0, TOP), 'No such rank'); const q = await member(this, d, m.id); need(q.rank !== m.rank, 'They have that rank'); need(m.rank <= rankOf(q.done) + 1, `${q.name} has not worked long enough for that: ${RANKS[m.rank - 1]} jobs`);
      await this.setRank(m.id, d, m.rank); const up = m.rank > q.rank, r = DEPTS[d].ranks[m.rank]; await this.orgLog(d, p.id, `${q.name} is now ${r}`); const w = this.players.get(m.id); if (w) this.toast(w, up ? `${p.name} promoted you to ${r}` : `${p.name} moved you to ${r}`, up ? 'good' : 'info'); else await this.tell(m.id, `${DEPTS[d].full}: ${r}`, up ? `${p.name} promoted you.` : `${p.name} changed your rank.`); await this.showOrg(p, d);
    },
    async orgOut(p, m) { const d = boss(this, p); need(m.id !== p.id, 'Step down instead'); await member(this, d, m.id); await this.dismiss(m.id, d, 'out', p.id); await this.db.q("INSERT INTO orgbars (citizen_id, org, until) VALUES ($1, $2, now() + $3 * interval '1 day') ON CONFLICT (citizen_id, org) DO UPDATE SET until = now() + $3 * interval '1 day'", [m.id, d, BAR]); await this.tell(m.id, `${DEPTS[d].full} let you go`, `${p.name} ended your place in the team. You can come back in ${BAR} days, and your finished jobs still count.`); await this.showOrg(p, d); },
    async orgSet(p, m) {
      const d = boss(this, p); if (m.mode !== undefined) { need(Object.hasOwn(MODES, m.mode), 'Choose how people join'); await this.db.q('INSERT INTO orgs (org, mode) VALUES ($1, $2) ON CONFLICT (org) DO UPDATE SET mode = $2', [d, m.mode]); await this.orgLog(d, p.id, m.mode === 'open' ? 'Anyone can join now' : 'New people apply now'); }
      if (m.notice !== undefined) { this.speak(p); const text = this.mask(line(m.notice, NOTICE)); await this.db.q('UPDATE orgs SET notice = $2 WHERE org = $1', [d, text]); if (text) for (const q of this.players.values()) if (q.org?.id === d && q !== p) this.toast(q, `${names(d)}: ${text}`, 'call'); }
      await this.orgsChanged(); await this.showOrg(p, d);
    },
    // the mayor names the head of a service, and can replace them; the city owner can repair a team that is stuck
    async orgName(p, m) {
      need(isOrg(m.org), 'No such organisation'); need(m.id === null || whole(m.id, 1, 2147483647), 'Choose a citizen');
      if (this.mayor?.id === p.id) await this.nameLead(p, m);
      else { need(p.role !== 'citizen', 'Only the mayor can do that'); await act(this, p, 'lead', async () => { if (m.id !== null && !(m.id === p.id && p.role === 'owner')) await targetOf(this, p, m.id); await this.nameLead(p, m); await log(this, p, m.id, m.id === null ? 'city: noLead' : 'lead', DEPTS[m.org].full); }); }
      await this.showOrg(p, m.org);
    },
  },
};
// names or removes a head, once it is clear that this person may
methods.nameLead = async function nameLead(p, m) {
  if (m.id === null) { need(this.orgs[m.org].lead, 'Nobody leads it'); await this.setLead(m.org, null, `${p.name} ended the lead of ${this.orgs[m.org].lead.name}`, p.id); return; }
  const q = await member(this, m.org, m.id); need(this.orgs[m.org].lead?.id !== m.id, 'They lead it already'); await this.setLead(m.org, m.id, `${p.name} named ${q.name} as head`, p.id); await this.tell(m.id, `You lead ${DEPTS[m.org].full}`, `${this.mayor?.id === p.id ? 'Mayor ' : ''}${p.name} named you. Applications, ranks and the team notice are yours now.`); await this.cityLog(`Named ${q.name} (#${m.id}) as head of ${DEPTS[m.org].full}`, p.id);
};
