# The 3D world: map, roads, buildings, rooms and headquarters

State of 27 December 2026. If this file and the code differ, the code is right. Streets' furniture, trees and night lights are in `3D_STREETS_AND_NATURE.md`.

## Rules that must hold

1. **No plot may ever move or change its number.** Citizens own plots and have built on them. A plot's number is its place in `PLOTS`.
2. **Never run `tools/world/make.mjs` again.** It would draw a new city. Change roads and places only through `tools/world/mend.mjs`.
3. **Server and browser use the same files** in `shared/`. What is drawn as a wall must be solid there, and what is solid must be drawn.
4. Parking bays are never on a road. No red cross anywhere (`tests/emblem.test.js`). Names, emblems and brands are invented; no copy of a famous building.
5. Planes are scenery. Nobody flies one.
6. No people or moving cars without a player, apart from one receptionist in each office.
7. The hand-written shape of the land uses only `+ - * /` and square roots, so that every computer gets the same numbers.

## Measures

- Metres. `x` east, `z` south, `y` up, the sea is 0. The world runs from x -4300 to 4300 and z -4200 to 3900.
- A heading `h` turns a thing around y. Local `+z` is its front; forwards is `(sin h, cos h)`.
- `toWorld(place, x, z)` and `toLocal(place, x, z)` change between local and world.
- The coordinates shown to staff in the game are `X = x, Y = -z, Z = y` (`shared/coords.js`).
- `AREA` = 96: the world is handed out in squares of 96 m, numbered by `Math.round(x / 96)`. `LAND` = 0.12: pavements and plots lie one kerb above the road.
- A plot is 24 x 34 m, built in cells of 2 m with 3 levels of 3 m. It is always level.
- Traffic keeps left.

## What there is

- 10,000 plots, 2,089 lots with shops, flats and offices, 2,912 ready houses, 2,521 stretches of road (417 km), 30 districts, 45 grounds for public places, 296 car parks, 27 fuel stations with charging points, 34 cash machines, 11 border posts.
- Two rivers (`RIVERS`), Moti Lake, coast in the south and east, mountains in the north and west.
- The land under the city is worked out by `terrain(x, z)`. `netY` is the finished ground after roads and plots have been cut in.

| Road | Half width | Pavement | Lanes each way | Speed |
|---|---|---|---|---|
| highway | 12.6 | 1.2 | 3 | 100 |
| avenue | 8.2 | 2.3 | 2 | 60 |
| street | 4.6 | 2.6 | 1 | 50 |
| lane | 3.8 | 2.2 | 1 | 30 |
| road (country) | 5.2 | 1.2 | 1 | 70 |
| dirt | 3 | 0.6 | 1 | 40 |

Roads are smooth lines through points (splines): `world.js` puts two more points between every two where a road bends. `tools/world/widen.mjs` gave the highway and the avenues their width on 27 December; the highway swings up to 3.6 m sideways where a home stands close. An avenue can't get wider without moving homes: its pavements reach to within 30 cm of the lots.

## The ground and its materials

- `landMaterial` in `land.js` mixes grass, earth, sand, rock and paving by four numbers per point (`mixes`), and the grain of the grass picture decides where one gives way to the other (splat mapping). Earth over 1 is wet: dark and shiny.
- `lookOf(x, z, y, steep, colour, mixes)` says what a place looks like. The far view (`tools/world/far.mjs`) uses the same, so run it after a change.
- `noise` and `fbm` in `terrain.js` are smooth gradient-like value noise. Mountains, fields, woods and the bumps of the tracks come from them.
- `ruts(road, s, o)` in `world.js` is the shape of a dirt track: ruts, hump, bumps, long waves, soft stretches (`ruts.mud`). `surface()` adds it, so wheels, feet and the picture agree. It is level at the ends of a track, on bridges and at its edges.
- Between the towers downtown the open ground is paved (`landUse` gives 'city', `surface` gives 'pave'), with trees, beds, seats and lamps from `shared/roadside.js`.

## Where each word of the graphics lists stands
| Asked for | What there is |
|---|---|
| Perlin noise | `terrain.js` builds hills and mountains from layered noise; `noise` also places meadows, woods and patches of ground |
| Spline roads | All roads are curves in `world.data.js`, read with `along()`; the ground, kerbs, lines and lamps follow them |
| Splat mapping | `landMaterial` in `land.js`, five kinds of ground |
| Poisson scatter | `wild()` in `shared/roadside.js`: no two trees of a wood stand closer than 4.6 m, the same on server and browser |
| Chunk streaming | Squares of 96 m in `cityview.js`, built bit by bit by `jobs.js` ahead of the player; the rest is the far view |
| Water shader | `water.js`: colour by depth, foam at the shore, waves |
| Planar reflections | `Mirror` in `water.js`, on the best setting only. Its cost on a real graphics card was never measured |

Sky, clouds, wind, lamps, particles and motion blur are in 3D_STREETS_AND_NATURE.md, cars in 3D_VEHICLES.md, legs and feet (inverse kinematics) in 3D_CHARACTERS.md.

## The files

| File | What it does |
|---|---|
| `shared/world.data.js` | The plan as numbers. Made by tools, never edited by hand |
| `shared/terrain.js` | Coast, mountains, rivers, lake, height of the raw land |
| `shared/world.js` | Roads, junctions, plots, bridges, finished ground, routes, what is near |
| `shared/city.js` | Public places (`PLACES`), stops, solid things (`blockPlan`, `solidsNear`), names |
| `shared/plans.js` | Ground plan of each public place (`groundPlan`) |
| `shared/rooms.js`, `lobbies.js`, `roomkit.js`, `fittings.js` | Rooms and their furniture |
| `shared/armybase.js`, `gangs.js`, `prison.js`, `border.js`, `airport.js`, `harbour.js` | Those places: grounds and rooms |
| `shared/guards.js` | Guard rails beside drops of more than 2.2 m |
| `shared/lots.js` | Which kind of building stands on a lot, and its walls |
| `shared/lanes.js`, `roadside.js` | Green strips, bicycle lanes, trees, lamps, traffic lights |
| `shared/parks.data.js` | Which lots are car parks |
| `client/src/engine/cityview.js` | Builds and drops the squares around the player |
| `client/src/engine/land.js` | Ground, roads, bridges |
| `client/src/engine/water.js` | Rivers, lake and sea: waves, shallows, foam, and the mirror (the city drawn once more from below, on the best setting only, and the first thing to go when a device is slow) |
| `client/src/engine/track.js` | The grass edge beside pavements, and the dirt tracks |
| `client/src/engine/buildings.js`, `army.js`, `gangs.js`, `prison.js`, `border.js`, `airport.js`, `harbour.js` | Looks of the public places |
| `client/src/engine/usa.js`, `facade.js`, `street.js`, `fuel.js` | Looks of the other buildings and the fuel stations |
| `client/src/engine/rooms.js`, `fittings.js` | Draws rooms and furniture |
| `client/src/engine/far.js` | The whole world seen from far away, from `public/assets/map/far.*` |
| `client/src/engine/kit.js`, `materials.js` | Shapes and surfaces |
| `client/src/engine/jobs.js` | Spreads heavy work over many frames |
| `client/src/mapdraw.js` | The flat map on the screen |

## Questions to ask the map

- `surface(x, z, y, out)`: height and kind of ground under somebody at height `y`. `Infinity` gives the top level, the own height gives the right level under a bridge. Fills `out.y, nx, ny, nz, kind, water, deck`.
- `standY(x, z, y)`: like it, with the floors and stairs of public places. Use it for people.
- `solidsNear(x, z, reach, out)`: solid boxes `{ x, z, h, W, L, y0, y1 }`, turned by `h`. Optional: `low` (one can see and shoot over it), `carOnly`, `loose`.
- `nearestRoad(x, z)`: a free spot in the left lane. `roadNear(x, z, reach)`: the road itself and the place along it. `along(road, s)`: point and direction after `s` metres.
- `routeTo(from, to)`, `districtAt(x, z)`, `plotAt(x, z)`, `padAt(x, z)`, `near(i, j)`.

The server checks every step with `planAt`, `solidsNear` and `standY` (`server/systems/steps.js`). A wall made of pieces must overlap by a few centimetres, or somebody finds the gap.

## Public places

`SITES[id]` is the ground: `{ x, z, y, h, w, d }`. `PLACES` holds the spots the rules use, in world coordinates. The same names everywhere:

- `door, reception, duty, desk, lockers, office, meeting, storage, garage`
- army also `command, gate, guard, armory, medical, canteen, barracks, parade, helipad, range, training, track`
- police also `cells, book, records, impound`; hospital `beds, exam, doctor, counter, stock`; `fbi` (everybody reads FIB, Federal Investigation Bureau) `cells, armory, records, board`
- prison `gate, van, pass, free, cells, yard, canteen, kitchen, laundry, workshop, sick, visit` and more
- five yards `gang_red, gang_purple, gang_yellow, gang_blue, gang_green`. They belong to nobody at the start, so their signs read Brickworks, Lounge, Motor, Boxing and Nursery Yard; the staff can give one to a gang
- lists: `parkings`, `stations`, `atms`, `borderPosts`

Forms:

- `parkings`: `{ id, kind, name, x, z, y, h, w, d, bays: [{ n, x, z, y, h, len, wid }], size, busy }`
- `stations`: `{ id, name, kind: 'petrol' | 'charge', for, x, z, y, h, bays }`. Charging points at car parks are in the same list.
- `atms`: `{ id, name, x, z, y, h, inside }`, the spot where the person stands.
- `borderPosts`: `{ id, name, kind, x, z, y, h, tower, gate, entry, door, duty, lockers, garage }`. Also in `shared/border.js`: `fenceSpots()` and `setFence(id, broken)` for damage and repair, `landings()` for smuggling. Never show the landings on the players' map. The browser draws these places, so they are no secret; the server alone must choose which one is used in a run, and tell only the people taking part.

A flat hallway, hotel room or home inside lies far outside the city and is shared by all, each group in its own dimension.

## How to add things

**A new building in a public place**
1. Write its plan in `shared/plans.js`, or a file of its own for a large one. Metres from the middle, the street on `+z`. Helpers: `B` building, `T` tree, `Pv` paving, `Pr` prop, `Lawn`, `Bed`, `Many`, `S` solid.
2. Give it a room in `rooms.js` or `lobbies.js`, with a gap in the wall at the door.
3. Draw its style in `buildings.js` or its own file. Each prop needs its solid.
4. Add its spots to `PLACES` with `spotOf(id, x, z, heading)`.
5. Run `tests/layout`, `body`, `firstday`, `steps`, `world`.

**A new headquarters where nothing stands**
1. Find free ground: no plot, road, water or steep slope.
2. Add `[name, x, z, height, heading, width, depth]` to `added` in `tools/world/mend.mjs` and run `node tools/world/mend.mjs`. Only roads and sites may differ afterwards; compare the `plots` line before and after.
3. Go on as above.
4. Run `node tools/world/far.mjs`, so it is seen from far away (about one minute).

**A road or junction:** in `mend.mjs` with `join` and `split`. `tests/world.test.js` finds loose ends.

**A car park:** a lot in `shared/parks.data.js`. Its shape comes from `carpark` in `lots.js`. Choose a lot that isn't rented by citizens.

**A placeholder:** mall, college and heliport are a bare square today. `PLAN` in `shared/city.js` maps them to `plaza`; take the name out there once the real plan exists.

## Speed limits

- No frame longer than 33 ms. Medium quality: at most 900 draw calls and 1.4 million triangles. Weak phones: 350 and 0.4 million.
- At most 16 pictures in one surface (`tests/cards.test.js` guards it).
- Everything of one surface in a square becomes one mesh. Use existing surfaces from `materials.js`.
- Heavy work is a generator in `jobs.js`. Work things out for one square when somebody comes near, never for the whole world at the first use.
- **Nothing may pop up.** `client/src/engine/range.js` says how many metres the real streets reach around the player: 180 on Fast, 290 on Balanced, 400 on Best, and further ahead of a moving car. `fade.js` lets a square come and go point by point over the simple far shapes. Trees stay as long as their square, street things and parked cars are seen up to about 250 m. After anything that moves a tree run `node tools/world/trees.mjs`; `tests/far.test.js` checks it. `node popin.js medium 30 4` in `tests/visual` says how far ahead streets are ready at 30 m/s on a computer a quarter as fast.
- Measure with `node frames.js medium` and `node frames.js low` in `tests/visual`. `node tris.js medium` says what the triangles of one picture are spent on, `node who.js` which lines of code make them.
- The view into the distance was half of all triangles once. `thin()` in `far.js` now draws fewer trees and small houses the farther they are, and only the upper half of a far tree.
- `Kit` in `kit.js` gives thin poles and small rounded boxes fewer sides by itself. Leave the number of sides out unless a shape needs more.

## Pictures without a browser

In `tests/visual`, after `npm install` there (it needs a system on which the `gl` package builds, Linux is easiest):

- `OUT=/tmp/shots/ node globe.js day=@police,0,60,4,0,0,4,10`: name, then camera x, z, height, target x, z, height, hour, angle. With `@site` the numbers are local. Heights count from the ground.
- `node rooms.js police,hospital`: inside public buildings.
- `node drive.js`, `node street.js`, `node frames.js medium`.

They show shapes and light well, but no real graphics card, phone or browser. Somebody has to look at the live game too.

## The quality wanted

- Real American kinds of buildings: setbacks, cornices, fire escapes, porches, shop windows with depth. Neighbours differ.
- Each headquarters can be told from afar and has its own hall. The army base is the most impressive place.
- A place is full: paving with lanes and stains, bins, signs, lamps, plants, goods. No large empty floor or bare wall.
- At night, light comes from lamps, windows and signs, and the ground under them is lit.
- Look at your own pictures, name the three weakest points and repair them before you call it finished.

## Done

Map, roads, bridges, flyover, border, prison, army base, five gang yards, police, hospital, City Hall, fire, roads, power and water works, school, bus and taxi station, courier centre, FIB office, airport, harbour, car showroom, mall, college, hotel, flats tower, estate agency, general store, gun shop, bank, car parks, fuel stations, cash machines, guard rails, far view.

## Open, with the plan

1. **First street outside the hotel.** The blank walls have shop windows now (`flanks` in `usa.js`, on all stone towers, offices and lofts). Still open: the rows of small shops behind it show plain backs, and the bare ground between the lots needs paving.
2. **Airport:** done, `shared/airport.js` and `engine/airport.js`. Planes are scenery. 12 pads for helicopters, 36 m apart, are the entry `airport-air` in `PLACES.parkings` with `for: 'air'`; fuel `f-air`; two public car parks. Streets are added after the fact with `tools/world/addroad.mjs`. Open: more going on inside the terminal, which has no room.
3. **Pads at the bases:** done, `shared/roofs.js` and `engine/roofs.js`, on the hospital, the police and the FIB, with a lift from the hall (action `roof`, up only for the organisation itself, down for everybody). `PLACES.pads`, `PLACES.<org>.roof { up, top, pad }` and entries in `PLACES.parkings` with `for: 'air'`. Roof floors count in `city.standY(x, z, y)`, not in `surface()`; `standY` without a height means the ground floor.
4. **Harbour:** done, `shared/harbour.js` and `engine/harbour.js`, site 112 x 52 m at (1705, 3020). `tools/world/harbour.mjs` put it there once and left Harbour Square (`quaypark`) on the old ground. The harbour basin is a hole in the land: `BASIN` in `shared/terrain.js`. 14 short berths (10 m) and 6 long ones (26 m) are the entry `harbour-boats` in `PLACES.parkings` with `for: 'boat'`, plus `harbour-police` and `harbour-army`; each bay has y = the water and `stand { x, z, y, h }` on the jetty. Fuel `f-boat`, counter `PLACES.harbour`, slipway, ferry and cargo ships as scenery, a car park. Open: small jetties on the lake and rivers, two ferry landings.
5. **Mall and college:** done. Sunder Mall: `shared/mall.js`, `engine/mall.js`, `PLACES.mall { door, duty, till, shelves, atm, units }`; its supermarket and food stalls open the window of the general store, the six shops (`units`) still wait for something to sell. City College: `shared/college.js`, `engine/college.js`, `PLACES.college { door, duty, reception, class, library, lab, staff }`; courses and exams work as in the school, lessons by a teacher only in the school.
6. **Car showroom:** done, `shared/showroom.js` and `engine/showroom.js`. `PLACES.showroom { door, duty, reception, desk, spots, pickup, garage }`; `soldAt(type)` in `shared/catalog.js` says which of the two shops sells a car. Open: a test drive.
7. **Bank with its vault:** done, `shared/bank.js` and `engine/bank.js`. Four locked doors, `bank.staff`, `bank.bars`, `bank.vault` and `bank.back`: a room's `gates`. They are walls for the server and the browser until `game.setGate(id, on)` opens them for everybody. `PLACES.bank { staff, bars, vault { x, z, door, loot }, control, office, back, yard }`. Nobody can open them yet, that comes with the robberies. Cash machines still need a broken look.
8. **Shooting range** behind the gun shop: done, in `shared/lobbies.js` and `engine/yards.js`. `PLACES.gunshop.range { door, lanes, targets }`. Shooting there is not connected yet.
9. **Police impound:** done, the entry `police-impound` in `PLACES.parkings` (`kind: 'impound'`). Open: car parks of the organisations (`kind` = the organisation's id) at police, FIB, hospital and army.
10. **At homes:** done. Every plot has a drive beside the gate: `DRIVE` (where and how wide), `plotDrive(idx)` (where the car waits) and `game.homeSpot(home)` on the server, which takes the kerb when the drive is taken or built over. Residents of the flats get their car in the yard beside the tower, `PLACES.flats.garage { entry, spots }`; there is no basement to drive into. All yards and car parks have such ways in too (`p.drives` of a lot or site): `surface()` lets the ground climb or fall evenly between lot and street there, so nothing may be placed with its own height on those strips. `tests/drives.test.js` walks them.
11. **Halls:** the columns in the police, hospital and army halls look alike and stand in the way; the police hall is dark in its middle; the gang halls are too large. The lobby and hallway of the flats tower are dark by day, and its lobby plant is black and jagged.
12. **Small faults found by tests:** two 18 cm gaps at the Works into an open yard; a step of about half a metre near (486, -2012); the granite of the counters repeats in a visible grid; the text on bus shelters is too small; the hotel room's hanging lamp blocks the view towards the door.
13. **One long step in the drive test:** 30 to 55 ms at the first turn, near square (-2, 0). The cause isn't found yet.
14. **More life in gang yards:** smoke, strings of lights, music when members are there.
