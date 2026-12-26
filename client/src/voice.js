// Talking with people nearby, from browser to browser. The server only introduces people who are close to each other.
import { VOICE } from '../../shared/life.js';
import { state, set, toast } from './store.js';

export class Voice {
  constructor(g) { this.g = g; this.peers = new Map(); this.on = false; this.open = localStorage.getItem('tc_mic') === 'open'; this.talk = false; this.quiet = new Set(); this.level = 0; }
  // asks for the microphone first: without it there is nothing to say
  async start() {
    if (this.on || this.g.down) return; if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) { toast(window.isSecureContext ? 'This browser cannot do voice' : 'Voice needs a secure address (https). Ask the city owner.', 'bad'); return; }
    try { this.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch { toast('No microphone. Allow it in your browser to talk.', 'bad'); return; }
    this.gate(); this.g.net.send({ t: 'voice', on: true });
  }
  stop() { this.g.net?.send({ t: 'voice', on: false }); this.off(); }
  off() { this.on = false; for (const id of [...this.peers.keys()]) this.drop(id); this.mic?.getTracks().forEach((t) => t.stop()); this.mic = null; set({ voice: { ...state.voice, on: false, talkers: [] } }); }
  answer(m) { if (!m.on) { this.off(); return; } this.on = true; this.cfg = { iceServers: m.ice || [], iceTransportPolicy: m.relay ? 'relay' : 'all' }; set({ voice: { ...state.voice, on: true, open: this.open, talkers: [] } }); }
  mode(open) { this.open = open; localStorage.setItem('tc_mic', open ? 'open' : 'push'); this.gate(); set({ voice: { ...state.voice, open } }); }
  push(on) { this.talk = on; this.gate(); }
  gate() { const live = (this.open || this.talk) && !this.g.down; this.mic?.getAudioTracks().forEach((t) => { t.enabled = live; }); if (state.voice?.live !== live) set({ voice: { ...state.voice, live } }); }
  people(list) { const want = new Map(list.map((p) => [p.id, p])); for (const id of [...this.peers.keys()]) if (!want.has(id)) this.drop(id); for (const p of list) if (!this.peers.has(p.id)) this.connect(p.id, p.call); }
  connect(id, call) {
    const pc = new RTCPeerConnection(this.cfg), q = { pc, call, wait: [], gain: null }; this.peers.set(id, q); this.mic?.getTracks().forEach((t) => pc.addTrack(t, this.mic));
    pc.onicecandidate = (e) => { if (e.candidate) this.tell(id, { ice: e.candidate.toJSON() }); }; pc.onconnectionstatechange = () => { q.state = pc.connectionState; if (pc.connectionState === 'failed' && q.call) this.offer(id, q, true); };
    pc.ontrack = (e) => { const el = (q.el = new Audio()); el.srcObject = e.streams[0] || new MediaStream([e.track]); el.volume = 0; el.play().catch(() => {}); const c = this.g.sound.c; if (c) { q.meter = c.createAnalyser(); q.meter.fftSize = 256; q.buf = new Uint8Array(128); c.createMediaStreamSource(el.srcObject).connect(q.meter); } };
    if (call) this.offer(id, q);
  }
  async offer(id, q, restart = false) { try { const o = await q.pc.createOffer({ iceRestart: restart }); await q.pc.setLocalDescription(o); this.tell(id, { sdp: q.pc.localDescription }); } catch (e) { console.warn('voice', e.message); } }
  tell(id, d) { this.g.net.send({ t: 'vsig', to: id, d }); }
  async hear(m) {
    const q = this.peers.get(m.from); if (!q) return; try {
      if (m.d.sdp) { await q.pc.setRemoteDescription(m.d.sdp); for (const c of q.wait.splice(0)) await q.pc.addIceCandidate(c); if (m.d.sdp.type === 'offer') { await q.pc.setLocalDescription(await q.pc.createAnswer()); this.tell(m.from, { sdp: q.pc.localDescription }); } } else if (m.d.ice) { if (q.pc.remoteDescription) await q.pc.addIceCandidate(m.d.ice); else q.wait.push(m.d.ice); }
    } catch (e) { console.warn('voice', e.message); }
  }
  drop(id) { const q = this.peers.get(id); if (!q) return; this.peers.delete(id); q.pc.close(); if (q.el) { q.el.pause(); q.el.srcObject = null; } }
  mute(id, on) { if (on) this.quiet.add(id); else this.quiet.delete(id); this.update(true); }
  // every quarter of a second: people further away are quieter, and whoever speaks gets a sign over the head
  update(now) {
    if (!this.on) return; const t = performance.now(); if (!now && t - (this.at || 0) < 250) return; this.at = t; const me = this.g.drive || this.g.walk, list = [];
    for (const [id, q] of this.peers) { const p = this.g.people.get(id)?.o.root.position; if (!q.el || !p) continue; const d = Math.hypot(p.x - me.x, p.z - me.z); q.el.volume = this.quiet.has(id) || !state.sound || this.g.who.get(id)?.down ? 0 : Math.max(0, Math.min(1, (1 - d / VOICE.far) * 1.35)); let loud = 0; if (q.meter) { q.meter.getByteFrequencyData(q.buf); for (const v of q.buf) loud = Math.max(loud, v); } const talking = loud > 95 && !this.g.who.get(id)?.down; list.push({ id, talking, quiet: this.quiet.has(id) }); this.g.speaking?.(id, talking); }
    const key = JSON.stringify(list); if (key !== this.key) { this.key = key; set({ voice: { ...state.voice, talkers: list } }); }
  }
}
