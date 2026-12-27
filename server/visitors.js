// Who is knocking? Where a visitor comes from, and how often they may try. Used by the city and by its doors.
import net from 'node:net';

// TRUST_PROXY: how many proxies stand between the city and the players. Without one, nobody's word about an address is believed
export const hopsOf = (v) => { const n = v === true ? 1 : Number(v) || 0; return Number.isInteger(n) && n > 0 ? Math.min(n, 5) : 0; };
const bare = (a) => String(a || '').trim().replace(/^\[(.*)\](:\d+)?$/, '$1').replace(/^(\d+\.\d+\.\d+\.\d+):\d+$/, '$1').replace(/^::ffff:(?=\d+\.)/i, '');
export const atHome = (a) => (net.isIPv4(a) ? /^(10\.|127\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(a) : /^(::1$|f[cd]|fe[89ab])/i.test(a));
// a household has a whole /64 of IPv6 addresses, so it counts as one
export function group(a) { if (!net.isIPv6(a)) return a; const [l, r = ''] = a.split('::'), L = l ? l.split(':') : [], R = r ? r.split(':') : [], all = a.includes('::') ? [...L, ...Array(Math.max(0, 8 - L.length - R.length)).fill('0'), ...R] : L; return `${all.slice(0, 4).map((x) => (parseInt(x, 16) || 0).toString(16)).join(':')}::`; }
// the proxy next to us writes at the end of the list. What stands further left was sent by the visitor and can be anything
export function addressOf(req, hops) {
  const own = bare(req.socket?.remoteAddress) || '?'; if (!hops) return own; const l = String(req.headers['x-forwarded-for'] || '').split(',').map(bare).filter((a) => net.isIP(a)), open = l.filter((a) => !atHome(a));
  if (open.length) return open[Math.max(0, open.length - hops)]; for (const k of ['cf-connecting-ip', 'x-real-ip']) { const a = bare(req.headers[k]); if (net.isIP(a) && !atHome(a)) return a; } return l.at(-1) || own;
}

// a small sliding window per key, enough to slow down guessing. It never remembers more than it needs
export class Limiter {
  constructor(max, ms) { this.max = max; this.ms = ms; this.m = new Map(); this.swept = 0; }
  hit(key, most = this.max) {
    const now = Date.now(); let a = this.m.get(key) || []; if (a.length && now - a[0] >= this.ms) a = a.filter((t) => now - t < this.ms); if (a.length <= most) a.push(now); this.m.set(key, a);
    if (this.m.size > 5000 && now - this.swept > 10000) { this.swept = now; for (const [k, v] of this.m) if (now - v.at(-1) > this.ms) this.m.delete(k); } if (this.m.size > 200000) this.m.clear(); return a.length <= most;
  }
  clear(key) { this.m.delete(key); }
}
// checking a password is heavy work on purpose. Only a few at a time, so a crowd at the gate never slows down the city
export class Turnstile {
  constructor(at = 2, queue = 60) { Object.assign(this, { at, queue, busy: 0, line: [] }); }
  async through(f, full) { if (this.busy >= this.at) { if (this.line.length >= this.queue) throw full; await new Promise((ok) => this.line.push(ok)); } else this.busy++; try { return await f(); } finally { const next = this.line.shift(); if (next) next(); else this.busy--; } }
}
