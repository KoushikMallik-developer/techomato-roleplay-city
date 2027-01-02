// Sound made on the spot: engine, sirens, footsteps, small signals. Nothing is downloaded.
export class Sound {
  constructor(on) { this.on = on; }
  start() { if (this.c || !window.AudioContext) return; const c = (this.c = new AudioContext()); this.out = c.createGain(); this.out.gain.value = this.on ? 0.5 : 0; this.out.connect(c.destination); const n = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = n; this.eng = this.loop('sawtooth', 50, 240); this.eng2 = this.loop('square', 25, 160); this.sir = this.loop('triangle', 700, 2600); const w = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); w.buffer = n; w.loop = true; f.type = 'lowpass'; f.frequency.value = 320; g.gain.value = 0.012; w.connect(f).connect(g).connect(this.out); w.start(); }
  loop(type, hz, cut) { const c = this.c, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = type; o.frequency.value = hz; f.type = 'lowpass'; f.frequency.value = cut; g.gain.value = 0; o.connect(f).connect(g).connect(this.out); o.start(); return { o, f, g }; }
  toggle(on) { this.on = on; if (this.out) this.out.gain.setTargetAtTime(on ? 0.5 : 0, this.c.currentTime, 0.05); }
  // rev: 0..1 of the highest engine speed. voice: 1 = a car, lower for a lorry, higher for a scooter
  engine(v, gas, rev = null, voice = 1) {
    if (!this.c) return; const t = this.c.currentTime, on = v !== null, gear = rev ?? Math.min(1, Math.abs(v || 0) / 34), idle = Math.max(0, 0.22 - gear) * 5, hz = (30 + gear * 128) * voice * (1 + idle * 0.03 * Math.sin(t * 23)), dry = Math.sqrt(voice);
    this.eng3 ||= this.loop('sawtooth', 100, 900); this.eng3.f.type = 'bandpass'; this.eng3.f.Q.value = 1.4; // the bark of the exhaust, only under load
    for (const [e, m, l, w] of [[this.eng, 1, 0.08, 1], [this.eng2, 0.5, 0.06, 1], [this.eng3, 1.5, 0.045, 0]]) { e.o.frequency.setTargetAtTime(hz * m, t, 0.035); e.f.frequency.setTargetAtTime(w ? (180 + gear * 700 + (gas ? 420 : 0)) * dry : (520 + gear * 1500) * dry, t, 0.07); e.g.gain.setTargetAtTime(!on ? 0 : w ? l * (0.4 + gear * 0.3 + (gas ? 0.45 : 0.02)) : gas ? l * (0.25 + gear) : 0, t, gas ? 0.05 : 0.09); }
  }
  // a rotor: the beat of the blades over the whine of the turbine. n: how fast it turns (and how near it is), own: sitting in it, load: pulling up
  rotor(n, own = 0, load = 0) {
    if (!this.c) return; if (!this.chop) { if (!(n > 0.02)) return; const c = this.c, w = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), o = c.createOscillator(), d = c.createGain(), e = c.createGain(); w.buffer = this.noise; w.loop = true; f.type = 'lowpass'; f.Q.value = 2; g.gain.value = 0; d.gain.value = 0; e.gain.value = 0; o.type = 'sawtooth'; o.connect(d).connect(g.gain); w.connect(f).connect(g).connect(this.out); const h = c.createOscillator(), q = c.createBiquadFilter(); h.type = 'sawtooth'; q.type = 'bandpass'; q.Q.value = 5; h.connect(q).connect(e).connect(this.out); w.start(); o.start(); h.start(); this.chop = { f, g, o, d, e, h, q }; }
    const t = this.c.currentTime, r = this.chop, k = own ? n : Math.sqrt(n), v = own ? n * n : n; r.o.frequency.setTargetAtTime(2 + k * 15, t, 0.1); r.f.frequency.setTargetAtTime(90 + k * (own ? 420 : 300) + load * 120, t, 0.12); r.g.gain.setTargetAtTime(v * (own ? 0.2 : 0.3), t, 0.08); r.d.gain.setTargetAtTime(v * (own ? 0.17 : 0.28), t, 0.08); r.h.frequency.setTargetAtTime(140 + k * 720, t, 0.15); r.q.frequency.setTargetAtTime(500 + k * 1900, t, 0.15); r.e.gain.setTargetAtTime(v * (own ? 0.035 : 0.02), t, 0.1);
  }
  // wind and tyres on the road, louder and higher with speed. rough: beside the road
  road(v, rough) { if (!this.c) return; if (!this.wind) { if (v < 3) return; const c = this.c, w = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); w.buffer = this.noise; w.loop = true; f.type = 'lowpass'; g.gain.value = 0; w.connect(f).connect(g).connect(this.out); w.start(); this.wind = { f, g }; } const t = this.c.currentTime, k = Math.min(1, v / 45); this.wind.f.frequency.setTargetAtTime(rough ? 420 + k * 1500 + 260 * Math.random() : 260 + k * 1500, t, rough ? 0.03 : 0.12); this.wind.g.gain.setTargetAtTime(v < 1 ? 0 : (rough ? (0.05 + 0.17 * k ** 0.7) * (0.65 + 0.7 * Math.random()) : 0.02 + 0.15 * k ** 1.4), t, rough ? 0.035 : 0.12); } // stones and earth crackle, a road only hums
  // a wheel through a wet rut, 0..1
  splash(k) { if (!this.c || k < 0.08) return; this.hit(170, 1500 + 900 * Math.random(), 0.05 + 0.13 * k, 'bandpass'); this.hit(90, 380, 0.05 + 0.1 * k); }
  // a wheel that hits a bump, 0..1: the springs and the body
  thump(k) { if (!this.c || k < 0.12) return; this.hit(70 + 40 * k, 62, 0.1 + 0.3 * k); this.hit(38, 900, 0.03 + 0.07 * k, 'bandpass'); }
  // tyres that slide, 0..1
  skid(k) { if (!this.c) return; if (!this.tyre) { if (k < 0.2) return; const c = this.c, w = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); w.buffer = this.noise; w.loop = true; f.type = 'bandpass'; f.frequency.value = 1150; f.Q.value = 3.2; g.gain.value = 0; w.connect(f).connect(g).connect(this.out); w.start(); this.tyre = { f, g }; } const t = this.c.currentTime; this.tyre.g.gain.setTargetAtTime(k > 0.2 ? Math.min(0.3, k * 0.32) : 0, t, k > 0.2 ? 0.04 : 0.09); this.tyre.f.frequency.setTargetAtTime(900 + k * 420, t, 0.06); }
  // a car door, bonnet or boot. shut: it falls into its lock
  door(shut, far = 0) { const v = Math.max(0, 1 - far / 26) * 0.4; if (v < 0.02) return; if (shut) { this.hit(150, 190, v); this.hit(60, 1500, v * 0.5, 'bandpass'); } else { this.hit(45, 2300, v * 0.4, 'bandpass'); setTimeout(() => this.hit(170, 420, v * 0.3), 90); } }
  // a shot on the range. v: 1 in your own lane, less from further away
  shot(v) { if (v < 0.03) return; this.hit(55, 3800, v * 0.42, 'bandpass'); this.hit(150, 900, v * 0.5); this.hit(520, 260, v * 0.28); }
  click() { this.hit(40, 2600, 0.16, 'bandpass'); }
  knock(v) { this.hit(120, 700, Math.min(0.35, v * 0.03), 'bandpass'); }
  siren(near) { if (!this.c) return; const t = this.c.currentTime; this.sir.g.gain.setTargetAtTime(near * 0.07, t, 0.12); this.sir.o.frequency.setTargetAtTime(680 + 420 * (0.5 + 0.5 * Math.sin(t * 2.6)), t, 0.03); }
  hit(ms, hz, vol, type = 'lowpass') { if (!this.c) return; const c = this.c, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime; s.buffer = this.noise; f.type = type; f.frequency.value = hz; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000); s.connect(f).connect(g).connect(this.out); s.start(t, Math.random() * 0.8, ms / 1000); }
  pump(el) { if (el) this.notes([[120, 0, 0.2, 0.02]]); else this.hit(230, 620, 0.035, 'bandpass'); } // the hum of a pump, a little at a time
  step(hard) { this.hit(70, hard ? 900 : 480, 0.07); }
  bump(v) { this.hit(260, 260, Math.min(0.7, v * 0.06)); if (v > 4) { this.hit(420, 1900, Math.min(0.4, v * 0.022), 'bandpass'); this.hit(700, 4200, Math.min(0.2, v * 0.01), 'highpass'); } }
  notes(list) { if (!this.c) return; const c = this.c; list.forEach(([hz, at, len, vol = 0.12]) => { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at; o.type = 'sine'; o.frequency.value = hz; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(this.out); o.start(t); o.stop(t + len + 0.05); }); }
  paid() { this.notes([[880, 0, 0.14], [1175, 0.09, 0.16], [1568, 0.18, 0.3]]); } call() { this.notes([[660, 0, 0.1], [660, 0.16, 0.1]]); } bad() { this.notes([[220, 0, 0.18], [185, 0.12, 0.25]]); } put() { this.hit(60, 1500, 0.16, 'bandpass'); this.notes([[520, 0, 0.07, 0.05]]); }
  whistle() { this.notes([[2100, 0, 0.18, 0.06], [2250, 0.2, 0.5, 0.07]]); } ring() { this.notes([[988, 0, 0.09, 0.08], [1319, 0.1, 0.16, 0.08]]); }
  thump() { this.hit(90, 320, 0.3); }
  // a tune made up here, in step with the city clock, so everybody at a party hears the same beat. near: 0..1
  music(near, t) {
    if (!this.c || !this.on || near <= 0.01) { this.beat = null; return; } const step = Math.floor(t * 8); if (step === this.beat) return; const late = this.beat === null || step - this.beat > 4; this.beat = step; if (late) return; const s = step % 128, bar = Math.floor(s / 16) % 4, k = s % 16, root = [110, 87.31, 130.81, 98][bar], v = near * 0.11;
    const tone = (hz, len, vol, type = 'triangle', cut = 1400) => { const c = this.c, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), at = c.currentTime + 0.02; o.type = type; o.frequency.value = hz; f.type = 'lowpass'; f.frequency.value = cut; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + len); o.connect(f).connect(g).connect(this.out); o.start(at); o.stop(at + len + 0.05); };
    if (k % 4 === 0) { tone(55, 0.2, v * 2.4, 'sine', 300); this.hit(50, 140, v * 2); } if (k % 8 === 4) this.hit(120, 1900, v * 1.1, 'bandpass'); if (k % 2) this.hit(35, 7000, v * 0.45, 'highpass'); if ([0, 3, 6, 10, 13].includes(k)) tone(root, 0.24, v * 1.5, 'sawtooth', 420); if (k === 2 || k === 8) for (const m of [2, 2.4, 3]) tone(root * m * (bar === 0 || m !== 2.4 ? 1 : 1.0498), 0.36, v * 0.5, 'triangle', 1800);
    const mel = [0, 3, 5, 7, 10, 12, 10, 7][(step * 5 + bar * 3) % 8]; if (s > 63 && k % 3 === 0) tone(440 * 2 ** (mel / 12), 0.22, v * 0.42, 'square', 1500);
  }
}
