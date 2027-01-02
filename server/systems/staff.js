// The gate of the city staff. Every staff message goes through here: the rank is read fresh from the database, acts run one after the other, and each leaves a line in the log.
import { RIGHTS, ROLES, ROLE_NAMES, WHY, can, needs, above, level, limited } from '../../shared/ranks.js';
import { roleOf } from '../auth.js';
import { need, line } from './util.js';

// what the database says right now, so a rank that was taken away counts at once, wherever the panel is still open
export async function fresh(g, p) {
  const [c] = await g.db.q('SELECT id, username_key, role, closed FROM citizens WHERE id = $1', [p.id]), role = c && !c.closed ? roleOf(c) : 'citizen';
  if (role !== p.role) { p.role = role; if (!level(role)) g.endStaff(p); if (g.players.get(p.id) === p) { g.all({ t: 'who', who: g.card(p) }); g.me(p); } }
}
function check(p, right) { need(level(p.role) > 0, 'Only the city staff can do that'); need(typeof right === 'string' && Object.hasOwn(RIGHTS, right), 'No such tool'); need(can(p.role, right), `That needs the rank of ${needs(right).toLowerCase()}`); need(p.staffOn, 'Start your staff duty first'); }
// for reading: the rank is checked, nothing waits
export async function staff(g, p, right) { await fresh(g, p); check(p, right); }
// for acting: one at a time in the whole city, so two people can never decide on what was true a moment ago. Never call this from inside itself.
export function act(g, p, right, fn) {
  const run = (g.staffLine || Promise.resolve()).then(async () => { need(g.players.get(p.id) === p, 'You left the city'); await staff(g, p, right); return fn(); });
  g.staffLine = run.catch(() => {}); return run;
}
// the person it is about: never yourself, never your own rank or above
export async function targetOf(g, p, id) {
  need(Number.isInteger(id) && id > 0 && id < 2147483648, 'Choose a citizen'); need(id !== p.id, 'That is you');
  const [c] = await g.db.q('SELECT id, name, username, username_key, role, closed, muted_until > now() AS muted, banned_until > now() AS banned FROM citizens WHERE id = $1', [id]); need(c && !c.closed, 'There is no citizen with that number');
  c.role = roleOf(c); need(above(p.role, c.role), `${c.name} is ${article(c.role)}, so you cannot do that`); return c;
}
// what someone of a higher rank decided stays as it is: it is neither lifted nor made shorter from below. hours: how far back it can matter
export async function notAbove(g, p, id, action, hours = null) {
  if (p.role === 'owner') return; const [l] = await g.db.q("SELECT rank FROM modlog WHERE about = $1 AND action = $2 AND ($3::int IS NULL OR at > now() - $3::int * interval '1 hour') ORDER BY id DESC LIMIT 1", [id, action, hours]);
  need(!l || !above(l.rank, p.role), `${l && l.rank === 'owner' ? 'The city owner' : `A person with the rank of ${(ROLE_NAMES[l?.rank] || '').toLowerCase()}`} decided that. Ask them.`);
}
export const article = (role) => (role === 'owner' ? 'the city owner' : role === 'senior' ? 'an admin' : `a ${ROLE_NAMES[role].toLowerCase()}`);
export const reason = (what, text) => { const why = line(text, 300); need(!WHY.has(what) || why.length > 2, 'Say why. It goes into the staff log.'); return why; };

const day = async (g, id) => Number((await g.db.q("SELECT coalesce(sum(worth), 0)::bigint AS n FROM modlog WHERE by_id = $1 AND at > now() - interval '24 hours'", [id]))[0].n);
export const used = async (g, p) => (limited(p.role) ? { used: await day(g, p.id), max: g.conf.staffDay } : null);
// before anything of worth is given or taken
export async function within(g, p, worth) { if (!worth || !limited(p.role)) return; const n = await day(g, p.id), left = Math.max(0, g.conf.staffDay - n); need(worth <= left, `That is worth ${worth}. You can give and take ${left} more today; a chief admin can do the rest.`); }
export async function tellOwner(g, p, title, text) {
  if (p.role === 'owner') return; const o = String(process.env.OWNER || '').trim().toLowerCase(), [c] = await g.db.q(`SELECT id FROM citizens WHERE NOT closed AND ${o ? 'username_key = $1' : 'id = $1'}`, [o || 1]); if (c) await g.tell(c.id, title, text);
}
export async function log(g, p, about, action, note = '', worth = 0) {
  await g.db.q('INSERT INTO modlog (by_id, about, action, note, rank, worth) VALUES ($1, $2, $3, $4, $5, $6)', [p.id, about, action, String(note).slice(0, 600), p.role, worth]); if (!worth || p.role === 'owner') return;
  const n = await day(g, p.id), T = g.conf.tellOwner; if (Math.floor(n / T) > Math.floor((n - worth) / T)) await tellOwner(g, p, `${p.name} moved a lot today`, `${ROLE_NAMES[p.role]} ${p.name} (#${p.id}) gave or took things worth ${n.toLocaleString('en-IN')} in the last 24 hours. The staff log shows each one.`);
}
// which lines of the log someone may read: the owner and chief admins all of them, others those of their own rank and below, and their own. Lines from before the ranks have none, so only the top reads them.
export const lines = (p, n) => ({ sql: `($${n}::text[] IS NULL OR l.by_id = $${n + 1} OR l.rank = ANY($${n}::text[]))`, args: [limited(p.role) ? Object.keys(ROLES).filter((r) => r !== 'citizen' && ROLES[r] <= level(p.role)) : null, p.id] });
