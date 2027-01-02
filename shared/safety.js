// What keeps the city pleasant: the rules everyone agrees to, the reasons for a report, and what each kind of helper may do.
export { ROLES, ROLE_NAMES, ROLE_TEXT } from './ranks.js';
export const JAILS = [[5, '5 minutes'], [15, '15 minutes'], [30, '30 minutes'], [60, '1 hour'], [180, '3 hours']];
export const SEND_TO = { home: 'Their home', gov: 'City Hall', medical: 'City Hospital', police: 'Police Headquarters', fire: 'Fire Station', bank: 'City Bank', courier: 'Market Row', dealer: 'Motor House', school: 'City School', sports: 'Sports Ground', roads: 'Roads & Traffic', utility: 'Water & Power', transport: 'Bus station' };
export const GIVE_MAX = 1000000, ITEM_MAX = 50, CARS_MAX = 20;
export const REPORTS = { insult: 'Insults or hate', bother: 'Keeps bothering someone', danger: 'Someone may be in danger', cheat: 'Cheating', name: 'Bad name', scam: 'Spam or scam', other: 'Something else' };
export const MUTES = [[10, '10 minutes'], [60, '1 hour'], [1440, '1 day'], [10080, '7 days']];
export const BANS = [[15, '15 minutes'], [1440, '1 day'], [10080, '7 days'], [43200, '30 days'], [0, 'For good']];
// settings the owner changes inside the game. These are the starting values.
export const DEFAULTS = {
  minAge: 18,
  hour: null, // a fixed time of day, or null for the city's own clock
  boost: null, // a bonus event: { pay, until }
  prices: 100, // what the city's own shops ask, in percent
  store: 115, // what the general store asks, in percent of a shop's price
  storeOff: [], // what it does not sell at the moment
  homes: 4, // homes one citizen may have, owned and rented together
  lots: 6, // plots the city keeps up for auction
  lotMins: 15, // how long an auction runs after its first bid
  plotPrice: 100, // the first price of a plot, in percent
  hotelPrice: 0, // one day in the hotel
  flatPrice: 100, // the city's price of a flat, in percent
  rentMax: 500, // the highest rent for one day
  letNotice: 2, // days between a notice and the last day
  letGrace: 2, // days a tenant has to pay a rent that is late
  downSecs: 180, // from being knocked out to waking up in hospital
  hospitalBill: 150, // for that treatment; nobody ends up below zero
  weakSecs: 60, // slow and with little health after being brought back
  medikitPrice: 120, // at the hospital reception, the only place that has them
  carFee: 20, // to take a car out at a car park. Free at home and in the first days
  gifts: 10, // finished jobs, and a day in the city, before somebody may pass on the money they started with. Until then they give away only what they have on top of it. 0 switches this off
  crashLoss: 100, // how much a crash takes off a car, in percent of the usual
  crashMost: 40, // the most one single crash may take, of 100
  crashCrew: 100, // how much a crash hurts the people inside, in percent of the usual
  carWeak: 40, // below this health a car gets slower and smokes
  fuelUse: 100, // how fast tanks and batteries go down, in percent of the usual. 0: nobody needs to fill up
  fuelPrice: 6, // a litre of petrol
  chargePrice: 3, // a kWh at a charging post
  carsOut: 2, // how many cars of one citizen may be out at once
  trunk: 100, // how much fits into every trunk, in percent
  staffDay: 50000, // what an admin may give and take in 24 hours, all together, in money
  tellOwner: 20000, // the owner hears about it each time a staff member passes this in 24 hours
  words: [],
  rules: [
    'Be kind. No insults, hate, threats or sexual messages.',
    'Leave people alone when they ask you to.',
    'Never share anyone\'s real name, address, phone number or photo, your own included.',
    'City money is only for playing. Do not buy or sell it for real money.',
    'No cheating, and tell us when you find a fault.',
    'Moderators can mute or remove people who break these rules.',
  ],
};
