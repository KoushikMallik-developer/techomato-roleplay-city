# System design of Techomato Citizens

For somebody who has never seen this project and has to go on with it. It describes the code as it stood on 27 December 2026. Where this page and the code disagree, the code is right: please correct the page.

Other pages: [README](../../README.md) (how to start and host it), [DESIGN](../DESIGN.md) (the rules of the game, feature by feature), [ASSETS](../../ASSETS.md) (where every model and picture comes from and its licence).

## 1. In one minute

- A 3D roleplay city in the browser. Every player is a numbered citizen. There are no computer players. The only made-up people are the receptionists.
- **One Node.js program** runs the live city, serves the page and holds the connections. **PostgreSQL** keeps the records. Without a database address it uses PGlite, which is PostgreSQL inside Node, in the folder `data`.
- **The browser** draws with three.js (3D) and React (screens). It moves its own citizen and car, and asks for everything else.
- **The server decides** everything that matters: money, things, jobs, who is where, who hears what.
- **Rules live in `shared/`** and run on both sides, so the browser and the server cannot disagree about a wall, a price or a hill.
- No TypeScript, no web framework, no physics library, no build step for the server. ES modules everywhere.

```
browser                                   Node.js program                      database
React screens  \                          server/app.js   sign-in, files
three.js world  >-- WebSocket, JSON --->  server/game.js  the live city  --->  PostgreSQL
own movement   /                          server/systems/ 40 parts             or PGlite in ./data
        \________________ shared/ ________________/
```

## 2. Folders

| Folder | What is in it |
|---|---|
| `server/` | `start.js` starts everything, `app.js` web server and sign-in, `game.js` the live city, `bank.js` all money, `db.js` database, `migrations.js` tables, `auth.js` accounts, `visitors.js` addresses and limits, `crowd.js` what each player sees, `door.js` and `links.js` helper programs, `files.js` the built page and assets, `mail.js` |
| `server/systems/` | One file for each part of the city. `index.js` lists them in the order they are asked |
| `shared/` | Rules, prices, map, plans of buildings, physics, looks, clothes. No drawing and no secrets: all of it reaches every browser |
| `client/src/` | `main.jsx` start, `game.js` the 3D game, `net.js` connection, `store.js` state for the screens, `input.js`, `points.js` what the E key does where, `voice.js`, `update.js` new version, `opening.js` loading screen |
| `client/src/ui/` | React screens, one file for each window or group of windows. `parts.jsx` has the shared pieces |
| `client/src/look/` | The style sheets |
| `client/src/engine/` | Everything that is drawn: ground, buildings, plants, rooms, sky. `figure/` draws the citizens |
| `client/src/vehicles/` | Every vehicle, built in code |
| `client/src/drive/` | `walker.js` walking, `driver.js` driving, `play.js` what happens on the way |
| `client/src/map/` | The small and the large map |
| `public/assets/` | Models, textures, sounds. Served as they are, not bundled |
| `tests/` | Automatic tests and the check before a push. `tests/visual/` draws pictures without a browser |
| `tools/world/`, `tools/people/` | Programs that made the map and the citizens' body files |

Every file begins with a comment that says what it is for. Read that first.

## 3. Start it on a new computer

Needs Node.js **22.12 or newer** and Git. Nothing else.

```
git clone https://github.com/KoushikMallik-developer/techomato-roleplay-city.git
cd techomato-roleplay-city
npm install
npm start          # http://localhost:3000, builds the page the first time
npm run dev        # the same, and the page reloads while you edit client/
npm run build      # after a change in client/ or shared/, when you use npm start
npm run check      # everything a change has to pass before it goes to master
```

- The first citizen who signs up is number 1 and owns the city. The menu then shows **Admin**.
- To start with an empty city, close it and delete `data/`.
- With a real PostgreSQL: set `DATABASE_URL` and start. Tables are made by themselves.
- After a change in `server/`, restart the program. In `npm run dev` only the page reloads by itself.

## 4. Settings

All are environment variables and all are optional. The README explains each one.

| Name | For |
|---|---|
| `PORT` | The port, 3000 without it |
| `DATABASE_URL` | PostgreSQL. Without it, PGlite |
| `DATA_DIR` | Where PGlite writes, `./data` without it |
| `OWNER` | Username of the owner, instead of citizen number 1 |
| `TRUST_PROXY` | How the server learns a player's address behind a proxy. Admin, Overview shows the right value |
| `PUBLIC_URL`, `SMTP_URL`, `MAIL_FROM` | Mails for new passwords |
| `DOORS` | How many helper programs share the connections |
| `LINK_SECRET`, `CITY_URL` | For helper programs on other computers |
| `VOICE`, `VOICE_STUN`, `VOICE_TURN`, `VOICE_TURN_SECRET`, `VOICE_TURN_USER`, `VOICE_TURN_PASS`, `VOICE_RELAY_ONLY` | Voice chat |
| `TEST_DATABASE_URL`, `TEST_ALL_POSTGRES` | Only for tests. **The test database is emptied** |

Values that the owner changes in the game (prices, fees, time of day, number of homes) are not here. They are in the table `settings`, and their first values are `DEFAULTS` in `shared/safety.js`.

## 5. The server

### 5.1 The live city

`Game` in `server/game.js` holds the city in memory: `players`, `cars`, `calls` (open jobs), `plots`. That is why there must be **exactly one instance**.

- `step()` runs ten times a second: health, jobs, timers of every system, then `snapshot()` sends everybody what is around them.
- `saveAll()` writes positions and cars once a minute. Money, things and homes are never saved "later": they change in the database first.
- `stop()` lets everything finish and saves everybody. The program does this on SIGTERM, so an update loses nothing.

### 5.2 Systems

A file in `server/systems/` exports an object. The city calls whatever it offers:

| Key | When |
|---|---|
| `start`, `stop` | The city opens or closes |
| `join`, `entered`, `leave`, `left` | A citizen comes or goes. `leave` runs at once, `left` is waited for |
| `hello`, `me`, `card` | Adds its part to the first message, to what a citizen knows about themselves, and to what everybody knows about them |
| `before` | Before every message, to refuse it (for example while in custody) |
| `tick`, `newDay` | Ten times a second, and once each city day |
| `makeCall`, `stepDone`, `legDone`, `finished`, `offDuty` | The life of a job |
| `actions` | Messages it understands: `actions.save(p, m)` answers `{ t: 'save' }` |
| `methods` | Functions added to `Game` |
| `holds` | Work done by holding E |

To add a feature: write a new file, add it to the list in `index.js`, put its rules into `shared/`, its window into `client/src/ui/`, and a test into `tests/`.

### 5.3 One thing at a time

Each citizen has a queue. Their messages run one after the other, so two quick clicks cannot overlap. Work that starts elsewhere but concerns a citizen goes through `game.later(p, fn)`, never beside the queue. Between two citizens the database decides: rows are locked with `FOR UPDATE`, **always in the order of citizen numbers, and citizens before the city's own row**. An auction or lease row is locked before the citizens. Another order can make two transactions wait for each other.

### 5.4 Money and things

- Money changes only in `server/bank.js`, inside a transaction, with a line in `ledger`. `change()` adds or takes, `move()` goes between cash and account, `treasury()` is the city's own money.
- Each citizen has cash (`citizens.money`) and an account (`citizens.savings`). Income goes to the account. A payment takes cash first and the account pays the rest. Ask for `p.funds` (both together) when you check whether somebody can pay.
- Things are rows in `items`. They move with `give()` and `take()` in `server/systems/goods.js`, inside a transaction.
- `tests/books.js` adds up the whole city: every balance must equal its ledger, and no thing may appear from nowhere.

### 5.5 Refusing

`need(condition, 'text')` or `throw new Refused('text')` stops an action, rolls the transaction back and shows the text to the citizen. Any other error is logged, and the citizen reads "That did not work, please try again".

## 6. Messages

One WebSocket at `/ws`, JSON both ways, `t` names the kind. The browser cannot open it without a valid session cookie and the right `Origin`.

**From the browser.** About 220 kinds: search for `actions` in `server/systems/` and `ACTIONS` in `server/game.js`. The special ones:

| `t` | What |
|---|---|
| `mv` | Where I am: x, y, z, heading, what my body does, speed, steering. About ten a second, handled at once, outside the queue |
| `hold` | E is pressed or released. The server measures the time |
| `ping` | For the clock |

**From the server.** The browser handles each in a method `on_<kind>` of `client/src/game.js` or a file in `client/src/play/`:

| `t` | What |
|---|---|
| `hello` | The first message: you, the city, who is here |
| `s` | Ten times a second: people (`p`) and vehicles (`v`) near you, as short rows. The order of the values is in `snapshot()` |
| `me` | Everything about yourself: money, job, hunger, licences |
| `who`, `left` | Name and look of a citizen, and that they have gone |
| `fix` | The server puts you somewhere, because a step was not possible or you were moved |
| `dim`, `house` | You are in another dimension now |
| `calls`, `call`, `uncall` | Jobs |
| `plot`, `pieces` | A home and changes to it |
| `toast`, `notice` | A short line, and a message with a title |
| `nak` | A numbered request was refused |

Every message has to pass `sound()` in `server/game.js`: short, plain values, lists only under certain names. A new list needs its name in `LISTS` there.

## 7. Movement, and what is checked

The browser moves its own citizen, so walking feels immediate. The server checks each step in `move()` and `server/systems/steps.js`, against the same plan of the city:

- **Speed**: an allowance of metres that fills with time.
- **Walls**: does the straight line cross something solid? Each solid box counts as 12 cm bigger, because honest walkers stay 30 cm away.
- **Height**: jumps and falls are fine, staying in the air is not. Nobody stands on a ledge with the wall going on above it.
- **Closed places**: locked homes, the army base, custody.

A wrong step is put back with `fix`. Nobody is punished for it, because a bad connection can cause it. Only what cannot come from a bad connection is counted, in `server/systems/watch.js`, for the moderators.

Cars work the same way. Damage from a crash is worked out on the server and held against the speeds it measured.

## 8. The world

- **Axes in the code**: x is east, **z is south**, y is up, in metres. Heading 0 looks south. `shared/coords.js` turns this into what people read.
- `shared/terrain.js` is the bare land. `shared/world.data.js` holds roads, bridges and plots. It is **made by `tools/world/make.mjs`, never edited by hand**. Do not run `make.mjs` again on a city with homes in it: plots would move. `mend.mjs` changes only roads.
- `shared/world.js` reads that data. `shared/city.js` adds public places, doors, desks and solid things. Most code should import from `city.js`.
- `surface(x, z, y)` gives the ground or bridge under a height, so somebody below a bridge stays below it.
- `solidsNear(x, z, r)` gives solid boxes. What is drawn and what is solid come from the same plans.
- Public buildings are plans in `shared/plans.js`, their rooms in `shared/rooms.js` and its neighbours, their look in `client/src/engine/`.
- After a change to the map, run `tools/world/far.mjs` and `view.mjs`, which make the distant view and the map picture.

### Streaming

The world is cut into squares of 96 metres (`AREA`). `CityView` in `client/src/engine/cityview.js` builds the squares near the player and removes those behind. Building is a generator that works in small steps between frames (`jobs.js`), the nearest square first, and it looks ahead in the direction of travel. How far it reaches depends on the quality: 1 square on low, 2 on medium, 3 on high. Everything beyond is one simple model of the whole land (`far.js`).

People and cars come from the server only within 230 m, and only the 80 closest people. `pace.js` makes the picture simpler when frames get slow.

### Dimensions

`p.dim` is 0 in the open city. Another number means a copy of a room that only people with the same number share: hotel rooms, hallways, flats, houses, garages. The numbers are made in `shared/homes.js` (`DIM`). Shared rooms stand on squares far outside the map. A house keeps its place, only its people and furniture leave the street. Only the server changes `dim`. Any code that asks "who is near?" must use the helpers in `server/systems/util.js`, which know about dimensions.

## 9. Records

Tables are made by `server/migrations.js`: a list of steps, each run once and in order. **A released step is never changed.** Add a new one at the end. There are 21 steps on this date, so the next is **22**; look at the end of the file, because somebody may have been quicker.

| About | Tables |
|---|---|
| People and sign-in | `citizens`, `sessions`, `tokens`, `notices`, `blocks` |
| City | `city` (one row: treasury, next numbers), `settings`, `cityledger`, `citylog` |
| Money | `ledger`; cash, account and loan are columns of `citizens` |
| Homes | `plots`, `pieces`, `homekeys`, `auctions`, `bids`, `tolet`, `letasks`, `leases` |
| Things and cars | `items`, `cars`, `carkeys`, `trunk`, `orgtrunk`, `trunklog`, `shops`, `shopstock`, `freight` |
| Work | `service`, `members`, `orgs`, `applications`, `orgbars`, `orglog`, `jobsdone`, `teamreports`, `stock`, `records` |
| Government and papers | `elections`, `candidates`, `voted`, `petition`, `licences`, `requests`, `diplomas` |
| Police and hospital | `offences`, `cases`, `casenotes`, `casepeople`, `lookups`, `treatments` |
| Life | `friends`, `messages`, `events`, `sport`, `pins` |
| Staff | `reports`, `modlog`, `oddities` |

Both databases must understand every query. Large numbers arrive as numbers on PostgreSQL and on PGlite, but wrap sums in `Number()` to be safe.

**Moving to another computer:** all records are in the database (`pg_dump` on PostgreSQL, or a copy of the folder `data` while the city is closed). The code brings an older database up to date when it starts.

## 10. Accounts and staff

- Passwords are hashed with scrypt. A session is a random token in an HttpOnly cookie for 30 days. The database holds only its hash.
- Tries are limited for each address and each account (`visitors.js`). Requests from another site are refused.
- A second sign-in of the same citizen closes the first.
- Staff ranks: moderator, senior moderator, admin (`senior` in the code), chief admin, owner. `shared/ranks.js` is the one table of what each may do. Every staff message goes through `server/systems/staff.js`, which reads the rank fresh from the database and writes a line into `modlog`.

## 11. Rules for safe code

1. Never believe a number, a name or a list from the browser. Check that it is whole, in range, and that the citizen stands where they must (`need`, `whole`, `dist`).
2. Look again inside the transaction. What was true before an `await` may have changed.
3. Use `Object.hasOwn` when a word from the browser picks something from a table.
4. Give every query its values as `$1`, never by joining text.
5. Send a citizen only what they may know. `tests/private.test.js` guards this. Everything in `shared/` and `client/` can be read by any player, so secret places or answers belong into `server/` and are best chosen by chance while the city runs.
6. Text from players goes through `mask()` and is shown by React as text, never as HTML.
7. No keys, passwords or personal data in the repository. It is public.
8. No names or logos of real car makers, and no red cross on white: `tests/emblem.test.js` looks for the cross.

## 12. Drawing

- **Citizens** (`engine/people.js`, `engine/figure/`): body, head, hair and clothes are put together into one mesh for each person. Pictures lie in shared stacks on the graphics card, so 120 differently dressed people need few draw calls. A look is one short word (`shared/looks.js`), clothes are things (`shared/clothes.js`).
- **Vehicles** (`client/src/vehicles/`): built in code at four levels of detail. `shared/vehicles.js` says how they drive, `shared/physics.js` moves them.
- **Many equal things** (trees, lamps, benches) are drawn together by `engine/herd.js`.
- **Materials** come from `engine/materials.js`. Some phones take only 16 pictures in one material, and `tests/cards.test.js` counts them.
- **Files** that fail to load are asked for again (`engine/grab.js`, `engine/load.js`).

## 13. Tests

| Command | What |
|---|---|
| `npm run check` | **Before every push.** All tests, the build, two rounds of random play, 120 players at once. Two to five minutes |
| `npm test` | All tests |
| `node --test --test-force-exit tests/money.test.js` | One file |
| `node tests/chaos.js 7 24 400` | Random play: seed 7, 24 citizens, 400 rounds, then the books are checked. The same seed gives the same play |
| `node tests/load.js 300 2 wide` | 300 walking players through 2 doors, all over the map |

Tests start a real server with a database in memory (`tests/helpers.js`). They wait for an answer (`ask`, `until`, `caught`), never for a fixed time. Each repaired fault gets a test that fails without the repair.

With a real PostgreSQL: set `TEST_DATABASE_URL` to an **empty** database and `TEST_ALL_POSTGRES=1`, and run one file at a time. PGlite runs one transaction after the other, so faults that need two at the same moment show only there.

### Pictures without a browser

`tests/visual/` draws the real game in Node. It has its own packages: `cd tests/visual && npm install`. Pictures of whole pages also need Python with WeasyPrint, PyMuPDF and Pillow, in `~/venv`. Results go to `/tmp/shots`.

| Command | Picture |
|---|---|
| `node tests/visual/ui.js screens.js out` | Every window |
| `node tests/visual/crowd.js 120 medium` | A crowd, with the time and memory it takes |
| `node tests/visual/figures.js people.json` | Citizens alone |
| `node tests/visual/cars.js name 12 ...` | Vehicles |

The first lines of each file say how to call it. These tools find broken buttons and show what things look like. They are not a browser.

## 14. Going live

- Branch `master` is the live city. Every push to it is put online by Techomato Cloud from the `Dockerfile`, with `/health` as the health check.
- The city restarts for that. Players see "The city is restarting" and come back by themselves. The page notices the new version and reloads at a harmless moment.
- So push only what passes `npm run check` on that exact commit, after `git pull --rebase`. Never force a push.
- There is no automatic check on GitHub.
- To go back, revert the commit and push. A migration cannot be taken back: write a new one.
- Keep a daily backup of the database.

## 15. Known limits

- One program holds the city, so there is one instance. Tested with 1,000 walking stand-in players and three doors on a four-core machine: everybody stayed connected at about eight updates a second. 300 without doors and 600 with two doors got all ten. Real evenings will be heavier.
- 120 players spread over the whole map are part of every check.
- The map has 10,000 plots.
- With about 120 differently dressed people close together there is no room for all pictures of clothes, and some show plain cloth.
- **Not tested yet:** real browsers, phones, controllers, microphones, and voice between two homes. Everything was tested in Node. The first thing to do on a new computer is to play it in Chrome, Safari and Firefox and on a phone.

## 16. When something is wrong

| What you see | Where to look |
|---|---|
| "That did not work, please try again" | The server's log: `message failed <kind>` and the error |
| Somebody is pulled back while walking | `steps.js`. Is something solid that is not drawn, or the other way round? |
| A window stays empty | `page fault` in the server's log: browsers report their errors there |
| Players cannot sign in, "Too many tries" | `TRUST_PROXY`, see Admin, Overview |
| Money does not add up | `books()` in `tests/books.js` on a copy of the database |
| `db` errors after an update | A migration failed and was rolled back. The old records are untouched |
