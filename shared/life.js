// Life after work: courses at City School, sports, events, and the numbers behind them.
import { PLACES, SITES, PARKS, LAND, spotOf, leftLoop, loopPoints, landY } from './city.js';

/* ---------- City School ---------- */
// each question: text, then answers with the right one first
export const COURSES = {
  aid: { name: 'First aid', depts: ['medical'], notes: ['Look for danger to yourself first, then help.', 'Someone who does not answer and does not breathe needs chest pressing, hard and fast, in the middle of the chest.', 'Press on a bleeding wound with something clean and keep pressing.', 'Cool a burn under running water for 20 minutes.', 'Never give food or drink to someone who is not awake.'],
    ask: [['What do you check first at an accident?', 'That it is safe for you to come near', 'The person\'s pockets', 'The time'], ['Someone does not answer and does not breathe. What now?', 'Call for help and press on the chest', 'Wait ten minutes', 'Give them water'], ['How do you slow down heavy bleeding?', 'Press on the wound and keep pressing', 'Wash it every minute', 'Let it dry'], ['What helps a fresh burn?', 'Cool running water for 20 minutes', 'Butter', 'Ice right on the skin'], ['May someone who is not awake drink water?', 'No, they could choke', 'Yes, a lot', 'Only juice'], ['Where do you press during chest pressing?', 'In the middle of the chest', 'On the stomach', 'On the shoulder']] },
  law: { name: 'Law and order', depts: ['police', 'gov'], notes: ['Nobody is guilty until it is shown.', 'An officer says why they stop someone.', 'A vote is secret: nobody may ask you to prove how you voted.', 'Someone who decides on a case must not have a stake in it.', 'A decision is written down, so it can be checked later.'],
    ask: [['When is someone guilty?', 'When it has been shown', 'When they look nervous', 'When a neighbour says so'], ['What does an officer tell someone they stop?', 'Why they were stopped', 'Nothing', 'Their own wage'], ['May the mayor ask who you voted for?', 'No, the vote is secret', 'Yes, always', 'Only on Sundays'], ['A clerk gets an application from their own sister. What is right?', 'A colleague decides it', 'Approve it quickly', 'Throw it away'], ['Why are decisions written down?', 'So they can be checked later', 'To fill the archive', 'Because paper is cheap'], ['What does a fine need?', 'A rule that was broken', 'A bad mood', 'A full moon']] },
  fire: { name: 'Fire safety', depts: ['fire'], notes: ['A fire needs heat, something that burns, and air. Take one away and it goes out.', 'Never put water on burning oil: cover it.', 'Smoke rises, so stay low.', 'Close doors behind you: it slows the fire.', 'Never go back in for things.'],
    ask: [['What does a fire need?', 'Heat, fuel and air', 'Only wood', 'Wind and rain'], ['Oil burns in a pan. What do you do?', 'Put a lid on it', 'Pour water on it', 'Carry it outside'], ['The room fills with smoke. How do you move?', 'Low, near the floor', 'Standing tall', 'By jumping'], ['Why close the door behind you?', 'It slows the fire down', 'To keep the smoke warm', 'Out of politeness'], ['Your suitcase is still inside. What now?', 'Leave it', 'Run back quickly', 'Send a friend'], ['How does a lid put out a fire?', 'It takes the air away', 'It adds cold', 'It scares it']] },
  tech: { name: 'Tools and power', depts: ['roads', 'utility'], notes: ['Switch the power off and check that it is off before you touch a cable.', 'Water and electricity never mix.', 'Cones go up before the work starts and come down last.', 'Tighten wheel nuts crosswise.', 'A burst pipe is closed at the valve first, then repaired.'],
    ask: [['What comes before touching a cable?', 'Switch it off and check', 'Wet your hands', 'Pull hard'], ['When do the cones go up?', 'Before the work starts', 'After the work', 'Only at night'], ['How do you tighten wheel nuts?', 'Crosswise, a bit at a time', 'One after the other as hard as you can', 'With your fingers only'], ['A pipe has burst. What first?', 'Close the valve', 'Paint the pipe', 'Dig a second hole'], ['The floor is wet and a cable lies in it. What do you do?', 'Stay away and turn the power off', 'Step over it', 'Mop around it'], ['What comes down last at a road site?', 'The cones', 'The lunch box', 'The truck']] },
  drive: { name: 'Safe transport', depts: ['transport', 'courier'], notes: ['Keep two seconds behind the car in front, four in the rain.', 'Doors open only when the bus stands still.', 'Heavy things go low and near the middle of the load.', 'A tired driver takes a break.', 'Help people who need more time to get in.'],
    ask: [['How far behind the car in front?', 'At least two seconds', 'One metre', 'As close as you can'], ['When do the bus doors open?', 'When the bus stands still', 'Just before the stop', 'Any time'], ['Where do heavy boxes go?', 'Low and in the middle', 'On top', 'At the very back, high up'], ['You are tired behind the wheel. What now?', 'Stop and take a break', 'Drive faster', 'Turn the music up'], ['It rains. The gap to the car in front should be', 'twice as long', 'half as long', 'the same'], ['An old passenger is getting in slowly. You', 'wait until they sit', 'drive off gently', 'sound the horn']] },
  trade: { name: 'Business', depts: ['school'], perk: 'Rent for a shop costs 10% less', notes: ['Profit is what you take in minus everything you pay.', 'A price below what you paid loses money on every sale.', 'Keep some money back for bad days.', 'Write down what comes in and what goes out.', 'A loan costs more than what you borrow.'],
    ask: [['What is profit?', 'What comes in minus what goes out', 'All the money in the till', 'The price of one bread'], ['You buy at 10 and sell at 8. What happens?', 'You lose 2 on each one', 'You earn 2', 'Nothing'], ['Why keep money back?', 'For bad days', 'To hide it', 'Because it is heavy'], ['You borrow 100 at 5%. What do you pay back?', '105', '100', '95'], ['What helps you see if the shop does well?', 'Writing down what comes in and goes out', 'A bigger sign', 'Guessing'], ['Nobody buys your bread at 20. The shop next door asks 9. What do you try?', 'A lower price', 'A higher price', 'Closing your eyes']] },
};
export const LESSON = { ask: 5, pass: 3, alone: 4, fee: 60, wait: 300, secs: 22, bonus: 0.05, base: 70, each: 40, seats: 12 };
// homework to mark: a sum and the pupil's answer
export function homework(rnd = Math.random) { const a = 2 + Math.floor(rnd() * 11), b = 2 + Math.floor(rnd() * 11), plus = rnd() < 0.4, x = plus ? a * 7 + b * 3 : a * b, wrong = rnd() < 0.5, off = [1, 2, 10, -1, -2][Math.floor(rnd() * 5)]; return { text: plus ? `${a * 7} + ${b * 3}` : `${a} x ${b}`, said: wrong ? x + off : x, ok: !wrong }; }
export const MARK = { sheets: 4, pay: 55 };

/* ---------- sports ---------- */
const S = spotOf('sports', 0, 5); // the middle of the pitch, turned like the ground it lies on
const C = Math.cos(S.h), N = Math.sin(S.h);
// from the pitch's own directions (a along its length, b across) to the city's, and back
export const pitchAt = (a, b) => ({ x: S.x + a * C + b * N, z: S.z - a * N + b * C, y: S.y }), onPitch = (x, z) => { const u = x - S.x, v = z - S.z; return [u * C - v * N, u * N + v * C]; };
export const PITCH = { ...S, w: 18.5, d: 12, goal: 3, goalH: 2.1, kick: 1.9, secs: 240, need: 2, max: 10 };
export const TEAMS = { red: { name: 'Red', color: '#a3271f' }, blue: { name: 'Blue', color: '#24476b' } };
const round = (n, w, d, k = 0.55) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return pitchAt(Math.sign(c) * Math.abs(c) ** k * w, Math.sign(s) * Math.abs(s) ** k * d); });
export const TRACK = { points: round(12, 32, 21.7).map((_, i, l) => l[(i + 3) % 12]), r: 5 }; // starts in front of the club side, then once around
// the street race: one round through the old town, always turning left
const ROUND = loopPoints(leftLoop(130, -1), 110);
export const STREETS = { points: [...ROUND.slice(1), ROUND[0]], r: 9, laps: 1, start: ROUND[0] };

/* ---------- events ---------- */
export const SPOTS = {
  park: { name: 'Central Park', x: PARKS[0].x, z: PARKS[0].z, y: landY(PARKS[0].x, PARKS[0].z), h: 0 }, hall: { name: 'City Hall square', ...spotOf('cityhall', 0, 26) }, sports: { name: 'Sports Ground', ...pitchAt(12, -30.5), h: S.h }, school: { name: 'City School', ...spotOf('school', -5, 20) }, market: { name: 'Market Row', ...spotOf('market', 0, 28) }, home: { name: 'At my home', home: true },
};
export const EVENTS = {
  party: { name: 'Concert or party', icon: 'star', mins: 20, spots: ['park', 'hall', 'market', 'home'] }, meet: { name: 'Meeting', icon: 'users', mins: 20, spots: ['park', 'hall', 'sports', 'school', 'market', 'home'] },
  football: { name: 'Football match', icon: 'flag', mins: 8, at: 'sports' }, run: { name: 'Running race', icon: 'arrow', mins: 8, at: 'sports' }, race: { name: 'Street race', icon: 'car', mins: 10, start: STREETS.start },
};
export const EVENT = { fee: 100, minWait: 2, maxWait: 1440, prize: [200, 120, 60], prizeFrom: 3 };
export const whereOf = (e) => (e.kind === 'race' ? { name: 'Azad Avenue', ...STREETS.start } : EVENTS[e.kind].at ? SPOTS[EVENTS[e.kind].at] : SPOTS[e.place]);
export const NEW_LOOK = 250;
export const HOME = { mates: 6, guests: 20 };
export const VOICE = { near: 26, far: 32, peers: 8 };
export { PLACES };
