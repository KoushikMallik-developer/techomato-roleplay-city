# Game systems: what is built, and the plan for the rest

For whoever goes on with this game, a person or an AI, on any computer. Part A is how the roleplay works today, with numbers and files. Part B says how to add things. Part C is the plan for everything that is not built yet, so that it can be built without asking again. `docs/DESIGN.md` tells the same city in prose and in more depth; keep both true.

State of 27 December 2026. Everything in part A is on `master` and live. It passed the automatic tests; it was never tried in a real browser with real people, so do that before opening the city.

## Rules that hold for everything

1. **The server decides.** The browser asks, steers and draws. Money, things, ranks, distances, times, hits and rolls of the dice are worked out on the server.
2. **Every message is checked** for who sends it, where that person is, in which dimension, in which state (knocked out, handcuffed, in custody, in a car) and how often.
3. **Money and things move in one database step** (`db.tx`), with a line in the ledger. Lock in this order: citizen (lower number first), then car; shop, citizen, city; then things. Two people doing the same at once must never make a copy.
4. **A browser gets only what that person may know.** No positions from another dimension, no secret places, no other people's money or messages.
5. **Real players only.** The only computer people are the receptionists. Every system must also give one lonely citizen something to do.
6. **No real money, no gambling**, no drug making, no gore, no naked characters. Nothing explains how real weapons, locks or crimes work.
7. **Invented names** for organisations, makers and medicines. The world looks American; flag, names, food and small designs are Indian. Money is shown in rupees.
8. **Every screen works from 320 x 568 to 3440 x 1440**, with touch, mouse and keyboard, and controller. Tap areas are at least 44 px. Every key has a touch button and a controller button.
9. **Old accounts survive.** Never change a released migration, never wipe anything.
10. **Every push to `master` goes live by itself.** Run `npm run check` on the exact commit first (about three and a half minutes). It has to end with "Ready to push".

# Part A: what is built

## How the server is put together

| File | What it does |
|---|---|
| `server/app.js`, `server/auth.js` | Web server, sign-up, sessions, web socket, content policy |
| `server/game.js` | The running city: players, cars, moving, calls, pay, building, the table `ACTIONS` |
| `server/systems/*.js` | One file per system, listed in `server/systems/index.js`. The order matters |
| `server/bank.js` | The only place where money changes |
| `server/migrations.js` | The tables, in 21 released steps. The next one is 22 |
| `shared/*.js` | Numbers and rules that the server and the browser both use |
| `client/src/ui/*.jsx` | Windows. `Panels.jsx` holds the list `WINDOWS` |
| `client/src/points.js` | What E does at which place |
| `client/src/play/*.js` | What systems draw and do in the 3D world |

A system is an object with any of these: `methods` (added to the game, called as `this.name`), `actions` (one per message kind, `name(p, m)`), `holds` (things done by holding E: return `{ act, s, r, spot, done }`), and hooks. The hooks:

- `start(g)`, `stop(g)`, `tick(g, now, dt)`, `newDay(g)`
- `join(g, p, row)`, `again` (same person, new connection), `entered`, `leave`, `left`
- `hello(g, p, m)` adds to the first message, `me(g, p, m)` to a person's own state, `card(g, p, c)` to what everybody sees of a person
- `before(g, p, m)` may refuse any message
- `makeCall(g, dept, post)`, `holdCheck`, `stepDone`, `legDone`, `finished`, `offDuty`, `boarded`, `drove`, `fined`, `record`, `homeChanged`

Helpers in `server/systems/util.js`: `need(ok, 'Sentence for the player')` refuses, `dist` is endless between dimensions, `level` compares heights (use it near bridges), `line` and `para` clean typed text, `whole(v, a, b)` checks a number, `free(p)` says that somebody is not hurt, held or busy.

After writing something down about **another** citizen use `await this.nowHere(id)` or `this.either(id, live, stored)`, never `players.get(id)`: that person may be coming in or leaving at this moment. Changes of a team go through `this.inStep(id)`. Work is paid with `this.pay(p, dept, full, title, secs)`; `secs` is the time careful work needs, so a clicking program earns nothing extra. People are moved with `this.place(p, x, z, h, y)`, or the step check puts them back. `this.odd(p, kind)` counts what cannot come from honest play; new kinds go into `ODD` in `watch.js`.

## Citizens

Tables `citizens`, `sessions`, `tokens`, `notices`, `settings`.

- The number counts up from 1 without gaps. Everybody starts with 5,000 and a free hotel room.
- Citizen number 1, or the username in the setting `OWNER`, is the city owner.
- Food runs from full to empty in 60 minutes, drink in 45. Empty means wounds stop healing. It never knocks anyone out.
- Settings that the staff change live are in `DEFAULTS` in `shared/safety.js`, saved in `settings`, read as `this.conf.name`.
- A new citizen cannot pass on the starting money before 10 finished jobs and a day in the city (`gifts`).

## Money, bank, cash machines

Files `server/bank.js`, `server/systems/money.js`, `shared/money.js`, `client/src/ui/Bank.jsx`. Tables `ledger`, `city`, `cityledger`.

- `citizens.money` is cash, `citizens.savings` the bank account. `bank.change(t, id, delta, reason, how)`: what comes in goes to the account; what is paid comes from the cash first, then from the account. `how` is `'cash'` or `'bank'` to touch only one.
- `bank.move` between cash and account, `bank.send` from account to account, `bank.fee` for a price that goes to the city, `bank.feeUpTo` for a bill that never leaves less than nothing, `bank.wage` for pay, `bank.treasury` for the city.
- Interest 1% a real day, counted up to 50,000. Loans: 1,500 plus 60 a finished job, at most 20,000, fee 5%, a fifth of each wage goes back.
- 35 cash machines: reach 3.2 m, a PIN of four digits, three wrong ones close it for 15 minutes, it asks again after 180 seconds. Card: 0 none, 1 on, 2 blocked.
- Messages: `atm atmEnd cardPin cardBlock save loan repay payBill autopay pay ledger`.

## Jobs, ranks, organisations

Files `shared/jobs.js`, `shared/orgs.js`, `server/systems/orgs.js`, `asks.js`, `client/src/ui/Orgs.jsx`, `Jobs.jsx`. Tables `service`, `members`, `orgs`, `orgranks`, `orglog`, `jobsdone`.

- `DEPTS` holds two kinds of work. **Plain jobs**: fire, gov, roads, utility, transport, school, courier. Anybody reports at the desk and starts; nobody belongs to them. **Organisations** (`ORGS`): police, fbi (shown as FIB), army, medical. Only their team goes on duty there. **Gangs** are organisations without a service: the staff founds them (`gang1`, `gang2` and so on), and there is none to begin with.
- A call is one entry of `TASKS`: service, title, pay, and steps with `act`, `hold` (seconds), `r` (metres), `near` (how close the work vehicle has to be), `car` (from inside), `to` (a place), `auto` (the server ends it).

| Work | Pay | Work | Pay |
|---|---|---|---|
| First-aid box | 125 | Broken traffic light | 170 |
| Citizen down | 260 | Pothole | 140 |
| Patient at reception | 220 | Load on the road | 130 |
| Police patrol | 240 | Car broken down | 220 |
| Statement | 160 | Rubbish round | 210 |
| Fire | 260 | Power cut | 190 |
| Border patrol | 230 | Burst pipe | 165 |
| Somebody at the border | 220 | Meter reading | 85 |
| Footprints | 180 | Bus round | 260 |
| Fence down | 170 | Taxi ride | 120 and the fare |
| Border light out | 150 | Home inspection | 150 |
| Parcel | 90 | Goods for a shop | 130 |
| Hospital supplies | 150 | Desk case, textbook case | 45, 60 |

- On duty without a call, the nearest open one shows itself for 14 seconds; N, RB or its button takes it (`client/src/work.js`).
- Experience is the same everywhere: 0, 5, 15, 35 and 70 finished jobs, each step adds 10% pay. It has nothing to do with the rank in an organisation.
- Salary for every 10 active minutes on duty: 40, 55, 75, 100, 130 by the step of the ladder (plain jobs: by experience); heads get 40 more.
- One membership at a time, gangs included. People are hired face to face: within 5 m (`HIRE`), by a rank with the right `hire`, and the other person has 30 seconds to say yes (`game.ask`, message `ask`, answer `askSay`).
- The head is named by the city staff alone (owner or chief admin). Taking the head away lets the whole team go. Whoever led before a new head stays at the top of the ladder.
- The head makes the ladder: up to 20 ranks (`orgranks`, n = 0 is the lowest) with names of their own, and gives each rank some of the `RIGHTS`: vehicles, heavy, store, files, charge, strike, arrest, jail, order, cases, gate, hire, members, ranks, notice, log. `RIGHTS[k].in` says which organisations know a right. `game.may(p, right)` decides on the server. Everybody acts only below their own step and gives only rights they have.
- `game.order(p, right, fn)` is the way to change anything in an organisation: it locks the row in `orgs`, reads the rights again behind that lock, and loads the ladder afterwards.
- Agents of the FIB can work in plain clothes: then `card` shows neither service nor membership, and `inSight(dept)` leaves them out of every list others can read.
- A gang is never shown to others: not on a card, not in a list, not in the city's news. Only the colour of its yard is public (`city.yards`, by place). Its members see each other on the map and have a chat of their own (`ch: 'org'`).
- Tax 10%, set by the mayor. Below 25,000 in the treasury wages are cut to 75%, below 3,000 to 50%.
- **Service vehicles** of the police, FIB, army and hospital (`shared/fleet.js`, `server/systems/fleet.js`, table `slots`). Each one has its own place and stands there until somebody from the team takes it. Anybody on duty with the right `vehicles` may drive it, trucks and carriers need `heavy`. What a team can have: `FLEET`. What stands in the bays of a new headquarters: `STARTER_CARS`.
- The app Service vehicles on the tablet shows which are free, who drives the others and where they are. "Call it back" puts one at its place, whole and full, when nobody sits in it and the place is free. Left alone for ten minutes with no colleague within 30 m it goes home by itself. Parked at its place it is repaired.
- The staff (rank Admin, rights `city:slot`, `city:slotSet`, `city:slotEnd`) adds, names, changes, moves and removes them in the admin panel under Organisation: the place is where the staff member stands, looking the way they look. At most 30 for one organisation, 3 m apart, with room for the vehicle. A bay of the headquarters is stored by its number, so it moves along when the city is rebuilt.
- Plain jobs keep one work car for everybody on duty (`workCar`).
- Messages: `duty shift take drop hold`, `org orgShut orgHire askSay orgLeave orgStep orgOut orgNotice`, `rankNew rankName rankRight rankMove rankGone`, and for the staff `admDo` with `job jobOut lead`, `admCity` with `noLead gang gangSet gangEnd`.

## Tablet and calls

Files `shared/tablet.js`, `server/systems/tablet.js`, `client/src/ui/Tablet.jsx`. Tables `cases`, `casenotes`, `casepeople`, `lookups`, `teamreports`, `treatments`, `offences`.

- Only on duty, key J. `APPS` lists each app with its services and the right it needs (plain jobs: the experience). `mayApp` decides on the server.
- Everybody: calls, colleagues, team chat, reports. The four organisations: their team window. Police and FIB: citizens, vehicles, wanted, case files. Hospital: patients. City Hall: register and counter. School: pupils. Army: border.
- At most 20 files in 5 minutes. Each look is kept for 30 days, and ranks with the right `log` read it.
- Charges, with the right `charge`: parked in the way 60, red light 100, noise 80, dangerous driving 160, obstruction 140. Striking one takes the right `strike`.
- A call for help can be sent every 60 seconds.
- Messages: `tabHold tab tabFind tabFile tabCar tabCase caseNew caseNote casePerson caseClose tabReport tabCharge tabStrike tabHelp`.

## Homes, plots, auctions, rent, hotel

Files `shared/homes.js`, `shared/build.js`, `shared/indoors.js`, `server/systems/homes.js`, `lets.js`, `rooms.js`, `indoors.js`, `social.js`, `client/src/ui/Homes.jsx`, `Agency.jsx`. Tables `plots`, `pieces`, `homekeys`, `auctions`, `bids`, `tolet`, `letasks`, `leases`.

- 10,000 plots of 24 by 34 m. Six are always on offer. The first bid starts 15 minutes; the next must be 5% and at least 50 higher; a bid in the last 60 seconds adds 60. A bid is paid at once and comes back when somebody bids more.
- At most 4 homes a citizen, owned, rented and leading bids together.
- Flats have numbers from 100,000. Surya Heights: 26 wings, 12 floors, 2 doors. Price 6,000 and 150 for each floor.
- Only an owner lets a home: rent a day from 10 to 500, paid 1, 3 or 7 days ahead, 2 days to pay late rent, 2 days of notice. A house needs 10 pieces before it can be let.
- The hotel is free and only for people without a home.
- **Dimensions** (`DIM`): 0 is the city; room 1,000,000 + citizen; hallway 2,000,000 + wing x 100 + floor; flat 3,000,000; inside of a house 4,000,000 + plot; garage 5,000,000 + citizen. Rooms are built once, far outside the city, and only a door opened by the server leads there.
- Messages: `homes bid lotOpen lotClose mainHome`, `lift flatIn agency flatBuy visit letAsk letOpen letClose letPick letNo letNotice letRent letPay letOffer letBuy`, `hotelIn roomOut roomAsk roomKick`, `homeKey homeInvite homeOut homeVisit inviteNo`, `place sell moveTo lock blueprint nameHome plots`.

## Cars: garage, bays, keys, trunk, damage

Files `shared/parking.js`, `trunk.js`, `harm.js`, `vehicles.js`, `physics.js`, `server/systems/parking.js`, `trunk.js`, `doors.js`, `roads.js`, `client/src/ui/Garage.jsx`, `Trunk.jsx`. Tables `cars`, `carkeys`, `trunk`, `orgtrunk`, `trunklog`.

- One garage a citizen, open at every bay of 296 car parks and at home. Taking a car out costs 20, free at home and in the first 3 days. Two cars may be out at once.
- Putting away or recalling a car makes it whole (`makeWhole`). A car whose owner left goes home after 15 minutes, one standing alone in a bay after 3.
- A recall is refused while somebody sits in the car, police hold it, or it is towed. Towed cars cost 2% of the price, at least 200.
- `kindOf(type)` is car, air or boat. Air vehicles belong to `for: 'air'` pads, boats to `for: 'boat'` berths; neither exists yet.
- Trunk: `SPACE` for each type (coupe 15, van 150), organisations share one store of 200. Reach 1.9 m behind the car. Police search by order of a rank with the right `order`, or with the owner's yes, or when the driver is wanted. The log is kept for 14 days.
- Damage is a share of 100 by the strength of the crash, at most 40 for one crash. `shared/harm.js` knows which parts are broken.
- Fuel and charge: the tank itself is in `shared/fuel.js` and `server/systems/fuel.js` (see `3D_VEHICLES.md`). Stations are in `shared/pumps.js`, `server/systems/pumps.js` and `client/src/ui/Pump.jsx`. Filling runs in `tick`, 3 litres a second or 60 seconds for a whole battery, only while the car stands at the pump with nobody at the wheel and the person beside it. What has flowed is owed (`p.pump`): paid at the pump or at the till, in cash, by card or both. Who goes further than 45 m without paying is wanted for it; who leaves the game or is knocked out has paid from what they have. The city gets the money. Vehicles of a service fill for nothing. The fuel can (5 litres, general store and repair shops) is used from the inventory, and a road engineer leaves 15%. Settings `fuelUse` (0 switches everything off), `fuelPrice` and `chargePrice` are in the panel under City. Messages `pumpSee`, `pumpOut`, `fuelStart {st, bay, want}` (0 is full), `fuelStop`, `fuelPay {how, total}`; back come `pumpAt`, `pump`, `pumpDone`, `pumpOpen`. Tests: `tests/pumps.test.js`.
- Messages: `carOut carIn carHome garageIn garageLevel garageOut carWhere keyGive keyBack`, `trunk trunkEnd trunkMove trunkSearch trunkLet`, `door garageDoor belt enter exit bump ram`.

## Things, shops, trade

Files `shared/goods.js`, `clothes.js`, `server/systems/goods.js`, `store.js`, `trade.js`, `client/src/ui/Bag.jsx`, `Shop.jsx`, `Store.jsx`. Tables `items`, `stock`, `shops`, `shopstock`, `freight`.

- An item is one line in `GOODS`: kind, name, cost, price, and what it does. A citizen carries 24 things, 40 with a bag.
- Six shops on Market Row, 240 a day, up to 14 days, a shelf holds 60 of a thing. A trade licence costs 300. Prices from 60% of the cost to 150% of the price.
- The general store asks 115% of a shop's price, at most 20 things in one basket. The buyer sends the total they saw; if prices changed, the server asks again.
- Medikits are sold only at the hospital, 120 each, at most 3 on one person.
- Trades between two people: both have to agree to the same offer. Cash, things and cars with an empty trunk.
- Messages: `shop buy rent closeShop order price emptyTill use takeOff throwAway paintCar`, `store storeBuy`, `dealAsk dealYes dealNo dealOffer dealOk`.

## Death, rescue, hospital

Files `shared/care.js`, `server/systems/down.js`, `health.js`, `client/src/ui/Down.jsx`, `Clinic.jsx`.

- Knocked out: 180 seconds. The only messages allowed are in `DOWN_MAY` (call the medics, and what the connection needs). After 20 seconds the call goes out by itself. No voice, no chat, no phone.
- A medic, or anybody with a medikit, needs 6 seconds within 2.6 m. The clock stands still meanwhile. Afterwards 30 health and 60 weak seconds at 65% speed.
- Time over: awake in hospital, healthy, a bill of 150 that never goes below nothing. Leaving the game does not stop the clock (`down_left` in `citizens`).
- The treatment machine costs 60. Doctors examine players and solve textbook cases (`ILLS` in `shared/jobs.js`).

## Justice today

File `server/systems/justice.js`. Crimes in `CRIMES`: speeding 120, hit a pedestrian 120, robbed a shop 240 seconds, escape.

- Robbing a till: 8 seconds, only with police on duty, 150 to 350, each till every 8 minutes, each robber every 15. Ten minutes later the money is safe.
- Arrest 1.6 seconds within 3 m, only for somebody wanted for something that carries custody. The arrested walks or rides with the officer; after 5 minutes they are free. Booking 2 seconds, pay 260.
- Custody in four cells of the headquarters. Bail 60 for each 30 seconds left. Community work: one spot for each 40 seconds, within 330 m.
- Leaving in handcuffs means waking up in a cell. Time in custody runs only while the person plays.
- Not there yet: search, evidence, a charge sheet, the prison. See part C.

## Government, licences, school, sport, events, phone, voice

- `government.js`: mayor elected (stand 12 hours, vote 12, term 168), taxes, pay of each service from 60 to 150%, speed limit, laws, grants.
- `licences.js`: driving (8 questions, 7 right, 120; then a drive, 80, at most 3 faults and 6 minutes) and trade (300). Points: speeding 3, hitting someone 4, at 12 it is gone. Table `licences` with `kind`, `state`, `points`.
- `school.js`: six courses with an exam, a diploma adds 5% pay. `sport.js`: football and laps. `events.js`: five kinds of events, 100 each. `social.js`: messages and friends. `voice.js`: 26 m, at most 8 people.

## Receptions

`shared/reception.js`, `server/systems/reception.js`, `client/src/ui/Reception.jsx`. Fifteen receptionists, each with a list of choices `Q(label, text, { panel | call | page })`. They open windows that exist, call the team (every 45 seconds) and take 3 messages a day for the leader. They are drawn by the browser from the shared list and are never in `players`, so nobody can hurt them.

## Ranks of the city staff

`shared/ranks.js`, `server/systems/staff.js`, `admin.js`, `safety.js`, `client/src/ui/Admin.jsx`. Tables `modlog`, `reports`, `oddities`.

- Citizen 0, moderator 1, senior moderator 2, admin 3, chief admin 4, owner 5. One table `RIGHTS` gives each tool its lowest rank; the server asks `can(role, right)` for every staff message and reads the rank fresh from the database.
- **Staff duty** (`server/systems/powers.js`, `client/src/ui/Duty.jsx`, window on F2). Off duty the staff are citizens like everybody else: every staff message is refused. On duty their name shows their rank, and they cannot take a shift, trade, bid or rob. Starting and ending stand in the log. Leaving the game, or losing the rank, ends the duty and everything that was switched on.
- Powers: flying (`self:fly`, senior moderator, 75 m/s at most, checked in `flies()`), cannot be hurt (`self:safe`), out of sight (`self:hidden`: the server tells nobody where they are, `frame.x` in `server/crowd.js`), heal oneself, clear one's wanted list, go to the map marker. Watching (`admWatch`) shows the surroundings of a person in the open city; the staff member stays where they were and is out of sight meanwhile.
- Players: go to, bring, watch, revive and heal, stop (ten minutes at most), give cash, custody, knock out, kick, ban. Vehicles: bring one out for the duty (three at most, nobody else can drive them, they go with the duty), repair and fill, set on its wheels, remove, clear standing ones, look up by number, bring here. Owned vehicles only ever go into the garage of their owner.
- A new tool: a function in `DO`, `CITY`, `SELF` or `CAR`, its rank in `RIGHTS`, a button in `Duty.jsx` or `Admin.jsx`, its words in `DID`. `tests/ranks.test.js` fails until every right has a tool.
- Only the owner makes and removes chief admins. Nobody acts on an equal or higher rank. Admins have a daily limit of 50,000 in money, things and cars together. Everything is written into a log that nobody can edit.
- Private messages and passwords are never shown to staff.
- Key O shows coordinates (X east, Y north, Z height, heading). `shared/coords.js` is the only place that turns them.

## Army

`shared/army.js`, `server/systems/army.js`, `client/src/play/army.js`, `client/src/ui/Army.jsx`.

- Nine stretches of border. A patrol, broken fence, dead light or trail of footprints always goes to the stretch nobody looked at for the longest time.
- Border zone: seen after 30 seconds if a soldier is on duty. The soldier checks papers and gives 60 seconds to leave. The second time within 20 minutes brings a fine of 120 and a word to the police.
- Course: 11 points in order, 60 seconds to pass. Range: 10 shots in 45 seconds, 60 points to pass; the server knows the sway of the rifle at every moment and works out each hit. Both passed: Recruit to Soldier. First pass of the day pays 60.
- The gate stays shut. Visitors ring, a soldier answers within 40 seconds, a visit lasts 15 minutes.
- Off-roader from rank 0, truck from rank 2, armoured carrier from rank 3.

# Part B: how to add something

**A task for a service.** One entry in `TASKS`; create the call in a `makeCall` hook, which returns true when it made one; pictures of the thing in `client/src/play/things.js`; a line in `tests/jobs.test.js` or an own test.

**An item.** One line in `GOODS` (`shared/goods.js`). What it does when used belongs to the action `use` in `goods.js`. Put it on a shelf in `STORE` or a kind in `SHOP_KINDS`. Its picture is made with `node tests/visual/thumbs.js goods`. Add an item only when it does something.

**A shop of the city.** Copy `server/systems/store.js`: check the place, work out the price on the server, compare with the total the buyer saw, `roomFor`, then one `db.tx` with `bank.change`, `bank.treasury` and `give`.

**An organisation.** In this order: `DEPTS` and `TASKS` (`shared/jobs.js`), `ORGS` (`shared/orgs.js`), `pay_<id>` in `POLICY` (`shared/government.js`), uniform (`shared/clothes.js`), vehicles (`shared/catalog.js`), `APPS` (`shared/tablet.js`), reception (`shared/reception.js`), its places in `PLACES` with `door`, `duty`, `desk`, a system file with `makeCall`, and the entry in `server/systems/index.js`. A plain job needs no `ORGS`. An organisation needs a migration that adds its row to `orgs` and a first ladder to `orgranks`.

**A message.** An entry in `actions`. Check first, then write in one `db.tx`, then tell the browser. `tests/hostile.test.js` sends nonsense to every message by itself. Add a sensible example to `tests/chaos.js` so that random play uses it.

**A window.** A component in `client/src/ui`, an entry in `WINDOWS` at the end of `Panels.jsx`; `tests/screens.test.js` then opens it and presses its tabs. Open it with `set({ panel: 'name' })` or from `points.js`. Use the parts in `ui/parts.jsx`.

**A setting for the staff.** A value in `DEFAULTS`, a function in `CITY` (`admin.js`) with limits, `'city:<name>'` in `RIGHTS`, a row in `Admin.jsx`.

**A table.** A new step at the end of `server/migrations.js`. `tests/update.test.js` runs old data through it. Ask what happens when the update breaks in the middle.

**A room or dimension.** An entry in `DIM`, the room as pieces in `SETS`, and people go in and out only through a method on the server. Handle leaving the game inside, a restart, and two people at the same door.

**Tests.** `node --test tests/<name>.test.js` for one, `npm run check` for all. Rare timing faults show only on a real PostgreSQL: `TEST_ALL_POSTGRES=1 TEST_DATABASE_URL=...`, one file at a time, on an empty test database, because it is wiped. Pictures without a browser: `cd tests/visual && node ui.js <page>.js`.

# Part C: the plan for what is not built

The order is the one agreed so far. All numbers are first suggestions and belong into the admin settings. Each part ends with what to try against cheating. "New" marks tables and messages that do not exist yet.

## 1. Small things first

- **Border posts.** `PLACES.borderPosts` (11, each with `door duty lockers garage tower`) stand in the world and have no use yet. Let soldiers report for duty, rest and take a vehicle there. The fence is connected: a call "Fence down" or "Border light out" breaks a real piece (`fenceSpots`, `setFence` in `server/systems/army.js`), message `fence {id, broken}` to everybody, and it is whole again when the call ends.
- **Handwork instead of holding E.** Holding E for every repair is the weakest spot of the jobs. Give each a small game of 5 to 12 seconds: join coloured wires (light, power cut, border light), hit the mark at the right moment (pothole, load, fence), turn a dial until it is quiet (pipe, breakdown), pack a list (first-aid box), aim a hose at several flames (fire). The server makes the puzzle from a seed and checks the answer and the time. Holding E stays possible; clean work pays up to 25% more. Works with a thumb.

## 2. Fuel and charging

Built, see A. Open: a citizen renting a station like a shop (price within limits, till, deliveries by truck), and pumps for boats and helicopters when those exist.

## 3. One wallet for licences

- Kinds: driving (exists), trade (exists), motorcycle, boat, air, gun. Table `licences` gets new columns `until`, `by_id`, `why`. Existing ones stay valid.
- Each has a theory (8 questions) and a test one can take alone: a course for motorcycles, a round through buoys, a round over pads, targets on a range. Prices 80 to 400. Boat and air open when those vehicles exist, gun with the gun shop.
- Wallet tab "Papers": state, points, valid until. "Show" sends them to one person within 4 m; police see them in the tablet.
- Police from rank 2 can suspend for up to 7 days with a reason, a leader can take a licence away. The citizen gets a message and can complain to City Hall.
- Messages, new: `paperShow {to, kind}`, `paperStop {id, kind, days, why}`, `testStart {kind}`.
- Try: showing somebody else's papers, a test finished without driving it, an officer stopping their own friend's points, two tests at once.

## 4. Health insurance, illness, pills

- Insurance: 60 a week from the account, taken by the server on fixed days, never twice, ends cleanly when the money is missing. It covers 80% of the hospital bill, treatment and pills. Ends any time. Table, new: `insurance (citizen_id, since, paid_to)`.
- Illness: cold (long rain), fever (cold not looked after), upset stomach (old food). One at a time, none on the first day, at most once in five hours of play, a switch and the frequency for the staff. Effects: 10 to 20% slower, sometimes a cough, a shaky picture. Nobody dies; it passes after 30 minutes by itself.
- Food gets an age: a purchase older than 6 hours of play can upset the stomach. Say so on the item.
- Pills with invented names from the hospital pharmacy, bought one at a time; the strong kind needs a prescription of a player doctor (`recipe` with 24 hours). A second pill has no effect. No real names, no doses, no advice.
- Doctors get real patients: the signs come from the illness, the choice from `ILLS`.
- Try: insurance ended and used in the same moment, a prescription used twice, falling ill in custody or knocked out.

## 5. Work for one person alone

Ready as files from the older map in `docs/handover/solo-work/` (`.txt`, so nothing loads them): fishing, quarry, woods, farm with 30 beds, workbench, trade posts whose prices fall when much is sold, levels up to 60, first steps, three daily tasks. The rules and numbers can be used as they are. The places have to be chosen again on the new map with `PLACES`, because the block numbers there are of the old city. Add rod, pickaxe, axe and watering can to the general store on the same day.

## 6. Headquarters

Every service has `door reception duty lockers office meeting storage garage`. Only the reception is open to visitors; other doors open by service and rank, checked on the server with `barred`. Storage is `orgtrunk`, reached inside too, with the log. Lockers keep one set of work clothes. The leader's office holds the money of the organisation: new table `orgmoney (org, balance)`, 10% of what its work brings, spent by the leader on vehicles, bonuses up to 200 a person a day, and notices. Try: a dismissed member still inside, taking the last thing twice.

## 7. FIB

Rooms stand at `PLACES.fbi` (`door duty desk cells armory records board garage`). The organisation itself stands: head, ladder, uniform or plain clothes, and the files, cases and arrests it shares with the police. Still to build, own apps: gangs (what is known, only from evidence), large cases, a search of accounts with an order from the director, which the leader of the police sees too. Work alone: look over places where smugglers landed, collect traces, evaluate them at the desk. Unmarked cars. Everything it looks up is logged.

## 8. Arrest, evidence and prison

Start of the crime part, before robberies. Exists: arrest, custody, bail, community work, records, and `PLACES.prison` with `reception office control meeting storage armory gate van pass { out, in } free garage cells (24) guards blocks yard phones weights canteen kitchen laundry (3) workshop (4) garden (3) sick { beds, exam } visit { visitor (4), prisoner (4) }`. `PRISON.closed` lists what lies behind the wall. Inner gate, fence and glass are closed on foot: the server moves people between `pass.out` and `pass.in` and to `visit.prisoner`.

- **Hands up** (key and button): the person cannot run or draw. Handcuffs need hands up, or somebody standing within 2 m from behind for 1.6 seconds.
- **Search** of an arrested person: 4 seconds, both see the list. Illegal things go into evidence with officer, time and place; everything else is kept and given back on release.
- **Booking**: photo, fingerprints, charge sheet. Charges only from a list, each with a smallest and largest time; the server knows which of them happened (`wanted`) and refuses others. Cadets write, constables charge up to 5 minutes, sergeants to 15, inspectors to 30. Highest total 30 minutes.
- Up to 5 minutes in the cells of the headquarters. Longer goes to the prison: by van with an officer, or by itself after 60 seconds, so that nobody waits.
- **Inside**: prison clothes over one's own look (clothes stay owned), canteen food for free, a visible clock, nearby talk. No phone, trunk, trade or weapons. Work in laundry, kitchen, workshop or garden takes 20 to 40 seconds off per task, at most half of the sentence. Visits at the glass for 5 minutes, one call to a friend or lawyer every 10 minutes.
- Bail and community work only up to 5 minutes. Time runs only while the person plays, as today.
- **Fair**: no arrest without an entry the server knows; nobody is arrested while knocked out; a complaint goes to the leader and the staff; the same person cannot be booked again for the same entry. All of it works without any officer in the building and there are no computer guards.
- An escape as a crime for a group comes last of all.
- Tables, new: `evidence (id, case_id, citizen_id, officer, item, qty, at, state)`, `sentences (id, citizen_id, officer, charges jsonb, secs, left_secs, worked, place, at, done)`, `kept (citizen_id, item, qty)`.
- Messages, new: `handsUp {on}`, holds `cuff search`, `chargeSheet {id, list}`, `prisonWork {k}`, `visitAsk`, `visitYes`, `complain`.
- Try: leaving at every step, a restart in the middle, two officers at once, things in the bag during transport, a sentence of nothing or below, walking out through the inner gate, a prisoner invited into a home, an event, a hotel room or a match.

## 9. Guns, fighting and the gun shop

- Weapons are items with a number: new table `guns (serial, type, owner, state, ammo, made_by, at)`. Three open kinds: pistol, shotgun, hunting rifle, with invented names. Weapons of police, FIB and army come only from the armoury, with rank and a log, and go back at the end of a shift.
- Ammunition is one item for each kind, in boxes of 12. A magazine is loaded with R and takes 2 seconds.
- **The server decides a shot**: weapon drawn, ammunition there, time since the last shot, where the person really stands, direction within what they can see, then a ray against the same walls the city uses, then people where they were at the shooter's moment (at most 200 ms back). The browser sends only a direction. `rangeShot` and `sway` in the army system are the base for it.
- Damage: 15 to 35, less with distance, less with a vest. Nobody dies: at zero health the rescue from part A starts. No blood, no wounds in detail. Fists do 6.
- Safe zones: hospital, hotel, school, everybody in the first 3 hours of play, everybody indoors at home. In a safe zone weapons stay down for all.
- Shooting in the street makes noise: a call for the police with a rough place, 40 seconds later.
- **Shop** (`PLACES.gunshop { door, till }`): self checkout like the store. Weapon licence from part 3, granted by police from rank 2, or by itself after the course and the test if nobody answers for 24 hours. One gun a day, three boxes a day. Vest, holster, lamp, cleaning kit, targets.
- **Range** behind it: the army's system with a boundary that lets no shot out.
- Police trace a number in the tablet. Guns without a number come only through smuggling and are evidence.
- Messages, new: `draw {serial}`, `holster`, `fire {yaw, pitch, at}`, `reload`, `gunBuy`, `gunTrace`.
- Try: more shots a second than the weapon has, shots through walls and bridges, from a menu, from a dimension, while cuffed or knocked out, from a rolling car, ammunition loaded twice, a gun sold while drawn, invented directions and times.

## 10. Robberies

All with switches and numbers for the staff. Stolen money is marked: new columns or table `marked (citizen_id, amount)`; it can be spent only after it was washed at a gang's front for 25%.

- **Till** exists.
- **Cash machine**: one person, a tool from the black market (used up), 45 seconds at the machine with a small timing game. 300 to 700. Alarm with the place at once. Each machine rests 30 minutes, each person 60. Needs 2 police on duty.
- **Bank**: at least 4 people, 4 police on duty. Door lock (two puzzles at the same time), vault (90 seconds), bags of 1,500, at most 2 a person and slower walking. All police are called at the first door. Once in 6 hours. The money comes from the city, never from anybody's account. The receptionist ducks and cannot be touched.
- **A player**: at least two robbers. One keeps a drawn, loaded gun on the victim, within 8 m, in sight and in front of them; the server checks it ten times a second. The victim has their hands up and cannot run, draw or drive off, can talk nearby, not phone. The second searches for 6 seconds. If the first lowers the gun, looks away or walks off, the victim is free at once; it ends after 60 seconds anyway. In a car only when it stands. They take up to 30% of the cash, at most 1,000, and up to 3 things; never bank money, a home, clothes that are worn, or papers. Afterwards the same victim is left alone for 2 hours. A knocked-out person is not robbed by one alone.
- An officer may hold somebody at gunpoint alone, for an arrest.
- Protected: safe zones, new citizens, people at work for the medics.
- Leaving the game during a robbery or a chase: the person stands there for 60 more seconds.
- Police get traces: how many, a colour of clothes, a number plate, a picture from a camera near a street machine.
- Try: a friend as fake victim to move money, two robberies at once by the same people, police on duty who are friends of the robbers (limit by day), bags kept through leaving, dimensions, being robbed while paying.

## 11. Gangs, territory, smuggling

- Founding, boss, ranks, rights, hiring and the chat stand (see Jobs, ranks, organisations). No gang is fixed: the staff founds each one and gives it one of five yards, `PLACES.gang_red` and so on, each `door duty desk lockers office meeting storage garage (3) gate`. No receptionist, no tablet. What follows is still to build.
- Storage and money as in part 6. Clothes, cars and bikes in the colour.
- **Territory**: 15 areas. An area belongs to the gang that keeps 3 members there for 10 minutes while the other has fewer, announced 10 minutes before, at most two a day, between hours set by the staff. It gives a share of the washing fee, never a right to bother citizens.
- **Smuggling**: `landings()` gives 16 quiet places, 8 at the coast and 8 behind holes in the fence. Never send them to browsers. A gang orders a load (guns without numbers, tools for robberies) and hears only the area. The exact place is told 2 minutes before to those who are near. Open for 8 minutes. Goods are heavy and go into a trunk. With soldiers on duty the tablet shows a wide circle that gets smaller; without any, a patrol of the state can still take the load with a chance of 25%. Loads that soldiers or police find are evidence and pay them.
- New citizens are warned before the border zone. The next place never lies within 2 km of the last.
- Black market: a seller's list at a hideout that changes each day, only for members, with small numbers.
- Tables, new: `areas`, `loads`. Storage uses `orgtrunk`.
- Try: one person in two gangs, taking an area with sleeping players, reading landings from the network, storage after being thrown out, moving money between accounts through a gang.

## 12. Courts

For sentences above 10 minutes a citizen can ask for a hearing. A judge is a player with the law diploma and 20 finished City Hall jobs, named by the mayor and confirmed by the owner. Both sides have 3 minutes, the evidence of the case is on the screen, the judge chooses within the limits of the list. No judge within 10 minutes: the sentence stays as booked, reduced by a tenth. Nobody judges a friend or a member of their own organisation.

## 13. Vehicles in daily use

- **Mechanic**: works by the broken parts (`broken`, `nameOf`, `placesOf` in `harm.js`), with parts, price and time each; spare wheel; paint; tuning in small steps with limits in the physics. **Towing** with a hook.
- **Truck jobs**: loads between districts, by weight and distance. **Used cars**: offer a car with a price in a list; sold in one database step, trunk empty.
- **Showroom for luxury cars**: prices that take weeks of honest work, a test drive of 3 minutes in a dimension of its own, higher costs for towing.
- **Equipment**: stretcher, hose, tow hook, lift for lamps, prisoner van, troop truck. Bus signs show their line, passengers sit on real seats.
- **Cycles** need no licence. **Harbour**: berths with length and a place to stand, a ferry job, police and army boats. **Helicopters**: pads at the airport and at headquarters, stored only when landed with the rotor still, for hospital and police by rank, a private one among the dearest things. The airport itself stays scenery: nobody flies planes.

## 14. Later

A newspaper written by players, weddings with rings and a shared home, pets, weather that matters, more emotes, a waiting list if the city should ever have 10,000 citizens.

## Known weak spots

- Nobody has played it in a real browser with several people yet. Do this first: sign up twice, drive, talk, trade, get hurt, on a phone too.
- Voice needs a relay server for people behind strict networks. The server reads `VOICE_TURN`, `VOICE_TURN_SECRET` and `VOICE_RELAY_ONLY` (`server/systems/voice.js`); whether one is set depends on where it runs.
- Largest test so far: 1,000 players at once from one computer. 10,000 at once is not shown.
- There is no daily copy of the database from the game itself; the host has to make one.
- Jobs repeat: see "Handwork" in part C, 1.
