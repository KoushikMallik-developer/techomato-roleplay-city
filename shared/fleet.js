// The vehicles of the police, the FIB, the army and the hospital. Each one has a place of its own, where it stands until somebody from the team takes it.
// The city staff says which vehicles there are and where they stand. Plain jobs keep their own way: one work car for everybody on duty.
import { CAR_SPEC } from './catalog.js';
import { DEPTS, carOf } from './jobs.js';
import { isOrg } from './orgs.js';

const known = (l) => l.filter((t) => Object.hasOwn(CAR_SPEC, t));
// what an organisation can have at all
export const FLEET = {
  police: known(['police', 'police_fast', 'police_bike', 'police_van', 'heli_police']),
  fbi: known(['fib_suv', 'fib_car', 'police_van']),
  army: known(['army_jeep', 'army_truck', 'army_carrier', 'heli_army']),
  medical: known(['ambulance', 'doctor', 'heli_doctor']),
};
if (!FLEET.fbi.length) FLEET.fbi.push('big');
// what stands in the bays of the headquarters before the staff changes it
export const STARTER_CARS = { police: ['police', 'police', 'police_fast', 'police_bike', 'police_van'], fbi: ['fib_suv', 'fib_car', 'fib_suv', 'fib_car'], army: ['army_jeep', 'army_truck', 'army_carrier'], medical: ['ambulance', 'ambulance', 'doctor', 'ambulance'] };
const HEAVY = ['army_truck', 'army_carrier', 'heli_police', 'heli_doctor', 'heli_army'];
export const SLOTS = { max: 30, label: 20, gap: 3, idle: 10 * 60000, near: 30, wash: 15000, again: 5000 }; // idle: how long one is left somewhere before it goes home by itself. near: metres to a colleague that keep it there
export const rightFor = (type) => (HEAVY.includes(type) ? 'heavy' : 'vehicles');
// the vehicles somebody on duty can sit down in, as far as the service goes
export const typesOf = (dept, post) => (isOrg(dept) ? FLEET[dept] : [carOf(dept, post)].filter(Boolean));
// may they drive it with these rights?
export const mayDrive = (dept, post, type, rights = []) => typesOf(dept, post).includes(type) && (!isOrg(dept) || rights.includes(rightFor(type)));
export const paintOf = (dept) => DEPTS[dept].paint || 0;
