// The government people choose: elections with a secret ballot, a mayor who sets taxes, pay and laws within fixed limits, and books anyone can read.
import { PLACES } from '../../shared/city.js';
import { DAY } from '../../shared/jobs.js';
import { POLICY, COUNCIL, LAWS, MAX_LAWS, TIMES, VOTE_JOBS, STAND_JOBS, STAND_FEE, FIRST_VOTERS, GRANT_MAX, GRANT_TERM, GRANT_ONE, LOW, cutOf, CUTS } from '../../shared/government.js';
import * as bank from '../bank.js';
import { need, dist, line, whole } from './util.js';
import { staff, log } from './staff.js';

const HOUR = 3600e3, C = PLACES.gov;
const jobs = async (db, id) => (await db.q('SELECT coalesce(sum(done), 0)::int AS n FROM service WHERE citizen_id = $1', [id]))[0].n;
const methods = {
  cityLog(body, id = null) { return this.db.q('INSERT INTO citylog (citizen_id, body) VALUES ($1, $2)', [id, body]); },
  times() { return { ...TIMES, ...this.conf.election }; },
  async loadGov() {
    const [c] = await this.db.q('SELECT mayor, mayor_until, mayor_grants, z.name FROM city LEFT JOIN citizens z ON z.id = mayor WHERE city.id = 1');
    this.mayor = c.mayor ? { id: c.mayor, name: c.name, until: +new Date(c.mayor_until), grants: c.mayor_grants } : null;
    const [e] = await this.db.q("SELECT * FROM elections WHERE state = 'open'");
    this.election = e ? { id: e.id, from: +new Date(e.vote_from), ends: +new Date(e.ends) } : null;
  },
  govInfo() { return { policy: this.policy, mayor: this.mayor && { id: this.mayor.id, name: this.mayor.name, until: this.mayor.until }, election: this.election && { from: this.election.from, ends: this.election.ends } }; },
  async startElection(now = Date.now()) {
    const t = this.times(), [e] = await this.db.q('INSERT INTO elections (made, vote_from, ends) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING RETURNING id', [new Date(now), new Date(now + t.stand * HOUR), new Date(now + (t.stand + t.vote) * HOUR)]);
    await this.loadGov(); if (!e) return; // two asked in the same moment
    await this.cityLog('An election for mayor was called'); this.all({ t: 'announce', from: 'City Hall', text: 'An election for mayor has begun. Citizens can stand at City Hall now.' }); this.dutyChanged();
  },
  async setMayor(id, until, why) {
    const was = this.mayor?.id; await this.db.q('UPDATE city SET mayor = $1, mayor_until = $2, mayor_grants = 0 WHERE id = 1', [id, until && new Date(until)]); await this.db.q('DELETE FROM petition'); await this.loadGov(); await this.cityLog(why, id);
    for (const q of [was, id]) { const p = this.players.get(q); if (p) { this.me(p); this.all({ t: 'who', who: this.card(p) }); } } this.dutyChanged();
  },
  // looks at the clock: starts an election in time, counts the votes when it ends, ends a term
  async runGov(now = Date.now()) {
    const e = this.election, t = this.times();
    if (e && now >= e.ends) {
      const [w] = await this.db.q('SELECT k.citizen_id AS id, k.votes, z.name FROM candidates k JOIN citizens z ON z.id = k.citizen_id LEFT JOIN (SELECT citizen_id, sum(done) AS n FROM service GROUP BY 1) s ON s.citizen_id = k.citizen_id WHERE k.election = $1 AND k.votes > 0 AND NOT z.closed AND (z.banned_until IS NULL OR z.banned_until < now()) ORDER BY k.votes DESC, coalesce(s.n, 0) DESC, k.citizen_id LIMIT 1', [e.id]);
      const [r] = await this.db.q("UPDATE elections SET state = 'done', winner = $2 WHERE id = $1 AND state = 'open' RETURNING id", [e.id, w?.id ?? null]); if (!r) { await this.loadGov(); return; }
      if (w) { await this.setMayor(w.id, now + t.term * HOUR, `${w.name} was elected mayor with ${w.votes} ${w.votes === 1 ? 'vote' : 'votes'}`); this.all({ t: 'announce', from: 'City Hall', text: `${w.name} (#${w.id}) is the new mayor.` }); await this.tell(w.id, 'You are the mayor', 'Your desk is in City Hall, right behind the council room. Taxes, pay and laws are yours until the next election.'); }
      else { await this.loadGov(); await this.cityLog('The election ended without a winner. The city council carries on.'); this.dutyChanged(); }
      return;
    }
    if (this.mayor && now >= this.mayor.until && !e) await this.setMayor(null, null, `The term of ${this.mayor.name} ended. The city council carries on.`);
    if (!this.election) {
      const lead = (t.stand + t.vote) * HOUR, [last] = await this.db.q('SELECT ends FROM elections ORDER BY id DESC LIMIT 1');
      const due = this.mayor ? this.mayor.until - now <= lead : now - (last ? +new Date(last.ends) : 0) > 24 * HOUR;
      if (due && (this.mayor || (await this.db.q('SELECT count(*)::int AS n FROM (SELECT citizen_id FROM service GROUP BY 1 HAVING sum(done) >= $1) q', [VOTE_JOBS]))[0].n >= FIRST_VOTERS)) await this.startElection(now);
    }
  },
  async changePolicy(set, by) {
    const now = { ...this.policy }, said = [];
    for (const [k, v] of Object.entries(set)) { const P = Object.hasOwn(POLICY, k) && POLICY[k]; need(P && whole(v, P.min, P.max) && (v - P.min) % P.step === 0, 'That is outside what a mayor may decide'); if (now[k] !== v) { said.push(`${P.name} from ${now[k]}${P.unit} to ${v}${P.unit}`); now[k] = v; } }
    need(said.length, 'Nothing changed'); await this.setConf('policy', now); this.policy = now; await this.cityLog(`Changed: ${said.join('; ')}`, by); this.dutyChanged(); return said;
  },
  // once each city day: the state helps a poor city, and the city supports its citizens
  async cityDay() {
    await this.db.tx(async (t) => { const [c] = await t.q('SELECT treasury FROM city WHERE id = 1 FOR UPDATE'); if (c.treasury < LOW * 4) await bank.treasury(t, 1500 + 150 * this.players.size, 'state'); });
    const n = this.policy.support, who = n ? [...this.players.values()].filter((p) => Date.now() - p.seen < 600000) : []; await this.countCity(); if (!who.length || this.treasury < n * who.length + LOW) return;
    for (const p of who) this.later(p, async () => { p.money = await this.db.tx(async (t) => { const m = await bank.change(t, p.id, n, 'Citizen support'); await bank.treasury(t, -n, 'support'); return m; }); this.me(p); }, 'support');
  },
};
const mayor = (g, p) => need(g.mayor?.id === p.id, 'Only the mayor can do that');
const admin = async (g, p, what) => { await staff(g, p, 'gov'); await log(g, p, null, what); };

export default {
  methods,
  async start(g) { g.policy = { ...COUNCIL, ...g.conf.policy }; await g.loadGov(); g.cityDayNo = Math.floor(Date.now() / 1000 / DAY); },
  card(g, p, c) { if (g.mayor?.id === p.id) c.mayor = 1; },
  me(g, p, m) { if (g.mayor?.id === p.id) m.mayor = 1; },
  tick(g, now) {
    if (g.tick % 50 !== 0 || g.govBusy) return; const day = Math.floor(now / 1000 / DAY), next = day !== g.cityDayNo; g.cityDayNo = day;
    g.govBusy = (async () => { await g.runGov(now); if (next) { await g.hook('newDay', day); await g.cityDay(); } })().catch((e) => g.log('government failed', e)).finally(() => { g.govBusy = null; });
  },
  async stop(g) { await g.govBusy; },
  actions: {
    async cityhall(p) {
      const db = this.db, e = this.election, worked = await jobs(db, p.id);
      const cands = e ? await db.q('SELECT k.citizen_id AS id, z.name, z.look, k.pitch FROM candidates k JOIN citizens z ON z.id = k.citizen_id WHERE k.election = $1 ORDER BY z.name', [e.id]) : [];
      const [voted] = e ? await db.q('SELECT 1 AS y FROM voted WHERE election = $1 AND citizen_id = $2', [e.id, p.id]) : [], [last] = await db.q("SELECT id, ends FROM elections WHERE state = 'done' ORDER BY id DESC LIMIT 1");
      const res = last ? await db.q('SELECT z.name, k.citizen_id AS id, k.votes FROM candidates k JOIN citizens z ON z.id = k.citizen_id WHERE k.election = $1 ORDER BY k.votes DESC, z.name', [last.id]) : [], books = await db.q('SELECT kind, sum(amount)::bigint AS amount FROM cityledger WHERE day > current_date - 7 GROUP BY kind'), log = await db.q('SELECT l.body, l.at, z.name FROM citylog l LEFT JOIN citizens z ON z.id = l.citizen_id ORDER BY l.id DESC LIMIT 40');
      const sign = this.mayor ? await db.q('SELECT citizen_id AS id FROM petition') : [], [c] = await db.q('SELECT treasury FROM city WHERE id = 1');
      this.send(p, { t: 'gov', ...this.govInfo(), treasury: c.treasury, cut: CUTS[cutOf(c.treasury)], laws: this.conf.laws || LAWS, books, log: log.map((l) => ({ ...l, at: +new Date(l.at) })), candidates: cands, voted: !!voted, worked, last: last ? { at: +new Date(last.ends), list: res } : null, petition: this.mayor ? { n: sign.length, need: await this.petitionNeed(), mine: sign.some((s) => s.id === p.id) } : null, grants: this.mayor?.grants || 0, times: this.times() });
    },
    async stand(p, m) {
      const e = this.election; need(e && Date.now() < e.from, 'Nobody can stand right now'); need(dist(p, C.ballot) < 8 || dist(p, C.licence) < 8, 'Sign up at City Hall, in Elections'); need(!(p.jail > 0), 'You are in custody'); need((await jobs(this.db, p.id)) >= STAND_JOBS, `Do ${STAND_JOBS} jobs for the city first`); const pitch = this.mask(line(m.text, 200)); need(pitch.length > 9, 'Write what you would do as mayor');
      const [had] = await this.db.q('SELECT 1 AS y FROM candidates WHERE election = $1 AND citizen_id = $2', [e.id, p.id]); if (!had) p.money = await bank.fee(this.db, p.id, STAND_FEE, 'Standing for mayor');
      await this.db.q('INSERT INTO candidates (election, citizen_id, pitch) VALUES ($1, $2, $3) ON CONFLICT (election, citizen_id) DO UPDATE SET pitch = $3', [e.id, p.id, pitch]); this.me(p); if (!had) { await this.cityLog('Stands for mayor', p.id); this.toast(p, 'You are on the ballot', 'good'); } await this.act(p, { t: 'cityhall' });
    },
    async vote(p, m) {
      const e = this.election, now = Date.now(); need(e && now >= e.from && now < e.ends, 'Nobody can vote right now'); need(dist(p, C.ballot) < 6, 'Vote at the ballot box in City Hall'); need((await jobs(this.db, p.id)) >= VOTE_JOBS, `Do ${VOTE_JOBS} jobs for the city first, then you can vote`); need(Number.isInteger(m.id), 'Choose a candidate');
      // who voted and what they chose are kept apart, so nobody can look up a vote
      await this.db.tx(async (t) => { const [v] = await t.q('INSERT INTO voted (election, citizen_id) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING citizen_id', [e.id, p.id]); need(v, 'You have voted already'); const [k] = await t.q('UPDATE candidates SET votes = votes + 1 WHERE election = $1 AND citizen_id = $2 RETURNING citizen_id', [e.id, m.id]); need(k, 'That citizen is not on the ballot'); });
      this.toast(p, 'Your vote is in the box', 'good'); await this.act(p, { t: 'cityhall' });
    },
    async policy(p, m) { mayor(this, p); need(dist(p, C.mayor) < 8, 'Decide that at your desk in City Hall'); need(m.set && typeof m.set === 'object', 'Nothing changed'); need(Date.now() - (this.policyAt || 0) > 60000, 'One decision a minute, so people can follow'); const said = await this.changePolicy(m.set, p.id); this.policyAt = Date.now(); this.all({ t: 'announce', from: `Mayor ${p.name}`, text: `${said.slice(0, 3).join('. ')}${said.length > 3 ? ` and ${said.length - 3} more` : ''}.` }); await this.act(p, { t: 'cityhall' }); },
    async laws(p, m) { mayor(this, p); need(dist(p, C.mayor) < 8, 'Decide that at your desk in City Hall'); const l = (Array.isArray(m.list) ? m.list : []).map((x) => this.mask(line(x, 140))).filter(Boolean).slice(0, MAX_LAWS); need(l.length, 'A city needs at least one law'); await this.setConf('laws', l); await this.cityLog('Changed the laws of the city', p.id); this.all({ t: 'announce', from: `Mayor ${p.name}`, text: 'The laws of the city have changed. Read them under City.' }); await this.act(p, { t: 'cityhall' }); },
    async grant(p, m) {
      mayor(this, p); need(dist(p, C.mayor) < 8, 'Decide that at your desk in City Hall'); need(Number.isInteger(m.id) && m.id !== p.id, 'Not to yourself'); need(whole(m.amount, 10, GRANT_MAX), `A grant is 10 to ${GRANT_MAX}`); const why = this.mask(line(m.text, 120)); need(why.length > 4, 'Say what it is for. Everyone can read it.');
      const [q] = await this.db.q("SELECT name, (SELECT coalesce(sum(delta), 0)::int FROM ledger WHERE citizen_id = $1 AND reason LIKE 'Grant from the mayor%' AND at > $2) AS had FROM citizens WHERE id = $1 AND NOT closed", [m.id, new Date(this.mayor.until - this.times().term * HOUR)]); need(q, 'There is no citizen with that number'); need(q.had + m.amount <= GRANT_ONE, `${q.name} can get ${GRANT_ONE} in one term at most`);
      const left = await this.db.tx(async (t) => { const c = await bank.change(t, m.id, m.amount, `Grant from the mayor: ${why}`); const [r] = await t.q('UPDATE city SET mayor_grants = mayor_grants + $1 WHERE id = 1 AND mayor_grants + $1 <= $2 AND treasury >= $1 RETURNING mayor_grants', [m.amount, GRANT_TERM]); need(r, `Grants can add up to ${GRANT_TERM} in one term, and only from money the city has`); await bank.treasury(t, -m.amount, 'grants'); return { c, n: r.mayor_grants }; });
      if (this.mayor) this.mayor.grants = left.n; const w = this.players.get(m.id); if (w) { w.money = left.c; this.me(w); } await this.tell(m.id, 'A grant from the city', `Mayor ${p.name} gave you ${m.amount}: ${why}`); await this.cityLog(`Gave ${m.amount} to ${q.name} (#${m.id}): ${why}`, p.id); await this.act(p, { t: 'cityhall' });
    },
    async address(p, m) { mayor(this, p); this.speak(p); need(Date.now() - (this.addressAt || 0) > 600000, 'You spoke to the city a few minutes ago'); const text = this.mask(line(m.text, 240)); need(text.length > 2, 'Write what you want to say'); this.addressAt = Date.now(); this.all({ t: 'announce', from: `Mayor ${p.name}`, text }); },
    async petition(p) {
      need(this.mayor, 'There is no mayor'); need(!this.election, 'An election is coming anyway'); need((await jobs(this.db, p.id)) >= VOTE_JOBS, `Do ${VOTE_JOBS} jobs for the city first`); const [had] = await this.db.q('DELETE FROM petition WHERE citizen_id = $1 RETURNING 1 AS y', [p.id]); if (!had) await this.db.q('INSERT INTO petition (citizen_id) VALUES ($1)', [p.id]);
      const [n] = await this.db.q('SELECT count(*)::int AS n FROM petition'); if (n.n >= (await this.petitionNeed())) { await this.cityLog('Enough citizens asked for a new election'); await this.startElection(); } await this.act(p, { t: 'cityhall' });
    },
    // the owner's side: only to repair a government that does not work
    async electionNow(p) { need(!this.election, 'An election is running'); await admin(this, p, 'started an election'); await this.startElection(); },
    async electionTimes(p, m) { need(whole(m.stand, 1, 168) && whole(m.vote, 1, 168) && whole(m.term, 24, 2160), 'Standing and voting take 1 to 168 hours, a term 24 to 2160'); await admin(this, p, 'changed the times of elections'); await this.setConf('election', { stand: m.stand, vote: m.vote, term: m.term }); this.toast(p, 'Saved. It counts from the next election.', 'good'); },
    async mayorOut(p) { need(this.mayor, 'There is no mayor'); await admin(this, p, 'ended the term of the mayor'); await this.setMayor(null, null, `The city staff ended the term of ${this.mayor.name}`); },
  },
};
methods.petitionNeed = async function petitionNeed() { const [v] = await this.db.q("SELECT count(*)::int AS n FROM voted WHERE election = (SELECT max(id) FROM elections WHERE state = 'done')"); return Math.max(FIRST_VOTERS, Math.floor(v.n / 2) + 1); };
