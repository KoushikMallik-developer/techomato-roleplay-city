// Organisations: police, FIB, army and hospital, and the gangs the city staff founds. People belong to one of them at a time.
// Each has a head, named by the city staff alone. The head makes the ranks and says what every rank may do, and members are hired face to face.
// Every other service is a plain job: anybody goes on duty there, and finished jobs decide on the pay.
import { DEPTS, RANKS, rankOf } from './jobs.js';
export const ORGS = {
  police: { head: 'Police commissioner', motto: 'Fair, firm, there in time' },
  fbi: { head: 'Director', motto: 'Quiet work, loud results' },
  army: { head: 'General', motto: 'We watch so the city can sleep' },
  medical: { head: 'Hospital director', motto: 'Nobody waits alone' },
};
export const BOSS = 'Boss'; // what the head of a gang is called
export const isOrg = (d) => typeof d === 'string' && Object.hasOwn(ORGS, d);
export const isGang = (d) => typeof d === 'string' && /^gang\d{1,9}$/.test(d);
export const LAW = ['police', 'fbi']; // who may fine, arrest and keep records
export const isLaw = (d) => LAW.includes(d);
// the yards a gang can have as its base
export const YARDS = { gang_red: 'Brickworks Yard', gang_purple: 'Lounge Yard', gang_yellow: 'Motor Yard', gang_blue: 'Boxing Yard', gang_green: 'Nursery Yard' };
export const GANG_COLORS = ['#b3271e', '#6b3fa0', '#c79a12', '#1f5fae', '#2f8a4a', '#c2571a', '#0f7f86', '#b8437f', '#5a5f6b', '#7a4b2a'];

// what a rank may do. `in`: the organisations that have it, all of them when it is missing
export const RIGHTS = {
  vehicles: { name: 'Take service vehicles', in: Object.keys(ORGS) },
  heavy: { name: 'Take trucks and carriers', in: ['army'] },
  store: { name: 'Take things out of the team store' , in: Object.keys(ORGS) },
  files: { name: 'Look up citizens', in: ['police', 'fbi', 'medical'] },
  charge: { name: 'Write charges', in: LAW },
  strike: { name: 'Strike charges out', in: LAW },
  arrest: { name: 'Handcuff people', in: LAW },
  jail: { name: 'Take people into custody', in: LAW },
  order: { name: 'Order the search of a trunk', in: LAW },
  cases: { name: 'Keep case files', in: LAW },
  gate: { name: 'Send visitors out of the base', in: ['army'] },
  hire: { name: 'Hire people' },
  members: { name: 'Promote, move down and let go' },
  ranks: { name: 'Change the ranks below their own' },
  notice: { name: 'Write the team notice' },
  log: { name: 'Read the log' },
};
export const rightsOf = (d) => Object.keys(RIGHTS).filter((k) => !RIGHTS[k].in || RIGHTS[k].in.includes(d));
// the ladder an organisation starts with, lowest first. Its head can change all of it
export const STARTER = [['Recruit', ['vehicles']], ['Member', ['vehicles', 'store']], ['Senior', ['vehicles', 'store', 'hire', 'log']]];
export const LADDER = { max: 20, name: 24, notice: 200, team: 200 };
export const HIRE = { r: 5, secs: 30 }; // metres apart, and how long the other person has to answer

export const SHIFT = 10; // active minutes on duty for one salary
export const SALARY = [40, 55, 75, 100, 130], HEAD_BONUS = 40, TOP = SALARY.length - 1;
export const salaryOf = (rank, head) => SALARY[Math.max(0, Math.min(TOP, rank))] + (head ? HEAD_BONUS : 0);
export const LOG_DAYS = 30;
// what someone on a plain job is called: finished jobs decide
export const jobRank = (d, done) => DEPTS[d]?.ranks[rankOf(done || 0)] || '';
export const nextRank = (done) => RANKS.find((r) => r > (done || 0)) ?? null;
