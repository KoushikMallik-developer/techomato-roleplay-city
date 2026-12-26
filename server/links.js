// The city's side of its doors. A door is another program that keeps the players' connections open and works out what each
// of them sees; the city sends it one picture of the world for all its players together. See server/door.js.
// Lines between them: a letter, the player's connection number, and the message. Many lines travel in one packet.
import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';

export const sameWord = (a, b) => { if (!a || !b) return false; const h = (s) => crypto.createHash('sha256').update(String(s)).digest(); return crypto.timingSafeEqual(h(a), h(b)); };
export class Pipe { // packs lines that are written close together into one packet
  constructor(ws) { this.ws = ws; this.out = []; }
  line(s) { this.out.push(s); if (this.out.length === 1) setImmediate(() => this.flush()); }
  flush() { if (!this.out.length) return; const s = this.out.join('\n'); this.out = []; if (this.ws.readyState === 1) this.ws.send(s); }
}
class Far extends EventEmitter { // looks like a normal connection to the rest of the city
  constructor(door, key) { super(); this.door = door; this.key = key; this.readyState = 1; this.alive = true; }
  get bufferedAmount() { return this.door.ws.bufferedAmount; }
  enter(id) { this.door.pipe.line(`i${this.key} ${id}`); }
  send(s) { if (this.readyState === 1) this.door.pipe.line(`s${this.key} ${s}`); }
  close(code = 1000, why = '') { if (this.readyState !== 1) return; this.door.pipe.line(`c${this.key} ${code} ${why}`); this.gone(code); }
  gone(code) { if (this.readyState === 3) return; this.readyState = 3; this.door.far.delete(this.key); this.emit('close', code); }
}
export class Links {
  constructor({ who, connect, log }) { this.who = who; this.connect = connect; this.log = log; this.doors = new Set(); }
  add(ws) {
    const door = { ws, pipe: new Pipe(ws), far: new Map() }; this.doors.add(door); ws.alive = true;
    ws.on('pong', () => { ws.alive = true; }); ws.on('error', () => {});
    ws.on('close', () => { this.doors.delete(door); for (const f of [...door.far.values()]) f.gone(1001); if (!this.closing) this.log('a door closed'); });
    ws.on('message', (raw) => { for (const l of String(raw).split('\n')) { try { this.hear(door, l); } catch (e) { this.log('door line failed', e.message); } } });
  }
  hear(door, l) {
    const i = l.indexOf(' '), key = l.slice(1, i < 0 ? undefined : i), rest = i < 0 ? '' : l.slice(i + 1), f = door.far.get(key);
    if (l[0] === 'm') f?.emit('message', rest); else if (l[0] === 'x') f?.gone(1000);
    else if (l[0] === 'o') { const far = new Far(door, key); door.far.set(key, far); this.who(JSON.parse(rest)).then((id) => { if (far.readyState !== 1) return; if (!id) { door.pipe.line(`n${key} 401`); far.gone(1008); return; } door.pipe.line(`y${key}`); this.connect(far, id); }, (e) => { this.log('upgrade failed', e.message); door.pipe.line(`n${key} 503`); far.gone(1011); }); }
  }
  cast(s, except) { for (const d of this.doors) if (d.far.size) d.pipe.line(`a${except?.door === d ? except.key : 0} ${s}`); }
  frame(f) { let s; for (const d of this.doors) if (d.far.size && d.ws.bufferedAmount < 4e6) d.pipe.line((s ||= `f0 ${JSON.stringify(f)}`)); }
  beat() { for (const d of this.doors) { if (!d.ws.alive) { d.ws.terminate(); continue; } d.ws.alive = false; d.ws.ping(); } }
  close() { this.closing = true; for (const d of this.doors) { d.pipe.flush(); d.ws.close(1001); } }
}
