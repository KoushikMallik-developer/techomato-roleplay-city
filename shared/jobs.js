// The city's services. Real citizens fill the jobs; when nobody is on duty the city's own crew covers, slower.
export const START_MONEY = 5000;
export const TAX = 0.1; // income tax on wages, paid to the city treasury
export const RANKS = [0, 5, 15, 35, 70];
export const rankOf = (done) => RANKS.filter((r) => done >= r).length - 1;
export const payFactor = (done) => 1 + 0.1 * rankOf(done);
export const DEPTS = {
  medical: { name: 'Medical', full: 'City Hospital', role: 'Paramedic', uniform: 'medic', car: 'ambulance', color: '#c8381f', posts: { street: 'Paramedic: ambulance and street', ward: 'Doctor or nurse: ward and treatment room' }, ranks: ['Trainee', 'Paramedic', 'Senior paramedic', 'Team leader', 'Chief medic'], blurb: 'Answer emergencies, treat people on the spot and bring them to hospital.' },
  police: { name: 'Police', full: 'Police Headquarters', role: 'Officer', uniform: 'police', car: 'police', color: '#1f4fa8', ranks: ['Cadet', 'Constable', 'Sergeant', 'Inspector', 'Chief'], blurb: 'Chase thieves, stop reckless drivers and fine speeding citizens.' },
  fire: { name: 'Fire', full: 'Fire Station', role: 'Firefighter', uniform: 'fire', car: 'firetruck', color: '#d9621e', ranks: ['Probationer', 'Firefighter', 'Crew leader', 'Station officer', 'Fire chief'], blurb: 'Get the engine to a fire before it spreads and put it out.' },
  gov: { name: 'Government', full: 'City Hall', role: 'City clerk', uniform: 'gov', car: 'gov', color: '#2f5d3a', ranks: ['Clerk', 'Officer', 'Senior officer', 'Department head', 'City secretary'], blurb: 'Check applications from citizens, approve or reject them, and inspect homes.' },
  roads: { name: 'Roads & Traffic', full: 'Roads & Traffic Depot', role: 'Road engineer', uniform: 'roads', car: 'service', color: '#b8730a', ranks: ['Helper', 'Technician', 'Engineer', 'Site manager', 'Chief engineer'], blurb: 'Fix broken traffic lights, fill potholes, clear the road and help drivers whose car broke down.' },
  utility: { name: 'Water & Power', full: 'Water & Power Works', role: 'Technician', uniform: 'roads', car: 'utility', color: '#2f6f8f', ranks: ['Helper', 'Technician', 'Engineer', 'Shift leader', 'Chief engineer'], blurb: 'Bring the lights back after a power cut, close burst pipes and read the meters.' },
  transport: { name: 'Transport', full: 'Bus & Taxi Station', role: 'Driver', uniform: null, car: 'bus', cars: { bus: 'bus', taxi: 'taxi' }, color: '#1b6a7a', posts: { bus: 'Bus driver: drive a line and stop at every stop', taxi: 'Taxi driver: take people where they want to go' }, ranks: ['Learner', 'Driver', 'Senior driver', 'Controller', 'Station master'], blurb: 'Drive the city buses along their lines, or a taxi for citizens and visitors.' },
  school: { name: 'School', full: 'City School', role: 'Teacher', uniform: 'gov', car: null, color: '#8a5608', ranks: ['Assistant', 'Teacher', 'Senior teacher', 'Head of year', 'Head teacher'], blurb: 'Give lessons that earn your pupils better pay, and mark homework.' },
  courier: { name: 'Courier', full: 'Market Row', role: 'Courier', uniform: null, car: 'courier', color: '#6b2d4e', ranks: ['Runner', 'Courier', 'Senior courier', 'Dispatcher', 'Manager'], blurb: 'Take parcels to homes, goods to the shops and medicine to the hospital.' },
};
// steps of each task: act = hold E for `hold` seconds within `r` metres
export const TASKS = {
  patient: { dept: 'medical', post: 'street', title: 'Injured person', pay: 190, steps: [{ act: 'Treat the patient', hold: 4, r: 3 }, { act: 'Hand over at the hospital', to: 'drop', hold: 1.5, r: 9, car: true }] },
  downed: { dept: 'medical', post: 'street', title: 'Citizen down', pay: 260, steps: [{ act: 'Revive the citizen', hold: 5, r: 3 }] },
  ward: { dept: 'medical', post: 'ward', title: 'Ward round', pay: 95, supply: 1, steps: [{ act: 'Give the medicine', hold: 3, r: 2.4 }] },
  clinic: { dept: 'medical', post: 'ward', title: 'Patient waiting', pay: 175, supply: 1, steps: [{ act: 'Examine the patient', hold: 2.5, r: 2.6 }, { act: 'Decide on the treatment', auto: true }] },
  thief: { dept: 'police', title: 'Thief on the run', pay: 230, steps: [{ act: 'Arrest the thief', hold: 1, r: 2.8 }, { act: 'Bring the thief in', to: 'drop', hold: 1.5, r: 9, car: true }] },
  reckless: { dept: 'police', title: 'Reckless driver', pay: 200, steps: [{ act: 'Stop the car: stay close with the siren on', auto: true }, { act: 'Write the ticket', hold: 3, r: 4 }] },
  report: { dept: 'police', title: 'Citizen needs police', pay: 160, steps: [{ act: 'Take the statement', hold: 4, r: 4 }] },
  blaze: { dept: 'fire', title: 'Fire', pay: 260, steps: [{ act: 'Put out the fire', hold: 7, r: 13, near: 45 }] },
  light: { dept: 'roads', title: 'Broken traffic light', pay: 170, steps: [{ act: 'Repair the signal', hold: 5, r: 4, near: 40 }] },
  pothole: { dept: 'roads', title: 'Pothole', pay: 140, steps: [{ act: 'Fill the pothole', hold: 5, r: 3.5, near: 40 }] },
  debris: { dept: 'roads', title: 'Load on the road', pay: 130, steps: [{ act: 'Clear the road', hold: 4, r: 3.5, near: 40 }] },
  breakdown: { dept: 'roads', title: 'Car broken down', pay: 170, steps: [{ act: 'Repair the car', hold: 5, r: 4.5, near: 45 }] },
  powercut: { dept: 'utility', title: 'Power cut', pay: 190, steps: [{ act: 'Repair the cable box', hold: 6, r: 3.4, near: 45 }] },
  leak: { dept: 'utility', title: 'Burst pipe', pay: 165, steps: [{ act: 'Close the pipe', hold: 5, r: 3.4, near: 45 }] },
  meter: { dept: 'utility', title: 'Meter reading', pay: 85, steps: [{ act: 'Read the meter', hold: 2, r: 6 }] },
  bins: { dept: 'roads', title: 'Rubbish round', pay: 210, steps: [{ act: 'Empty the bins', hold: 2, r: 3.4, near: 40 }, { act: 'Tip the load at the depot', to: 'tip', hold: 2, r: 9, car: true }] },
  busline: { dept: 'transport', post: 'bus', title: 'Bus round', pay: 260, steps: [{ act: 'Stop and open the doors', hold: 2.5, r: 9, car: true }] },
  ride: { dept: 'transport', post: 'taxi', title: 'Taxi ride', pay: 95, steps: [{ act: 'Let the passenger in', hold: 1.5, r: 9, car: true }, { act: 'Let the passenger out', hold: 1, r: 10, car: true }] },
  cabcall: { dept: 'transport', post: 'taxi', title: 'Citizen wants a taxi', pay: 60, steps: [{ act: 'Pick your passenger up', auto: true }, { act: 'Take them there and stop', auto: true }] },
  inspect: { dept: 'gov', title: 'Home inspection', pay: 150, steps: [{ act: 'Inspect the home', hold: 4, r: 9 }] },
  parcel: { dept: 'courier', title: 'Parcel delivery', pay: 90, steps: [{ act: 'Pick up the parcel', to: 'duty', hold: 1.5, r: 5 }, { act: 'Deliver to the door', hold: 1, r: 4 }] },
  freight: { dept: 'courier', title: 'Goods for a shop', pay: 130, steps: [{ act: 'Load the goods', to: 'yard', hold: 2.5, r: 5 }, { act: 'Hand them over in the shop', hold: 2, r: 4 }] },
  supplies: { dept: 'courier', title: 'Hospital supplies', pay: 150, steps: [{ act: 'Pick up the supplies', to: 'duty', hold: 2, r: 5 }, { act: 'Hand them in at the hospital store', hold: 2, r: 3 }] },
};
export const carOf = (dept, post) => DEPTS[dept].cars?.[post] || DEPTS[dept].car; // null: this service has no car
export const BUS_FARE = 4;
export const cabFare = (m) => 10 + Math.round(m * 0.06);
export const DESK_PAY = 45; // one application read and decided correctly
export const RULES = [
  'The applicant must be 18 or older.',
  'The ID number must match the citizen register.',
  'The fee must be paid in full.',
  'Homes may cover at most 60% of the plot.',
];
export const FEES = { impound: 200, clinic: 60, hospital: 150, speeding: 120, camera: 60, homeName: 100 };
export const LIMIT = 19.4; // 70 km/h
export const CAUGHT = 26; // 94 km/h: this is where speeding is recorded
export const EMOTES = { wave: 'Wave', dance: 'Dance', cheer: 'Cheer', talk: 'Talk', sit: 'Sit', note: 'Take notes' };
export const DAY = 24 * 60; // one city day lasts 24 real minutes
// hour of the day 0..24, from the shared clock in seconds. Night passes faster than day: about 7 of the 24 minutes
export const dayTime = (t) => { const f = (t / DAY) % 1; return f < 0.72 ? 6 + (f / 0.72) * 13.5 : (19.5 + ((f - 0.72) / 0.28) * 10.5) % 24; };

/* ---------- crime and care ---------- */
// fine: paid on the spot. jail: seconds in custody after an arrest
export const CRIMES = { speeding: { what: 'Speeding', fine: 120, jail: 0 }, hit: { what: 'Hit a pedestrian', fine: 120, jail: 0 }, rob: { what: 'Robbed a shop', fine: 0, jail: 240 }, escape: { what: 'Ran from community work', fine: 0, jail: 90 } };
export const bailFor = (left) => Math.ceil(left / 30) * 60; // city money for the seconds still to serve
export const LABOUR = 40; // seconds of custody that one cleaned spot is worth
// what a doctor reads, and what helps. Fair: the sign that decides is always on the sheet
export const ILLS = [
  { name: 'Broken arm', signs: ['Fell off a ladder', 'Cannot move the left arm', 'Swelling above the wrist'], cure: 'Set the bone and put on a cast' },
  { name: 'Food poisoning', signs: ['Stomach cramps since lunch', 'Sick three times', 'Very thirsty'], cure: 'Fluids and rest' },
  { name: 'Bacterial infection', signs: ['Fever of 39.4', 'Red, warm wound on the leg', 'Shivering'], cure: 'Antibiotics' },
  { name: 'Asthma attack', signs: ['Whistling breath', 'Can only speak a few words', 'Forgot the inhaler'], cure: 'Inhaler and oxygen' },
  { name: 'Allergic reaction', signs: ['Itching all over', 'Swollen lips', 'Ate peanuts an hour ago'], cure: 'Antihistamine and watch closely' },
  { name: 'Deep cut', signs: ['Cut the hand on glass', 'Bleeding will not stop', 'Edges of the wound are apart'], cure: 'Clean the wound and stitch it' },
  { name: 'Heat exhaustion', signs: ['Worked in the sun all day', 'Dizzy and pale', 'Heavy sweating'], cure: 'Cool down in the shade and drink' },
  { name: 'Sprained ankle', signs: ['Twisted a foot on the kerb', 'Can stand, but it hurts', 'X-ray shows no break'], cure: 'Bandage, ice and rest' },
];
