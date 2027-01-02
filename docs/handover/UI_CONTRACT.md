# Windows that wait for their server side

These screens are finished, tested at all screen sizes and in the game, but nobody can reach them until the server sends their data. Whoever builds the system sends the messages below; the screen then works without another line of client code. Samples with full data for every one stand in `tests/visual/screens.js` (search for `UI_CONTRACT`).

## How a message becomes a window

`SHOWN` in `client/src/game.js` lists the names. A message `{ t: 'pharmacy', ...fields }` is kept as `state.pharmacy` just as it came. Three words steer it:

- `open: true` also opens the window of that name (never for somebody who is knocked out).
- `off: true` takes the data away and closes the window.
- Without either, an open window simply shows the newer data.

Everything that belongs to the citizen comes inside `me` as always. Times (`until`, `at`) are server times in milliseconds; dates may be plain dates. Never send a field that the citizen must not know: the page shows only what it needs, but anybody can read what arrives. **Every price, distance, right and time is checked again on the server.** What the window sends is a wish.

## Papers and insurance (`ui/Papers.jsx`, windows `papers`, `papersOf`)

- `me.papers [{ kind, state: 'active' | 'theory' | 'asked' | 'suspended' | 'gone', points, until, name, why, by }]`, kinds `driving motorcycle boat air gun trade`. The tile "Papers" in the menu shows as soon as `me.papers` exists.
- `me.tests { kind: { step: 'theory' | 'ride', price, at: { x, z }, here } }`: what can be done next. Leave out the kinds that are not open yet.
- `me.cover null | { since, paidTo, price, pays, ends }`, `me.coverPrice`.
- `papersOf { who: { id, name, look }, list, open: true }` to the one who is shown the papers.
- Sends: `paperShow { to, kind }`, `testStart { kind }`, `insure { on }`.

## Illness and the pharmacy (`ui/Health.jsx`, window `pharmacy`)

- `me.ill null | { kind, name, until, tip }` puts a line under the bars.
- `pharmacy { list: [{ id, name, does, price, covered, strong, helps: [kind], color, left }], recipes: [{ id, until }] }`. The window asks with `pharmacy` when it opens. `covered` is the price with insurance.
- Sends: `pharmacy`, `pillBuy { id }`.

## Guns (`ui/Arms.jsx`, windows `gunshop`, `armoury`; signs on the play screen)

- `gunshop { list: [{ id, kind: 'gun' | 'ammo' | 'gear', name, does, price, per, left, bars: { Force, Range, Speed } }], licence, today: { guns, ammo }, max: { guns, ammo } }`, then `gunDone { got: [{ id, qty, name, serial }] }`. `licence` is the state of the paper `gun` or null.
- `armoury { name, list: [{ id, name, does, may, left }], mine: [{ serial, id, name }], log: [{ name, what, at }] }`. `may: false` means the rank lacks the right.
- `me.gun null | { serial, name, mag, size, spare, reload }`: what is drawn. `reload` is the time when loading ends.
- `wheel { list: [{ serial, id, name, mag }], on }` shows the choice; at most seven.
- Sends: `gunshop`, `gunBuy { list: [[id, qty]], sum }`, `armoury`, `armTake { id }`, `armBack { serial }`, `draw { serial }`, `holster`.
- Fingers: the round buttons call `game.key(code, down)` with `Fire`, `KeyR` (load) and `KeyQ` (choose). Handle these codes beside the mouse and the keys.
- Pictures: `ui/gunart.jsx` draws a thing by its id (pistol, shotgun, rifle, carbine or service, ammo, vest, holster, lamp, kit, target, drill, cash). A new kind gets one more drawing there.

## Robberies and arrest (`ui/Crime.jsx`)

- `me.held null | { by, why: 'rob' | 'arrest', until }` and `me.handsUp` for the one at gunpoint. `me.aims null | { name, until, lost }` for the one who points.
- `heist { kind, name, steps: [{ t, state: 'done' | 'now' | 'next', p }], until, bags, note }` for everybody who takes part. `p` from 0 to 1. `off: true` at the end.
- Built: `frisk` for the police, `booking` and `prison`. Their messages are described in GAME_SYSTEMS.md, "Police work, custody and the prison".
- `frisk { who: { id, name, look }, side: 'police' | 'robber' | 'me', cash, marked, list: [{ item, qty, name, serial, bad }], max, until }` to both sides.
- `booking { who, list: [{ id, name, min, max, n, seen }], limit, cells, bonus, fines, kept }`, times in seconds.
- `prison { left, all, why, worked, most, call, line, meal, by, complained, visits: [{ id, name }], work: [{ id, name, does, off, x, z }], charges: [{ name }] }`, window `inmate`, tile in the menu while `me.jail`.
- Sends: `handsUp { on }`, `robTake { id, list }`, `friskKeep { id, list }`, `prison`, `visitYes { id }`, `complain`.

## Gangs (`ui/Gang.jsx`, window `gang`)

`gang { id, name, color, yard, boss, rank, may: { take, spend }, online, money, areas: [{ id, name, x, z, gang, color, owner, until }], next, store: [{ item, name, qty }], space, log: [{ text, at }], loads: [{ id, name, does, price }], load, market: [{ id, name, does, price, left }], here }`

- `yard` is the key of the place where the gang lives, such as `gang_blue`, for the picture at the top. Without it the top is plain in the gang's colour.
- Members, ranks and rights stand in the window of the organisation (`org`); this one is about what the gang holds. `rank` is the name of the reader's rank, `may` their rights. Without `rank` the window only says that one is taken in face to face.
- `load { name, state: 'coming' | 'near' | 'open', area, x, z, until }`: send a rounded place until the last two minutes, never the real one.
- The tile "Hideout" shows in the menu while `me.gang`.
- Sends: `gang`, `gangPay { n }` (below 0 takes out), `loadOrder { id }`, `marketBuy { id }`.

## Boats and helicopters (`ui/Craft.jsx`)

Set by the client itself in every slow frame while the vehicle is a boat or a helicopter: `set({ craft: { kind: 'boat' | 'air', h, kn, alt, climb, depth, fuel, cond, warn } })`, and `craft: null` when getting out. `h` in degrees, `alt` and `depth` in metres, `climb` in metres a second. It takes the place of the speed dial.

## Three apps for investigators (`ui/Bureau.jsx`, in the tablet)

The screens are connected under the names `trace`, `gangs` and `accounts`. They show on the tablet when `APPS` in `shared/tablet.js` gets a line for each, such as `trace: { name: 'Gun numbers', icon: 'target', tone: '#4a4f5c', orgs: ['police', 'fbi'], sub: 'Who a gun belongs to' }`. Answers come like those of the other apps, as `tab { app, ... }`.

- `trace { serial, id, name, state, owner, past: [{ what, at }] }` or `{ serial, none: true }`, asked with `gunTrace { serial }`.
- `gangs { list: [{ id, name, color, areas: [names], known: [{ id, name, look, why, at }], guns, loads }] }`: only what evidence has shown, never the real list of members.
- `accounts { may, asks: [{ id, who, by, why, state: 'asked' | 'yes' | 'no', mine }], open: null | { who, until, rows } }`. Sends `accountAsk { who, why }`, `accountSay { id, yes }`, `accountSee { id }`. Nobody allows their own request.
