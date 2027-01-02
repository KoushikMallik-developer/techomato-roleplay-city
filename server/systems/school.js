// City School: teachers hold lessons in Room 1, pupils answer, and a diploma means better pay in that service.
import { PLACES, roomAt } from '../../shared/city.js';
import { COURSES, LESSON as L, MARK, homework } from '../../shared/life.js';
import * as bank from '../bank.js';
import { need, dist, free } from './util.js';

const S = PLACES.school, shuffle = (a) => a.map((v) => [Math.random(), v]).sort((p, q) => p[0] - q[0]).map((v) => v[1]);
const paper = (course, n) => shuffle(COURSES[course].ask).slice(0, n).map(([text, right, ...rest]) => ({ text, right, a: shuffle([right, ...rest]) }));
const inSchool = (p) => ['school', 'college'].includes(roomAt(p.x, p.z)?.room), isCourse = (c) => typeof c === 'string' && Object.hasOwn(COURSES, c);
const methods = {
  learned(p, dept) { return 1 + L.bonus * [...(p.diplomas || [])].filter((c) => COURSES[c].depts.includes(dept)).length; },
  async diploma(p, course) { if (p.diplomas.has(course)) return false; await this.db.q('INSERT INTO diplomas (citizen_id, course) VALUES ($1, $2) ON CONFLICT DO NOTHING', [p.id, course]); p.diplomas.add(course); this.me(p); return true; },
  lessonView(p) { const l = this.lesson; if (!l) return null; const mine = l.pupils.get(p.id); return { course: l.course, by: l.by, byName: l.byName, state: l.state, k: l.k, n: l.ask.length, until: l.until, q: l.state === 'ask' ? { text: l.ask[l.k].text, a: l.ask[l.k].a } : null, in: !!mine, said: mine?.said[l.k] ?? null, right: l.state === 'told' && l.by === p.id ? l.ask[l.k].right : l.state === 'told' ? l.ask[l.k].right : null, pupils: [...l.pupils.values()].map((x) => ({ id: x.id, name: x.name, done: x.said[l.k] !== undefined, good: x.good })) }; },
  tellLesson() { const l = this.lesson; for (const p of this.players.values()) if (l ? p.id === l.by || l.pupils.has(p.id) || inSchool(p) : p.lessonOn) { p.lessonOn = !!l; this.send(p, { t: 'lesson', l: this.lessonView(p) }); } },
  // the time for a question is over, or everyone answered
  closeAsk() { const l = this.lesson, q = l.ask[l.k]; l.state = 'told'; l.until = 0; for (const x of l.pupils.values()) if (x.said[l.k] === q.right) x.good++; this.tellLesson(); },
  async endLesson(why) {
    const l = this.lesson; if (!l) return; this.lesson = null; const t = this.players.get(l.by), full = l.state === 'told' && l.k === l.ask.length - 1; let n = 0;
    for (const x of l.pupils.values()) { const p = this.players.get(x.id); if (!p) continue; if (!full) { this.toast(p, why || 'The lesson is over'); continue; } const ok = x.good >= L.pass; const seen = `${l.by} ${x.id} ${l.course}`; if (x.said.filter((s) => s !== undefined).length >= L.pass && !this.taught.has(seen)) { this.taught.add(seen); n++; } const fresh = ok && (await this.diploma(p, l.course)); this.notice(p, ok ? 'You passed' : 'Not this time', ok ? `${x.good} of ${l.ask.length} right.${fresh ? ` You have the ${COURSES[l.course].name} diploma now.` : ''}` : `${x.good} of ${l.ask.length} right. You need ${L.pass}. Come to the next lesson.`); }
    this.tellLesson(); if (t && full && n) await this.pay(t, 'school', L.base + L.each * n, `Lesson: ${COURSES[l.course].name}`); else if (t) this.toast(t, full ? 'Nobody took part who had not heard this lesson from you today, so there is no pay for it' : why || 'The lesson is over');
  },
};
export default {
  methods,
  start(g) { g.lesson = null; g.taught = new Set(); },
  newDay(g) { g.taught.clear(); },
  async join(g, p) { p.diplomas = new Set((await g.db.q('SELECT course FROM diplomas WHERE citizen_id = $1', [p.id])).map((r) => r.course).filter(isCourse)); p.study = null; p.studied = {}; p.marking = null; },
  me(g, p, m) { m.diplomas = [...p.diplomas]; },
  leave(g, p) { const l = g.lesson; if (!l) return; if (l.by === p.id) g.endLesson('The teacher left').catch((e) => g.log('lesson failed', e)); else if (l.pupils.delete(p.id)) setTimeout(() => g.tellLesson(), 0); },
  offDuty(g, p) { if (g.lesson?.by === p.id) g.endLesson('The teacher went home').catch((e) => g.log('lesson failed', e)); },
  tick(g, now) {
    const l = g.lesson; if (!l || g.tick % 5) return; const t = g.players.get(l.by); if (!t || !inSchool(t)) { l.away ||= now; if (now - l.away > 20000) g.endLesson('The teacher left the room').catch((e) => g.log('lesson failed', e)); } else l.away = 0;
    for (const x of l.pupils.values()) { const p = g.players.get(x.id); if (p && !inSchool(p)) { l.pupils.delete(x.id); g.send(p, { t: 'lesson', l: null }); g.tellLesson(); } }
    if (g.lesson !== l) return; // it has just ended
    if (l.state === 'ask' && (now > l.until || (l.pupils.size && [...l.pupils.values()].every((x) => x.said[l.k] !== undefined)))) g.closeAsk();
  },
  actions: {
    lessonStart(p, m) { need(p.dept === 'school', 'Go on duty as a teacher first'); need(dist(p, S.board) < 7, 'Stand at the blackboard in Room 1'); need(isCourse(m.course), 'Choose a course'); need(!this.lesson, 'A lesson is going on already'); this.lesson = { course: m.course, by: p.id, byName: p.name, state: 'open', k: -1, ask: paper(m.course, L.ask), pupils: new Map(), until: 0 }; this.tellLesson(); this.all({ t: 'toast', text: `${p.name} starts a lesson at City School: ${COURSES[m.course].name}`, kind: 'call' }, p); },
    lessonNext(p) { const l = this.lesson; need(l && l.by === p.id, 'This is not your lesson'); need(l.state !== 'ask', 'Let them answer first'); if (l.k + 1 >= l.ask.length) return this.endLesson(); l.k++; l.state = 'ask'; l.until = Date.now() + L.secs * 1000; this.tellLesson(); return null; },
    lessonStop(p) { need(this.lesson?.by === p.id, 'This is not your lesson'); return this.endLesson('The teacher ended the lesson'); },
    lessonJoin(p) { const l = this.lesson; need(l, 'There is no lesson right now'); need(l.by !== p.id && !p.dept, 'Not while you are on duty'); need(inSchool(p), 'Go into Room 1'); need(l.state === 'open', 'This lesson has started already. Wait for the next one.'); need(l.pupils.size < L.seats, 'Every seat is taken'); l.pupils.set(p.id, { id: p.id, name: p.name, said: [], good: 0 }); const i = l.pupils.size - 1, s = S.seats[i]; this.place(p, s.x, s.z, Math.PI); p.a = 'sit'; this.send(p, { t: 'pose', a: 'sit' }); this.tellLesson(); },
    lessonSay(p, m) { const l = this.lesson, x = l?.pupils.get(p.id); need(x && l.state === 'ask', 'There is no question right now'); need(x.said[l.k] === undefined, 'You have answered'); need(l.ask[l.k].a.includes(m.a), 'Choose an answer'); x.said[l.k] = m.a; this.tellLesson(); },
    // learning alone, when no teacher is there
    async study(p, m) { free(p); need(isCourse(m.course), 'Choose a course'); need(inSchool(p), 'Go into City School or City College'); need(!p.diplomas.has(m.course), 'You have that diploma'); const wait = L.wait * 1000 - (Date.now() - (p.studied[m.course] || 0)); need(wait <= 0, `Read your notes again. You can try in ${Math.ceil(wait / 60000)} minutes.`); p.money = await bank.fee(this.db, p.id, L.fee, `Exam: ${COURSES[m.course].name}`); p.study = { course: m.course, ask: paper(m.course, L.ask) }; p.studied[m.course] = Date.now(); this.me(p); this.send(p, { t: 'study', course: m.course, list: p.study.ask.map(({ text, a }) => ({ text, a })) }); },
    async studyDone(p, m) { const s = p.study; need(s && Array.isArray(m.a), 'Start the exam first'); need(inSchool(p), 'Stay in the school'); p.study = null; const good = s.ask.filter((q, k) => m.a[k] === q.right).length, ok = good >= L.alone; if (ok) await this.diploma(p, s.course); this.send(p, { t: 'studyDone', course: s.course, ok, good, n: s.ask.length, wrong: s.ask.filter((q, k) => m.a[k] !== q.right).map((q) => ({ text: q.text, right: q.right })) }); },
    markNext(p) { need(p.dept === 'school', 'Go on duty as a teacher first'); need(dist(p, S.desk) < 5, 'Sit down at a teacher\'s desk'); p.marking = { at: Date.now(), list: Array.from({ length: MARK.sheets }, () => homework()) }; this.send(p, { t: 'marking', list: p.marking.list.map(({ text, said }) => ({ text, said })) }); },
    async markDone(p, m) { const k = p.marking; need(k && p.dept === 'school' && Array.isArray(m.a), 'Take the answer book first'); need(Date.now() - k.at > 4000, 'Read them first'); need(dist(p, S.desk) < 6, 'Go back to the desk'); p.marking = null; const good = k.list.filter((x, i) => m.a[i] === x.ok).length, ok = good === k.list.length; this.send(p, { t: 'markDone', ok, good, n: k.list.length }); if (ok) await this.pay(p, 'school', MARK.pay, 'Answer book checked', 15); },
  },
};
