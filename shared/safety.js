// What keeps the city pleasant: the rules everyone agrees to, the reasons for a report, and what each kind of helper may do.
export const ROLES = { citizen: 0, mod: 1, senior: 2, admin: 3 };
export const ROLE_NAMES = { citizen: 'Citizen', mod: 'Moderator', senior: 'Administrator', admin: 'City owner' };
export const ROLE_TEXT = { mod: 'Reads reports, warns, mutes and removes people, helps on the spot and can hold someone in custody.', senior: 'All of that, and also money, items, cars, jobs, licences and city events.', admin: 'Everything, and names the others.' };
// the admin panel: which rank each tool needs. The server checks it on every single use.
export const TOOLS = { goto: 1, bring: 1, send: 1, heal: 1, jail: 1, unjail: 1, kick: 1, money: 2, item: 2, car: 2, carGone: 2, carFix: 2, licence: 2, wanted: 2, job: 2, jobOut: 2, lead: 3, plot: 3 };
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
