// The phone and the front door: friends, messages, shared homes, invitations, and a new look.
import { PLACES, plotAt, plotInfo, toLocal, roomAt } from '../../shared/city.js';
import { homeShape } from '../../shared/build.js';
import { goodLook } from '../../shared/looks.js';
import { canWear } from '../../shared/clothes.js';
import { give } from './goods.js';
import { HOME, NEW_LOOK } from '../../shared/life.js';
import { isFlat, flatOf, flatDim, houseDim, homeInfo, homeGate, isGarage } from '../../shared/homes.js';
import * as bank from '../bank.js';
import { need, dist, line, free } from './util.js';

const KEEP = 30; // days a message is kept
const isId = (v) => Number.isInteger(v) && v > 0 && v < 2e9;
const row = (m) => ({ id: Number(m.id), from: m.from_id, to: m.to_id, text: m.body, at: +new Date(m.at) });
const methods = {
  /* ---------- homes ---------- */
  mayEnter(p, d) { const home = this.livesIn(d); return !d.locked || home === p.id || p.keys?.has(d.idx) || !!d.guests?.has(p.id) || (!home && isFlat(d.idx)) || (this.tolet.has(d.idx) && !this.leaseOn(d.idx)) || (p.dept === 'medical' && !isFlat(d.idx) && [...this.players.values()].some((q) => q.downed && q.dim === houseDim(d.idx))) || (p.dept === 'police' && !!this.players.get(home)?.wanted.some((w) => w.jail)); },
  // what one citizen sees of a home: `locked` is about them, `lock` is the state of the door
  plotFor(p, d) { const { guests, mates, shape, walls, wallsOf, steps, stepsOf, plan, planOf, outer, ...o } = d, home = this.livesIn(d), l = this.leaseOn(d.idx), near = home === p.id || !!p.keys?.has(d.idx), know = l && (near || d.owner === p.id); return { ...o, tenant: know ? l.tenant : null, tenantName: know ? l.tenantName : null, tolet: this.tolet.get(d.idx)?.rent || null, lot: this.lotFor(d.idx), locked: !this.mayEnter(p, d), lock: d.locked, mates: near ? mates || [] : [], guests: home === p.id && guests ? [...guests] : [], build: home === p.id || !!p.keys?.get(d.idx)?.build }; },
  tellPlot(d) { for (const p of this.players.values()) { const { pieces, ...o } = this.plotFor(p, d); this.send(p, { t: 'plotInfo', ...o }); } },
  async loadMates(d) { d.mates = await this.db.q('SELECT k.citizen_id AS id, k.build, c.name FROM homekeys k JOIN citizens c ON c.id = k.citizen_id WHERE k.plot = $1 ORDER BY c.id', [d.idx]); d.shape = undefined; return d; },
  // a closed front door is closed on the server too: nobody steps through a wall of a locked home
  mayPass(p, m) {
    const idx = plotAt(m.x, m.z); if (idx < 0) return true; const d = this.plots.get(idx); if (!d || typeof d.then === 'function' || !d.locked || !d.pieces?.length || this.mayEnter(p, d)) return true;
    if (d.wallsOf !== d.pieces) { d.wallsOf = d.pieces; d.walls = homeShape(d.pieces, true).solid.filter((s) => s.y1 - s.y0 > 2.5); } const q = plotInfo(idx), [ax, az] = toLocal(q, p.x, p.z), [bx, bz] = toLocal(q, m.x, m.z), y = Math.max(0, (Number.isFinite(m.y) ? m.y : p.y) - q.y + 0.48);
    for (const w of d.walls) { if (y < w.y0 || y > w.y1) continue; const along = w.x1 - w.x0 > w.z1 - w.z0, c = along ? (w.z0 + w.z1) / 2 : (w.x0 + w.x1) / 2, a = along ? az : ax, b = along ? bz : bx; if (a >= c === b >= c || Math.max(w.x1 - w.x0, w.z1 - w.z0) < 1.5) continue; const f = (c - a) / (b - a), u = along ? ax + (bx - ax) * f : az + (bz - az) * f, m0 = along ? (w.x0 + w.x1) / 2 : (w.z0 + w.z1) / 2; if (Math.abs(u - m0) < 0.7) return false; }
    return true;
  },
  /* ---------- friends ---------- */
  friendsOf(p) { return [...p.friends.values()].map((f) => { const q = this.players.get(f.id); return { ...f, on: !!q, dept: q?.dept || null, place: null }; }); },
  async phone(p) {
    const threads = await this.db.q('SELECT DISTINCT ON (other) other AS id, c.name, m.body, m.at, m.from_id FROM (SELECT *, CASE WHEN from_id = $1 THEN to_id ELSE from_id END AS other FROM messages WHERE from_id = $1 OR to_id = $1) m JOIN citizens c ON c.id = m.other ORDER BY other, m.id DESC', [p.id]), fresh = Object.fromEntries((await this.db.q('SELECT from_id, count(*)::int AS n FROM messages WHERE to_id = $1 AND NOT seen GROUP BY from_id', [p.id])).map((r) => [r.from_id, r.n]));
    this.send(p, { t: 'phone', friends: this.friendsOf(p), threads: threads.map((r) => ({ id: r.id, name: r.name, text: r.body.slice(0, 60), mine: r.from_id === p.id, at: +new Date(r.at), fresh: fresh[r.id] || 0, on: this.players.has(r.id) })).sort((a, b) => b.at - a.at).slice(0, 60), invites: [...p.invites.values()], onlyFriends: p.dmFriends });
  },
  async citizen(id) { need(isId(id), 'Enter a citizen number'); const q = this.players.get(id); if (q) return q; const [c] = await this.db.q('SELECT id, name, dm_friends FROM citizens WHERE id = $1 AND NOT closed', [id]); need(c, 'There is no citizen with that number'); return { id: c.id, name: c.name, dmFriends: c.dm_friends, away: true }; },
};
export default {
  methods,
  async join(g, p, c) {
    p.dmFriends = c.dm_friends; p.invites = new Map();
    p.friends = new Map((await g.db.q('SELECT f.citizen_id, f.other, f.ok, a.name AS an, b.name AS bn FROM friends f JOIN citizens a ON a.id = f.citizen_id JOIN citizens b ON b.id = f.other WHERE f.citizen_id = $1 OR f.other = $1', [p.id])).map((r) => { const mine = r.citizen_id === p.id, id = mine ? r.other : r.citizen_id; return [id, { id, name: mine ? r.bn : r.an, state: r.ok ? 'ok' : mine ? 'asked' : 'asks' }]; }));
    p.keys = new Map((await g.db.q('SELECT k.plot, k.build, p.citizen_id AS owner, p.name, c.name AS owner_name FROM homekeys k JOIN plots p ON p.idx = k.plot JOIN citizens c ON c.id = p.citizen_id WHERE k.citizen_id = $1', [p.id])).map((r) => [r.plot, { build: r.build, owner: r.owner, name: r.name || `${r.owner_name}'s home` }]));
    const [n] = await g.db.q('SELECT count(*)::int AS n FROM messages WHERE to_id = $1 AND NOT seen', [p.id]); p.unread = n.n;
  },
  entered(g, p) { for (const f of p.friends.values()) { const q = f.state === 'ok' && g.players.get(f.id); if (q) g.toast(q, `Your friend ${p.name} is in the city`); } },
  me(g, p, m) { m.unread = p.unread; m.homes = [...p.keys].map(([plot, k]) => ({ plot, ...k, address: homeInfo(plot).address })); m.asks = [...p.friends.values()].filter((f) => f.state === 'asks').length + p.invites.size; },
  leave(g, p) { for (const i of p.lives) { const d = g.plots.get(i); if (d?.guests?.size) { d.guests.clear(); g.tellPlot(d); } } for (const q of g.plots.values()) if (q.guests?.delete?.(p.id)) g.tellPlot(q); },
  tick(g) { if (g.tick % 36000 === 100) g.db.q(`DELETE FROM messages WHERE at < now() - interval '${KEEP} days'`).catch((e) => g.log('clean up failed', e.message)); },
  actions: {
    phone(p) { return this.phone(p); },
    async dm(p, m) {
      const now = Date.now(); p.chat = p.chat.filter((t) => now - t < 10000); need(p.chat.length < 6, 'Slow down a little'); this.speak(p); const text = this.mask(line(m.text, 300)); need(text, 'Write something'); const q = await this.citizen(m.to); need(q.id !== p.id, 'That is you'); p.chat.push(now);
      const friend = p.friends.get(q.id)?.state === 'ok', [b] = await this.db.q('SELECT 1 AS x FROM blocks WHERE (citizen_id = $1 AND other = $2) OR (citizen_id = $2 AND other = $1)', [p.id, q.id]); need(!b && (friend || !q.dmFriends), `${q.name} cannot be reached`);
      const news = p.strangers ||= new Map(); if (!friend) { for (const [k, t] of news) if (now - t > 3600e3) news.delete(k); need(news.has(q.id) || news.size < 10, 'You wrote to many new people. Try again later.'); news.set(q.id, now); }
      const [r] = await this.db.q('INSERT INTO messages (from_id, to_id, body) VALUES ($1, $2, $3) RETURNING *', [p.id, q.id, text]), out = { t: 'dm', m: row(r), name: p.name, toName: q.name }; this.send(p, out); if (!q.away) { q.unread++; this.send(q, out); this.me(q); } for (const w of q.away ? [p] : [p, q]) { w.heard.push({ at: now, id: p.id, name: p.name, ch: 'dm', to: q.id, text }); if (w.heard.length > 80) w.heard.shift(); }
    },
    async dmOpen(p, m) { const q = await this.citizen(m.id); const l = await this.db.q('SELECT * FROM messages WHERE LEAST(from_id, to_id) = LEAST($1::int, $2::int) AND GREATEST(from_id, to_id) = GREATEST($1::int, $2::int) ORDER BY id DESC LIMIT 60', [p.id, q.id]); await this.db.q('UPDATE messages SET seen = true WHERE to_id = $1 AND from_id = $2 AND NOT seen', [p.id, q.id]); const [n] = await this.db.q('SELECT count(*)::int AS n FROM messages WHERE to_id = $1 AND NOT seen', [p.id]); if (p.unread !== n.n) { p.unread = n.n; this.me(p); } this.send(p, { t: 'dms', id: q.id, name: q.name, on: !q.away, list: l.reverse().map(row) }); },
    async dmFriends(p, m) { p.dmFriends = !!m.on; await this.db.q('UPDATE citizens SET dm_friends = $2 WHERE id = $1', [p.id, p.dmFriends]); await this.phone(p); },
    async friend(p, m) {
      const q = await this.citizen(m.id); need(q.id !== p.id, 'That is you'); const f = p.friends.get(q.id), on = q.away ? null : q;
      if (m.on === false) { await this.db.q('DELETE FROM friends WHERE (citizen_id = $1 AND other = $2) OR (citizen_id = $2 AND other = $1)', [p.id, q.id]); p.friends.delete(q.id); on?.friends.delete(p.id); if (on) this.me(on); this.me(p); await this.phone(p); return; }
      need(f?.state !== 'ok', `${q.name} is your friend already`); need(f?.state !== 'asked', `${q.name} has not answered yet`); const [b] = await this.db.q('SELECT 1 AS x FROM blocks WHERE (citizen_id = $1 AND other = $2) OR (citizen_id = $2 AND other = $1)', [p.id, q.id]); need(!b, `${q.name} cannot be reached`);
      if (f?.state === 'asks') { await this.db.q('UPDATE friends SET ok = true WHERE citizen_id = $1 AND other = $2', [q.id, p.id]); f.state = 'ok'; const o = on?.friends.get(p.id); if (o) o.state = 'ok'; if (on) this.toast(on, `${p.name} is your friend now`, 'good'); } else {
        need(p.friends.size < 200, 'Your list is full'); await this.db.q('INSERT INTO friends (citizen_id, other) VALUES ($1, $2) ON CONFLICT DO NOTHING', [p.id, q.id]); p.friends.set(q.id, { id: q.id, name: q.name, state: 'asked' }); if (on) { on.friends.set(p.id, { id: p.id, name: p.name, state: 'asks' }); this.me(on); this.toast(on, `${p.name} (#${p.id}) wants to be your friend. Open your phone.`, 'call'); } this.toast(p, `Asked ${q.name}`, 'good');
      } this.me(p); await this.phone(p);
    },
    /* keys and visitors */
    async homeKey(p, m) {
      const d = await this.myHome(p, m), q = await this.citizen(m.id); need(q.id !== p.id, 'That is you'); if (!d.mates) await this.loadMates(d); const has = d.mates.some((x) => x.id === q.id);
      if (m.on) { need(has || d.mates.length < HOME.mates, `A home has room for ${HOME.mates} more people`); need(has || p.friends.get(q.id)?.state === 'ok', 'Only friends can get a key'); await this.db.q('INSERT INTO homekeys (plot, citizen_id, build) VALUES ($1, $2, $3) ON CONFLICT (plot, citizen_id) DO UPDATE SET build = $3', [d.idx, q.id, !!m.build]); } else { need(has, 'They have no key'); await this.db.q('DELETE FROM homekeys WHERE plot = $1 AND citizen_id = $2', [d.idx, q.id]); }
      await this.loadMates(d); if (!q.away) { if (m.on) q.keys.set(d.idx, { build: !!m.build, owner: p.id, name: d.name || `${p.name}'s home` }); else q.keys.delete(d.idx); this.me(q); } if (!has || !m.on) await this.tell(q.id, m.on ? 'You have a key' : 'A key was taken back', m.on ? `${p.name} shares a home with you at ${homeInfo(d.idx).address}.${m.build ? ' You can build there too.' : ''}` : `You no longer live at ${homeInfo(d.idx).address}.`); this.tellPlot(d); this.toast(p, m.on ? `${q.name} has a key${m.build ? ' and can build' : ''}` : `${q.name} has no key any more`, 'good');
    },
    async homeInvite(p, m) { const q = this.players.get(m.id); need(q && q !== p, 'They are not in the city now'); need(this.hears(q, p), `${q.name} cannot be reached`); const d = await this.myHome(p, m); d.guests ||= new Set(); need(d.guests.size < HOME.guests, 'You have invited enough people'); need(!p.askedAt || Date.now() - p.askedAt > 1500, 'Slow down a little'); p.askedAt = Date.now(); d.guests.add(q.id); q.invites.set(p.id, { by: p.id, name: p.name, plot: d.idx, home: d.name || `${p.name}'s home`, address: homeInfo(d.idx).address }); this.me(q); this.tellPlot(d); this.toast(q, `${p.name} invites you to ${d.name || 'their home'}. Open your phone.`, 'call'); this.toast(p, `${q.name} is invited. Your door is open for them.`, 'good'); if (q.phoneOpen) await this.phone(q); },
    async homeOut(p, m) { const d = await this.myHome(p, m), q = this.players.get(m.id); d.guests?.delete(m.id); q?.invites.delete(p.id); need(q && !d.mates?.some((x) => x.id === m.id), 'They are not your guest'); if ((isFlat(d.idx) ? q.dim === flatDim(d.idx) : !q.in && plotAt(q.x, q.z) === d.idx) && q !== p) { if (isFlat(d.idx)) { const f = flatOf(d.idx); this.intoHall(q, f.wing, f.floor, f.door); } else { const g = homeGate(d.idx); this.place(q, g.x, g.z); } this.toast(q, `${p.name} asked you to leave`, 'bad'); } this.me(q); this.tellPlot(d); },
    // a visit to a home where you are welcome
    async homeVisit(p, m) { free(p); need(!p.dept, 'Go off duty first'); need(isId(m.plot + 1), 'No such home'); const inv = [...p.invites.values()].find((i) => i.plot === m.plot), d = await this.plotData(m.plot); need(d && (inv || p.keys.has(m.plot)), 'You need an invitation'); if (inv) p.invites.delete(inv.by); const cost = 5; p.money = await bank.fee(this.db, p.id, cost, 'Taxi', 'transport'); if (isFlat(m.plot)) { this.calm(p); d.guests ||= new Set(); d.guests.add(p.id); const f = flatOf(m.plot); this.intoHall(p, f.wing, f.floor, f.door); } else { const g = homeGate(m.plot); this.place(p, g.x, g.z); } this.me(p); const o = this.players.get(this.livesIn(d)); if (o && o !== p) this.toast(o, `${p.name} is at your gate`, 'call'); },
    inviteNo(p, m) { const i = p.invites.get(m.by); p.invites.delete(m.by); this.me(p); const q = i && this.players.get(i.by); if (q) this.toast(q, `${p.name} cannot come right now`); return this.phone(p); },
    async newLook(p, m) { need(goodLook(m.look), 'Choose a look'); need(m.look !== p.look, 'That is how you look now'); const r = roomAt(p.x, p.z); free(p); const h = p.in ? !isGarage(p.in.set) && p.in.owner : p.dim ? this.livesIn(await this.plotData(p.dim - houseDim(0))) : null; need((!p.dim && r?.shop !== undefined && this.shops[r.shop].kind === 'clothes') || (!p.dim && dist(p, PLACES.gov.licence) < 6) || h === p.id, 'Go to a clothes shop, to the licence counter in City Hall, or home'); p.money = await bank.fee(this.db, p.id, NEW_LOOK, 'A new look'); const off = Object.entries(p.wear || {}).filter(([, k]) => !canWear(k, m.look)), rest = Object.fromEntries(Object.entries(p.wear || {}).filter(([, k]) => canWear(k, m.look))); await this.db.tx(async (t) => { for (const [, k] of off) await give(t, p.id, k, 1); await t.q('UPDATE citizens SET look = $2, wear = $3::jsonb WHERE id = $1', [p.id, m.look, JSON.stringify(rest)]); }); p.look = m.look; p.wear = rest; this.me(p); this.all({ t: 'who', who: this.card(p) }); if (off.length) await this.reloadBag(p); this.toast(p, 'That suits you', 'good'); },
  },
};

