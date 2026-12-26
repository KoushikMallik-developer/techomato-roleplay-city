// Talking with people near you. The sound goes from browser to browser; the server only says who is near whom and passes on their handshakes.
import crypto from 'node:crypto';
import { VOICE } from '../../shared/life.js';
import { need, dist } from './util.js';

const E = process.env;
// what the browsers need to find each other. A relay (TURN) is the owner's to add: see the README
export function iceFor(id, env = E) {
  const list = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean), out = []; if (list(env.VOICE_STUN).length) out.push({ urls: list(env.VOICE_STUN) });
  if (list(env.VOICE_TURN).length) { if (env.VOICE_TURN_SECRET) { const username = `${Math.floor(Date.now() / 1000) + 6 * 3600}:${id}`; out.push({ urls: list(env.VOICE_TURN), username, credential: crypto.createHmac('sha1', env.VOICE_TURN_SECRET).update(username).digest('base64') }); } else out.push({ urls: list(env.VOICE_TURN), username: env.VOICE_TURN_USER || '', credential: env.VOICE_TURN_PASS || '' }); }
  return { ice: out, relay: env.VOICE_RELAY_ONLY === '1' && list(env.VOICE_TURN).length > 0 };
}
const methods = {
  voiceOff(p) { if (!p.voice) return; p.voice = false; this.unpeer(p); this.send(p, { t: 'voice', on: false }); this.all({ t: 'who', who: this.card(p) }); },
  unpeer(p) { for (const id of p.peers) { const q = this.players.get(id); if (q?.peers.delete(p.id)) this.send(q, { t: 'vpeers', list: this.peerList(q) }); } p.peers.clear(); },
  peerList(p) { return [...p.peers].map((id) => ({ id, call: p.id < id })); }, // the lower number starts the call, so both never call at once
};
export default {
  methods,
  whenDown: ['voice', 'vsig'],
  start(g) { g.voiceOn = E.VOICE !== 'off'; },
  join(g, p) { p.voice = false; p.peers = new Set(); p.sigs = 0; p.sigAt = 0; },
  hello(g, p, o) { o.voice = g.voiceOn; },
  card(g, p, c) { if (p.voice) c.voice = 1; },
  leave(g, p) { g.unpeer(p); },
  tick(g, now) {
    if (g.tick % 6 || !g.voiceOn) return; const on = [...g.players.values()].filter((p) => p.voice); for (const p of on) if (p.mutedUntil > now) { g.voiceOff(p); g.toast(p, 'You are muted, so voice is off', 'bad'); }
    const changed = new Set(); for (const p of on) { if (!p.voice) continue; for (const id of [...p.peers]) { const q = g.players.get(id); if (!q?.voice || dist(p, q) > VOICE.far || !g.hears(q, p)) { p.peers.delete(id); q?.peers?.delete(p.id); changed.add(p); if (q) changed.add(q); } } }
    const pairs = []; for (let i = 0; i < on.length; i++) for (let k = i + 1; k < on.length; k++) { const a = on[i], b = on[k]; if (!a.voice || !b.voice || a.peers.has(b.id) || Math.abs(a.x - b.x) > VOICE.near || Math.abs(a.z - b.z) > VOICE.near) continue; const d = dist(a, b); if (d < VOICE.near && g.hears(a, b)) pairs.push([d, a, b]); }
    for (const [, a, b] of pairs.sort((p, q) => p[0] - q[0])) if (a.peers.size < VOICE.peers && b.peers.size < VOICE.peers) { a.peers.add(b.id); b.peers.add(a.id); changed.add(a); changed.add(b); }
    for (const p of changed) if (p.voice) g.send(p, { t: 'vpeers', list: g.peerList(p) });
  },
  actions: {
    voice(p, m) { if (!m.on) { this.voiceOff(p); return; } need(this.voiceOn, 'Voice is switched off in this city'); this.speak(p); if (p.voice) { p.voice = false; this.unpeer(p); } p.voice = true; this.send(p, { t: 'voice', on: true, ...iceFor(p.id) }); this.all({ t: 'who', who: this.card(p) }); },
    // only between two people who are near each other right now
    vsig(p, m) { const now = Date.now(); if (now - p.sigAt > 10000) { p.sigAt = now; p.sigs = 0; } if (++p.sigs > 300) return; const q = this.players.get(m.to); if (!p.voice || !q?.voice || !p.peers.has(q.id) || typeof m.d !== 'object' || !m.d) return; const s = JSON.stringify(m.d); if (s.length > 16000) return; this.send(q, { t: 'vsig', from: p.id, d: m.d }); },
  },
};
