// The Sports Ground: football with a ball the server moves, laps against the clock, and races for events.
import { PLACES, LAND } from '../../shared/city.js';
import { PITCH, pitchAt, onPitch, TEAMS, TRACK, STREETS } from '../../shared/life.js';
import { need, dist, r2, free } from './util.js';

const KEYS = Object.keys(TEAMS), add = (g, id, set) => g.db.q(`INSERT INTO sport (citizen_id) VALUES ($1) ON CONFLICT DO NOTHING`, [id]).then(() => g.db.q(`UPDATE sport SET ${set} WHERE citizen_id = $1`, [id])).catch((e) => g.log('sport record failed', e.message));
const near = (p, m = 60) => { const [a, b] = onPitch(p.x, p.z); return Math.abs(a) < PITCH.w + m && Math.abs(b) < PITCH.d + m; }, LOW = 0.12; // the ball's middle above the grass
const COURSES = { run: { ...TRACK, name: 'Lap' }, race: { ...STREETS, name: 'Street race' } };
const methods = {
  /* ---------- football ---------- */
  teamOf(p) { return this.match && KEYS.find((k) => this.match[k].has(p.id)); },
  matchView() { const m = this.match; return m && { state: m.state, score: m.score, until: m.until, red: [...m.red], blue: [...m.blue] }; },
  tellMatch() { const v = this.matchView(); this.all({ t: 'match', m: v }); },
  openMatch(secs = 25) { if (!this.match) { this.match = { state: 'wait', red: new Set(), blue: new Set(), score: { red: 0, blue: 0 }, until: Date.now() + secs * 1000, ball: { x: PITCH.x, z: PITCH.z, y: LOW, vx: 0, vz: 0, vy: 0 }, goals: {} }; } return this.match; },
  kickOff() { const m = this.match; Object.assign(m.ball, { x: PITCH.x, z: PITCH.z, y: LOW, vx: 0, vz: 0, vy: 0, last: null }); for (const [k, s] of [['red', -1], ['blue', 1]]) [...m[k]].forEach((id, i) => { const p = this.players.get(id); if (p) { const q = pitchAt(s * (6 + Math.floor(i / 3) * 4), ((i % 3) - 1) * 5); this.place(p, q.x, q.z, PITCH.h - (s * Math.PI) / 2); } }); m.free = Date.now() + 1500; for (const k of KEYS) for (const id of m[k]) { const p = this.players.get(id); if (p) p.still = m.free; } },
  startMatch() { const m = this.match; m.state = 'play'; m.until = Date.now() + PITCH.secs * 1000; this.kickOff(); for (const k of KEYS) for (const id of m[k]) { const p = this.players.get(id); if (p) { this.toast(p, `Kick-off. You play for ${TEAMS[k].name}.`, 'good'); add(this, id, 'games = games + 1'); } } this.tellMatch(); },
  outOfMatch(p, why) { const k = this.teamOf(p); if (!k) return; this.match[k].delete(p.id); if (why) this.toast(p, why); this.all({ t: 'who', who: this.card(p) }); this.me(p); const m = this.match; if (m.state === 'play' && (!m.red.size || !m.blue.size)) this.endMatch('The other team left'); else this.tellMatch(); },
  endMatch(why) {
    const m = this.match; if (!m) return; this.match = null; const { red, blue } = m.score, win = m.state !== 'play' || red === blue ? null : red > blue ? 'red' : 'blue', ids = [...m.red, ...m.blue];
    if (win) for (const id of m[win]) add(this, id, 'wins = wins + 1'); for (const id of ids) { const p = this.players.get(id); if (!p) continue; if (m.state === 'play') this.notice(p, win ? `${TEAMS[win].name} wins ${red} : ${blue}` : `A draw, ${red} : ${blue}`, `${why ? `${why}. ` : ''}${m.goals[id] ? `You scored ${m.goals[id]}.` : 'Well played.'}`); else this.toast(p, why || 'The match is off'); this.all({ t: 'who', who: this.card(p) }); this.me(p); } this.tellMatch(); this.sportDone?.('football', win ? [...m[win]] : []);
  },
  runBall(dt, now) {
    const m = this.match, b = m.ball, W = PITCH.w, D = PITCH.d; for (const k of KEYS) for (const id of m[k]) {
      const p = this.players.get(id); if (!p) continue; const vx = p.ox === undefined ? 0 : (p.x - p.ox) / dt, vz = p.oz === undefined ? 0 : (p.z - p.oz) / dt; p.ox = p.x; p.oz = p.z; if (now < m.free || p.downed || b.y > 0.9) continue; const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz), sp = Math.min(8, Math.hypot(vx, vz));
      if (d < 0.75 && !(p.kicked > now)) { const ux = sp > 0.5 ? vx / Math.hypot(vx, vz) : dx / (d || 1), uz = sp > 0.5 ? vz / Math.hypot(vx, vz) : dz / (d || 1); b.vx = ux * (sp * 1.25 + 0.8); b.vz = uz * (sp * 1.25 + 0.8); b.last = id; } // running into it takes it along
    }
    b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt; b.vy -= 14 * dt; if (b.y < 0.12) { b.y = 0.12; b.vy = b.vy < -2 ? -b.vy * 0.5 : 0; } const f = Math.exp(-(b.y > 0.2 ? 0.15 : 0.85) * dt); b.vx *= f; b.vz *= f; if (Math.hypot(b.vx, b.vz) < 0.15) b.vx = b.vz = 0;
    const [lx, lz] = onPitch(b.x, b.z); if (Math.abs(lx) > W && Math.abs(lz) < PITCH.goal && b.y < PITCH.goalH) { const k = lx > 0 ? 'red' : 'blue', p = this.players.get(b.last), own = p && !m[k].has(p.id); m.score[k]++; if (p && !own) { m.goals[p.id] = (m.goals[p.id] || 0) + 1; add(this, p.id, 'goals = goals + 1'); } this.all({ t: 'goal', team: k, by: p ? `${p.name}${own ? ' (own goal)' : ''}` : null, score: m.score }); this.kickOff(); this.tellMatch(); return; }
    // boards around the pitch keep the game going
    const c = Math.cos(PITCH.h), n = Math.sin(PITCH.h), over = Math.abs(lx) > W + 0.2, wide = Math.abs(lz) > D + 0.2; if (over || wide) { let u = b.vx * c - b.vz * n, v = b.vx * n + b.vz * c; if (over) u *= -0.55; if (wide) v *= -0.55; b.vx = u * c + v * n; b.vz = -u * n + v * c; const q = pitchAt(over ? Math.sign(lx) * W : lx, wide ? Math.sign(lz) * D : lz); b.x = q.x; b.z = q.z; }
  },
  /* ---------- races ---------- */
  startRace(p, kind, at, id = null) { const C = COURSES[kind]; p.race = { kind, k: 0, at, id, n: C.points.length }; if (at > Date.now()) p.still = at; this.me(p); },
  runRace(p, now) {
    const r = p.race, C = COURSES[r.kind], q = C.points[r.k]; if (now < r.at) return; const wrong = p.downed || p.jail > 0 || p.cuffed || (r.kind === 'run' ? p.car : now - (r.out ||= now) > 25000); if (p.car && r.kind === 'race') r.out = now; if (r.kind === 'run') r.out = now; if (wrong || now - r.at > 480000) { this.endRace(p, null); return; }
    if (dist(p, q) > C.r) return; r.k++; if (r.k === C.points.length) this.endRace(p, (now - r.at) / 1000); else this.me(p);
  },
  endRace(p, secs) {
    const r = p.race; if (!r) return; p.race = null; p.still = 0; if (secs === null) this.toast(p, 'You are out of the race', 'bad'); else { const col = r.kind === 'run' ? 'lap' : 'street'; this.toast(p, `${COURSES[r.kind].name}: ${secs.toFixed(1)} seconds`, 'good'); add(this, p.id, `${col} = LEAST(COALESCE(${col}, 1e9), ${Number(secs.toFixed(2))})`); } this.me(p); this.raceDone?.(p, r, secs);
  },
};
export default {
  methods,
  start(g) { g.match = null; },
  join(g, p) { p.race = null; p.still = 0; },
  hello(g, p, o) { o.match = g.matchView(); },
  card(g, p, c) { const t = g.teamOf(p); if (t) c.team = t; },
  me(g, p, m) { m.team = g.teamOf(p) || null; const r = p.race; m.race = r ? { kind: r.kind, k: r.k, n: r.n, at: r.at, next: COURSES[r.kind].points[r.k] } : null; },
  leave(g, p) { if (g.teamOf(p)) g.outOfMatch(p); if (p.race) { const r = p.race; p.race = null; g.raceDone?.(p, r, null); } },
  tick(g, now, dt) {
    for (const p of g.players.values()) if (p.race) g.runRace(p, now); const m = g.match; if (!m) return;
    if (m.state === 'wait') { if (now > m.until) { if (m.red.size && m.blue.size) g.startMatch(); else if (now > m.until + 60000 || !(m.red.size + m.blue.size)) g.endMatch('Not enough players came'); } return; }
    if (g.tick % 10 === 0) for (const k of KEYS) for (const id of m[k]) { const p = g.players.get(id); if (!p || p.car || p.downed || p.jail > 0 || !near(p, 22)) { if (p) g.outOfMatch(p, 'You left the pitch, so you are out of the match'); if (g.match !== m) return; } }
    if (now > m.until) { g.endMatch(''); return; } g.runBall(Math.max(0.02, dt), now); if (g.match === m) { const s = JSON.stringify({ t: 'ball', b: [r2(m.ball.x), r2(PITCH.y + m.ball.y - LAND), r2(m.ball.z)], now }); for (const p of g.players.values()) if (near(p) && p.ws?.readyState === 1) p.ws.send(s); }
  },
  actions: {
    joinMatch(p, m) {
      if (m.on === false) { need(this.teamOf(p), 'You are not in the match'); this.outOfMatch(p, 'You left the match'); return; } free(p); need(!p.dept, 'Go off duty first'); need(!p.race, 'Finish your race first'); need(!this.teamOf(p), 'You are in the match already'); need(dist(p, PLACES.sports.duty) < 60, 'Come to the Sports Ground'); const g = this.openMatch(), t = g.red.size <= g.blue.size ? 'red' : 'blue'; need(g.red.size + g.blue.size < PITCH.max, 'Both teams are full'); g[t].add(p.id); this.all({ t: 'who', who: this.card(p) }); this.me(p); this.tellMatch();
      this.toast(p, g.state === 'play' ? `You play for ${TEAMS[t].name}. The match is on.` : `You play for ${TEAMS[t].name}. ${g.red.size && g.blue.size ? 'It starts in a moment.' : 'Waiting for one more player.'}`, 'good'); if (g.state === 'play') { const q = pitchAt(t === 'red' ? -8 : 8, 0); this.place(p, q.x, q.z, PITCH.h + (t === 'red' ? Math.PI / 2 : -Math.PI / 2)); } else if (g.red.size && g.blue.size && g.until < Date.now()) g.until = Date.now() + 8000;
    },
    // the ball flies where you look
    kick(p, m) { const g = this.match, b = g?.ball; if (!b || g.state !== 'play' || !this.teamOf(p) || Date.now() < g.free || dist(p, b) > PITCH.kick || b.y > 1.6) return; const h = Number.isFinite(m.h) ? m.h : p.h, up = Math.max(0, Math.min(1, Number(m.up) || 0)), v = 16; b.vx = Math.sin(h) * v; b.vz = Math.cos(h) * v; b.vy = 1.5 + up * 5; b.last = p.id; p.kicked = Date.now() + 350; },
    lap(p) { free(p); need(!this.teamOf(p) && !p.race, 'One thing at a time'); const s = TRACK.points.at(-1), a = TRACK.points[0]; need(dist(p, PLACES.sports.duty) < 60, 'Come to the Sports Ground'); this.place(p, s.x, s.z, Math.atan2(a.x - s.x, a.z - s.z)); this.startRace(p, 'run', Date.now() + 3500); },
    raceStop(p) { need(p.race, 'You are not in a race'); this.endRace(p, null); },
    async board(p) { const l = (o, w) => this.db.q(`SELECT s.citizen_id AS id, c.name, ${o} AS v FROM sport s JOIN citizens c ON c.id = s.citizen_id WHERE ${o} ${w} LIMIT 8`); this.send(p, { t: 'board', lap: await l('lap', 'IS NOT NULL ORDER BY lap'), street: await l('street', 'IS NOT NULL ORDER BY street'), goals: await l('goals', '> 0 ORDER BY goals DESC'), wins: await l('wins', '> 0 ORDER BY wins DESC'), medals: await l('medals', '> 0 ORDER BY medals DESC') }); },
  },
};
export { COURSES };
