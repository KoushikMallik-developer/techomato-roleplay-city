// The parts of the city, in the order they are asked. Each may offer: start, stop, join, entered, leave (at once), left (afterwards, waited for), hello, me, card, before, tick, boarded, legDone, newDay, actions.
import safety from './safety.js';
import admin from './admin.js';
import justice from './justice.js';
import health from './health.js';
import orgs from './orgs.js';
import government from './government.js';
import licences from './licences.js';
import goods from './goods.js';
import homes from './homes.js';
import rooms from './rooms.js';
import money from './money.js';
import utility from './utility.js';
import trade from './trade.js';
import down from './down.js';
import tablet from './tablet.js';
import transport from './transport.js';
import school from './school.js';
import social from './social.js';
import sport from './sport.js';
import events from './events.js';
import voice from './voice.js';
import roads from './roads.js';
import lets from './lets.js';
import indoors from './indoors.js';
import parking from './parking.js';
import watch from './watch.js';

export const SYSTEMS = [safety, admin, watch, justice, health, orgs, down, tablet, government, licences, goods, homes, lets, parking, rooms, indoors, money, utility, trade, transport, school, social, sport, events, voice, roads];
