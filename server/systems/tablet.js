// The tablet of everyone on duty: colleagues and where they are, citizens' files, case files, reports, and a log of who looked at whom.
import { DEPTS, TASKS } from '../../shared/jobs.js';
import { placeName } from '../../shared/city.js'; import { homeInfo } from '../../shared/homes.js';
import { APPS, mayApp, FILES, LOOKUPS, CASE, REPORT, HELP, CHARGES, CHARGE, plateOf, carOfPlate } from '../../shared/tablet.js';
import { SHEET } from '../../shared/law.js';
import { RIGHTS, isLaw, isOrg } from '../../shared/orgs.js';
import { need, dist, line, para, whole } from './util.js';

const t = (v) => +new Date(v), when = (l) => l.map((x) => ({ ...x, at: t(x.at) })), S = (s) => String(s).replace(/[\\%_]/g, '\\$&');
const on = (p) => need(p.dept, 'The tablet works while you are on duty');
const allowed = (g, p) => Object.keys(RIGHTS).filter((k) => g.may(p, k, p.dept));
const app = (g, p, k) => { on(p); need(mayApp(k, p.dept, allowed(g, p), g.rankIn(p, p.dept)), APPS[k]?.right || APPS[k]?.rank ? 'Your rank may not open that' : 'Your service does not have that'); };
const may = (g, p, right) => { need(isLaw(p.dept), 'Only police can do that'); need(g.may(p, right, p.dept), 'Your rank may not do that'); };
const at = (g, q) => (q.dim ? 'Inside' : placeName(q.x, q.z));

// what each app shows when it opens
const LISTS = {
  border: (g) => g.borderView(),
  fleet: (g, p) => ({ list: g.fleetList(p.dept) }),
  team(g, p) { return { list: g.onDuty(p.dept).map((q) => { const c = q.task && g.calls.get(q.task), v = q.car && g.cars.get(q.car); return { id: q.id, name: q.name, look: q.look, title: g.titleIn(q, q.dept), x: q.dim ? null : Math.round(q.x), z: q.dim ? null : Math.round(q.z), place: at(g, q), task: c ? TASKS[c.kind].title : null, car: v ? v.type : null, down: !!q.downed }; }) }; },
  async wanted(g) {
    const here = [...g.players.values()].filter((q) => q.wanted.length).map((q) => ({ id: q.id, name: q.name, look: q.look, on: true, wanted: q.wanted })), away = await g.db.q('SELECT id, name, look, wanted FROM citizens WHERE jsonb_typeof(wanted) = \'array\' AND wanted <> \'[]\'::jsonb AND NOT closed ORDER BY seen DESC LIMIT 30');
    return { list: [...here, ...away.filter((c) => !g.players.has(c.id)).map((c) => ({ ...c, on: false }))].map((q) => ({ ...q, wanted: q.wanted.map((w) => ({ what: w.what, fine: w.fine, jail: w.jail, at: w.at })) })).sort((a, b) => b.on - a.on || b.wanted.some((w) => w.jail) - a.wanted.some((w) => w.jail)) };
  },
  async cases(g, p) { return { list: when(await g.db.q('SELECT k.id, k.title, k.state, k.result, k.moved AS at, c.name AS by, (SELECT count(*)::int FROM casenotes n WHERE n.case_id = k.id) AS notes, (SELECT count(*)::int FROM casepeople q WHERE q.case_id = k.id) AS people FROM cases k JOIN citizens c ON c.id = k.by_id WHERE k.org = $1 ORDER BY (k.state = \'open\') DESC, k.moved DESC LIMIT 40', [p.dept])) }; },
  async reports(g, p) { return { list: when(await g.db.q('SELECT r.id, r.body, r.at, c.name, c.look, r.by_id AS "by" FROM teamreports r JOIN citizens c ON c.id = r.by_id WHERE r.org = $1 ORDER BY r.id DESC LIMIT 30', [p.dept])), jobs: when(await g.db.q('SELECT j.kind, j.place, j.at, c.name FROM jobsdone j JOIN citizens c ON c.id = j.citizen_id WHERE j.org = $1 ORDER BY j.id DESC LIMIT 40', [p.dept])) }; },
  async counter(g) { return { list: when(await g.db.q("SELECT r.id, r.kind, r.body, r.at, c.name, r.citizen_id AS citizen FROM requests r JOIN citizens c ON c.id = r.citizen_id WHERE r.status = 'open' ORDER BY r.at LIMIT 30")) }; },
  async lookups(g, p) { return { list: when(await g.db.q('SELECT l.what, l.at, a.name AS by, l.citizen_id AS "byId", b.name AS about, l.about AS "aboutId" FROM lookups l JOIN citizens a ON a.id = l.citizen_id JOIN citizens b ON b.id = l.about WHERE l.org = $1 ORDER BY l.id DESC LIMIT 60', [p.dept])) }; },
  async patients(g) { const [r] = await g.db.q("SELECT count(*)::int AS n FROM treatments WHERE at > now() - interval '1 day'"); return { today: r.n }; },
  async pupils(g) { return { courses: await g.db.q('SELECT course, count(*)::int AS n FROM diplomas GROUP BY course') }; },
};
const methods = {
  async tabShow(p, k) { app(this, p, k); p.tabApp = k; this.send(p, { t: 'tab', app: k, data: LISTS[k] ? await LISTS[k](this, p) : {} }); },
  // every file somebody opens is written down, and nobody can leaf through the whole city
  async lookedUp(p, about, what) {
    need(p.dept, 'You are not on duty any more');
    const now = Date.now(); p.looks = (p.looks || []).filter((x) => now - x < LOOKUPS.minutes * 60000); need(p.looks.length < LOOKUPS.n, 'That is a lot of files. Wait a few minutes.'); p.looks.push(now);
    await this.db.q('INSERT INTO lookups (org, citizen_id, about, what) VALUES ($1, $2, $3, $4)', [p.dept, p.id, about, what]);
  },
  treated(id, by, what) { return this.db.q('INSERT INTO treatments (citizen_id, by_id, what) VALUES ($1, $2, $3)', [id, by, what]); },
  // the file of one citizen, with what this service and this rank may see. Never money, messages, email or passwords
  async file(p, id) {
    const d = p.dept; need(d, 'You are not on duty any more'); const [c] = await this.db.q('SELECT id, name, look, created FROM citizens WHERE id = $1 AND NOT closed', [id]); need(c, 'There is no citizen with that number'); const q = this.players.get(id), o = { id: c.id, name: c.name, look: c.look, on: !!q, since: t(c.created) };
    const homes = () => this.db.q('SELECT idx, name FROM plots WHERE citizen_id = $1 ORDER BY idx', [id]).then((l) => l.map((h) => ({ address: homeInfo(h.idx).address, name: h.name })));
    if (isLaw(d)) {
      const [w] = q ? [q] : await this.db.q('SELECT wanted FROM citizens WHERE id = $1', [id]); o.wanted = (Array.isArray(w?.wanted) ? w.wanted : []).map((x) => ({ what: x.what, fine: x.fine, jail: x.jail, at: x.at })); await this.hook('record', id, o); o.near = !!q && dist(p, q) < CHARGE.r;
      o.cars = (await this.db.q('SELECT id, type, color, impounded FROM cars WHERE citizen_id = $1 ORDER BY id LIMIT 20', [id])).map((x) => ({ plate: plateOf(x.id), type: x.type, color: x.color, towed: x.impounded }));
      o.list = when(await this.db.q('SELECT what, outcome, at FROM offences WHERE citizen_id = $1 ORDER BY id DESC LIMIT 20', [id])); o.homes = await homes();
      o.cases = await this.db.q('SELECT k.id, k.title, k.state FROM casepeople q JOIN cases k ON k.id = q.case_id WHERE q.citizen_id = $1 AND k.org = $2 ORDER BY k.moved DESC LIMIT 10', [id, d]);
    } else if (d === 'medical') { if (q) o.health = q.downed ? 'Needs help now' : q.hp >= 90 ? 'Healthy' : q.hp >= 50 ? 'Slightly hurt' : 'Badly hurt'; o.list = when(await this.db.q('SELECT x.what, x.at, c.name AS by FROM treatments x LEFT JOIN citizens c ON c.id = x.by_id WHERE x.citizen_id = $1 ORDER BY x.id DESC LIMIT 25', [id]));
    } else if (d === 'gov') { await this.hook('record', id, o); o.homes = await homes(); const [m] = await this.db.q('SELECT org FROM members WHERE citizen_id = $1', [id]); o.work = isOrg(m?.org) ? DEPTS[m.org].full : null; const [s] = await this.db.q('SELECT name FROM shops WHERE owner = $1', [id]); o.shop = s?.name || null;
    } else if (d === 'school') o.diplomas = when(await this.db.q('SELECT course, at FROM diplomas WHERE citizen_id = $1 ORDER BY at', [id]));
    return o;
  },
  async caseOf(p, id) { need(Number.isSafeInteger(id), 'Choose a case'); const [k] = await this.db.q('SELECT * FROM cases WHERE id = $1 AND org = $2', [id, p.dept]); need(k, 'There is no such case'); return k; },
  async showCase(p, id) {
    const k = await this.caseOf(p, id), [by] = await this.db.q('SELECT name FROM citizens WHERE id = $1', [k.by_id]);
    this.send(p, { t: 'tab', app: 'case', data: { id: Number(k.id), title: k.title, state: k.state, result: k.result, by: by.name, at: t(k.at), notes: when(await this.db.q('SELECT n.body, n.at, c.name, c.look FROM casenotes n JOIN citizens c ON c.id = n.by_id WHERE n.case_id = $1 ORDER BY n.id LIMIT 200', [id])), people: await this.db.q('SELECT c.id, c.name, c.look FROM casepeople q JOIN citizens c ON c.id = q.citizen_id WHERE q.case_id = $1 ORDER BY c.id', [id]) } });
  },
  hold2(p, h) { if ((p.held || null) === h) return; p.held = h; for (const q of this.players.values()) if (dist(p, q) < 90) this.send(q, { t: 'held', id: p.id, h }); },
};
export default {
  methods,
  card(g, p, c) { if (p.held) c.h = p.held; },
  offDuty(g, p) { g.hold2(p, null); },
  async finished(g, p, c) { await g.db.q('INSERT INTO jobsdone (org, citizen_id, kind, place) VALUES ($1, $2, $3, $4)', [c.dept, p.id, c.kind, String(c.place || '').slice(0, 80)]); if (c.kind === 'downed') await g.treated(c.who, p.id, 'Brought back to their feet'); },
  async newDay(g) { await g.db.q("DELETE FROM jobsdone WHERE at < now() - interval '7 days'"); await g.db.q("DELETE FROM lookups WHERE at < now() - $1 * interval '1 day'", [LOOKUPS.keep]); },
  actions: {
    tabHold(p, m) { if (m.on) on(p); else p.tabApp = null; this.hold2(p, m.on && !p.downed && !p.cuffed ? 'tablet' : null); },
    async tab(p, m) { need(typeof m.app === 'string', 'No such app'); await this.tabShow(p, m.app); },
    async tabFind(p, m) {
      on(p); app(this, p, FILES[p.dept]); const q = line(m.q, 24).replace(/^#/, ''); need(/^\d{1,9}$/.test(q) || (q.length > 1 && !/^\d+$/.test(q)), 'Type a number, or at least two letters'); const now = Date.now(); need(!(now - (p.findAt || 0) < 400), 'Slow down a little'); p.findAt = now;
      const list = /^\d+$/.test(q) ? await this.db.q('SELECT id, name, look FROM citizens WHERE id = $1 AND NOT closed', [Number(q)]) : await this.db.q("SELECT id, name, look FROM citizens WHERE NOT closed AND (name ILIKE $1 OR name ILIKE $2) ORDER BY seen DESC LIMIT 8", [`${S(q)}%`, `% ${S(q)}%`]);
      this.send(p, { t: 'tab', app: 'found', data: { q, list: list.map((c) => ({ ...c, on: this.players.has(c.id) })) } });
    },
    async tabFile(p, m) { on(p); const k = FILES[p.dept]; need(k, 'Your service keeps no files'); app(this, p, k); need(whole(m.id, 1, 2 ** 31 - 1), 'Choose a citizen'); const o = await this.file(p, m.id); await this.lookedUp(p, m.id, APPS[k].name); this.send(p, { t: 'tab', app: 'file', data: o }); },
    async tabCar(p, m) {
      app(this, p, 'cars'); const id = carOfPlate(m.plate); need(id && id < 2 ** 31, 'A number plate looks like TC 01 AB 0001'); const [c] = await this.db.q('SELECT k.id, k.type, k.color, k.impounded, c.id AS owner, c.name, c.look FROM cars k JOIN citizens c ON c.id = k.citizen_id WHERE k.id = $1', [id]); need(c, 'No car has that plate');
      await this.lookedUp(p, c.owner, `Plate ${plateOf(id)}`); const v = [...this.cars.values()].find((x) => x.garage === id); this.send(p, { t: 'tab', app: 'car', data: { plate: plateOf(id), type: c.type, color: c.color, towed: c.impounded, owner: { id: c.owner, name: c.name, look: c.look, on: this.players.has(c.owner) }, wanted: !!this.players.get(c.owner)?.wanted.length, out: !!v } });
    },
    async tabCase(p, m) { app(this, p, 'cases'); await this.showCase(p, m.id); },
    async caseNew(p, m) { app(this, p, 'cases'); this.speak(p); const title = this.mask(line(m.title, CASE.title)); need(title.length > 3, 'Give the case a name'); const [n] = await this.db.q("SELECT count(*)::int AS n FROM cases WHERE org = $1 AND state = 'open'", [p.dept]); need(n.n < 40, 'Close some cases first'); const [k] = await this.db.q('INSERT INTO cases (org, title, by_id) VALUES ($1, $2, $3) RETURNING id', [p.dept, title, p.id]); await this.showCase(p, Number(k.id)); },
    async caseNote(p, m) { app(this, p, 'cases'); const k = await this.caseOf(p, m.id); need(k.state === 'open', 'This case is closed'); this.speak(p); const body = this.mask(para(m.body, CASE.note)); need(body.length > 1, 'Write something'); await this.db.q('INSERT INTO casenotes (case_id, by_id, body) VALUES ($1, $2, $3)', [m.id, p.id, body]); await this.db.q('UPDATE cases SET moved = now() WHERE id = $1', [m.id]); await this.showCase(p, m.id); },
    async casePerson(p, m) {
      app(this, p, 'cases'); const k = await this.caseOf(p, m.id); need(k.state === 'open', 'This case is closed'); need(whole(m.who, 1, 2 ** 31 - 1), 'Type a citizen number'); if (!m.on) await this.db.q('DELETE FROM casepeople WHERE case_id = $1 AND citizen_id = $2', [m.id, m.who]);
      else { await this.citizen(m.who); const [n] = await this.db.q('SELECT count(*)::int AS n FROM casepeople WHERE case_id = $1', [m.id]); need(n.n < CASE.people, `A case holds ${CASE.people} people`); await this.db.q('INSERT INTO casepeople (case_id, citizen_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [m.id, m.who]); } await this.showCase(p, m.id);
    },
    async caseClose(p, m) { app(this, p, 'cases'); const k = await this.caseOf(p, m.id); this.speak(p); const r = this.mask(line(m.result, CASE.title * 2)); need(k.state !== 'open' || r.length > 3, 'Write how it ended'); await this.db.q("UPDATE cases SET state = CASE WHEN state = 'open' THEN 'closed' ELSE 'open' END, result = CASE WHEN state = 'open' THEN $2 ELSE result END, moved = now() WHERE id = $1", [m.id, r]); await this.showCase(p, m.id); },
    async tabReport(p, m) { app(this, p, 'reports'); this.speak(p); const body = this.mask(para(m.body, REPORT)); need(body.length > 4, 'Write a sentence'); need(!(Date.now() - (p.reportAt || 0) < 15000), 'Slow down a little'); p.reportAt = Date.now(); await this.db.q('INSERT INTO teamreports (org, by_id, body) VALUES ($1, $2, $3)', [p.dept, p.id, body]); await this.tabShow(p, 'reports'); },
    // written on the spot, near the citizen, and never twice in ten minutes by the same officer
    async tabCharge(p, m) {
      may(this, p, 'charge'); const hard = typeof m.k === 'string' && Object.hasOwn(SHEET, m.k) && SHEET[m.k]; need(hard || (typeof m.k === 'string' && Object.hasOwn(CHARGES, m.k)), 'Choose what happened'); const q = this.players.get(m.id), c = hard || CHARGES[m.k]; need(q && q !== p && dist(p, q) < CHARGE.r, 'They have to be near you'); need(!q.dept, 'They are on duty. Write a report instead.');
      need(!(q.jail > 0), 'They are in custody already'); const k = `${p.id} ${q.id}${hard ? ` ${m.k}` : ''}`, now = Date.now(); this.charged ||= new Map(); need(!(now - (this.charged.get(k) || 0) < CHARGE.wait * 1000), `You wrote ${q.name} up a moment ago`); this.charged.set(k, now); if (this.charged.size > 2000) this.charged.clear();
      this.offence(q, c.what, c.fine || 0, hard ? c.mins[0] * 60 : 0, p.id); await this.db.q('INSERT INTO lookups (org, citizen_id, about, what) VALUES ($1, $2, $3, $4)', [p.dept, p.id, q.id, `Wrote up: ${c.what}`]); this.toast(q, `Officer ${p.name} wrote you up: ${c.what}`, 'bad'); this.toast(p, hard ? `${q.name} is wanted for it now` : `Written up. You can fine ${q.name} now.`, 'good'); this.send(p, { t: 'tab', app: 'file', data: await this.file(p, q.id) });
    },
    async tabStrike(p, m) {
      may(this, p, 'strike'); const q = this.players.get(m.id); need(q && q !== p, 'They are not in the city'); const w = q.wanted.find((x) => x.at === m.at); need(w, 'That is gone already'); need(!w.jail || w.by, 'What the city has seen itself cannot be struck out'); q.wanted = q.wanted.filter((x) => x !== w); this.me(q); this.all({ t: 'who', who: this.card(q) });
      await this.db.q('INSERT INTO lookups (org, citizen_id, about, what) VALUES ($1, $2, $3, $4)', [p.dept, p.id, q.id, `Struck out: ${w.what}`]); this.toast(q, `Officer ${p.name} struck out: ${w.what}`, 'good'); this.send(p, { t: 'tab', app: 'file', data: await this.file(p, q.id) });
    },
    tabHelp(p) {
      on(p); need(!p.dim, 'Go outside first'); const now = Date.now(); need(!(now - (p.helpAt || 0) < HELP * 1000), 'Your colleagues know already'); p.helpAt = now; const l = this.onDuty(p.dept).filter((q) => q !== p); need(l.length, 'No colleague is on duty right now');
      for (const q of l) { this.toast(q, `${p.name} needs help at ${at(this, p)}`, 'call'); if (!q.task) this.send(q, { t: 'mark', x: p.x, z: p.z, text: `${p.name} needs help` }); } this.toast(p, `${l.length} ${l.length === 1 ? 'colleague knows' : 'colleagues know'} where you are`, 'good');
    },
  },
};
