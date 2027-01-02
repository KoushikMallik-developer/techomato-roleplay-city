// City Bank: its ground with the walled yard behind the gate, the hall for everybody, and behind the staff door the offices, the control room, the corridor with bars and the vault.
// Metres from the middle of the ground or of the building, the street on +z. Looks are drawn by client/src/engine/bank.js.
// Four doors are locked: bank.staff, bank.bars, bank.vault, bank.back. openGate(id, on) in shared/city.js opens one, on the server and in every browser.
import { wallX, wallZ, row, one, palms, posters, lamps } from './roomkit.js';
const G = '#1b5a4b';
export const LOCKED = ['vault', 'bars', 'control', 'office', 'back']; // what nobody reaches while the doors are locked
export const YARD = { x0: 23, x1: 40.6, z0: -39.4, z1: -7, gate: [31, 38.4] };

export function bankPlan({ B, T, Pv, Pr, Lawn, Bed, Many, S }) {
  Pv(0, 0, 80, 80, 'pave_slab'); Pv(0, 18, 15, 44, 'pave_sett'); Pv(0, 18, 11, 44, 'pave_bond'); Pv(26, 21, 26, 38, 'road'); Pv(34.7, -2.6, 7.4, 9.4, 'road'); Pv(31.8, -23.2, 17.4, 32.4, 'road');
  B('bankhouse', 0, -23, 46, 32, 3, { room: 'bank', sign: 'CITY BANK', mat: 'wall_stone', accent: G, fh: 4 }); for (const x of [3.6, 7.6, 11.6]) for (const s of [-1, 1]) S(s * x - 0.75, -4.5, s * x + 0.75, -3, 9);
  for (const s of [-1, 1]) { Pr('globe', s * 6.6, 3); Pr('globe', s * 6.6, 30); Pr('bench', s * 10.4, 5.6, 0); Pr('bin', s * 9.4, 35.6); } T(-31, -14, 0.95, 0); T(-31, -28, 1, 1); Lawn(-32, -21, 14, 30, 'w');
  Lawn(-24, 20, 28, 34, 'wsn'); Bed(-24, 20, 8, 8); Pr('statue', -24, 20, 0, { v: 4 }); for (const [x, z, q] of [[-34, 8, 0], [-34, 32, 1], [-14, 8, 1], [-14, 32, 0]]) T(x, z, 1, q); for (const [x, z, q] of [[-24, 13, 2], [-24, 27, 0]]) Pr('bench', x, z, q);
  Pr('bays', 22.2, 10, 0, { n: 6, w: 2.7 }); Pr('bays', 22.2, 30, 0, { n: 6, w: 2.7 }); Pr('arrow', 34.7, 26, 0); Pr('fountain', 0, 18); Many('bollard', 5, -4, 39, 2, 0);
  // the yard: a wall with iron on top, the gate to the car park, a place for the van that brings the money
  const Y = YARD, wall = (x0, z0, x1, z1) => { const v = x0 === x1, l = v ? z1 - z0 : x1 - x0, n = Math.ceil(l / 12); for (let i = 0; i < n; i++) { const w = l / n, a = (i + 0.5) * w; Pr('bankwall', v ? x0 : x0 + a, v ? z0 + a : z0, v ? 1 : 0, { w }); } S(x0 - (v ? 0.2 : 0), z0 - (v ? 0 : 0.2), x1 + (v ? 0.2 : 0), z1 + (v ? 0 : 0.2), 3.4); };
  wall(Y.x1, Y.z0, Y.x1, Y.z1); wall(Y.x0, Y.z0, Y.x1, Y.z0); wall(Y.x0, Y.z1, Y.gate[0], Y.z1); wall(Y.gate[1], Y.z1, Y.x1, Y.z1); Pr('bankgate', (Y.gate[0] + Y.gate[1]) / 2, Y.z1, 0, { w: Y.gate[1] - Y.gate[0] }); for (const x of Y.gate) S(x - 0.35, Y.z1 - 0.35, x + 0.35, Y.z1 + 0.35, 4);
  Pr('hatch', 27.6, -24, 1, { w: 6, d: 3.4 }); Pr('parked', 27, -14.6, 0, { v: 'van', c: 1 }); Pr('armycrates', 38.4, -36.6, 0); S(37, -38, 39.8, -35.2, 1.6); Pr('bin', 24.2, -29.4); for (const z of [-12, -34]) { Pr('lampair', 38.9, z, 1); S(38.75, z - 0.15, 39.05, z + 0.15, 8); }
}

export const bank = () => ({
  h: 3.9, front: [-1, 1].flatMap((s) => [5.6, 9.6, 14, 18.6].map((x) => [s * x - 1.15, s * x + 1.15, 0.7, 3.05])), door: { x: 0, w: 5, h: 2.9 }, back: { z: -9.3, w: 1.5, h: 2.35 }, floor: 'floor_slab', tone: '#ece6d8', wall: ['wall_plaster_white', '#faf6ea'], trim: '#c9a24a', wains: ['wall_walnut', '#d9bfa8'], ceil: 'coffer',
  zones: [['floor_carpet_wool', '#3f6f62', -18.6, 7.4, 7.4, 8], ['floor_carpet_wool', '#3f6f62', 18.6, 9.6, 7.4, 9], ['floor_concrete', '#8f979c', -17.6, -11.8, 10, 7.6], ['floor_concrete', '#6f777c', 5, -9.3, 35.2, 2.5], ['floor_concrete', '#5d656a', -10.8, -11.8, 3.5, 7.6], ['floor_carpet_wool', '#4a5a66', -15.8, -5.5, 13.6, 4.8], ['floor_carpet_wool', '#5b7a70', 15.9, -5.5, 13.4, 4.8]], feature: [[13.2, -2.9, 5, 0, 'paint', G]],
  walls: [...wallX(-3, -22.7, 22.7, [-1, 1.2]), ...wallX(-8, -22.7, 22.7, [4, 5.6]), ...wallZ(-9, -8, -3, [-6.7, -5.1]), ...wallZ(9, -8, -3, [-6.7, -5.1]), ...wallX(-10.6, -9, 22.7, [10, 11.6]), ...wallZ(-9, -15.7, -10.6), ...wallZ(-12.6, -15.7, -8, [-12.95, -10.65])],
  gates: [{ id: 'bank.staff', kind: 'staff', x: 0.1, z: -3, r: 0, w: 2.2, h: 2.5 }, { id: 'bank.bars', kind: 'bars', x: -9, z: -9.3, r: 1, w: 2.6, h: 2.5 }, { id: 'bank.vault', kind: 'vault', x: -12.6, z: -11.8, r: 1, w: 2.3, h: 2.5 }, { id: 'bank.back', kind: 'back', x: 22.85, z: -9.3, r: 1, w: 1.5, h: 2.35 }],
  items: [...row('teller', 5, -12, -0.4, 2.6, 0), ...row('teller', 2, 4.4, -0.4, 2.6, 0), one('rope', -8, 3), one('rope', -5.6, 3), ...row('atm', 3, 17, -2.6, 1.6, 0), one('lounge', -18.8, 7.6, 0, { c: 3 }), one('officedesk', 18, 8, 3), one('officechair', 19.4, 8, 3), one('officedesk', 18, 12, 3), one('officechair', 19.4, 12, 3), ...palms([-22, 14.6], [22, 14.6], [-22, -2], [22, 4.6], [2.2, -2.2], [-2.2, -2.2]), ...[-11, -4, 4, 11].map((x) => one('pillar', x, 8.4, 0, { c: 3.9 })), one('leaflets', 10.2, -2.4), one('screens', 13.2, -2.84), one('bigclock', -14.6, -2.9), one('showcase', -12, 14.4), one('showcase', 11.8, 14.4), one('doormat', 0, 14.8), one('seal', 0, 3.8, 0, { c: 2 }), ...posters(-22.6, 1, [3, 3]), ...posters(22.6, 3, [0.4, 0], [3, 2]), one('runner', 0, 10.4, 0, { c: 2 }),
    // the offices behind the staff door
    one('meeting', -5.2, -5.5), one('workpod', 2, -6.94), one('filing', 8.4, -3.5, 3), one('filing', 8.4, -4.2, 3), one('pinboard', 6.6, -7.88), one('watercooler', -8.5, -7.5, 1),
    // the manager
    one('mayordesk', 17.6, -5.6, 3), one('officechair', 19.2, -5.6, 3), one('officechair', 15.8, -5, 1), one('bookcase', 21.4, -3.35, 2), one('safe', 21.9, -7.3, 3), one('painting', 16, -7.92), one('palm', 10, -3.6),
    // the control room with its cameras
    one('camwall', -16, -7.9), one('radiodesk', -16, -6.6), one('officechair', -16, -5.2, 2), one('radiodesk', -18.6, -6.6), one('officechair', -18.6, -5.2, 2), one('panelboard', -22.3, -5.4, 1), one('locker', -11, -3.4, 2),
    // the corridor, the room of the guards and the archive
    ...row('locker', 4, 13.6, -15.4, 1.6, 0), one('benchgym', 16, -13.4), one('messtable', 4.6, -13.4), one('vending', 21.9, -12.6, 3, { c: 1 }), ...row('filing', 7, -8.4, -15.2, 0.62, 0), one('boxstack', -7.6, -12), one('trolley', 2, -10.2), one('rulesboard', 9, -8.12, 2), one('poster', 14, -8.12, 2, { c: 2 }), one('poster', -4, -8.12, 2, { c: 4 }), one('hosereel', 18.4, -8.32, 2), one('pinboard', 16.4, -10.48), one('bigclock', 1, -10.48),
    // the vault: deposit boxes on two sides, racks with notes, pallets in the middle
    ...row('depositwall', 3, -20.9, -15.45, 3.05, 0), ...row('depositwall', 2, -22.45, -13.2, 0, 3.05, 1), one('depositwall', -15, -8.3, 2), one('cashrack', -19.4, -8.5, 2), one('cashpallet', -19.2, -12.1), one('cashpallet', -16.6, -12.9), one('trolley', -14.2, -14.2, 1), one('bullion', -16.9, -10.3)],
  lamps: lamps([-14, 0, 14], [8]).concat([[-17.6, -11.8], [5, -9.3], [0, -5.5], [-16, -5], [16, -5.5]]), signs: [['CITY BANK', 0, 2.72, -2.86, 0, 0.4], ['VAULT', -8.86, 2.72, -9.3, 1, 0.22], ['CONTROL', -8.86, 2.72, -5.9, 1, 0.2]],
  spots: { counter: [-5.4, 1.1], atm: [18.6, -1.4], duty: [-5.4, 1.1], reception: [-4.2, -1.7], staff: [0.1, -1.7], bars: [-7.4, -9.3], vaultDoor: [-11, -11.8], vaultIn: [-14.4, -11.8], loot: [[-20.9, -14.2], [-17.9, -14.2], [-21.3, -10.4], [-19.4, -9.7], [-17.9, -12.1], [-16.6, -14.2]], control: [-16, -4.4], office: [17.6, -6.9], back: [21.4, -9.3] },
});
