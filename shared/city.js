// The city as the game uses it: every public place with its doors and desks, bus stops, homes, solid things and names.
// The land and the streets come from shared/world.js, the ground plans of public places from shared/plans.js, the other buildings from shared/lots.js.
// The server and the browser both use this file, so a plot, a road or a hospital door is in the same place for everyone.
import * as W from './world.js';
import { PRISON } from './prison.js';
import { groundPlan } from './plans.js';
import { GANGS, GARAGE } from './gangs.js';
import { AIRBAYS, PADS } from './airport.js'; import { BERTHS, GUARD, LOTBAYS, FUEL, DECK } from './harbour.js'; import { HALL, PLATES, PICKUP } from './showroom.js'; import { MALLBAYS, UNITS } from './mall.js'; import { ROOFS, roofDoor } from './roofs.js';
import { ROOMS, roomShape } from './rooms.js';
import { roadside as bySide } from './roadside.js';
import { shoreIn } from './shore.js';
import { avoid } from './gates.js';
import { guardSolid } from './guards.js';
import { POSTS, TOWER, borderPosts as postSites, fenceSolid } from './border.js';
import { kindOf, houseOf, lotShape, carpark, pumps } from './lots.js';
import { dress } from './dressing.js';

export { LAND, PLOT, hash2, PLOTS_MAX, SITES, PARKS, ROADS, JUNCTIONS, DISTRICTS, BOUNDS, plotInfo, plotGate, plotDrive, DRIVE, plotsOfBlock, toWorld, toLocal, along, lane, roadNear, roadAt, nearJunction, routeTo, districtAt, landUse, openPlots, groundAt, toSea, toHills } from './world.js';
export { solidOf, LOOSE } from './plans.js';
const { LAND, SITES, toWorld, toLocal, AREA } = W;
export const P = AREA; // things are handed out in squares of this size, metres
export const SIDE = 1; // everybody drives on the left

/* ---------- rooms that many use, each in their own dimension: they stand far outside the city, one per square along x ---------- */
export const CELLS = { j: 64, 2: { room: 'hallway', w: 12, d: 4.6 } };
export const inCell = (x, z) => Math.abs(z - CELLS.j * P) < P / 2;

/* ---------- what is under a place ---------- */
export function surface(x, z, y = Infinity, out = {}) {
  if (!inCell(x, z)) return W.surface(x, z, y, out); out.y = LAND; out.nx = out.nz = 0; out.ny = 1; out.kind = 'pave'; out.water = null; out.deck = false; out.road = -1; return out;
}
const S = {};
export const landY = (x, z, y = Infinity) => surface(x, z, y, S).y;
export const onRoad = (x, z) => !inCell(x, z) && W.onRoad(x, z);
export const nearestRoad = W.nearestRoad;
export const plotAt = (x, z) => (inCell(x, z) ? -1 : W.plotAt(x, z));
// is the water here too deep to stand in? Whoever stands on a pier or a jetty is not in it
export const WADE = 1.25; export const tooDeep = (x, z, y = Infinity, more = 0) => { const s = surface(x, z, y, S); return s.water !== null && !s.deck && s.water - s.y > WADE + more && !(deckY(x, z, y + 0.6) > s.water - 0.4); };
// how far the city's price list counts a plot from the centre
export const ringOfPlot = (idx) => { const p = W.PLOTS[idx]; return 2 + Math.round(Math.hypot(p.x + 330, p.z - 500) / 260); };

/* ---------- public places ---------- */
// what stands on the ground of a site. Places without an entry have a plan of their own name
const PLAN = { ...Object.fromEntries(Object.keys(POSTS).map((id) => [id, 'borderpost'])), heliport: 'plaza' };
export const SITE_NAMES = {
  cityhall: 'City Hall', hospital: 'City Hospital', police: 'Police Headquarters', roads: 'Roads & Traffic Depot', fire: 'Fire Station', market: 'Market Row', dealer: 'Motor House', bank: 'City Bank', school: 'City School', sports: 'Sports Ground', works: 'Water & Power Works', station: 'Bus & Taxi Station',
  hotel: 'Neelkamal Hotel', flats: 'Surya Heights', store: 'Chandni General Store', agency: 'Naya Ghar Estates', gunshop: 'Shergarh Arms', fbi: 'FIB Office', courier: 'Courier Centre', college: 'City College', mall: 'Sunder Mall', offices: 'Trade Centre', garden: 'Lotus Garden', showroom: 'Marine Drive Motors', harbour: 'City Harbour', quaypark: 'Harbour Square', heliport: 'City Heliport', airport: 'City Airport', army: 'Army Base', prison: 'Neem Valley Prison',
  ...Object.fromEntries(Object.entries(POSTS).map(([id, p]) => [id, p[0]])),
  gang_red: 'Brickworks Yard', gang_purple: 'Lounge Yard', gang_yellow: 'Motor Yard', gang_blue: 'Boxing Yard', gang_green: 'Nursery Yard',
};
export const GROUNDS = Object.values(SITES).map((s) => ({ id: s.id, site: s, type: PLAN[s.id] || s.id, name: SITE_NAMES[s.id] || '', plan: groundPlan(PLAN[s.id] || s.id, s) }));
// where the yard of a site runs up to its front edge cars come and go, and in the middle people do
for (const g of GROUNDS) { if (g.id.startsWith('post_')) continue; const e = g.site.d / 2, l = g.plan.pave.filter((b) => /road|asphalt/.test(b.m) && b.z + b.d / 2 > e - 1.2 && b.w > 3).map((b) => ({ u: b.x, w: Math.min(b.w, g.site.w - 1) })); if (!l.some((d) => Math.abs(d.u) < d.w / 2)) l.push({ u: 0, w: 10 }); g.site.drives = l; }
const ground = Object.fromEntries(GROUNDS.map((g) => [g.id, g]));
export const groundOf = (id) => ground[id];
export const BLOCK_NAMES = SITE_NAMES;
// a box or a spot of a ground plan, where it stands in the city
const boxAt = (s, b) => { const [x, z] = toWorld(s, (b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2), o = { x, z, h: s.h, W: b.x1 - b.x0, L: b.z1 - b.z0, y0: s.y + b.y0, y1: s.y + b.y1 }; if (b.low) o.low = true; if (b.carOnly) o.carOnly = true; if (b.gate) o.gate = b.gate; if (b.shut) o.shut = b.shut; return sized(o); };
const sized = (o) => { o.c = Math.cos(o.h); o.s = Math.sin(o.h); o.ex = (Math.abs(o.c) * o.W + Math.abs(o.s) * o.L) / 2; o.ez = (Math.abs(o.s) * o.W + Math.abs(o.c) * o.L) / 2; return o; };
export const spotOf = (id, x, z, h = 0, y = 0) => { const s = SITES[id], [X, Z] = toWorld(s, x, z); return { x: X, z: Z, y: s.y + LAND + y, h: s.h + h }; };
const at = spotOf;
export const buildingOf = (id, room) => ground[id].plan.buildings.find((b) => b.room === room);
function spots(id, room) { const b = buildingOf(id, room), R = b.inside, y = R.base || 0, to = ([x, z, r = 0]) => at(id, b.x + x, b.z + z, (r * Math.PI) / 2, y), out = { site: id, door: at(id, b.x + R.door.x, b.z + b.d / 2 + (R.base ? 9 : 3)) }; for (const [k, v] of Object.entries(R.spots)) out[k] = Array.isArray(v[0]) ? v.map(to) : to(v); return out; }
export const FLAT_FLOORS = 12; // floors with flats in the apartment tower, two flats on each
const hall = (() => { const c = CELLS[2]; return { ...c, x: 2 * P, z: CELLS.j * P, style: 'cell', floors: 1, fh: 3.6, h: 3.6, inside: ROOMS[c.room]() }; })();
const cars = (id, list, h = 0) => list.map(([x, z]) => at(id, x, z, h));
const base = (() => { const id = 'army', q = (x, z, h = 0) => at(id, x, z, h), hq = spots(id, 'armyhq'), arms = spots(id, 'armyarms'), med = spots(id, 'armymed'), mess = spots(id, 'messhall'), rest = spots(id, 'barracks'); return {
  ...hq, gate: q(0, 108.5, Math.PI), guard: q(3.2, 96), armory: arms.issue, keeper: arms.keeper, medical: med, canteen: mess, barracks: { ...rest, beds: [-18.6, -14.4, -10.2, -6, 6, 10.2, 14.4, 18.6].map((x) => q(-96 + x, 14 - 2.4)) },
  garage: [90.4, 96.6, 102.8].map((x) => q(x, -8)), parade: q(0, 14), flag: q(0, -7), helipad: q(100, 73), hangars: [q(72, -36), q(104, -36)], tank: q(-27, 74), range: { door: q(14, -60.5, Math.PI), lanes: [0, 1, 2, 3, 4, 5].map((n) => q(4 + n * 4, -66, Math.PI)), targets: [0, 1, 2, 3, 4, 5].map((n) => q(4 + n * 4, -86)) },
  training: { start: q(-120, -76, Math.PI / 2), lanes: [[-110, -73.4], [-99, -79], [-82, -73.4], [-70, -79], [-50, -73.4], [-50, -90], [-65, -87], [-80, -93], [-92, -86.6], [-105, -93], [-117, -86]].map(([x, z]) => q(x, z)), end: q(-120, -88) },
  track: [[122.5, 94], [122.5, -94], [-122.5, -94], [-122.5, 94], [5, 95]].map(([x, z]) => q(x, z)),
}; })();
export const PLACES = {
  army: base,
  ...Object.fromEntries(Object.keys(GANGS).map((id) => { const s = spots(id, id); return [id, { ...s, desk: s.duty, garage: cars(id, GARAGE), gate: at(id, 0, 27, Math.PI) }]; })),
  prison: (() => { const id = 'prison', q = (x, z, h = 0) => at(id, x, z, h), hall = spots(id, 'prisonhall'), A = spots(id, 'cellsA'), B = spots(id, 'cellsB'), mess = spots(id, 'prisonmess'), sick = spots(id, 'prisonsick'), work = spots(id, 'prisonwork'); return {
    ...hall, gate: q(30, 40, Math.PI), van: q(27, 25), pass: { out: q(27.4, 16.2, Math.PI), in: q(27.4, 11.4, Math.PI) }, free: q(-26, 66), cells: [...A.cells, ...B.cells], guards: [A.guard, B.guard], blocks: [A.door, B.door], yard: q(4, -4), phones: [-19.5, -18.1, -16.7, -15.3].map((x) => q(x, 8.9, Math.PI)), weights: [-7, -2.6, 1.8].map((z) => q(-19.6, z, Math.PI / 2)),
    canteen: mess.counter, kitchen: mess.kitchen, laundry: work.laundry, workshop: work.workshop, garden: [-15, -20.4, -25].map((z) => q(61.6, z, Math.PI / 2)), sick: { duty: sick.duty, beds: sick.beds, exam: sick.exam }, visit: { prisoner: hall.prisoner, visitor: hall.visitor }, garage: [[55, 47], [58, 47], [49, 63]].map(([x, z]) => q(x, z)), site: id,
  }; })(),
  gov: { ...spots('cityhall', 'cityhall'), garage: cars('cityhall', [[-30, 34], [-24, 34]], Math.PI / 2) },
  medical: { ...spots('hospital', 'hospital'), drop: at('hospital', 16, 6), garage: cars('hospital', [[14, 26], [20, 26], [26, 26], [32, 26]]) },
  police: { ...spots('police', 'police'), drop: at('police', 16, 4), garage: cars('police', [[14, 26], [20, 26], [26, 26], [32, 26]]) },
  fire: { ...spots('fire', 'fire'), garage: cars('fire', [[0, 22], [12, 22], [24, 22]]) },
  roads: { ...spots('roads', 'roads'), tip: at('roads', -12, 24), garage: cars('roads', [[6, 24], [14, 24], [22, 24], [30, 24]]) },
  courier: { ...spots('courier', 'courier'), yard: at('courier', 14, 14), garage: cars('courier', [[-26, 26], [-22, 26], [-18, 26], [-14, 26]]) },
  dealer: { ...spots('dealer', 'dealer'), garage: cars('dealer', [[26, 25], [32, 25]]) },
  bank: (({ vaultDoor, vaultIn, loot, ...q }) => ({ ...q, vault: { ...vaultIn, door: vaultDoor, loot }, yard: at('bank', 34.7, -24, 0) }))(spots('bank', 'bank')), school: { ...spots('school', 'school'), garage: cars('school', [[24, 4], [30, 4]]) }, sports: { ...spots('sports', 'club') }, utility: { ...spots('works', 'works'), garage: cars('works', [[2, -8], [7, -8], [12, -8]]) },
  transport: { ...spots('station', 'station'), garage: cars('station', [[-26, 16], [-19, 16], [-12, 16], [-5, 16]]), rank: cars('station', [[6, 12], [12, 12], [18, 12], [24, 12], [30, 12]]) },
  hotel: spots('hotel', 'hotel'), agency: spots('agency', 'agency'), store: spots('store', 'store'), gunshop: (({ way, lanes, targets, ...q }) => ({ ...q, range: { door: way, lanes, targets } }))(spots('gunshop', 'gunshop')),
  fbi: { ...spots('fbi', 'fbi'), garage: cars('fbi', [[9, 13], [15, 13], [23, 13], [29, 13]]) },
  // the showroom of the finest cars: spots are its turning plates, pickup is where a car is handed over
  showroom: { ...spots('showroom', 'luxhall'), spots: PLATES.map(([x, z, h]) => at('showroom', HALL.x + x, HALL.z + z, h)), pickup: at('showroom', PICKUP.x, PICKUP.z, 0), garage: [at('showroom', PICKUP.x, PICKUP.z, 0), ...cars('showroom', [[28.8, 11.1], [28.8, 5.1]], -Math.PI / 2)] },
  mall: (({ units, ...q }) => ({ ...q, units: units.map((u, i) => ({ id: UNITS[i].id, name: UNITS[i].name, ...u })) }))(spots('mall', 'mallhall')), college: spots('college', 'college'),
  harbour: { ...spots('harbour', 'harbourhall'), fuel: at('harbour', FUEL.x, FUEL.z + 1, Math.PI), berths: BERTHS.map((b) => ({ n: b.n, ...at('harbour', b.x, b.z, b.h), y: 0, len: b.len, wid: b.wid, stand: { ...at('harbour', ...b.stand), y: DECK } })) },
  airport: { ...spots('airport', 'heliclub'), terminal: at('airport', -10, 529, Math.PI), pads: at('airport', 231, 545, Math.PI) },
  // residents' cars come up from below the tower and stand in the yard beside it
  flats: { ...spots('flats', 'flats'), garage: { entry: at('flats', 13, -3, Math.PI / 2), spots: [4, 22].flatMap((z) => [0, 1, 2, 3, 4, 5].map((i) => at('flats', 21 + (i - 2.5) * 2.7, z, z === 4 ? 0 : Math.PI))) }, hall: { lift: { x: hall.x + hall.inside.spots.lift[0], z: hall.z + hall.inside.spots.lift[1], y: LAND, h: Math.PI / 2 }, doors: hall.inside.spots.doors.map(([x, z]) => ({ x: hall.x + x, z: hall.z + z, y: LAND, h: 0 })) } },
  // where people wake up after being knocked out: along the ward, between the two rows of beds. The first one is the usual one
  hospitalBed: { ...at('hospital', -22.6, -15), more: [[-22.6, -20.5], [-24.6, -18], [-24.6, -13], [-22.6, -11], [-24.6, -23]].map(([x, z]) => at('hospital', x, z)) },
};
// the rentable shops of Market Row: the till, and the place in front of the counter. The number is the shop's own
export const MARKET = ground.market.plan.buildings.filter((b) => b.room === 'shop').sort((a, b) => a.shop - b.shop).map((b) => { const f = ([x, z, r = 0]) => at('market', b.x + x, b.z + z, (r * Math.PI) / 2, b.inside.base || 0); return { shop: b.shop, till: f(b.inside.spots.till), front: f(b.inside.spots.duty) }; });
export const SPAWN = { ...at('hotel', -4, 27, Math.PI) };

/* ---------- car parks: open lots with marked bays, one near every home, shop and public place ---------- */
{
  const names = new Map(), of = (p, q) => { const [x, z] = toWorld(p, q.x, q.z); return { x, z, y: p.y + LAND, h: p.h + q.h }; };
  // bays: in the order of the numbers painted on them, 2.8 by 5.5 metres or longer. w, d: the whole lot
  PLACES.parkings = [...W.SHOPS, ...W.HOUSES].filter((p) => p.carpark).map((p) => {
    const street = W.ROADS[p.road].name, n = (names.get(street) || 0) + 1; names.set(street, n);
    const bays = carpark(p).bays.map((b) => ({ n: b.n, ...of(p, b), len: b.len, wid: b.wid, charge: !!b.charge, wheel: !!b.wheel }));
    return { id: p.carpark, kind: 'public', name: n > 1 ? `${street} ${n}` : street, x: p.x, z: p.z, y: p.y + LAND, h: p.h, w: p.w, d: p.d, bays, size: bays.length, busy: W.landUse(p.x, p.z) === 'city' };
  });
  // at the airport: a car park in front of the terminal, and the pads where helicopters come out and go back in
  const lot = (id, name, x, z, h, w, d, bays, o = {}) => PLACES.parkings.push({ id, kind: 'public', name, site: 'airport', ...at('airport', x, z, h), w, d, size: bays.length, busy: false, ...o, bays: bays.map((b) => ({ n: b.n, ...at('airport', b.x, b.z, b.h || 0), len: b.len || 24, wid: b.wid || 24, charge: false, wheel: false })) });
  lot('airport-cars', 'City Airport 1', -68, 563, 0, 92, 23, AIRBAYS.filter((b) => b.x < 0)); lot('airport-cars2', 'City Airport 2', 77, 563, 0, 74, 23, AIRBAYS.filter((b) => b.x > 0)); lot('airport-air', 'Airport pads', 243, 466, 0, 142, 112, PADS, { for: 'air' });
  // in the harbour: a car park, the berths for everybody's boats, and two each for the police and the army. y of a berth is the sea, stand is where one gets in
  { const H = (b) => ({ n: b.n, ...at('harbour', b.x, b.z, b.h), y: 0, len: b.len, wid: b.wid, charge: false, wheel: false, stand: { ...at('harbour', ...b.stand), y: DECK } }), put = (id, kind, name, x, z, w, d, bays, o) => PLACES.parkings.push({ id, kind, name, site: 'harbour', ...at('harbour', x, z, 0), w, d, size: bays.length, busy: false, ...o, bays });
    put('harbour-cars', 'public', 'City Harbour', 36, 9.2, 36, 23, LOTBAYS.map((b) => ({ ...H({ ...b, stand: [b.x, b.z, b.h] }), y: SITES.harbour.y + LAND, stand: undefined }))); put('harbour-boats', 'public', 'Harbour berths', 2, -78, 100, 80, BERTHS.map(H), { for: 'boat' }); for (const org of ['police', 'army']) put(`harbour-${org}`, org, `${org === 'police' ? 'Police' : 'Army'} berths`, GUARD.find((b) => b.org === org).x, -61, 5, 26, GUARD.filter((b) => b.org === org).map(H), { for: 'boat' }); }
  PLACES.parkings.push({ id: 'mall-cars', kind: 'public', name: 'Sunder Mall', site: 'mall', ...at('mall', 0, 23.9, 0), w: 74, d: 18, size: MALLBAYS.length, busy: false, bays: MALLBAYS.map((b) => ({ n: b.n, ...at('mall', b.x, b.z, b.h), len: b.len, wid: b.wid, charge: false, wheel: false })) });
  // where the police keep towed cars
  { const P = 'police', bays = Array.from({ length: 6 }, (_, i) => ({ n: i + 1, ...at(P, 36.7, -10.3 - i * 3.1, -Math.PI / 2), len: 5.8, wid: 3.1, charge: false, wheel: false })); PLACES.parkings.push({ id: 'police-impound', kind: 'impound', name: 'Police impound', site: P, ...at(P, 32, -17.4, 0), w: 16, d: 29, size: bays.length, busy: false, bays }); }
  // the landing places of the services: on the roofs, and on the ground in the army base. up: the lift inside, top: the door on the roof
  for (const [id, r] of Object.entries(ROOFS)) { const P = PLACES[r.org], b = ground[id].plan.buildings.find((q) => q.roof === r), pad = at(id, b.x + r.pad.x, b.z + r.pad.z, 0, r.y + r.pad.up), [x, z, q] = roofDoor(r); P.roof = { up: P.roof, top: at(id, b.x + x, b.z + z, (q * Math.PI) / 2, r.y), pad }; }
  PLACES.pads = [...Object.values(ROOFS).map((r) => ({ id: `${r.org}-pad`, org: r.org, name: r.name, site: PLACES[r.org].site, ...PLACES[r.org].roof.pad, size: 2 * r.pad.r })), { id: 'army-pad', org: 'army', name: 'Army base pad', site: 'army', ...PLACES.army.helipad, size: 26 }];
  for (const q of PLACES.pads) PLACES.parkings.push({ id: q.id, kind: q.org, name: q.name, site: q.site, for: 'air', x: q.x, z: q.z, y: q.y, h: q.h, w: q.size, d: q.size, size: 1, busy: false, bays: [{ n: 1, x: q.x, z: q.z, y: q.y, h: q.h, len: Math.min(q.size, 24), wid: Math.min(q.size, 24), charge: false, wheel: false }] });
  PLACES.helipads = PLACES.parkings.find((p) => p.id === 'airport-air').bays.map((b) => ({ n: b.n, x: b.x, z: b.z, y: b.y, h: b.h, name: `Airport pad ${b.n}` })).concat(PLACES.pads.map((q) => ({ n: 1, org: q.org, x: q.x, z: q.z, y: q.y, h: q.h, name: q.name })));
}

/* ---------- the border ---------- */
// the posts of the army: where one stands on the tower, the way through the fence in front of it (null where there is none), and what is inside the hut
PLACES.borderPosts = postSites().map(({ id, x, z, h, way }) => { const kind = POSTS[id][1], T = TOWER[kind], hut = spots(id, 'borderhut'), t = at(id, T.x, T.z, 0); return { id, name: SITE_NAMES[id], kind, ...at(id, 0, 6), site: id, tower: { ...t, y: t.y + T.top }, gate: way ? { ...way, get y() { return W.groundAt(way.x, way.z); } } : null, entry: at(id, 0, SITES[id].d / 2 - 0.6), ...hut, garage: [at(id, 6.4, kind === 'hill' ? 0.6 : 0.4, Math.PI / 2)] }; });
export { fenceSpots, setFence, onFence, landings } from './border.js';

/* ---------- cash machines: in the street beside car parks in every district, and inside some public places ---------- */
// x, z: where somebody stands in front of it. box: the machine itself
PLACES.atms = [...['hotel', 'medical', 'store', 'transport', 'mall'].map((id) => ({ id: `in-${id}`, name: SITE_NAMES[PLACES[id].site], ...PLACES[id].atm, inside: true }))];
{
  const lots = PLACES.parkings.filter((p) => !p.site), far = (p) => PLACES.atms.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > 330), add = (p) => { const b = spotOn(p, 6.6, p.d / 2 - 0.55), s = spotOn(p, 6.6, p.d / 2 + 0.55); PLACES.atms.push({ id: `at-${p.id}`, name: p.name, x: s.x, z: s.z, y: s.y, h: p.h + Math.PI, box: { ...b, h: p.h } }); };
  function spotOn(p, u, v) { const [x, z] = toWorld(p, u, v); return { x, z, y: p.y }; }
  for (const d of W.DISTRICT_NAMES) { const l = lots.filter((p) => W.districtAt(p.x, p.z) === d && p.w > 20); if (!l.length) continue; const x = l.reduce((a, p) => a + p.x, 0) / l.length, z = l.reduce((a, p) => a + p.z, 0) / l.length; l.sort((a, b) => a.busy === b.busy ? Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z) : a.busy ? -1 : 1); const a = l.find(far); if (a) add(a); }
  for (const p of lots) if (p.busy && p.w > 20 && PLACES.atms.length < 44 && far(p)) add(p);
}

/* ---------- bus lines: loops through the city that keep their stops on the left ---------- */
export const LINES = [
  { name: 'Centre', color: '#1b6a7a', stops: ['hotel', 'bank', 'agency', 'cityhall', 'store', 'hospital', 'station'] },
  { name: 'North', color: '#8a3b8f', stops: ['station', 'school', 'fbi', 'army', 'college', 'offices', 'police', 'bank'] },
  { name: 'South and east', color: '#c2571a', stops: ['cityhall', 'market', 'flats', 'gunshop', 'harbour', 'works', 'sports', 'mall', 'fire', 'dealer'] },
  { name: 'West and coast', color: '#2f7a43', stops: ['station', 'roads', 'courier', 'heliport', 'airport', 'garden', 'showroom', 'market'] },
];
export const STOPS = LINES.flatMap(({ stops }, n) => stops.map((id) => ({ id, line: n + 1 }))).map(({ id: site, line }, id, all) => {
  const s = SITES[site], [gx, gz] = toWorld(s, 0, s.d / 2 + 2), o = W.roadNear(gx, gz, 200, (r) => !r.air && r.kind !== 'dirt' && r.kind !== 'highway'), r = o.r, twin = all.findIndex((q) => q.id === site) !== id; let q = o.s + (twin ? -1 : 1) * o.side * 17; q = Math.max(r.t0 + 9, Math.min(r.len - r.t1 - 9, q));
  const p = W.lane(r, q, o.side, r.half - 1.5), b = W.lane(r, q, o.side, r.half + r.walk - 0.95), w = W.lane(r, q, o.side, r.half + r.walk * 0.45); return { id, line, site, name: SITE_NAMES[site], x: p.x, z: p.z, y: p.y, h: p.h, wait: { x: w.x, z: w.z, y: p.y + LAND }, shelter: { t: r.walk > 2.5 ? 'shelter' : 'stoppole', x: b.x, z: b.z, y: p.y + LAND, h: p.h - Math.PI / 2, sign: SITE_NAMES[site] } };
});

/* ---------- streets, names and lights ---------- */
export const streetAt = (x, z) => { const o = W.roadNear(x, z, 260, (r) => r.kind !== 'dirt' || true); return o ? o.r.name : ''; };
export function placeName(x, z) {
  if (inCell(x, z)) return ''; const p = W.padAt(x, z); if (p?.t === 'site') return SITE_NAMES[p.id] || W.districtAt(x, z); if (p?.t === 'plot') return W.plotInfo(p.idx).address;
  const o = W.roadNear(x, z, 60); if (o) return o.r.name; if (W.toSea(x, z) < 90) return W.toSea(x, z) < 10 ? 'The sea' : 'The beach'; if (W.lakeAt(x, z) < 30) return 'Moti Lake'; return W.toHills(x, z) > 30 ? 'The hills' : W.districtAt(x, z);
}
export { lightAt, hasLights } from './roadside.js';

/* ---------- squares of the city: everything that stands there ---------- */
// trees, lamps and signs beside the streets, without the ones that would stand in a bus stop or in front of a public place
const sides = new Map(); avoid.push(...STOPS.flatMap((s) => [[s.shelter.x, s.shelter.z, 5.5], [s.wait.x, s.wait.z, 3]]), ...GROUNDS.map((g) => { const e = at(g.id, 0, g.site.d / 2 + 1); return [e.x, e.z, 8]; }), ...PLACES.atms.filter((g) => g.box).map((g) => [g.x, g.z, 3]), ...PLACES.parkings.map((p) => [p.x + Math.sin(p.h) * (p.d / 2 + 2.5), p.z + Math.cos(p.h) * (p.d / 2 + 2.5), 9]));
export function roadside(i, j) {
  const key = i * 4096 + j; let o = sides.get(key); if (o) return o; if (sides.size > 900) sides.clear(); const a = bySide(i, j), x = i * P, z = j * P, stops = STOPS.filter((s) => Math.abs(s.x - x) < P && Math.abs(s.z - z) < P), gates = [...GROUNDS.map((g) => at(g.id, 0, g.site.d / 2 + 1)), ...PLACES.parkings.map((p) => ({ x: p.x + Math.sin(p.h) * (p.d / 2 + 2.5), z: p.z + Math.cos(p.h) * (p.d / 2 + 2.5) }))].filter((g) => Math.abs(g.x - x) < P && Math.abs(g.z - z) < P), cash = PLACES.atms.filter((g) => g.box && Math.abs(g.x - x) < P && Math.abs(g.z - z) < P);
  // gates of homes and the way into every yard stay free
  const yards = []; for (let u = i - 1; u <= i + 1; u++) for (let v = j - 1; v <= j + 1; v++) { const q = W.near(u, v); for (const p of [...q.plots, ...q.houses]) yards.push(p); } const ahead = (p) => yards.some((q) => { const [u, v] = toLocal(q, p.x, p.z); return Math.abs(u) < 1.9 && v > 0 && v < q.d / 2 + 9; });
  const inLane = (p) => { const k = W.surface(p.x, p.z, (p.y ?? 0) + 1, S).kind; return k === 'road' || k === 'deck'; };
  const free = (p) => stops.every((s) => Math.hypot(s.shelter.x - p.x, s.shelter.z - p.z) > 4.2) && gates.every((g) => Math.hypot(g.x - p.x, g.z - p.z) > 6) && cash.every((g) => Math.hypot(g.x - p.x, g.z - p.z) > 1.9) && !ahead(p) && !W.inDrive(p.x, p.z) && (p.strip || !inLane({ x: p.x, z: p.z, y: p.y ?? p.y0 })), pick = (l) => l.filter(free);
  o = { ...a, trees: pick(a.trees), lamps: pick(a.lamps), poles: pick(a.poles), things: pick(a.things), signs: pick(a.signs), solid: pick(a.solid), free };
  sides.set(key, o); return o;
}
export const shopKind = (p) => (p.kind ??= kindOf(p, W.districtAt(p.x, p.z), W.ROADS[p.road].kind === 'avenue'));
export const houseKind = (p) => (p.kind ??= houseOf(p, W.districtAt(p.x, p.z)));
// the pavement in front of every shop and office
/* ---------- fuel: stations on the main roads, and charging posts there and in the car parks ---------- */
// bays: where a car stands to fill up. pump: the machine beside it. till: where one pays, shop: the door, air: air and water
PLACES.stations = (() => {
  const l = [], names = new Map(), of = (p, x, z, h = 0) => { const [X, Z] = toWorld(p, x, z); return { x: X, z: Z, y: p.y + LAND, h: p.h + h }; }, named = (n) => { const k = (names.get(n) || 0) + 1; names.set(n, k); return k > 1 ? `${n} ${k}` : n; };
  for (const p of W.SHOPS) if (shopKind(p) === 'petrol') { const q = pumps(p), name = named(`${W.ROADS[p.road].name} Fuel`), c = q.charge; l.push({ id: `f${p.id}`, name, kind: 'petrol', for: 'car', ...of(p, 0, p.d / 2 - 7), bays: q.bays.map((b) => ({ ...of(p, b.x, b.z, b.h), pump: of(p, ...b.pump) })), till: of(p, ...q.till, Math.PI), shop: of(p, ...q.shop, Math.PI), air: of(p, q.air[0] + 1, q.air[1], -Math.PI / 2) }, { id: `e${p.id}`, name, kind: 'charge', for: 'car', ...of(p, c.x, c.z), bays: [{ ...of(p, c.x, c.z, c.h), pump: of(p, ...c.post) }] }); }
  for (const q of PLACES.parkings) { const bays = q.bays.filter((b) => b.charge).map((b) => ({ x: b.x, z: b.z, y: b.y, h: b.h, n: b.n })); if (bays.length) l.push({ id: `e-${q.id}`, name: q.name, kind: 'charge', for: 'car', x: bays[0].x, z: bays[0].z, y: q.y, h: q.h, parking: q.id, bays }); }
  l.push({ id: 'f-boat', name: 'Harbour Fuel', kind: 'petrol', for: 'boat', ...at('harbour', FUEL.x, FUEL.z), y: DECK, bays: [{ ...at('harbour', FUEL.x, FUEL.z - 6.2, Math.PI / 2), y: 0, pump: { ...at('harbour', FUEL.x, FUEL.z - 3), y: DECK } }], till: { ...at('harbour', FUEL.x + 1.6, FUEL.z + 0.7, Math.PI / 2), y: DECK }, shop: PLACES.harbour.door, air: { ...at('harbour', FUEL.x - 2.4, FUEL.z + 2, Math.PI), y: DECK } });
  l.push({ id: 'f-air', name: 'Airport Fuel', kind: 'petrol', for: 'air', ...at('airport', 175.2, 538.5), bays: [{ ...at('airport', 175.2, 534), pump: at('airport', 172, 534) }], till: at('airport', 174.2, 537, -Math.PI / 2), shop: PLACES.airport.door, air: at('airport', 174.2, 531) });
  return l;
})();
export const SHOPFRONTS = W.SHOPS.filter((p) => !p.carpark).map((p) => { const [x, z] = toWorld(p, 0, p.d / 2 + 0.6); return { x, z, y: p.y + LAND, h: p.h }; });
// the pillars and walls of bridges, and the walls around plots
const FENCE = [[-W.PLOT.w / 2 - 0.09, -W.PLOT.d / 2, -W.PLOT.w / 2 + 0.09, W.PLOT.d / 2], [W.PLOT.w / 2 - 0.09, -W.PLOT.d / 2, W.PLOT.w / 2 + 0.09, W.PLOT.d / 2], [-W.PLOT.w / 2, W.PLOT.d / 2 - 0.1, -1.6, W.PLOT.d / 2 + 0.1], [1.6, W.PLOT.d / 2 - 0.1, W.DRIVE.u - 1.9, W.PLOT.d / 2 + 0.1], [W.DRIVE.u + 1.9, W.PLOT.d / 2 - 0.1, W.PLOT.w / 2, W.PLOT.d / 2 + 0.1]].map(([x0, z0, x1, z1]) => ({ x0, z0, x1, z1, y0: -0.5, y1: LAND + 0.48, low: true }));
// ground that is wider than a square is shared out: every square gets the houses, things, paving and walls that stand in it
const isBig = (s) => s.w > P || s.d > P; let shared = null;
function bigParts(i, j) {
  if (!shared) { shared = new Map(); for (const g of GROUNDS) if (isBig(g.site)) {
    const cell = (x, z) => { const [X, Z] = toWorld(g.site, x, z), key = Math.round(X / P) * 4096 + Math.round(Z / P); let l = shared.get(key); if (!l) shared.set(key, (l = new Map())); let o = l.get(g.id); if (!o) l.set(g.id, (o = { ...g, plan: { type: g.type, buildings: [], trees: [], pave: [], props: [], lamps: [], solid: [], decks: [] } })); return o.plan; };
    for (const k of ['buildings', 'trees', 'props', 'lamps']) for (const o of g.plan[k]) cell(o.x, o.z)[k].push(o); for (const k of ['solid', 'decks']) for (const o of g.plan[k]) cell((o.x0 + o.x1) / 2, (o.z0 + o.z1) / 2)[k].push(o);
    // paving in tiles. n: how many layers lie below it
    const all = g.plan.pave; all.forEach((o, n) => { o.n = 0; for (let m = 0; m < n; m++) { const q = all[m]; if (Math.abs(q.x - o.x) < (q.w + o.w) / 2 && Math.abs(q.z - o.z) < (q.d + o.d) / 2) o.n = Math.max(o.n, q.n + 1); } const a = Math.ceil(o.w / 24), c = Math.ceil(o.d / 24); for (let u = 0; u < a; u++) for (let v = 0; v < c; v++) { const x = o.x - o.w / 2 + (o.w * (u + 0.5)) / a, z = o.z - o.d / 2 + (o.d * (v + 0.5)) / c; if (!all.slice(n + 1).some((q) => Math.abs(q.x - x) + o.w / a / 2 <= q.w / 2 && Math.abs(q.z - z) + o.d / c / 2 <= q.d / 2)) cell(x, z).pave.push({ ...o, x, z, w: o.w / a, d: o.d / c }); } });
  } }
  return [...(shared.get(i * 4096 + j)?.values() || [])];
}
// how far above the ground its paving is drawn at a place: whatever stands there is lifted by as much, so that no tyre or shoe sinks in
export function paved(x, z) {
  const p = W.padAt(x, z); if (p?.t !== 'site') return 0; const g = ground[p.id]; if (!g) return 0; if (!shared && isBig(g.site)) bigParts(0, 0); const [u, v] = toLocal(p, x, z); let up = 0; g.plan.pave.forEach((q, n) => { if (Math.abs(u - q.x) <= q.w / 2 && Math.abs(v - q.z) <= q.d / 2) up = Math.max(up, layer(q, n)); }); return up;
}
export const layer = (q, n) => 0.006 + (q.n === undefined ? n * 0.004 : q.n * 0.014);
const plans = new Map();
export function blockPlan(i, j) {
  const key = i * 4096 + j; let q = plans.get(key); if (q) return q; if (plans.size > 1400) for (const k of plans.keys()) { plans.delete(k); if (plans.size <= 1000) break; }
  q = { i, j, x: i * P, z: j * P, type: 'city', name: '', grounds: [], buildings: [], props: [], solid: [], decks: [] };
  if (j === CELLS.j) { q.type = 'cell'; if (i === 2) { q.buildings = [hall]; q.solid = roomShape(hall, hall.inside, LAND).map((b) => boxAt({ x: 0, z: 0, y: 0, h: 0 }, b)); } plans.set(key, q); return q; }
  const near = W.near(i, j); for (const g of [...near.sites.filter((s) => !isBig(s)).map((s) => ground[s.id]), ...bigParts(i, j)]) {
    const { plan, site } = g; q.grounds.push(g); for (const b of plan.buildings) q.buildings.push(Object.assign(b, { site })); for (const d of plan.decks) q.decks.push({ ...boxAt(site, { ...d, y0: 0, y1: d.y }), y: site.y + d.y, roof: d.roof });
    const loose = new Map(); for (const p of plan.props) { const [x, z] = toWorld(site, p.x, p.z), o = { ...p, x, z, y: site.y + LAND + (p.y || 0), h: site.h + (p.r * Math.PI) / 2, site }; loose.set(p, o); q.props.push(o); } for (const b of plan.solid) { const o = boxAt(site, b); if (b.loose) o.loose = loose.get(b.loose); q.solid.push(o); }
  }
  for (const s of STOPS) if (Math.round(s.shelter.x / P) === i && Math.round(s.shelter.z / P) === j) { const p = { ...s.shelter, r: 0 }; q.props.push(p); const c = Math.cos(p.h), n = Math.sin(p.h); q.solid.push(sized(p.t === 'shelter' ? { x: p.x - n * 0.5, z: p.z - c * 0.5, h: p.h, W: 3.4, L: 0.12, y0: p.y, y1: p.y + 2.4 } : { x: p.x, z: p.z, h: p.h, W: 0.16, L: 0.16, y0: p.y, y1: p.y + 3 })); }
  for (const a of PLACES.atms) if (a.box && Math.round(a.box.x / P) === i && Math.round(a.box.z / P) === j) { q.props.push({ t: 'cashpoint', r: 0, ...a.box }); q.solid.push(sized({ x: a.box.x, z: a.box.z, h: a.box.h, W: 1.15, L: 0.8, y0: a.box.y, y1: a.box.y + 2.35 })); }
  for (const b of roadside(i, j).solid) q.solid.push(sized({ ...b }));
  for (const d of shoreIn(i, j).decks) q.decks.push(sized({ ...d }));
  const lot = (p, kind) => { for (const [x0, z0, x1, z1, top, low = 0, small] of lotShape(p, kind)) q.solid.push(boxAt(p, { x0, z0, x1, z1, y0: low ? LAND + low : -0.5, y1: LAND + top, low: !!small })); };
  for (const p of near.shops) lot(p, shopKind(p)); for (const p of near.houses) lot(p, houseKind(p));
  for (const p of near.plots) { if (W.hasHouse(p)) lot(p, houseKind(p)); else for (const b of FENCE) q.solid.push(boxAt(p, b)); }
  for (const b of W.bridgeWalls(i, j)) q.solid.push(sized(b)); for (const b of fenceSolid(i, j)) q.solid.push(sized(b)); for (const b of guardSolid(i, j)) q.solid.push(sized(b));
  // gardens, cafe tables, benches: what makes it look lived in
  const more = dress(i, j, roadside(i, j), landY, (p) => (p.t === 'shop' ? shopKind(p) : houseKind(p))); q.dress = more.put; for (const b of more.solid) q.solid.push(sized(b));
  plans.set(key, q); return q;
}
// more plots are open for auction now: their houses are gone
export function setOpened(n) { const was = W.openPlots(); W.setOpened(n); for (let k = Math.min(was, n); k < Math.max(was, W.openPlots()); k++) { const p = W.PLOTS[k]; if (p) plans.delete(Math.round(p.x / P) * 4096 + Math.round(p.z / P)); } if (n !== was) opened.forEach((f) => f(Math.min(was, n), Math.max(was, n))); }
const opened = new Set(); export const onOpened = (f) => { opened.add(f); return () => opened.delete(f); };
// locked doors: which of them are open now. The server decides, every browser follows
const OPEN = new Set(); export const isOpen = (id) => OPEN.has(id), openGate = (id, on) => { if (on) OPEN.add(id); else OPEN.delete(id); }, openGates = (l) => { OPEN.clear(); for (const id of l || []) OPEN.add(id); }, gatesOpen = () => [...OPEN];
// everything solid within reach of a place. Fills and returns out
export function solidsNear(x, z, reach, out = []) {
  const m = reach + 48; for (let i = Math.round((x - m) / P); i <= Math.round((x + m) / P); i++) for (let j = Math.round((z - m) / P); j <= Math.round((z + m) / P); j++) for (const s of blockPlan(i, j).solid) if (!s.gone && !(s.gate && OPEN.has(s.gate)) && Math.abs(s.x - x) < s.ex + reach && Math.abs(s.z - z) < s.ez + reach) out.push(s); return out;
}
// is a place inside a turned box? pad: how much bigger the box counts
export const inBox = (b, x, z, pad = 0) => { const a = x - b.x, c = z - b.z; return Math.abs(a * b.c - c * b.s) <= b.W / 2 + pad && Math.abs(a * b.s + c * b.c) <= b.L / 2 + pad; };
// steps and raised floors of public buildings: the highest one that is not above lim
export function deckY(x, z, lim) { let y = -Infinity; for (let i = Math.round((x - 48) / P); i <= Math.round((x + 48) / P); i++) for (let j = Math.round((z - 48) / P); j <= Math.round((z + 48) / P); j++) for (const d of blockPlan(i, j).decks) if (d.y <= lim && d.y > y && !(d.roof && lim === Infinity) && inBox(d, x, z)) y = d.y; return y; }
// where somebody stands who is at height y: ground, bridge, steps or a raised floor
export const standY = (x, z, y = Infinity) => Math.max(landY(x, z, y), deckY(x, z, y + 0.6));
// the room a point is in, if it is inside a public building
export function roomAt(x, z) {
  if (inCell(x, z)) return Math.abs(x - hall.x) < hall.w / 2 && Math.abs(z - hall.z) < hall.d / 2 ? hall : null;
  const p = W.padAt(x, z); if (p?.t !== 'site') return null; const [u, v] = toLocal(p, x, z); for (const b of ground[p.id].plan.buildings) if (b.inside && Math.abs(u - b.x) < b.w / 2 && Math.abs(v - b.z) < b.d / 2) return Object.assign(b, { site: p }); return null;
}

// the same for somebody at height y: on the roof nobody is in a room any more
export const roomIn = (p) => { const b = roomAt(p.x, p.z); return b?.roof && p.y > b.site.y + b.roof.y - 1 ? null : b; };

/* ---------- rounds through the streets, for the driving test and the street race ---------- */
// from a road on, always the next street on the left, until it is back where it began
export function leftLoop(id, way = 1) {
  const r0 = W.ROADS[id], out = []; let e = r0, w = way; for (let k = 0; k < 40; k++) {
    out.push([e, w]); const n = w > 0 ? e.b : e.a, q = W.along(e, w > 0 ? e.len : 0, {}), ax = q.dx * w, az = q.dz * w; let best = null, ba = Infinity;
    for (const f of n.e) if (!f.air && f.kind !== 'dirt' && f.kind !== 'highway') for (const v of [1, -1]) { if ((v > 0 ? f.a : f.b) !== n || (f === e && v === -w)) continue; const g = W.along(f, v > 0 ? 0 : f.len, {}), bx = g.dx * v, bz = g.dz * v, t = Math.atan2(ax * bz - az * bx, ax * bx + az * bz); if (t < ba) { ba = t; best = [f, v]; } }
    if (!best) break; [e, w] = best; if (e === r0 && w === way) break;
  }
  return out;
}
// places in the left lane along such a round, about this far apart and never on a junction
export function loopPoints(loop, step = 120) { const out = []; for (const [r, w] of loop) { const a = (r.t0 || 0) + 8, b = r.len - (r.t1 || 0) - 8, n = Math.max(1, Math.round((b - a) / step)); if (b < a) continue; for (let k = 0; k < n; k++) { const f = (k + 0.5) / n, p = W.lane(r, w > 0 ? a + (b - a) * f : b - (b - a) * f, w); out.push({ x: p.x, y: p.y, z: p.z, h: p.h }); } } return out; }
// the same along the way from one place to another
export function wayPoints(from, to, step = 120) { const l = W.routeTo(from, to), out = []; let d = step / 2; for (let k = 1; k < l.length; k++) { const a = l[k - 1], b = l[k], m = Math.hypot(b.x - a.x, b.z - a.z); if (!m) continue; d += m; if (d < step) continue; const o = W.roadNear(b.x, b.z, 12); if (!o || o.s < (o.r.t0 || 0) + 6 || o.s > o.r.len - (o.r.t1 || 0) - 6) continue; d = 0; const p = W.along(o.r, o.s), w = p.dx * (b.x - a.x) + p.dz * (b.z - a.z) > 0 ? 1 : -1, q = W.lane(o.r, o.s, w); out.push({ x: q.x, y: q.y, z: q.z, h: q.h }); } return out; }

/* ---------- where work turns up ---------- */
const PAVED = W.ROADS.filter((r) => !r.air && r.walk > 1.2 && r.kind !== 'highway' && r.len - (r.t0 || 0) - (r.t1 || 0) > 24), nearBy = new Map();
const roadsBy = (at, reach) => { const k = `${Math.round(at.x)},${Math.round(at.z)},${reach}`; let l = nearBy.get(k); if (!l) { l = PAVED.filter((r) => Math.hypot(r.mid[0] - at.x, r.mid[1] - at.z) < reach); let sum = 0; l = l.map((r) => [r, (sum += r.len)]); if (nearBy.size > 200) nearBy.clear(); nearBy.set(k, l); } return l; };
// some street within reach of a place: { r, s, way }
export function someStreet(at, reach = 700, rnd = Math.random) { const l = roadsBy(at, reach); if (!l.length) return someStreet(at, reach * 2, rnd); const t = rnd() * l.at(-1)[1], [r] = l.find((q) => q[1] >= t), a = (r.t0 || 0) + 8, b = r.len - (r.t1 || 0) - 8; return { r, s: a + (b - a) * rnd(), way: rnd() < 0.5 ? 1 : -1 }; }
export function pavementAt({ r, s, way }) { const p = W.lane(r, s, way, r.half + Math.min(1.5, r.walk * 0.55)); return { x: p.x, z: p.z, y: p.y + LAND, h: p.h - Math.PI / 2 }; }
export function laneAt({ r, s, way }) { const p = W.lane(r, s, way); return { x: p.x, z: p.z, y: p.y, h: p.h }; }
