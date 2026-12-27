// Organisations: the services citizens belong to, not only visit. Someone leads each one, members have a rank there, and new people apply.
// Courier and transport have a team and a leader too, but their work stays open: anyone can start there on their first day.
import { DEPTS, RANKS, rankOf } from './jobs.js';
export const ORGS = {
  medical: { head: 'Hospital director', motto: 'Nobody waits alone', needs: null },
  police: { head: 'Police commissioner', motto: 'Fair, firm, there in time', needs: 'clean' },
  fire: { head: 'Fire commissioner', motto: 'First in, last out', needs: null },
  army: { head: 'General', motto: 'We watch so the city can sleep', needs: 'clean' },
  gov: { head: 'Head of City Hall', motto: 'The city works for its people', needs: 'clean' },
  roads: { head: 'Director of roads', motto: 'Every street, every day', needs: null },
  utility: { head: 'Director of works', motto: 'Lights on, water running', needs: null },
  school: { head: 'Principal', motto: 'Everyone can learn it', needs: null },
  transport: { head: 'Head of transport', motto: 'Nobody walks home', needs: null, open: true },
  courier: { head: 'Head of deliveries', motto: 'To the door, on time', needs: null, open: true },
};
export const isOrg = (d) => Object.hasOwn(ORGS, d);
export const openWork = (d) => !!ORGS[d]?.open; // no membership needed to go on duty
export const NEEDS = { clean: 'No entry in the police register for three days' };
export const TOP = RANKS.length - 1;
export const AUTO = 2; // up to this rank finished jobs are enough. Higher ranks are confirmed by the leader, when there is one
export const SENIOR = 3; // from this rank on members can answer applications
export const LEAD_RANK = 2; // needed to take a free lead
export const SHIFT = 10; // active minutes on duty for one salary
export const SALARY = [40, 55, 75, 100, 130], HEAD_BONUS = 40;
export const OPEN_SALARY = 30; // for work anyone can start
export const salaryOf = (rank, head) => SALARY[rank] + (head ? HEAD_BONUS : 0);
export const AWAY = 7, GONE = 14; // days without a visit: the city stops waiting for a leader, then frees the lead
export const ANSWER = 24; // hours: an application nobody answers is accepted by the city
export const BAR = 3; // days a dismissed member stays out
export const PITCH = 240, NOTICE = 200, TEAM_MAX = 200;
export const MODES = { open: 'Open to everyone', apply: 'By application' };
// what someone is called: the leader's title, or the rank
export const titleOf = (dept, rank, head) => (head && ORGS[dept] ? ORGS[dept].head : DEPTS[dept].ranks[rank] ?? DEPTS[dept].ranks[0]);
// the rank finished jobs have earned
export const earnedRank = (done) => rankOf(done || 0);
