// Accounts: scrypt-hashed passwords, random session tokens in an HttpOnly cookie, only their hash in the database.
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { enrol, Refused } from './bank.js';
import { goodLook } from '../shared/looks.js';
import { goodStart } from '../shared/clothes.js';
import { EMAIL_RE } from './mail.js';
import { DEFAULTS } from '../shared/safety.js';
import { ROLES } from '../shared/ranks.js';

const scrypt = promisify(crypto.scrypt);
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const DAYS = 30;
export const COOKIE = 'tc_session';

export async function hashPass(p) { const salt = crypto.randomBytes(16); return `${salt.toString('base64')}:${(await scrypt(p, salt, 32)).toString('base64')}`; }
export async function checkPass(p, stored) { const [s, h] = stored.split(':'); const a = Buffer.from(h, 'base64'); return crypto.timingSafeEqual(a, await scrypt(p, Buffer.from(s, 'base64'), a.length)); }
const DUMMY = await hashPass(crypto.randomBytes(9).toString('hex'));

const NAME_RE = /^[\p{L}\p{M}][\p{L}\p{M}' .-]{1,22}[\p{L}\p{M}.]$/u;
// letters nobody can see, towers of accents, and look-alike letters of two alphabets in one name
const GHOST = /[\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180F\u2800\u3164\uFFA0\uFE00-\uFE0F]|\p{Cf}|\p{M}{4}|^\p{M}/u, MIXED = (s) => [/\p{Script=Latin}/u, /\p{Script=Cyrillic}/u, /\p{Script=Greek}/u].filter((r) => r.test(s)).length > 1;
// a name made of these words alone sounds like the people who run the city
const OFFICE = new Set('the a city admin admins administrator administrators moderator moderators mod mods owner system server staff team support official techomato hall office helper help citizens game master chief senior'.split(' '));
export function citizenName(v) {
  const name = String(v ?? '').trim().replace(/\s+/g, ' ').normalize('NFC'); if (!NAME_RE.test(name) || GHOST.test(name) || (name.match(/\p{L}/gu) || []).length < 2) throw new Refused('Citizen names are 3 to 24 letters');
  if (MIXED(name)) throw new Refused('Please write the name in one alphabet'); if (name.toLowerCase().split(/[\s.'-]+/).filter(Boolean).every((w) => OFFICE.has(w))) throw new Refused('That name belongs to the city office. Please choose another one'); return name;
}
// Who runs the city: the username in OWNER when it is set, otherwise citizen number 1.
export const ownerKey = () => String(process.env.OWNER || '').trim().toLowerCase();
export const roleOf = (c) => { const o = ownerKey(); return (o ? c.username_key === o : c.id === 1) ? 'owner' : Object.hasOwn(ROLES, c.role) && c.role !== 'owner' ? c.role : 'citizen'; };
const emailOf = (v) => { const e = String(v ?? '').trim(); if (!e) return null; if (e.length > 200 || !EMAIL_RE.test(e)) throw new Refused('That email address does not look right'); return e; };
// the first ones every guesser tries
const EASY = new Set('password password1 password12 password123 passw0rd p@ssw0rd p@ssword 12345678 123456789 1234567890 11223344 12341234 87654321 qwertyui qwertyuiop qwerty12 qwerty123 1q2w3e4r 1qaz2wsx asdfghjk asdfghjkl zxcvbnm1 iloveyou iloveyou1 abcd1234 abc12345 abcdefgh a1b2c3d4 india123 techomato citizens letmein1 welcome1 welcome123 admin123 administrator football cricket1 baseball superman princess sunshine trustno1 dragon12 monkey12 computer internet'.split(' '));
const strong = (p, user = '') => { if (p.length < 8 || p.length > 200) throw new Refused('Passwords need at least 8 characters'); const l = p.toLowerCase(), u = user.toLowerCase(); if (EASY.has(l) || new Set(l).size < 3 || (u && l.replace(/\d{0,4}$/, '') === u.replace(/\d{0,4}$/, ''))) throw new Refused('That password is one of the first anybody would guess. Please choose another one'); return p; };
const banText = (c) => `You were removed from the city${new Date(c.banned_until).getFullYear() > 9000 ? '' : ` until ${new Date(c.banned_until).toUTCString().slice(5, 22)} UTC`}: ${c.ban_reason}`;
export async function register(db, b, conf = DEFAULTS) {
  const username = String(b?.username ?? '').trim(), password = String(b?.password ?? '');
  if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) throw new Refused('Usernames are 3 to 20 letters, numbers or underscores');
  strong(password, username); const email = emailOf(b?.email), name = citizenName(b?.name);
  if (!goodLook(b?.look)) throw new Refused('Choose how your citizen looks');
  if (b.wear !== undefined && !goodStart(b.wear)) throw new Refused('Choose your first clothes from the list');
  if (conf.words.some((w) => w.length > 1 && `${name} ${username}`.toLowerCase().includes(w))) throw new Refused('Please choose another name');
  if (b?.agree !== true) throw new Refused(`You need to be ${conf.minAge} or older and accept the city rules`);
  // the username of the city owner is not for whoever comes first: in a city with citizens it has to exist before OWNER names it
  if (ownerKey() === username.toLowerCase() && (await db.q('SELECT 1 AS x FROM citizens LIMIT 1')).length) throw new Refused('That username is taken');
  return enrol(db, { username, pass: await hashPass(password), name, look: b.look, wear: b.wear, email });
}
export async function login(db, b) {
  const [c] = await db.q('SELECT id, pass, banned_until, ban_reason, closed FROM citizens WHERE username_key = $1', [String(b?.username ?? '').trim().toLowerCase()]);
  const ok = await checkPass(String(b?.password ?? '').slice(0, 200), c?.pass || DUMMY); // same work whether or not the name exists
  if (!c || !ok || c.closed) throw new Refused('Wrong username or password');
  if (c.banned_until && new Date(c.banned_until) > new Date()) throw new Refused(banText(c));
  return c.id;
}
export async function openSession(db, id) {
  const token = crypto.randomBytes(32).toString('base64url');
  await db.q(`INSERT INTO sessions (token_hash, citizen_id, expires) VALUES ($1, $2, now() + interval '${DAYS} days')`, [sha(token), id]);
  await db.q('DELETE FROM sessions WHERE expires < now()');
  return token;
}
export const cookieFor = (token, secure) => `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${token ? DAYS * 86400 : 0}${secure ? '; Secure' : ''}`;
// a device somebody signed in from before carries a mark that only their password could have made. While strangers guess at an account, it still gets in
export const KNOWN = 'tc_known';
const markOf = (c) => crypto.createHmac('sha256', c.pass).update(`known ${c.id}`).digest('base64url');
export async function knownFor(db, id, secure) { const [c] = await db.q('SELECT id, pass FROM citizens WHERE id = $1', [id]); return `${KNOWN}=${id}.${markOf(c)}; Path=/api/; HttpOnly; SameSite=Strict; Max-Age=31536000${secure ? '; Secure' : ''}`; }
export async function isKnown(db, req, username) {
  const m = (req.headers.cookie || '').split(/;\s*/).find((c) => c.startsWith(`${KNOWN}=`))?.slice(KNOWN.length + 1).match(/^(\d{1,9})\.([\w-]{43})$/); if (!m) return false;
  const [c] = await db.q('SELECT id, pass FROM citizens WHERE id = $1 AND username_key = $2', [Number(m[1]), username]); return !!c && crypto.timingSafeEqual(Buffer.from(m[2]), Buffer.from(markOf(c)));
}
const read = (req) => (req.headers.cookie || '').split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
export async function whoIs(db, req) {
  const tok = read(req);
  if (!tok) return null;
  const [s] = await db.q('SELECT citizen_id FROM sessions WHERE token_hash = $1 AND expires > now()', [sha(tok)]);
  return s ? s.citizen_id : null;
}
export const tokenOf = (req) => { const t = read(req); return t ? sha(t) : ''; };
export async function closeSession(db, req) { const tok = read(req); if (tok) await db.q('DELETE FROM sessions WHERE token_hash = $1', [sha(tok)]); }

/* ---------- email and forgotten passwords ---------- */
// a link that works once. Only its hash is stored, and it sits behind # so it never reaches a server log
export async function linkFor(db, id, kind, hours, email = null) {
  const token = crypto.randomBytes(32).toString('base64url');
  await db.q('DELETE FROM tokens WHERE (citizen_id = $1 AND kind = $2) OR expires < now()', [id, kind]);
  await db.q(`INSERT INTO tokens (hash, citizen_id, kind, email, expires) VALUES ($1, $2, $3, $4, now() + $5 * interval '1 hour')`, [sha(token), id, kind, email, hours]);
  return `/#${kind}=${token}`;
}
export async function askConfirm(db, mail, id, name, email) { if (!email || !mail.on) return; const path = await linkFor(db, id, 'verify', 48, email); await mail.send(email, 'Confirm your email for Techomato Citizens', `Hello ${name},\n\nOpen this link to confirm that this is your email address:\n${mail.site}${path}\n\nIt works for two days. If you did not ask for this, you can ignore this mail.`); }
export async function forgot(db, mail, who) {
  const s = String(who ?? '').trim().toLowerCase().slice(0, 200); if (!s || !mail.on) return;
  const [c] = await db.q("SELECT id, name, email FROM citizens WHERE email_ok AND NOT closed AND (username_key = $1 OR lower(email) = $1)", [s]); if (!c) return;
  const path = await linkFor(db, c.id, 'reset', 1); await mail.send(c.email, 'A new password for Techomato Citizens', `Hello ${c.name},\n\nOpen this link to choose a new password:\n${mail.site}${path}\n\nIt works once, for one hour. If you did not ask for this, your password stays as it is.`);
}
const spend = async (t, token, kind) => { const [k] = await t.q('DELETE FROM tokens WHERE hash = $1 AND kind = $2 AND expires > now() RETURNING citizen_id, email', [sha(String(token ?? '').slice(0, 100)), kind]); if (!k) throw new Refused('This link has been used or is too old. Ask for a new one.'); return k; };
export async function reset(db, b) { const pass = await hashPass(strong(String(b?.password ?? ''))); return db.tx(async (t) => { const k = await spend(t, b?.token, 'reset'); await t.q('UPDATE citizens SET pass = $2 WHERE id = $1', [k.citizen_id, pass]); await t.q('DELETE FROM sessions WHERE citizen_id = $1', [k.citizen_id]); return k.citizen_id; }); }
export const verify = (db, b) => db.tx(async (t) => {
  const k = await spend(t, b?.token, 'verify'); const [o] = await t.q('SELECT id FROM citizens WHERE lower(email) = lower($1) AND email_ok AND id <> $2', [k.email, k.citizen_id]); if (o) throw new Refused('Another citizen already uses this email address');
  const [r] = await t.q('UPDATE citizens SET email_ok = true WHERE id = $1 AND email = $2 RETURNING id', [k.citizen_id, k.email]); if (!r) throw new Refused('This link is for an older address'); return k.citizen_id;
});
// changes a signed-in citizen makes to their own account; each needs the password again
export async function account(db, mail, id, keep, b) {
  const [c] = await db.q('SELECT id, pass, name, username, role, username_key FROM citizens WHERE id = $1', [id]); if (!(await checkPass(String(b?.password ?? '').slice(0, 200), c.pass))) throw new Refused('That is not your password');
  if (b.what === 'password') { const pass = await hashPass(strong(String(b.next ?? ''), c.username)); await db.tx(async (t) => { await t.q('UPDATE citizens SET pass = $2 WHERE id = $1', [id, pass]); await t.q('DELETE FROM sessions WHERE citizen_id = $1 AND token_hash <> $2', [id, keep]); await t.q("DELETE FROM tokens WHERE citizen_id = $1 AND kind = 'reset'", [id]); }); return { text: 'Your password is changed. Other devices were signed out.' }; }
  if (b.what === 'email') { const email = emailOf(b.email); await db.tx(async (t) => { await t.q('UPDATE citizens SET email = $2, email_ok = false WHERE id = $1', [id, email]); await t.q('DELETE FROM tokens WHERE citizen_id = $1', [id]); }); if (email) await askConfirm(db, mail, id, c.name, email); return { email, text: !email ? 'Your email is removed' : mail.on ? 'Open the link in the mail we sent you to confirm it' : 'Saved' }; }
  if (b.what === 'close') {
    if (roleOf(c) === 'owner') throw new Refused('The city owner cannot leave the city'); const [lot] = await db.q("SELECT 1 AS x FROM auctions WHERE state = 'open' AND (bidder = $1 OR seller = $1)", [id]); if (lot) throw new Refused('You are in an auction. Wait until it is over, then close your account.');
    await db.tx(async (t) => { await t.q("UPDATE citizens SET closed = true, name = 'Former citizen', username = 'closed ' || id, username_key = 'closed ' || id, pass = $2, email = NULL, email_ok = false, pin = NULL, card = 0, role = 'citizen' WHERE id = $1", [id, await hashPass(crypto.randomBytes(24).toString('hex'))]); await t.q('UPDATE plots SET name = NULL WHERE citizen_id = $1', [id]); await t.q('UPDATE orgs SET lead = NULL WHERE lead = $1', [id]); for (const q of ['sessions', 'tokens', 'notices', 'blocks', 'members', 'applications', 'treatments']) await t.q(`DELETE FROM ${q} WHERE citizen_id = $1`, [id]); }); return { closed: true, text: 'Your account is closed' };
  }
  throw new Refused('Nothing to change');
}
