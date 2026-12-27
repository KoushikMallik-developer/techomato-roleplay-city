// The live connection. Reconnects by itself and keeps the shared city clock.
export class Net {
  constructor(onMessage, onState) { this.on = onMessage; this.onState = onState; this.offset = 0; this.best = 1e9; this.tries = 0; this.open(); }
  open() {
    const ws = (this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`));
    ws.onopen = () => { this.tries = 0; this.best = 1e9; this.onState('on'); this.ping(); clearInterval(this.timer); this.timer = setInterval(() => this.ping(), 4000); };
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === 'pong') { const now = performance.now(), rtt = now - m.c; if (rtt < this.best * 1.5) { this.best = Math.min(this.best, rtt); this.offset = m.now + rtt / 2 - now; } return; } if (m.t === 'bye') this.done = true; this.on(m); };
    ws.onclose = (e) => { clearInterval(this.timer); if (this.done || e.code === 4001) { this.onState('moved'); return; } this.onState('lost', e.code === 1001 || e.code === 1012); this.retry = setTimeout(() => this.open(), Math.min(8000, 600 * 2 ** this.tries++)); };
  }
  again() { if (this.ws.readyState === 1 && this.best < 1e8) return; clearTimeout(this.retry); const old = this.ws; old.onclose = old.onopen = old.onmessage = null; clearInterval(this.timer); try { old.close(); } catch { /* it never opened */ } this.open(); } // now, without waiting for the next try
  ping() { this.send({ t: 'ping', c: performance.now() }); }
  now() { return performance.now() + this.offset; } // server time in ms
  sync(ms) { if (this.best > 1e8) this.offset = ms - performance.now(); }
  send(m) { if (this.mute?.(m)) return; if (this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }
  close() { this.done = true; clearTimeout(this.retry); clearInterval(this.timer); this.ws.close(); }
}
