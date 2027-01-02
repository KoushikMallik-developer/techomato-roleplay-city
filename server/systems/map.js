// The city map: pins of your own, and where your cars, your colleagues on duty and the friends who allow it are. Nobody else's place ever leaves the server through here.
import { isGang } from '../../shared/orgs.js';
import { BOUNDS } from '../../shared/city.js';
import { need, line, whole } from './util.js';
export const PINS = 20;
const methods = {
  pinsOf(p) { return [...p.pins.values()]; },
  tellPins(p) { this.send(p, { t: 'pins', list: this.pinsOf(p), share: p.share }); },
  // out in the city, not in a room of their own: only then somebody has a place on a map
  onMap(q) { return !(q.dim > 0) && !q.in && !this.hides(q); },
  seenBy(p) {
    const l = []; for (const q of this.players.values()) { if (q === p || !this.onMap(q)) continue; const friend = q.share && p.friends?.get(q.id)?.state === 'ok' && this.hears(q, p), mate = (!!p.dept && p.dept === q.dept) || (isGang(p.org?.id) && p.org.id === q.org?.id); if (friend || mate) l.push([q.id, Math.round(q.x), Math.round(q.z), mate ? 1 : 0]); if (l.length >= 80) break; } return l;
  },
};
export default {
  methods,
  async join(g, p, c) { p.share = !!c.map_share; p.pins = new Map((await g.db.q('SELECT id, name, x, z FROM pins WHERE citizen_id = $1 ORDER BY id', [p.id])).map((r) => [Number(r.id), { id: Number(r.id), name: r.name, x: r.x, z: r.z }])); },
  hello(g, p, o) { o.pins = g.pinsOf(p); o.share = p.share; },
  actions: {
    // asked every few seconds while the map is open
    mapSee(p) { const now = Date.now(); if (now - (p.mapAt || 0) < 900) return; p.mapAt = now; this.send(p, { t: 'mapSee', people: this.seenBy(p), cars: p.garage.map((c) => [c.id, this.outCar(c.id)]).filter(([, v]) => v).map(([id, v]) => [id, Math.round(v.x), Math.round(v.z)]) }); },
    async pinAdd(p, m) {
      need(p.pins.size < PINS, `You have ${PINS} pins already. Delete one first.`); need(!p.pinBusy, 'One moment'); const b = BOUNDS, name = this.mask(line(m.name, 24)); need(name, 'Give the pin a name'); need(typeof m.x === 'number' && typeof m.z === 'number' && m.x >= b.x0 && m.x <= b.x1 && m.z >= b.z0 && m.z <= b.z1, 'That is outside the city');
      p.pinBusy = true; try { const x = Math.round(m.x * 10) / 10, z = Math.round(m.z * 10) / 10, [r] = await this.db.q('INSERT INTO pins (citizen_id, name, x, z) VALUES ($1, $2, $3, $4) RETURNING id', [p.id, name, x, z]), id = Number(r.id); p.pins.set(id, { id, name, x, z }); } finally { p.pinBusy = false; } this.tellPins(p);
    },
    async pinDel(p, m) { need(whole(m.id, 1, Number.MAX_SAFE_INTEGER) && p.pins.has(m.id), 'That pin is gone'); p.pins.delete(m.id); await this.db.q('DELETE FROM pins WHERE id = $1 AND citizen_id = $2', [m.id, p.id]); this.tellPins(p); },
    async mapShare(p, m) { p.share = m.on === true; await this.db.q('UPDATE citizens SET map_share = $2 WHERE id = $1', [p.id, p.share]); this.tellPins(p); },
  },
};
