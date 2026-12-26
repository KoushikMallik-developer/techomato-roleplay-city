// Sends mail through any SMTP server, Tmail included. Settings: SMTP_URL (smtp://user:pass@host:587 or smtps://user:pass@host:465), MAIL_FROM, PUBLIC_URL.
// Without them the city runs as usual, and an administrator can make password links by hand.
import net from 'node:net';
import tls from 'node:tls';
import crypto from 'node:crypto';

const clean = (s) => String(s).replace(/[\r\n\0]/g, ' ');
const word = (s) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${Buffer.from(s).toString('base64')}?=`);
export const EMAIL_RE = /^[^\s@<>(),;:"\\[\]]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)+$/i;

// one conversation: every command waits for its answer
async function talk(url, from, to, data) {
  const u = new URL(url), direct = u.protocol === 'smtps:', host = u.hostname, port = Number(u.port) || (direct ? 465 : 587), local = /^(localhost|127\.|\[?::1)/.test(host);
  let sock = direct ? tls.connect({ host, port, servername: host }) : net.connect({ host, port }), buf = '', wake = null, dead = null;
  const listen = (s) => { s.setEncoding('utf8'); s.setTimeout(20000, () => s.destroy(new Error('The mail server did not answer'))); s.on('data', (d) => { buf += d; wake?.(); }); s.on('error', (e) => { dead = e; wake?.(); }); s.on('close', () => { dead ||= new Error('The mail server hung up'); wake?.(); }); };
  const answer = async () => { for (;;) { const m = /^(?:\d{3}-[^\n]*\n)*(\d{3}) [^\n]*\n/.exec(buf); if (m) { const r = { code: +m[1], text: m[0] }; buf = buf.slice(m[0].length); return r; } if (dead) throw dead; await new Promise((ok) => { wake = ok; }); wake = null; } };
  const say = async (line, want) => { if (line !== null) sock.write(`${line}\r\n`); const r = await answer(); if (!want.includes(r.code)) throw new Error(`Mail server answered ${r.code}`); return r; };
  listen(sock);
  try {
    await say(null, [220]); let hi = await say('EHLO techomato-citizens', [250]);
    if (!direct && /STARTTLS/i.test(hi.text)) { await say('STARTTLS', [220]); sock.removeAllListeners(); buf = ''; sock = tls.connect({ socket: sock, servername: host }); listen(sock); hi = await say('EHLO techomato-citizens', [250]); } else if (!direct && u.username && !local) throw new Error('The mail server offers no encryption, so the password was not sent');
    if (u.username) await say(`AUTH PLAIN ${Buffer.from(`\0${decodeURIComponent(u.username)}\0${decodeURIComponent(u.password)}`).toString('base64')}`, [235]);
    await say(`MAIL FROM:<${from}>`, [250]); await say(`RCPT TO:<${to}>`, [250, 251]); await say('DATA', [354]);
    await say(`${data.replace(/\r?\n/g, '\r\n').replace(/^\./gm, '..')}\r\n.`, [250]); sock.write('QUIT\r\n');
  } finally { sock.end(); sock.destroySoon?.(); }
}
export class Mailer {
  constructor({ url = process.env.SMTP_URL, from = process.env.MAIL_FROM, site = process.env.PUBLIC_URL } = {}) {
    this.url = url; this.site = String(site || '').replace(/\/+$/, ''); const m = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(from || ''); this.name = m ? m[1].replace(/"/g, '') : 'Techomato Citizens'; this.from = m ? m[2] : String(from || '').trim();
  }
  get on() { return !!(this.url && EMAIL_RE.test(this.from) && /^https?:\/\//.test(this.site)); }
  async send(to, subject, text) {
    if (!this.on) throw new Error('Mail is not set up'); if (!EMAIL_RE.test(to)) throw new Error('Bad address');
    const head = [`From: ${word(clean(this.name))} <${this.from}>`, `To: <${clean(to)}>`, `Subject: ${word(clean(subject))}`, `Date: ${new Date().toUTCString().replace('GMT', '+0000')}`, `Message-ID: <${crypto.randomUUID()}@${this.from.split('@')[1]}>`, 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: base64'];
    await talk(this.url, this.from, to, `${head.join('\r\n')}\r\n\r\n${Buffer.from(text).toString('base64').replace(/.{76}/g, '$&\r\n')}`);
  }
}
