// What keeps the city pleasant: the rules everyone agrees to, the reasons for a report, and what each kind of helper may do.
export const ROLES = { citizen: 0, mod: 1, admin: 2 };
export const ROLE_NAMES = { citizen: 'Citizen', mod: 'Moderator', admin: 'City owner' };
export const REPORTS = { insult: 'Insults or hate', bother: 'Keeps bothering someone', danger: 'Someone may be in danger', cheat: 'Cheating', name: 'Bad name', scam: 'Spam or scam', other: 'Something else' };
export const MUTES = [[10, '10 minutes'], [60, '1 hour'], [1440, '1 day'], [10080, '7 days']];
export const BANS = [[15, '15 minutes'], [1440, '1 day'], [10080, '7 days'], [43200, '30 days'], [0, 'For good']];
// settings the owner changes inside the game. These are the starting values.
export const DEFAULTS = {
  minAge: 18,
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
