// Knocked out: how long it takes, who can help, and what it costs. The city owner changes the first four in the admin panel.
export const CARE_CONF = { downSecs: [10, 1800], hospitalBill: [0, 5000], weakSecs: [0, 600], medikitPrice: [1, 5000] };
export const AUTO_CALL = 20; // seconds after which the medics are called without a press
// everything a knocked-out citizen may still send: the call for a medic, the homes around them so the picture stays whole, and the handshake with which they go on hearing others. The server refuses all the rest
export const DOWN_MAY = new Set(['callMedic', 'plots', 'vsig']);
export const REVIVE = { secs: 6, r: 2.6, hp: 30 }; // for a colleague of the hospital, or anyone with a medikit
export const MEDIKIT_MAX = 3; // that one citizen carries
export const WEAK_PACE = 0.65; // of the normal walking speed, in the first minute back on your feet
