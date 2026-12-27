// The live connection. Reconnects by itself and keeps the shared city clock.
export class Net {
  constructor(onMessage, onState) { this.on = onMessage; this.onState = onState; this.offset = this.aim = this.told = 0; this.rtts = []; this.best = 1e9; this.tries = 0; this.open(); }
  open() {
    const ws = (this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`));
    ws.onopen = () => { this.tries = 0; this.best = 1e9; this.rtts = []; this.onState('on'); this.ping(); for (const s of [250, 600, 1200]) setTimeout(() => this.ping(), s); clearInterval(this.timer); this.timer = setInterval(() => this.ping(), 4000); };
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === 'pong') { const now = performance.now(), rtt = now - m.c; const l = this.rtts; l.push([rtt, m.now + rtt / 2 - now]); if (l.length > 12) l.shift(); const q = l.reduce((a, b) => (b[0] < a[0] ? b : a)); /* the quickest answer of the last minute knows the time best */ this.best = q[0]; this.aim = q[1]; if (l.length === 1 || Math.abs(this.aim - this.offset) > 1500) this.offset = this.aim; return; } if (m.t === 'bye') this.done = true; this.on(m); };
    ws.onclose = (e) => { clearInterval(this.timer); if (this.done || e.code === 4001) { this.onState('moved'); return; } this.onState('lost', e.code === 1001 || e.code === 1012); this.retry = setTimeout(() => this.open(), Math.min(8000, 600 * 2 ** this.tries++)); };
  }
  again() { if (this.ws.readyState === 1 && this.best < 1e8) return; clearTimeout(this.retry); const old = this.ws; old.onclose = old.onopen = old.onmessage = null; clearInterval(this.timer); try { old.close(); } catch { /* it never opened */ } this.open(); } // now, without waiting for the next try
  ping() { this.send({ t: 'ping', c: performance.now() }); }
  // server time in ms. A correction comes in slowly, or everybody else on the screen would jump
  now() { const t = performance.now(), d = Math.min(200, t - this.told) * 0.04; if (d > 0) { this.told = t; this.offset += Math.max(-d, Math.min(d, this.aim - this.offset)); } return t + this.offset; }
  sync(ms) { if (this.best > 1e8) this.offset = this.aim = ms - performance.now(); }
  send(m) { if (this.mute?.(m)) return; if (this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }
  close() { this.done = true; clearTimeout(this.retry); clearInterval(this.timer); this.ws.close(); }
}
