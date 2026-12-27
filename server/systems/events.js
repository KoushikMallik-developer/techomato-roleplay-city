// What is on in the city: parties, meetings, matches and races that citizens or the mayor plan, and a few the city holds by itself.
import { EVENTS, EVENT, STREETS, TRACK, whereOf } from '../../shared/life.js';
import { homeGate } from '../../shared/homes.js';
import * as bank from '../bank.js';
import { need, dist, line, whole, free, pickOf } from './util.js';
import { act, log, targetOf } from './staff.js';

const OWN = [['run', 'City run'], ['football', 'Football for everyone'], ['race', 'Around the centre'], ['party', 'Music in the park']];
const methods = {
  eventList() { return this.events.map((e) => ({ id: e.id, kind: e.kind, name: e.name, place: e.place, by: e.by, byName: e.byName, plot: e.plot, at: e.at, state: e.state, until: e.until, n: e.going.size, going: [...e.going].slice(0, 60) })); },
  tellEvents() { this.all({ t: 'events', list: this.eventList() }); },
  spotOfEvent(e) { if (e.kind !== 'race' && e.place === 'home') return homeGate(e.plot); const w = whereOf(e); return { x: w.x, z: w.z }; },
  async addEvent({ by, kind, name, place, at }) { const p = by && this.players.get(by), [r] = await this.db.q('INSERT INTO events (by_id, kind, name, place, at) VALUES ($1, $2, $3, $4, $5) RETURNING id', [by || null, kind, name, place, new Date(at)]); this.events.push({ id: Number(r.id), by: by || null, byName: p?.name || null, plot: p?.plot ?? null, kind, name, place, at, state: 'planned', until: 0, going: new Set(by ? [by] : []) }); this.events.sort((a, b) => a.at - b.at); this.tellEvents(); return r.id; },
  closeEvent(e, state) { this.events = this.events.filter((x) => x !== e); this.db.q('UPDATE events SET state = $2 WHERE id = $1', [e.id, state]).catch((x) => this.log('event failed', x.message)); this.tellEvents(); },
  openEvent(e, now) {
    e.state = 'on'; e.until = now + EVENTS[e.kind].mins * 60000; const w = e.kind !== 'race' && e.place === 'home' ? `${e.byName}'s home` : whereOf(e).name; this.all({ t: 'announce', text: `${e.name} starts now: ${EVENTS[e.kind].name.toLowerCase()}, ${w}`, from: e.byName || 'The city' }); this.db.q("UPDATE events SET state = 'on' WHERE id = $1", [e.id]).catch(() => {});
    if (e.kind === 'football') { const m = this.openMatch(70); m.event = e.id; } if (e.kind === 'run' || e.kind === 'race') { e.start = now + 45000; e.in = new Set(); e.done = []; } this.tellEvents();
  },
  // everybody who came to the line starts at the same moment
  startEvent(e) {
    const s = e.kind === 'run' ? TRACK.points.at(-1) : STREETS.start, l = [...this.players.values()].filter((p) => dist(p, s) < 45 && !p.race && !p.downed && !(p.jail > 0) && !p.dept && !this.teamOf(p) && (e.kind === 'run' ? !p.car : p.car && p.seat === 0)); e.start = 0; if (!l.length) { this.all({ t: 'toast', text: `Nobody came to ${e.name}`, kind: 'info' }); this.closeEvent(e, 'done'); return; }
    const at = Date.now() + 5000, a = TRACK.points[0]; l.forEach((p, i) => { e.in.add(p.id); if (e.kind === 'run') this.place(p, s.x + (i % 4) * 0.9 - 1.3, s.z + Math.floor(i / 4) * 1.1, Math.atan2(a.x - s.x, a.z - s.z)); this.startRace(p, e.kind, at, e.id); }); this.tellEvents();
  },
  raceDone(p, r, secs) { const e = r.id && this.events.find((x) => x.id === r.id); if (!e?.in) return; e.in.delete(p.id); if (secs !== null) { e.done.push(p.id); this.near(p, `${p.name} finishes ${e.name} as number ${e.done.length}: ${secs.toFixed(1)} seconds`); } e.size = Math.max(e.size || 0, e.in.size + e.done.length); if (!e.in.size) this.prizes(e).catch((x) => this.log('prizes failed', x)); },
  near(p, text) { for (const q of this.players.values()) if (dist(p, q) < 160) this.toast(q, text, 'good'); },
  async prizes(e) { const win = e.done.slice(0, 3); this.closeEvent(e, 'done'); const paid = (e.size || 0) >= EVENT.prizeFrom; for (const [i, id] of win.entries()) { const q = this.players.get(id), sum = paid ? EVENT.prize[i] : 0; if (sum) { const m = await bank.prize(this.db, id, sum, `${i + 1}. place: ${e.name}`); if (q) { q.money = m; this.me(q); } } await this.db.q('INSERT INTO sport (citizen_id, medals) VALUES ($1, 1) ON CONFLICT (citizen_id) DO UPDATE SET medals = sport.medals + 1', [id]); await this.tell(id, `${['First', 'Second', 'Third'][i]} place`, `${e.name}. You get a medal${sum ? ` and ${sum}` : ''}.`); } },
  sportDone() { const e = this.events.find((x) => x.kind === 'football' && x.state === 'on'); if (e) this.closeEvent(e, 'done'); },
};
export default {
  methods,
  async start(g) { await g.db.q("UPDATE events SET state = 'missed' WHERE state = 'on' OR (state = 'planned' AND at < now() - interval '10 minutes')"); g.events = (await g.db.q("SELECT e.*, c.name AS by_name, p.idx FROM events e LEFT JOIN citizens c ON c.id = e.by_id LEFT JOIN plots p ON p.idx = c.home WHERE e.state = 'planned' ORDER BY e.at LIMIT 50")).filter((r) => EVENTS[r.kind]).map((r) => ({ id: Number(r.id), by: r.by_id, byName: r.by_name, plot: r.idx, kind: r.kind, name: r.name, place: r.place, at: +new Date(r.at), state: 'planned', until: 0, going: new Set() })); g.nextOwn = Date.now() + 15 * 60000; },
  hello(g, p, o) { o.events = g.eventList(); },
  tick(g, now) {
    if (g.tick % 10) return;
    for (const e of [...g.events]) {
      if (e.state === 'planned' && !e.told && e.at - now < 300000 && e.at > now) { e.told = 1; for (const id of e.going) { const p = g.players.get(id); if (p) g.toast(p, `${e.name} starts in ${Math.max(1, Math.round((e.at - now) / 60000))} minutes`, 'call'); } }
      if (e.state === 'planned' && now >= e.at) { if ((e.kind === 'football' && g.match) || (EVENTS[e.kind].at === 'sports' && g.events.some((x) => x !== e && x.state === 'on' && EVENTS[x.kind].at === 'sports'))) { e.at = now + 120000; continue; } g.openEvent(e, now); }
      if (e.state === 'on' && e.start && now > e.start) g.startEvent(e); if (e.state === 'on' && now > e.until && g.events.includes(e)) { if (e.in?.size) for (const id of [...e.in]) { const p = g.players.get(id); if (p?.race) g.endRace(p, null); else e.in.delete(id); } if (g.events.includes(e)) g.closeEvent(e, 'done'); }
    }
    if (now > g.nextOwn) { g.nextOwn = now + 40 * 60000; if (g.players.size > 1 && !g.events.length) { const [kind, name] = pickOf(OWN); g.addEvent({ kind, name, place: kind === 'party' ? 'park' : EVENTS[kind].at || 'park', at: now + 6 * 60000 }).then(() => g.all({ t: 'toast', text: `In 6 minutes: ${name}. See Events on your phone.`, kind: 'call' })).catch((e) => g.log('event failed', e)); } }
  },
  actions: {
    async eventMake(p, m) {
      need(typeof m.kind === 'string' && Object.hasOwn(EVENTS, m.kind), 'Choose what it is'); const K = EVENTS[m.kind], place = K.spots ? m.place : K.at || 'street'; need(!K.spots || K.spots.includes(place), 'Choose a place'); const name = line(m.name, 40); need(/^[\p{L}\p{M}\p{N}' .,!?&:-]{3,40}$/u.test(name) && this.mask(name) === name, 'Event names are 3 to 40 letters or numbers'); need(whole(m.mins, EVENT.minWait, EVENT.maxWait), 'It can start in 2 minutes to 24 hours'); this.speak(p); need(p.role !== 'citizen' || !this.events.some((e) => e.by === p.id), 'You have planned one already'); need(this.events.length < 30, 'The calendar is full'); need(!(p.jail > 0), 'Not right now');
      const at = Date.now() + m.mins * 60000, free_ = this.mayor?.id === p.id; if (!free_) p.money = await bank.fee(this.db, p.id, EVENT.fee, `Event: ${name}`, 'events'); await this.addEvent({ by: p.id, kind: m.kind, name, place, at }); this.me(p); this.toast(p, `${name} is in the calendar`, 'good');
    },
    async eventDrop(p, m) {
      const e = this.events.find((x) => x.id === m.id), drop = () => { need(this.events.includes(e) && e.state === 'planned', 'It has started already'); this.closeEvent(e, 'dropped'); }; need(e && (e.by === p.id || p.role !== 'citizen'), 'That is not your event');
      if (e.by === p.id) drop(); else await act(this, p, 'event', async () => { if (e.by) await targetOf(this, p, e.by); drop(); await log(this, p, e.by || null, 'called off an event', e.name); });
      for (const id of e.going) { const q = this.players.get(id); if (q && q !== p) this.toast(q, `${e.name} is called off`, 'bad'); } this.toast(p, 'The event is called off'); },
    eventJoin(p, m) { const e = this.events.find((x) => x.id === m.id); need(e, 'That event is over'); if (m.on) e.going.add(p.id); else e.going.delete(p.id); this.tellEvents(); },
    // a ride to the place, a little before and while it is on
    async eventGo(p, m) { free(p); need(!p.dept, 'Go off duty first'); const e = this.events.find((x) => x.id === m.id); need(e, 'That event is over'); need(e.state === 'on' || e.at - Date.now() < 600000, 'Come back ten minutes before it starts'); const s = this.spotOfEvent(e); if (e.place === 'home') { const d = await this.plotData(e.plot); d.guests ||= new Set(); d.guests.add(p.id); this.tellPlot(d); } p.money = await bank.fee(this.db, p.id, 5, 'Taxi', 'transport'); this.place(p, s.x + (Math.random() - 0.5) * 5, s.z + (Math.random() - 0.5) * 3); e.going.add(p.id); this.me(p); this.tellEvents(); if (e.kind === 'race') this.toast(p, 'Call your car with V and wait at the line', 'info'); },
  },
};
