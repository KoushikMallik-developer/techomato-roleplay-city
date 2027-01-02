// Service vehicles with a place of their own: taken by whoever from the team comes first, called back from the tablet, and home again by themselves when nobody needs them.
import { CAR_SPEC } from '../../shared/catalog.js';
import { PLACES, placeName } from '../../shared/city.js';
import { heightAt, solidsNear, surface } from '../../shared/ground.js';
import { handling } from '../../shared/vehicles.js';
import { asBox, touch } from '../../shared/physics.js';
import { FLEET, SLOTS, STARTER_CARS, mayDrive, paintOf, rightFor } from '../../shared/fleet.js';
import { ORGS, isOrg, rightsOf } from '../../shared/orgs.js';
import { need, far, dist, level, line, whole } from './util.js';

const num = (v) => typeof v === 'number' && Number.isFinite(v), name = (s) => s.label || CAR_SPEC[s.type].name;
const S = {};
const methods = {
  // where it stands: a bay of the headquarters, which moves along when the city is rebuilt, or a spot the staff chose
  slotAt(s) { const b = s.spot === null ? null : PLACES[s.org]?.garage?.[s.spot]; return b ? { x: b.x, y: b.y ?? heightAt(b.x, b.z), z: b.z, h: b.h ?? 0 } : num(s.x) ? { x: s.x, y: s.y, z: s.z, h: s.h } : null; },
  slotCar(s) { const v = s.car && this.cars.get(s.car); return v?.slot === s.id ? v : null; },
  async loadSlots() { const l = await this.db.q('SELECT id, org, type, label, spot, x, y, z, h FROM slots ORDER BY org, id'), old = this.slots; this.slots = new Map(l.filter((s) => isOrg(s.org) && FLEET[s.org].includes(s.type)).map((s) => [s.id, { ...s, car: old?.get(s.id)?.car ?? null }])); },
  // is its place free? Nothing may stand there, and nobody
  slotFree(s, but = null) { const a = this.slotAt(s); if (!a) return false; for (const v of this.cars.values()) if (v !== but && far(v, a) < 3.2 && level(v, a)) return false; for (const q of this.players.values()) if (!q.dim && !q.car && far(q, a) < 1.6 && level(q, a)) return false; return true; },
  // stands at its place again, whole and with a full tank. False when something is in the way
  slotHome(s) {
    const old = this.slotCar(s), a = this.slotAt(s); if (!a || !this.slotFree(s, old)) return false; if (old) { this.emptyCar(old); this.cars.delete(old.id); }
    s.car = this.addCar({ type: s.type, color: paintOf(s.org), ...a, dept: s.org, slot: s.id, keep: true, cond: 100, tank: 100 }).id; return true;
  },
  slotGone(s) { const v = this.slotCar(s); if (v) { this.emptyCar(v); this.cars.delete(v.id); } s.car = null; },
  slotHere(s, v) { const a = this.slotAt(s); return !!a && far(v, a) < 3.5 && level(v, a); },
  // may this person drive that service vehicle right now?
  drives(p, v) { return !v.slot ? !!v.dept && v.dept === p.dept : v.dept === p.dept && mayDrive(p.dept, p.post, v.type, this.isLead(p, p.dept) ? rightsOf(p.dept) : this.orgs[p.dept]?.ranks[p.org?.rank]?.rights || []); },
  fleetList(d) {
    return [...this.slots.values()].filter((s) => s.org === d).map((s) => { const v = this.slotCar(s), by = v && v.seats[0] && this.players.get(v.seats[0]); return { id: s.id, type: s.type, name: name(s), right: rightFor(s.type), state: !v ? 'wait' : this.slotHere(s, v) && !v.seats.some(Boolean) ? 'home' : 'out', by: by ? by.name : null, full: !!v?.seats.some(Boolean), cond: v ? Math.round(v.cond) : 100, tank: v ? Math.ceil(this.tankOf(v)) : 100, ...(v ? { x: Math.round(v.x), z: Math.round(v.z), place: placeName(v.x, v.z) } : {}) }; });
  },
  /* ---------- the city staff ---------- */
  slotOf(id) { const s = whole(id, 1, 2147483647) && this.slots.get(id); need(s, 'That vehicle is gone already'); return s; },
  // where the staff member stands or sits, looking the way the vehicle should look
  slotSpot(p, but = null) {
    need(!p.dim && !p.in, 'Go outside, to the place where it should stand'); const a = { x: p.x, z: p.z, y: heightAt(p.x, p.z, p.y + 1), h: p.h }; need(Math.abs(a.y - p.y) < 2 && !(surface(a.x, a.z, a.y, S).water > a.y + 0.2), 'Stand on firm ground');
    for (const s of this.slots.values()) { const b = s !== but && this.slotAt(s); need(!b || far(a, b) > SLOTS.gap || !level(a, b), `${name(s)} has its place here`); } return a;
  },
  slotRoom(a, type) { const k = handling(type); need(!solidsNear(a.x, a.z, 9, a.y).some((b) => touch({ x: a.x, z: a.z, h: a.h, W: k.W, L: k.L }, asBox(b))), 'There is something in the way. It needs more room.'); },
  slotType(d, type) { need(typeof type === 'string' && FLEET[d].includes(type), 'Choose a vehicle'); return type; },
  slotLabel(t) { const l = line(t, SLOTS.label); need(this.mask(l) === l, 'Choose another name'); return l; },
  async slotNew(p, m) {
    need(isOrg(m.org), 'Only the police, the FIB, the army and the hospital have service vehicles'); const type = this.slotType(m.org, m.type), label = this.slotLabel(m.label), a = this.slotSpot(p); this.slotRoom(a, type); need([...this.slots.values()].filter((s) => s.org === m.org).length < SLOTS.max, `Not more than ${SLOTS.max} for one organisation`);
    const [s] = await this.db.q('INSERT INTO slots (org, type, label, x, y, z, h, made_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id', [m.org, type, label, a.x, a.y, a.z, a.h, p.id]); await this.loadSlots(); return this.slots.get(s.id);
  },
  async slotSet(p, m) {
    const s = this.slotOf(m.id), v = this.slotCar(s), type = m.type === undefined ? s.type : this.slotType(s.org, m.type), label = m.label === undefined ? s.label : this.slotLabel(m.label), move = m.here === true, a = move ? this.slotSpot(p, s) : this.slotAt(s); if (move || type !== s.type) { need(!v?.seats.some(Boolean) || (p.car === v.id && v.seats.filter(Boolean).length === 1), 'Somebody is sitting in it'); if (a) this.slotRoom(a, type); }
    await this.db.q('UPDATE slots SET type = $2, label = $3, spot = CASE WHEN $4 THEN NULL ELSE spot END, x = CASE WHEN $4 THEN $5 ELSE x END, y = CASE WHEN $4 THEN $6 ELSE y END, z = CASE WHEN $4 THEN $7 ELSE z END, h = CASE WHEN $4 THEN $8 ELSE h END WHERE id = $1', [s.id, type, label, move, a?.x ?? 0, a?.y ?? 0, a?.z ?? 0, a?.h ?? 0]);
    await this.loadSlots(); const n = this.slots.get(s.id); if (n && (move || type !== s.type)) this.slotGone(n); return n || s;
  },
  async slotEnd(m) { const s = this.slotOf(m.id); await this.db.q('DELETE FROM slots WHERE id = $1', [s.id]); this.slotGone(s); this.slots.delete(s.id); return s; },
};
export default {
  methods,
  async start(g) {
    // the first time: one vehicle in every bay of the headquarters
    for (const d of Object.keys(ORGS)) await g.db.tx(async (t) => { const [o] = await t.q('UPDATE orgs SET slotted = true WHERE org = $1 AND NOT slotted RETURNING org', [d]); if (!o) return; for (const [i] of (PLACES[d].garage || []).entries()) { const w = STARTER_CARS[d][i % STARTER_CARS[d].length]; await t.q('INSERT INTO slots (org, type, spot) VALUES ($1, $2, $3)', [d, FLEET[d].includes(w) ? w : FLEET[d][0], i]); } });
    await g.loadSlots(); for (const s of g.slots.values()) g.slotHome(s);
  },
  // off duty one gets out, also when somebody was let go at the wheel
  offDuty(g, p) { const v = p.car && g.cars.get(p.car); if (v?.slot && p.seat === 0) g.getOut(p); },
  tick(g, now) {
    if (g.tick % 50 !== 7) return;
    for (const s of g.slots.values()) {
      const v = g.slotCar(s); if (!v) { if (!(s.at > now)) { s.at = now + SLOTS.again; g.slotHome(s); } continue; } if (v.seats.some(Boolean)) { v.used = now; continue; } if (v.free || v.filling) continue;
      if (g.slotHere(s, v)) { if (now - v.used > SLOTS.wash && (v.cond < 100 || v.harm || v.dents || v.over)) { g.makeWhole(v); v.siren = false; } continue; } // back at its place it is looked after
      if (now - v.used > SLOTS.idle && ![...g.players.values()].some((q) => q.dept === s.org && dist(q, v) < SLOTS.near)) g.slotHome(s);
    }
  },
  actions: {
    // back to its place from wherever it stands, for everybody who may drive it
    fleetBack(p, m) {
      need(isOrg(p.dept), 'Go on duty first'); const s = this.slotOf(m.id); need(s.org === p.dept, 'That is not one of yours'); const v = this.slotCar(s); need(v, 'It comes back as soon as its place is free'); need(this.drives(p, v), 'Your rank may not take that vehicle'); need(!v.seats.some(Boolean), v.seats[0] ? `${this.players.get(v.seats[0])?.name || 'Somebody'} is driving it` : 'Somebody is sitting in it'); need(!v.filling, 'It is at the pump right now');
      need(!this.slotHere(s, v), 'It stands at its place'); const now = Date.now(); need(!(now - (p.backAt || 0) < 3000), 'One moment'); need(this.slotHome(s), 'Something stands on its place. Clear it first.'); p.backAt = now; this.toast(p, `${name(s)} is back at its place`, 'good'); return this.tabShow(p, 'fleet');
    },
  },
};
