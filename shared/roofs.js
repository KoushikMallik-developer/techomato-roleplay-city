// Roofs with a landing place: City Hospital, Police Headquarters and the FIB Office. Everything is in metres from the middle of the building, y above its floor.
// The team on duty goes up with the lift, client/src/engine/roofs.js draws the little house with the door and the steps.
export const ROOFS = {
  hospital: { org: 'medical', name: 'City Hospital, roof', y: 18.02, pad: { x: 6, z: 0, r: 6.6, up: 0.74 }, hut: { x: 18.6, z: 0 }, lift: [-1.5, -13.5, 0] },
  police: { org: 'police', name: 'Police Headquarters, roof', y: 14.82, pad: { x: -14, z: 0, r: 7.2, up: 0.92 }, hut: { x: -1, z: 0 }, lift: [0.6, -12.5, 0] },
  fbi: { org: 'fbi', name: 'FIB Office, roof', y: 24.22, pad: { x: -6, z: 1, r: 7, up: 0.9 }, hut: { x: 7.2, z: 1 }, lift: [-5.76, -4.6, 1] },
};
// where somebody stands who comes out of the door on the roof. The door looks at the pad, towards -x
export const roofDoor = (r) => [r.hut.x - 2.9, r.hut.z, 3];
// what the roof adds to a ground plan: floors to stand on, and what stands in the way. LAND: how high the ground of a site lies
export function roofShape(b, r, LAND) {
  const W = b.w / 2, D = b.d / 2, y = LAND + r.y, p = r.pad, e = p.x + p.r, decks = [], solid = [], deck = (x, z, w, d, h) => decks.push({ x0: b.x + x - w / 2, x1: b.x + x + w / 2, z0: b.z + z - d / 2, z1: b.z + z + d / 2, y: h, roof: true }), box = (x, z, w, d, y0, y1, o) => solid.push({ x0: b.x + x - w / 2, x1: b.x + x + w / 2, z0: b.z + z - d / 2, z1: b.z + z + d / 2, y0, y1, ...o });
  deck(0, 0, 2 * W, 2 * D, y); for (const [a, c] of [[0.92, 0.4], [0.72, 0.72], [0.4, 0.92]]) { deck(p.x, p.z, 2 * p.r * a, 2 * p.r * c, y + p.up); box(p.x, p.z, 2 * p.r * a - 0.3, 2 * p.r * c - 0.3, y - 0.2, y + p.up - 0.06, { low: true }); }
  // two steps on the side of the door
  deck(e - 0.1, p.z, 1.9, 3.2, y + p.up / 2); deck(e - 0.55, p.z, 1, 3.2, y + p.up);
  for (const s of [-1, 1]) { box(0, s * (D - 0.15), 2 * W, 0.3, y - 0.2, y + 1.1); box(s * (W - 0.15), 0, 0.3, 2 * D, y - 0.2, y + 1.1); } // nobody falls off by accident
  box(r.hut.x, r.hut.z, 3.4, 4.2, y - 0.2, y + 2.8); return { decks, solid };
}
