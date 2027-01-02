// What a mayor may decide, and within which limits. The city council's values apply until citizens elect someone.
import { payFactor } from './jobs.js';
export const POLICY = {
  tax: { name: 'Income tax', unit: '%', min: 0, max: 30, step: 1, def: 10, help: 'Taken from every wage' },
  sales: { name: 'Sales tax', unit: '%', min: 0, max: 20, step: 1, def: 5, help: 'Taken from what shops earn' },
  rent: { name: 'Shop rent', unit: '%', min: 50, max: 200, step: 10, def: 100, help: 'Of the normal rent for a shop' },
  limit: { name: 'Speed limit', unit: ' km/h', min: 40, max: 100, step: 10, def: 70, help: 'Speeding is recorded a third above it' },
  fines: { name: 'Fines', unit: '%', min: 50, max: 200, step: 10, def: 100, help: 'Of the normal fine' },
  support: { name: 'Citizen support', unit: '', min: 0, max: 60, step: 5, def: 0, help: 'Paid to everyone in the city, once each city day' },
  pay_medical: { name: 'Medical pay', unit: '%', min: 60, max: 150, step: 5, def: 100 },
  pay_police: { name: 'Police pay', unit: '%', min: 60, max: 150, step: 5, def: 100 },
  pay_fbi: { name: 'FIB pay', unit: '%', min: 60, max: 150, step: 5, def: 100 },
  pay_army: { name: 'Army pay', unit: '%', min: 60, max: 150, step: 5, def: 100 },
  pay_fire: { name: 'Fire pay', unit: '%', min: 60, max: 150, step: 5, def: 100 },
  pay_gov: { name: 'Government pay', unit: '%', min: 60, max: 150, step: 5, def: 100 },
  pay_roads: { name: 'Roads & Traffic pay', unit: '%', min: 60, max: 150, step: 5, def: 100 },
  pay_utility: { name: 'Water & Power pay', unit: '%', min: 60, max: 150, step: 5, def: 100 },
  pay_transport: { name: 'Transport pay', unit: '%', min: 60, max: 150, step: 5, def: 100 },
  pay_school: { name: 'School pay', unit: '%', min: 60, max: 150, step: 5, def: 100 },
  pay_courier: { name: 'Courier pay', unit: '%', min: 60, max: 150, step: 5, def: 100 },
};
export const COUNCIL = Object.fromEntries(Object.entries(POLICY).map(([k, v]) => [k, v.def]));
// how full the treasury is decides whether wages are paid in full
export const LOW = 25000, EMPTY = 3000;
export const cutOf = (treasury) => (treasury < EMPTY ? 0.5 : treasury < LOW ? 0.75 : 1);
export const CUTS = { 1: 'Wages are paid in full.', 0.75: 'The treasury is low: wages are cut to 75%.', 0.5: 'The treasury is empty: only half wages, paid by the state.' };
export function wageFor(base, done, dept, policy = COUNCIL, treasury = LOW) { const gross = Math.round(base * payFactor(done) * ((policy[`pay_${dept}`] ?? 100) / 100) * cutOf(treasury)), tax = Math.round((gross * policy.tax) / 100); return { gross, tax, net: gross - tax }; }
export const fineFor = (n, policy = COUNCIL) => Math.round((n * policy.fines) / 100);
export const KINDS = { tax: 'Income tax', sales: 'Sales tax', fines: 'Fines and bail', fees: 'Fees and licences', build: 'Building and cars', rent: 'Shop rent', bills: 'Water and power', transport: 'Buses and taxis', events: 'Events and prizes', bank: 'City Bank', state: 'From the state', wages: 'Wages', support: 'Citizen support', grants: 'Mayor\'s grants', other: 'Other' };
export const TIMES = { stand: 12, vote: 12, term: 168 }; // hours: standing, voting, term of office
export const VOTE_JOBS = 3, STAND_JOBS = 10, STAND_FEE = 200, FIRST_VOTERS = 3;
export const GRANT_MAX = 1000, GRANT_TERM = 5000, GRANT_ONE = 2000;
export const LAWS = ['Keep to the left and to the speed limit.', 'A private car needs a driving licence.', 'Do not park on the road.', 'A shop needs a trade licence.', 'Nobody enters a locked home.', 'What police officers write down is true. No false reports.'];
export const MAX_LAWS = 14;

/* ---------- licences ---------- */
export const LICENCE = { theory: 120, lesson: 80, trade: 300, points: { Speeding: 3, 'Hit a pedestrian': 4 }, limit: 12, none: 150, faults: 3, minutes: 6 };
export const THEORY = [ // the first answer is the right one; the city shuffles them
  ['Which side of the road do you drive on?', ['The left', 'The right', 'The middle when it is empty']],
  ['The light turns red as you reach the junction. What do you do?', ['Stop before the junction', 'Speed up to get through', 'Sound the horn and go on']],
  ['The traffic light flashes amber because it is broken. What does that mean?', ['Slow down and give way with care', 'You always go first', 'The road is closed']],
  ['A person steps onto the road in front of you. What do you do?', ['Brake and let them cross', 'Steer onto the pavement', 'Sound the horn and keep your speed']],
  ['An ambulance comes up behind you with its siren on. What do you do?', ['Pull over to the left and let it pass', 'Drive faster to stay ahead', 'Stop in the middle of the junction']],
  ['Where may you leave your car?', ['At the kerb or on a parking place', 'In the traffic lane for a moment', 'In front of the fire station doors']],
  ['A police car behind you has its lights on. What does it want?', ['You stop at the side and wait', 'You drive home quickly', 'You turn off your lights']],
  ['You hit someone. What is your first duty?', ['Stop and make sure a medic is called', 'Drive on and tell someone later', 'Move your car out of sight']],
  ['It is night. What changes for you?', ['You see less, so you drive slower', 'The speed limit no longer counts', 'Red lights count only for lorries']],
  ['What happens after twelve penalty points?', ['Your licence is taken and you take the test again', 'Nothing, points are only a warning', 'Your car becomes city property']],
  ['Two cars go the same way. How much space do you leave?', ['Enough to stop if the first one brakes', 'As little as possible', 'One metre at any speed']],
  ['You feel ill or very tired. May you drive?', ['No, you take a bus or a taxi', 'Yes, with the window open', 'Yes, if it is not far']],
];
export const ASK = 8, PASS = 7;
