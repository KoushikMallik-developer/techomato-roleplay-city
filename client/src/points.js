// What E offers at each place in the city. Places come from the shared plan, so they are where the server expects them.
import { LAND, PLACES, STOPS, MARKET, plotAt, toLocal } from '../../shared/city.js';
import { HOTEL, SETS, flatOf } from '../../shared/homes.js';
import { REACH, rearOf } from '../../shared/trunk.js';
import { typesOf } from '../../shared/fleet.js';
import { isLaw } from '../../shared/orgs.js';
import { ATM, ATMS } from '../../shared/money.js';
import { COURSE } from '../../shared/army.js';
import { CHORES } from '../../shared/law.js';
import { RECEPTIONS } from '../../shared/reception.js';
import { besidePump, pumpNear, tillNear } from '../../shared/pumps.js';
import { bayNear, fills, homeAt, openTo } from '../../shared/parking.js';

export const TILLS = MARKET.map((m) => ({ shop: m.shop, ...m.till })), FRONTS = MARKET.map((m) => ({ shop: m.shop, ...m.front }));
const beside = (g, o) => [...g.cars.values()].some((c) => besidePump(o.b, c.o.root.position)); // at a post in a car park only when a car stands there
// each: where, how near, when it shows, what it offers
const ROOFS = ['medical', 'police', 'fbi'];
const POINTS = [
  { at: () => ATMS, r: ATM.r - 0.4, on: () => true, e: (q) => ({ label: 'Cash machine', panel: 'atm', target: q.id }) },
  { at: () => [PLACES.store.till, ...PLACES.store.shelves], r: 2.2, on: () => true, e: { label: 'General store', panel: 'store' } },
  { at: () => [PLACES.mall.till, ...PLACES.mall.shelves], r: 2.2, on: () => true, e: { label: 'Annapurna Fresh Market', panel: 'store' } },
  { at: () => PLACES.police.book, r: 4, on: (s) => s.escort, e: { label: 'Charge sheet', send: { t: 'bookSee' } } },
  { at: () => PLACES.prison.van, r: 7, on: (s) => s.captive?.drive, e: { label: 'Hand them over', hold: { k: 'deliver' } } },
  { at: () => PLACES.prison.pass.out, r: 3.4, on: (s) => (isLaw(s.dept) || s.dept === 'medical') && !s.escort, e: { label: 'Go in through the inner gate', send: { t: 'prisonGate' } } },
  { at: () => PLACES.prison.pass.in, r: 3.4, on: () => true, e: { label: 'Go out through the inner gate', send: { t: 'prisonGate' } } },
  { at: () => PLACES.prison.visit.visitor, r: 2, on: (s) => !s.visit && !s.escort && !s.jail, e: { label: 'Visit somebody', panel: 'visits' } },
  { at: () => PLACES.police.impound, r: 3, on: (s) => s.cars.some((c) => c.impounded), e: { label: 'Get your towed car back', panel: 'towed' } },
  { at: () => PLACES.police.records, r: 3, on: (s) => isLaw(s.dept), e: { label: 'Police computer', panel: 'computer' } },
  { at: () => PLACES.medical.exam, r: 3.4, on: (s) => s.dept === 'medical' && !s.task, e: { label: 'Study a textbook case', send: { t: 'textbook' } } },
  { at: () => PLACES.gov.ballot, r: 3, on: (s, st) => st.city?.election, e: { label: 'Ballot box', panel: 'city', target: 'vote' } },
  { at: () => PLACES.gov.laws, r: 3, on: () => true, e: { label: 'Read the laws', panel: 'city', target: 'laws' } },
  { at: () => PLACES.gov.licence, r: 3, on: () => true, e: { label: 'Licences', panel: 'licences' } },
  { at: () => PLACES.gov.mayor, r: 3.4, on: (s) => s.mayor, e: { label: 'Your desk', panel: 'city', target: 'desk' } },
  { at: () => PLACES.school.board, r: 4, on: (s) => s.dept === 'school', e: { label: 'Give a lesson', panel: 'lesson' } },
  { at: () => PLACES.school.desk, r: 3, on: (s) => s.dept === 'school', e: { label: 'Check the answer book', send: { t: 'markNext' } } },
  { at: () => PLACES.school.class, r: 8, on: (s, st) => !s.dept && st.lesson?.state === 'open' && !st.lesson.in, e: { label: 'Sit down for the lesson', send: { t: 'lessonJoin' } } },
  { at: () => STOPS.map((s) => ({ ...s.wait, id: s.id })), r: 4, on: (s) => !s.dept, e: (q) => ({ label: `Bus stop: ${STOPS[q.id].name}`, panel: 'bus', target: q.id }) },
  { at: () => FRONTS, r: 2.6, on: () => true, e: (q, s) => ({ label: s.shop === q.shop ? 'Your shop' : 'Buy something', panel: 'shop', target: q.shop }) },
  { at: () => ROOFS.map((o) => PLACES[o].roof.up), r: 2, level: 1, on: () => true, e: { label: 'Up to the roof', send: { t: 'roof' } } },
  { at: () => ROOFS.map((o) => PLACES[o].roof.top), r: 2, level: 1, on: () => true, e: { label: 'Take the lift down', send: { t: 'roof' } } },
  { at: () => PLACES.flats.lift, r: 3, on: () => true, e: { label: 'Take the lift', panel: 'lift' } },
  { at: () => [PLACES.agency.desk, PLACES.agency.board], r: 3, on: () => true, e: { label: 'Homes to rent and buy', panel: 'agency' } },
  { at: () => [HOTEL.door, HOTEL.desk], r: 3, on: () => true, e: { label: 'Hotel', panel: 'hotel' } },
  { at: (g) => { const w = g.walk; if (!w) return null; let i = -1; for (const [a, b] of [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]]) if (i < 0) i = plotAt(w.x + a, w.z + b); const m = i >= 0 && g.homes.get(i)?.meta; return m?.lot ? { x: w.x, z: w.z, plot: i } : null; }, r: 3, on: (s) => !s.task, e: (q) => ({ label: 'Up for auction', panel: 'homes', target: { lot: q.plot } }) },
  { at: () => PLACES.army.gate, r: 6.5, on: (s, st) => !s.base && !st.house, e: { label: 'Ring the bell at the gate', send: { t: 'gateAsk' } } },
  { at: () => PLACES.army.range.lanes, r: 1.5, on: (s) => s.org?.id === 'army' || s.pass, e: { label: 'Shoot a round in this lane', send: { t: 'rangeGo' } } },
  { at: () => COURSE.start, r: 3.4, on: (s) => s.org?.id === 'army' || s.pass, e: { label: 'Run the training course', send: { t: 'courseGo' } } },
  { at: () => [COURSE.points.at(-1), PLACES.army.range.door], r: 3, on: () => true, e: { label: 'Best times and scores', panel: 'armyboard' } },
  { at: () => PLACES.army.canteen.counter, r: 3, on: (s) => s.org?.id === 'army' && (s.food < 85 || s.drink < 85), e: { label: 'Have a meal', send: { t: 'armyMeal' } } },
  { at: () => PLACES.army.medical.exam, r: 3.4, on: (s) => s.org?.id === 'army' && s.hp < 95, e: { label: 'Rest until you are fit', hold: { k: 'armyHeal' } } },
  { at: () => PLACES.army.command, r: 3.4, on: (s) => s.dept === 'army', e: { label: 'The border map', panel: 'jobs', target: { app: 'border' } } },
  // the receptions come last: a counter with work for you, or a thing right in front of you, goes first. Whoever works here has the desk of the team instead
  { at: () => Object.values(RECEPTIONS).map((r) => ({ x: r.to.x, z: r.to.z, id: r.id, org: r.org })), r: 2.7, on: (s) => !s.escort, e: (q, s) => (q.org && s.dept === q.org ? null : { label: `Talk to ${RECEPTIONS[q.id].name}`, panel: 'reception', target: q.id }) },
];
// inside a house the way to the garage is at any of its doors
const atDoor = (g, idx, me) => { const h = g.homes.get(idx); if (!h) return false; const [u, v] = toLocal(h.info, me.x, me.z); return h.doors.some((d) => Math.hypot(d.x - u, d.z - v) < 1.7 && Math.abs(d.y + LAND + h.info.y - me.y) < 1.5); };
export function pointNear(g, me, s, state) {
  const near = (q, r) => Math.hypot(q.x - me.x, q.z - me.z) <= r;
  if (s.visit) return { label: 'End the visit', send: { t: 'visitEnd' } };
  if (s.jail) { const T = s.term, P = PLACES.prison; if (T?.place !== 'prison') return { label: 'Custody', panel: 'custody' }; if (T.chore && near(T.chore.at, 2.6)) return { label: CHORES[T.chore.k].do, hold: { k: 'chore' } }; if (near(P.canteen, 4)) return { label: 'Have a meal', send: { t: 'prisonMeal' } }; if (P.phones.some((q) => near(q, 2.6))) return T.line > Date.now() ? { label: 'Use the phone', panel: 'phone' } : { label: 'Make a call', send: { t: 'prisonCall' } }; return null; }
  if (s.labour?.at) return near(s.labour.at, 2.6) ? { label: 'Clean this up', hold: { k: 'litter' } } : null;
  for (const p of POINTS) { if (!p.on(s, state)) continue; const q = [p.at(g)].flat().find((x) => x && near(x, p.r) && (!p.level || Math.abs(x.y - me.y) < 1.6)); const e = q && (typeof p.e === 'function' ? p.e(q, s, state) : p.e); if (e) return e; }
  if (state.house === null) { if (s.owes && tillNear(me)) return { label: `Pay for the fuel: ${s.owes}`, panel: 'pump', target: state.pump && { st: state.pump.st, bay: state.pump.bay } }; const o = pumpNear(me); if (o && (o.s.kind === 'petrol' || beside(g, o))) return { label: s.owes ? `Pay ${s.owes}` : o.s.kind === 'petrol' ? 'Fill up' : 'Charge the car', panel: 'pump', target: { st: String(o.s.id), bay: o.i } }; }
  // at the back of a vehicle: its trunk, for whoever has a key, for the team of a service, and for the police
  if (state.house === null) for (const [id, c] of g.cars) { if (c.d) continue; const q = c.o.root.position; if (!near(q, 6)) continue; if (!near(rearOf({ type: c.type, x: q.x, z: q.z, h: c.o.root.rotation.y }), REACH - 0.1)) continue; if (c.garage ? c.owner === g.you.id || s.lent?.includes(c.garage) : s.dept && s.org?.id === s.dept && typesOf(s.dept, s.post).includes(c.type)) return { label: 'Open the trunk', panel: 'trunk', target: { v: id } }; if (c.garage && s.dept === 'police' && !s.escort) return { label: 'Look into the trunk', panel: 'search', target: { v: id, type: c.type } }; }
  if (!s.dept && (state.city?.duty?.police || 0) > 0) for (const t of TILLS) if (near(t, 1.9)) return { label: 'Rob the till', hold: { k: 'rob', id: t.shop } };
  if (isLaw(s.dept) && !s.escort) for (const [id, c] of g.cars) { const q = c.o.root.position; if (c.owner && c.owner !== g.you.id && !c.d && near(q, 4)) return { label: 'Tow this car', hold: { k: 'tow', id } }; }
  if (state.bag?.repairkit) for (const [id, c] of g.cars) if ((c.cond < 9.5 || c.harm) && !c.d && near(c.o.root.position, 4)) return { label: 'Repair this car', hold: { k: 'repair', id } };
  // the garage: in a free bay, or at home
  const o = bayNear(me); if (o) { if (o.k.kind === 'impound') return s.cars.some((c) => c.impounded) ? { label: 'Get your towed car back', panel: 'towed' } : null; if (!s.cars.length || !openTo(o.k, s.org?.id)) return null; for (const [, c] of g.cars) if (fills(o.b, c.o.root.position)) return null; return { label: `Your garage: bay ${o.b.n}`, panel: 'garage' }; }
  for (const a of s.garages || []) if (state.house === null && homeAt(me, [a.home]) !== null) return { label: `Visit ${a.name} in the garage`, send: { t: 'garageIn', id: a.id } };
  if (s.cars.length && homeAt(me, (s.plots || []).map((q) => q.idx)) !== null && (state.house === null || atDoor(g, state.house, me))) { const own = [...g.cars.values()].some((c) => c.garage && c.owner === g.you.id && !c.d && near(c.o.root.position, 4)); if (!own) return { label: 'Go into your garage', send: { t: 'garageIn' } }; }
  return null;
}
// the hallway of the tower: the lift, and a door on each side
export function hallOffer(me, state) {
  const H = SETS.hall, near = (q, r) => Math.hypot(me.x - H.x - q.x, me.z - H.z - q.z) < r, o = H.spots, d = o.doors.findIndex((q) => near(q, 1.5)); if (d < 0) return near(o.lift, 1.9) ? { label: 'Take the lift', panel: 'lift' } : null;
  const idx = state.hall.idx[d], own = (state.me.plots || []).some((q) => q.idx === idx) || (state.me.homes || []).some((q) => q.plot === idx), no = flatOf(idx).no; return { label: own ? `Go into ${no}, your home` : `Flat ${no}`, send: { t: 'flatIn', door: d } };
}
