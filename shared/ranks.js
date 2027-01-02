// The ranks of the city staff and what each may do. One table for everything: the server asks it before every staff message, the panel uses it to show only what someone may do.
// The owner comes from the server's settings (OWNER, or citizen number 1) and can never be made or removed in the game.
export const ROLES = { citizen: 0, mod: 1, smod: 2, senior: 3, chief: 4, owner: 5 };
export const ROLE_NAMES = { citizen: 'Citizen', mod: 'Moderator', smod: 'Senior moderator', senior: 'Admin', chief: 'Chief admin', owner: 'City owner' };
export const ROLE_TEXT = {
  mod: 'Reads reports, warns, mutes and removes people, helps on the spot, watches and stops people, and can hold someone in custody.',
  smod: 'All of that, and also flying, driving licences, the wanted list and help with cars.',
  senior: 'All of that, and also money, things, cars and jobs up to a daily limit, cars for the duty, bonus time and the time of day.',
  chief: 'Everything in the panel, and appoints everyone below. Only the owner makes a chief admin.',
  owner: 'Everything, and the only one who makes and removes chief admins.',
};
const from = (rank, ...rights) => Object.fromEntries(rights.map((k) => [k, ROLES[rank]]));
export const RIGHTS = {
  ...from('mod', 'reports', 'see', 'log', 'odd', 'warn', 'mute', 'unmute', 'ban', 'unban', 'rename', 'renameHome', 'goto', 'bring', 'send', 'heal', 'jail', 'unjail', 'kick', 'event', 'coords', 'watch', 'freeze', 'unfreeze', 'self:hidden', 'car:find'),
  ...from('smod', 'licence', 'wanted', 'carFix', 'down', 'self:fly', 'self:safe', 'self:heal', 'car:fix', 'car:right', 'car:away', 'car:goto', 'car:here'),
  ...from('senior', 'money', 'item', 'car', 'carGone', 'job', 'jobOut', 'jump', 'self:way', 'self:clear', 'car:spawn', 'car:clean', 'city:boost', 'city:hour', 'city:slot', 'city:slotSet', 'city:slotEnd'),
  ...from('chief', 'role', 'staff', 'link', 'banForever', 'lead', 'plot', 'announce', 'cityRules', 'gov', 'city:treasury', 'city:prices', 'city:store', 'city:storeOff', 'city:care', 'city:homes', 'city:cars', 'city:gifts', 'city:noLead', 'city:gang', 'city:gangSet', 'city:gangEnd', 'city:staffDay'),
  ...from('owner', 'city:tellOwner'),
};
export const level = (role) => (typeof role === 'string' && Object.hasOwn(ROLES, role) ? ROLES[role] : 0);
export const can = (role, right) => typeof right === 'string' && Object.hasOwn(RIGHTS, right) && level(role) >= RIGHTS[right];
export const needs = (right) => ROLE_NAMES[Object.keys(ROLES).find((r) => ROLES[r] === RIGHTS[right])];
// nobody reaches their own rank or above, neither the person nor the rank they hand out
export const above = (mine, theirs) => level(mine) > level(theirs);
export const mayGive = (mine) => Object.keys(ROLES).filter((r) => can(mine, 'role') && above(mine, r));
// below a chief admin, everything given or taken in 24 hours may be worth this much together
export const limited = (role) => level(role) < ROLES.chief;
// these need a reason, which goes into the log
export const WHY = new Set(['money', 'item', 'car', 'carGone', 'plot', 'role', 'link', 'down']);
export const STAFF_CARS = 3; // cars of the city one person may have out for the duty
export const STAFF_CONF = { staffDay: [0, 10000000], tellOwner: [1000, 10000000] };
