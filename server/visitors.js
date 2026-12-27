// Who is knocking? Where a visitor comes from, and how often they may try. Used by the city and by its doors.
import net from 'node:net';

// TRUST_PROXY: a number says how many proxies stand between the city and the players, not counting Cloudflare, which is recognised by itself.
// "cloudflare" says that every visitor comes through Cloudflare and there is no other way in, as with a tunnel. Without it, nobody's word about an address is believed
export const trustOf = (v) => { if (String(v).trim().toLowerCase() === 'cloudflare') return { n: 1, cloud: true }; const n = v === true ? 1 : Number(v) || 0; return { n: Number.isInteger(n) && n > 0 ? Math.min(n, 5) : 0, cloud: false }; };
// the addresses Cloudflare itself connects from: www.cloudflare.com/ips, unchanged since September 2023
const CLOUD = new net.BlockList(); for (const r of '173.245.48.0/20 103.21.244.0/22 103.22.200.0/22 103.31.4.0/22 141.101.64.0/18 108.162.192.0/18 190.93.240.0/20 188.114.96.0/20 197.234.240.0/22 198.41.128.0/17 162.158.0.0/15 104.16.0.0/13 104.24.0.0/14 172.64.0.0/13 131.0.72.0/22 2400:cb00::/32 2606:4700::/32 2803:f800::/32 2405:b500::/32 2405:8100::/32 2a06:98c0::/29 2c0f:f248::/32'.split(' ')) { const [a, n] = r.split('/'); CLOUD.addSubnet(a, +n, net.isIPv6(a) ? 'ipv6' : 'ipv4'); }
export const isCloud = (a) => net.isIP(a) > 0 && CLOUD.check(a, net.isIPv6(a) ? 'ipv6' : 'ipv4');
const bare = (a) => String(a || '').trim().replace(/^\[(.*)\](:\d+)?$/, '$1').replace(/^(\d+\.\d+\.\d+\.\d+):\d+$/, '$1').replace(/^::ffff:(?=\d+\.)/i, '');
export const atHome = (a) => (net.isIPv4(a) ? /^(10\.|127\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(a) : /^(::1$|f[cd]|fe[89ab])/i.test(a));
// a household has a whole /64 of IPv6 addresses, so it counts as one
export function group(a) { if (!net.isIPv6(a)) return a; const [l, r = ''] = a.split('::'), L = l ? l.split(':') : [], R = r ? r.split(':') : [], all = a.includes('::') ? [...L, ...Array(Math.max(0, 8 - L.length - R.length)).fill('0'), ...R] : L; return `${all.slice(0, 4).map((x) => (parseInt(x, 16) || 0).toString(16)).join(':')}::`; }
// what a request says about the way it came. cloud: the visitor as Cloudflare names them. A program that runs at Cloudflare can write that name itself, but not hide that it is one
function way(req) { const h = req.headers, all = String(h['x-forwarded-for'] || '').split(',').map(bare).filter((a) => net.isIP(a)), c = h['cf-worker'] ? '' : bare(h['cf-connecting-ip']); return { own: bare(req.socket?.remoteAddress) || '?', worker: !!h['cf-worker'], all, open: all.filter((a) => !atHome(a)), cloud: net.isIP(c) && !atHome(c) ? c : null }; }
// the proxy next to us writes at the end of the list. What stands further left was sent by the visitor and can be anything. Only what Cloudflare handed over itself, or what the owner vouches for, counts as Cloudflare's word
export function addressOf(req, trust) {
  const { own, all, open, cloud, worker } = way(req), named = (a, before) => cloud || (!worker && before) || a; if (isCloud(own)) return named(own, open.at(-1)); if (!trust.n) return own;
  if (trust.cloud && cloud && (!open.length || isCloud(open.at(-1)) || group(open.at(-1)) === group(cloud))) return cloud;
  let k = open.length; for (let n = trust.n; n > 0 && k > 0; n--) if (isCloud(open[--k])) return named(open[k], open[k - 1]); return open.length ? open[k] : all.at(-1) || own;
}
// whether what a proxy says about a request (https or not) can be believed
export const vouched = (req, trust) => trust.n > 0 || isCloud(bare(req.socket?.remoteAddress));
// can the city tell players apart, and if not, what has to be set? Read from a request of the owner, whose own browser makes nothing up
export function judge(req, trust) {
  const { own, all, open, cloud } = way(req), from = addressOf(req, trust), now = trust.cloud ? 'cloudflare' : trust.n ? String(trust.n) : null, say = (ok, set, text) => ({ ok, set, now, from, text }), good = 'The city can tell players apart.', one = 'The city cannot tell players apart: everybody counts as one visitor, so one person guessing passwords can block the sign-in for all.';
  if (isCloud(own)) return say(true, now, `${good} It is reached through Cloudflare, which is recognised by itself.`);
  if (!all.length) { if (atHome(own) && !now) return say(null, null, 'You are on the same network as the server, or something in front of it hides where people come from. Open this page once over mobile data to see how others arrive.'); if (atHome(own)) return say(null, now, 'You came in without the proxy, from the same network as the server. Open this page once over mobile data to see how others arrive.'); return now ? say(false, null, 'Visitors reach the city directly, without a proxy, so with this setting they could make up an address. Take TRUST_PROXY away.') : say(true, null, `${good} Visitors reach it directly.`); }
  if (!open.length) { if (cloud) return trust.cloud ? say(true, now, `${good} You vouched for Cloudflare. That is right as long as there is no other way in, such as an open port on the router.`) : say(false, 'cloudflare', `${one} Visitors seem to come through a Cloudflare tunnel. If that is the only way in, set TRUST_PROXY to cloudflare. If a port of the router leads to the server as well, close it first.`); return say(null, now || '1', now ? 'The proxy in front of the city does not pass on where people come from, or you are on the same network as the server. Open this page once over mobile data. If it says the same there, switch on forwarded addresses in the proxy.' : `${one} A proxy stands in front. Set TRUST_PROXY to 1, then look here again.`); }
  const c = open.findLastIndex(isCloud), need = c >= 0 ? open.length - c : open.length; if (trust.cloud) return cloud ? say(true, now, `${good} You vouched for Cloudflare. That is right as long as there is no other way in.`) : say(false, String(need), `You came in without Cloudflare, so there is another way into the city, and there visitors could make up an address. Set TRUST_PROXY to ${need}.`);
  if (trust.n < need) return say(false, String(need), `${one} Set TRUST_PROXY to ${need}.`); if (c < 0 && trust.n > need) return say(false, String(need), `The number is too high, so visitors could make up an address. Set TRUST_PROXY to ${need}.`);
  return say(true, now, `${good}${c >= 0 ? ' Cloudflare in front of it is recognised by itself.' : ''}`);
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
