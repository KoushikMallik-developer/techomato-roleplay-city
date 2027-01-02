// The tablet everyone on duty carries: which apps an organisation has, and from which rank on.
import { LAW, ORGS, isOrg } from './orgs.js';

// right: what the rank in the organisation has to allow. rank: on a plain job, the experience it takes
export const APPS = {
  calls: { name: 'Calls', icon: 'briefcase', tone: '#c8381f' },
  team: { name: 'Colleagues', icon: 'map', tone: '#2f6f8f' },
  radio: { name: 'Team chat', icon: 'chat', tone: '#2f7d4f' },
  fleet: { name: 'Service vehicles', icon: 'car', tone: '#2b4a63', orgs: Object.keys(ORGS), sub: 'Where each one stands. Call it back to its place' },
  border: { name: 'Border', icon: 'shield', tone: '#5f6b3c', orgs: ['army'], sub: 'Which stretch needs a patrol, who is at the gate, what happened' },
  people: { name: 'Citizens', icon: 'users', tone: '#1f4fa8', orgs: LAW, right: 'files', sub: 'Papers, record and homes of a citizen' },
  cars: { name: 'Vehicles', icon: 'car', tone: '#7a2430', orgs: LAW, right: 'files', sub: 'Who a number plate belongs to' },
  wanted: { name: 'Wanted', icon: 'alert', tone: '#a3271f', orgs: LAW, sub: 'Citizens the police are looking for' },
  cases: { name: 'Case files', icon: 'list', tone: '#8a5608', orgs: LAW, right: 'cases', sub: 'What the team knows about a case' },
  patients: { name: 'Patients', icon: 'heart', tone: '#b3304a', orgs: ['medical'], right: 'files', sub: 'Treatment history of a citizen' },
  register: { name: 'City register', icon: 'users', tone: '#2f5d3a', orgs: ['gov'], rank: 1, sub: 'Address, licences and work of a citizen' },
  counter: { name: 'Applications', icon: 'flag', tone: '#8a6a1f', orgs: ['gov'], sub: 'What waits at the counter in City Hall' },
  pupils: { name: 'Pupils', icon: 'star', tone: '#8a5608', orgs: ['school'], sub: 'Diplomas of a citizen' },
  reports: { name: 'Reports', icon: 'list', tone: '#4a4f5c', sub: 'What the team wrote down, and the jobs it finished' },
  org: { name: 'Organisation', icon: 'shield', tone: '#1b6a7a', sub: 'The team, its ranks and what each may do' },
  lookups: { name: 'Search log', icon: 'clock', tone: '#33353d', orgs: [...LAW, 'medical'], right: 'log', sub: 'Who looked up whom' },
};
// app: its name. d: the service someone is on duty for. rights: a list of what their rank allows. rank: their experience, for plain jobs
export const mayApp = (app, d, rights, rank) => { const a = Object.hasOwn(APPS, app) && APPS[app]; if (!a || !d || (a.orgs && !a.orgs.includes(d))) return false; if (app === 'org' && !isOrg(d)) return false; return isOrg(d) ? !a.right || rights.includes(a.right) : rank >= (a.rank || 0); };
export const appsOf = (d, rights, rank) => Object.keys(APPS).filter((k) => mayApp(k, d, rights, rank));
// the apps that open a citizen's file, one for each service that keeps records
export const FILES = { police: 'people', fbi: 'people', medical: 'patients', gov: 'register', school: 'pupils' };
export const LOOKUPS = { n: 20, minutes: 5, keep: 30 }; // files one person may open, and days the log is kept
export const CASE = { title: 60, note: 400, people: 8 };
export const REPORT = 400;
export const HELP = 60; // seconds between two calls for help

// what an officer can write down on the spot. The citizen pays a fine or argues with the officer; some ranks can strike it out
export const CHARGES = {
  parking: { what: 'Parked in the way', fine: 60 },
  redlight: { what: 'Drove through a red light', fine: 100 },
  noise: { what: 'Disturbed the peace', fine: 80 },
  reckless: { what: 'Drove dangerously', fine: 160 },
  obstruct: { what: 'Got in the way of the police', fine: 140 },
};
export const CHARGE = { r: 30, wait: 600 };

/* ---------- number plates ---------- */
// every citizen's car has one, made from its number in the city's list. TC is the city's own letters
const AZ = 'ABCDEFGHJKLMNPRSTUVWXYZ';
export function plateOf(id) { const n = id - 1, k = Math.floor(n / 9999), b = AZ.length; return `TC ${String(1 + (Math.floor(k / (b * b)) % 99)).padStart(2, '0')} ${AZ[Math.floor(k / b) % b]}${AZ[k % b]} ${String((n % 9999) + 1).padStart(4, '0')}`; }
export function carOfPlate(s) {
  const m = /^TC(\d{2})([A-Z])([A-Z])(\d{4})$/.exec(String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')); if (!m) return null; const b = AZ.length, x = AZ.indexOf(m[2]), y = AZ.indexOf(m[3]), n = Number(m[4]), d = Number(m[1]);
  return x < 0 || y < 0 || n < 1 || n > 9999 || d < 1 ? null : ((d - 1) * b * b + x * b + y) * 9999 + n;
}
