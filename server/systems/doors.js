// Doors, bonnets and boots: who may open what, and when they fall shut again. The state is one number for each car, the same for everyone.
import { CAR_SIZE } from '../../shared/catalog.js';
import { GAR, SETS, garageDim, isGarage } from '../../shared/homes.js';
import { OPENS, bootOf, canOpen, doorOf, doorsOf, inWorld, isOpen, loadOf, nameOf, partAt, partOf, placesOf, standAt, swings, withPart } from '../../shared/harm.js';
import { touch } from '../../shared/physics.js';
import { mayStep } from './steps.js';
import { need, whole } from './util.js';

const REACH = 1.9;
const methods = {
  // may this person use the car as their own: owner, somebody with a key, whoever works with it
  holdsKey(p, v) { return v.owner === p.id || !!v.keys?.has(p.id) || v.work === p.id || v.staff === p.id || !!(v.dept && v.dept === p.dept); },
  // ms: it falls shut by itself after that. Without it somebody opened it by hand
  setDoor(v, i, on, ms = 0) { if (!doorsOf(v.type).includes(i) || partOf(v.harm, OPENS[i] || '') > 1) return; const was = v.open || 0; v.open = on ? was | (1 << i) : was & ~(1 << i); v.shut ||= []; v.shut[i] = on ? Date.now() + (ms || 45000) : 0; v.hands ||= []; v.hands[i] = on && !ms; },
  // getting in or out: the door beside that seat swings open for a moment, unless it is jammed or gone
  passDoor(v, seat) { const i = doorOf(v.type, seat); if (!canOpen(v.type) || Math.abs(v.v) > 3 || partOf(v.harm, OPENS[i])) return; if (isOpen(v.open, i)) { v.shut[i] = Date.now() + 1100; v.hands[i] = false; } else this.setDoor(v, i, true, 1100); },
  // near enough to a part of a car, and no wall between
  atPart(p, v, i) { const size = CAR_SIZE[v.type], y = v.y ?? 0, far = (a) => Math.hypot(p.x - a.x, p.z - a.z), s = placesOf(i, size, v.type).map((a) => inWorld(v, a)).reduce((a, b) => (far(b) < far(a) ? b : a)); return !p.car && !p.in && Math.abs((p.y || 0) - y) < 1.6 && Math.min(far(s), far(inWorld(v, partAt(i, size, v.type)))) < REACH && mayStep(this, p, { ...s, y }, y, REACH + 1); },
  // how full the boot looks to everyone, 0 to 3. Nobody else learns what is in it
  bootLook(v, n) { v.open = ((v.open || 0) & 63) | (Math.max(0, Math.min(3, n | 0)) << 6); },
  // is its boot open, and is this person standing at it?
  atBoot(p, v) { const n = bootOf(v.type); return !!isOpen(v.open, n) && this.atPart(p, v, n); },
  // ---------- in the garage at home ----------
  // The cars there stand in their bays and are no vehicles of the city, so their doors are kept here: number of the car -> what is open
  ajarOf(id) { return this.ajar?.get(id)?.open || 0; },
  setAjar(id, owner, i, on, ms = 0) { const m = (this.ajar ||= new Map()), a = m.get(id) || { open: 0, owner, until: 0, lid: 0 }; a.open = on ? a.open | (1 << i) : a.open & ~(1 << i); a.until = on && ms ? Date.now() + ms : i === a.lid ? 0 : a.until; if (on && ms) a.lid = i; if (a.open) m.set(id, a); else m.delete(id); this.tellGarage(owner); },
  // the car with this number in the garage where p is, and its bay
  inGarage(p, id) { if (!isGarage(p.in?.set)) return null; const o = this.players.get(p.in.owner), i = o ? o.garage.findIndex((c) => c.id === id) : -1, c = o?.garage[i], s = SETS[p.in.set], b = s.bays[i % GAR.page]; return c && b && !c.impounded && !this.outCar(c.id) && Math.floor(i / GAR.page) === (p.in.level || 0) ? { c, o, v: { type: c.type, x: s.x + b.x, z: s.z + b.z, h: b.h } } : null; },
  // everything on it as new: condition, dents, parts, doors shut. The load in the boot stays
  makeWhole(v) { v.over = false; if (v.cond !== undefined) v.cond = 100; v.dents = 0; v.harm = 0; v.hit = null; v.dying = null; v.wore = v.cond; v.open = loadOf(v.open) << 6; v.shut = v.hands = null; },
};
export default {
  methods,
  boarded(g, p, v) { g.passDoor(v, p.seat); },
  tick(g, now) {
    if (g.ajar?.size) for (const [id, a] of [...g.ajar]) { if (!g.inside(garageDim(a.owner)).length || g.outCar(id)) g.ajar.delete(id); else if (a.until && now > a.until) g.setAjar(id, a.owner, a.lid, false); }
    for (const p of g.players.values()) if (p.trunk?.car && p.in) { const k = g.inGarage(p, p.trunk.car); if (!k || !canOpen(k.c.type)) continue; const n = bootOf(k.c.type), a = g.ajar?.get(k.c.id); if (!isOpen(a?.open, n)) g.setAjar(k.c.id, k.o.id, n, true, 1500); else if (a.until && a.lid === n) a.until = now + 1500; }
    // a lid stands open while somebody looks into that trunk, and falls shut after them
    for (const p of g.players.values()) { const o = p.trunk, v = o && !p.in && (o.org ? g.cars.get(o.v) : g.outCar(o.car)); if (!v || !canOpen(v.type)) continue; const n = bootOf(v.type); if (!isOpen(v.open, n)) g.setDoor(v, n, true, 1500); else if (!v.hands?.[n]) v.shut[n] = now + 1500; }
    for (const v of g.cars.values()) {
      const open = (v.open || 0) & 63; if (!open) continue; const fast = Math.abs(v.v) > 2.5 || v.free;
      for (let i = 0; i < 6; i++) if ((open >> i) & 1) {
        if (now >= (v.shut?.[i] || 0)) { let busy = false; if (v.hands?.[i] && !fast) { const a = inWorld(v, standAt(i, CAR_SIZE[v.type], v.type)); for (const q of g.players.values()) if (!q.car && !q.in && Math.hypot(q.x - a.x, q.z - a.z) < 4) { busy = true; break; } } if (busy) v.shut[i] = now + 8000; else g.setDoor(v, i, false); continue; }
        if (fast) { v.shut[i] = Math.min(v.shut[i], now + 700); continue; }
        // an open door stands out into the street: a car that passes too close bends it shut or tears it off
        if (!swings(v.type, i)) continue; const [w, l] = CAR_SIZE[v.type], side = i % 2 ? -1 : 1, e = inWorld(v, [side * (w / 2 + 0.62), partAt(i, [w, l], v.type)[1] + l * 0.045]), box = { x: e.x, z: e.z, h: v.h, W: 0.7, L: 0.35 };
        for (const u of g.cars.values()) { if (u === v || Math.abs(u.x - e.x) > 7 || Math.abs(u.z - e.z) > 7 || Math.abs((u.y ?? 0) - (v.y ?? 0)) > 1.7) continue; const sp = Math.hypot(u.free?.vx || 0, u.free?.vz || 0) || Math.min(Math.abs(u.v), (u.real ?? 0) + 2); if (sp < 1.2) continue; const [W, L] = CAR_SIZE[u.type]; if (!touch({ x: u.x, z: u.z, h: u.h, W, L }, box)) continue; g.setDoor(v, i, false); v.harm = withPart(v.harm, OPENS[i], sp > 7 ? 2 : 1); g.wearDown(v, 1); g.wearDown(u, 1); break; }
      }
    }
  },
  actions: {
    // by hand, from outside, or from the seat for one's own door
    door(p, m) {
      need(whole(m.n, 0, 5), 'What do you want to open?'); const v = this.cars.get(m.v), i = m.n; need(v && canOpen(v.type) && doorsOf(v.type).includes(i), 'That does not open'); need(!p.downed && !p.cuffed && !(p.jail > 0), 'Not right now'); need(Math.abs(v.v) < 1.2 && !v.free, 'The car has to stand still');
      if (p.car) need(p.car === v.id && doorOf(v.type, p.seat) === i, 'You cannot reach that from your seat'); else need(this.atPart(p, v, i), 'Walk up to it first'); const now = Date.now(); need(now - (p.doorAt || 0) > 350, 'One moment'); p.doorAt = now;
      if (isOpen(v.open, i)) { this.setDoor(v, i, false); return; } need(this.holdsKey(p, v) || (p.car && !p.cuffed), 'It is locked'); const s = i < 4 ? partOf(v.harm, OPENS[i]) : 0; need(s < 2, 'The door is gone'); need(!s, 'The door is jammed. A repair helps.'); need(!v.recall, `The ${nameOf(v.type, i)} ${nameOf(v.type, i).endsWith('s') ? 'stay' : 'stays'} shut now`); this.setDoor(v, i, true);
    },
    // the same in the garage: whoever has a key opens them, everyone in there may close them
    garageDoor(p, m) {
      need(whole(m.n, 0, 5) && whole(m.id, 1, 2147483647), 'What do you want to open?'); need(isGarage(p.in?.set), 'Go to your garage first'); const k = this.inGarage(p, m.id), i = m.n; need(k, 'That car does not stand here'); const { c, o, v } = k; need(doorsOf(c.type).includes(i), 'That does not open'); need(!p.downed && !p.cuffed, 'Not right now');
      const size = CAR_SIZE[c.type], far = (a) => Math.hypot(p.x - a.x, p.z - a.z); need(Math.min(...[...placesOf(i, size, c.type), partAt(i, size, c.type)].map((a) => far(inWorld(v, a)))) < REACH, 'Walk up to it first'); const now = Date.now(); need(now - (p.doorAt || 0) > 350, 'One moment'); p.doorAt = now; const open = isOpen(this.ajarOf(c.id), i);
      if (!open) need(o === p || p.lent?.has(c.id), 'It is locked'); this.setAjar(c.id, o.id, i, !open);
    },
    // the belt: it saves most of what a crash does to you
    belt(p, m) { need(p.car, 'You are not in a car'); p.belt = !!m.on; this.send(p, { t: 'belt', on: p.belt }); },
  },
};
