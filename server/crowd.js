// What each player is told ten times a second about the people and cars around them. Works out the whole crowd at once:
// everything is written down one time and handed to everyone who can see it. Used by the city itself and by its doors.
export const VIEW = 230; // how far a player sees other people and cars, metres
export const CROWD = { people: 80, least: 12 }; // in a big crowd you are shown this many people, the closest ones
const CELL = 115, key = (x, z) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL);

function lay(list, X, Z) { // everything by the square it stands in
  const cells = new Map();
  for (const o of list) { const e = { id: o[0], x: o[X], z: o[Z], s: JSON.stringify(o) }, k = key(e.x, e.z), c = cells.get(k); if (c) c.push(e); else cells.set(k, [e]); }
  return (x, z) => {
    const out = [], a = Math.floor((x - VIEW) / CELL), b = Math.floor((x + VIEW) / CELL), c = Math.floor((z - VIEW) / CELL), d = Math.floor((z + VIEW) / CELL);
    for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const l = cells.get(i * 4096 + j); if (l) for (const e of l) if (Math.abs(e.x - x) < VIEW && Math.abs(e.z - z) < VIEW) out.push(e); }
    return out;
  };
}
const words = (l) => { let s = '['; for (let i = 0; i < l.length; i++) s += i ? `,${l[i].s}` : l[i].s; return `${s}]`; };
// frame: { now, p, v, g, d } with the rows the game sends. d: the dimension of everyone who is not in the open city. seers: things with an id (and see, seen). give(seer, text) sends it
export function show(frame, seers, give) {
  const at = new Map(frame.p.map((o) => [o[0], o])), P = lay(frame.p, 1, 3), V = lay(frame.v, 3, 4), same = new Map(), D = frame.d || {}, X = frame.x && new Set(frame.x);
  for (const s of seers) {
    const me = at.get(s.id); if (!me) continue; const x = me[1], z = me[3];
    const dim = D[s.id] || 0; let near = P(x, z).filter((e) => e.id !== s.id && (D[e.id] || 0) === dim && !X?.has(e.id)); const most = s.see || CROWD.people;
    if (near.length > most) { // the closest ones. Someone already in view counts as a little closer, so nobody flickers in and out
      const old = s.seen, d = (e) => Math.hypot(e.x - x, e.z - z) * (old?.has(e.id) ? 0.8 : 1), bins = new Uint16Array(66); for (const e of near) { e.d = d(e); bins[Math.min(65, (e.d / 5) | 0)]++; }
      let edge = 0, sum = 0; while (sum + bins[edge] <= most) sum += bins[edge++]; // whole rings of five metres, then the closest of the next ring
      const last = near.filter((e) => Math.min(65, (e.d / 5) | 0) === edge).sort((a, b) => a.d - b.d).slice(0, most - sum); near = near.filter((e) => Math.min(65, (e.d / 5) | 0) < edge).concat(last); s.seen = new Set(near.map((e) => e.id));
    } else s.seen = null;
    // cars are the same for everyone standing in the same few metres
    const k = `${Math.round(x / 8)},${Math.round(z / 8)}`; let rest = dim ? '"v":[]' : same.get(k); if (!rest) same.set(k, (rest = `"v":${words(V(x, z))}`));
    const g = frame.g[s.id]; give(s, `{"t":"s","now":${frame.now}${g ? `,"g":${JSON.stringify(g)}` : ''},"p":${words(near)},${rest}}`);
  }
}
export const seeFrom = (m) => (Number.isInteger(m?.n) ? Math.max(CROWD.least, Math.min(CROWD.people, m.n)) : CROWD.people);
