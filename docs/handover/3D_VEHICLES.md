# 3D vehicles and driving: handover

For whoever works on the vehicles next: a person or an AI, on any computer. State of 27 December 2026. Where this file and the code differ, the code is right.

## The quality that is wanted

The Suryon **Norvik** (`suv`) is the standard. A vehicle is finished when it holds beside the Norvik from the same places: front, side and rear at eye level, close to a wheel, a headlamp and a door, at night with lights on, and from the driver's seat. Name its three weakest points from your own pictures, repair them, and show old beside new.

Rules that hold for every vehicle:

- Our own designs with invented names. No real maker, badge, grille, lamp pattern or exact shape, and no real maker's name anywhere in the repository. Look every new name up on the web first.
- One invented maker stands for one kind of car and is never mixed with another (see "The makers").
- Indian number plates with a made-up region code. No red cross: first aid is a white cross on green.
- One crash never breaks a whole vehicle, never more than 40 percent. No explosions, no gore.
- Smooth pictures first: no added lights, one material for all solid parts, simple versions at a distance.
- The server decides about damage, falls and money. The browser may only move its own vehicle, and is checked.

## Files

| File | What it does |
|---|---|
| `shared/catalog.js` | `BRANDS`, `CARS` (for sale), `WORK_CARS`, `CAR_SIZE` [width, length], `SEATS`, `CAR_COLORS`, `isTwo()` |
| `shared/vehicles.js` | How each type drives: `OWN` (numbers) and `AXLES` (front, rear, track) |
| `shared/physics.js` | `Vehicle` (with a driver), `slide()` (nobody at the wheel), `touch()` and `strike()` (crashes) |
| `shared/harm.js` | Damage table `CRASH`, parts, doors (`FORMS`), falls (`FALLS`) |
| `shared/trunk.js` | How much fits into each trunk, and where one stands for it |
| `shared/ground.js` | Height, slope and kind of ground at a place |
| `server/systems/roads.js` | Crashes, pushes, falling off, vehicles that roll on, water |
| `server/systems/doors.js` | Who may open what, automatic closing, garage doors, `makeWhole()`, belt and helmet |
| `server/systems/steps.js` | Checks every movement, also of vehicles |
| `client/src/vehicles/` | The models and how they are shown (below) |
| `client/src/drive/play.js` | Your own vehicle and everybody else's, sound, marks; `Chase` is the camera while driving |
| `client/src/drive/driver.js` | The physics put into the streets of the city |
| `client/src/drive/motion.js` | `Trail` and `Motion`: where other people and vehicles are between two messages from the server |
| `shared/limits.js` | Speed limit by the kind of road, from what the mayor sets |
| `client/src/engine/audio.js` | Engine, wind, tyres, doors. All made in code |

In `client/src/vehicles/`:

| File | What it does |
|---|---|
| `mesh.js` | Collects points. Materials `M`, lamps `LIGHT`, basic shapes (box, soft, tube, lathe, plate, net). No three.js, so it runs in a worker |
| `shell.js` | The skin P(u, v): cut into panels with gaps, holes and folded edges |
| `ring.js` | A closed body from one half: `F` front, `S` side, `R` rear |
| `car.js` | One description `s` becomes a whole car. `derive()` makes another car from an existing one |
| `cockpit.js`, `parts.js`, `openings.js` | Driver's place; wheels, seats, lamps, grilles, mirrors; doors, engine bay, boot |
| `models.js`, `norvik.js`, `cars.js`, `tough.js` | The cars. `BUILD` in `models.js` is the list of all models |
| `makers.js`, `badges.js` | The face and the badge of each maker |
| `kits.js` | What police, taxi, school and others put on an ordinary car |
| `heavy.js`, `trucks.js`, `civic.js`, `army.js` | Heavy vehicles: fire engine, bus, ambulance, works truck, army |
| `skin.js`, `bikes.js` | Soft bodies along a line, and everything on two wheels |
| `make.js`, `worker.js` | Builds one model in one level of detail |
| `material.js`, `street.js`, `plates.js` | Paint, glass, dents and doors in the shader; reflections; number plates |
| `show.js` | `Garage` (loads models, decides who gets full detail) and `Vehicle3` (one vehicle in the scene) |

## How a model is built

Everything is numbers in metres: x to the left, y up, z forwards, 0 in the middle between the ends, on the ground. There are no model files to download.

1. `car(k, s)` reads the description `s`: `prof` (width by height), `nose` and `tail` (how far front and back reach by height), `belt` (lower window line), `sill`, `cab` (roof and pillars), `windows`, `doors` (where the doors divide), `axle`, `wheels`, `face(k, c)` (lamps and mouth), `extra(k, c)` (what only this car has).
2. The skin is cut into panels. A lamp or a grille cuts a real hole, so never lay a lamp on top of the paint.
3. Every point carries its material: colour, share of the owner's paint, roughness, metal, clear lacquer, lamp number and part number. A whole vehicle is one draw call for solid things and one for glass.
4. Doors and lids are parts (`PART` in `openings.js`) that the shader turns about their hinges. Only a vehicle with something open or broken gets a material of its own.

**Levels of detail:** 0 near (up to 96,000 triangles), 3 near for phones and for all but the nearest few (up to 13,500, big vehicles 18,500), 1 across the street, 2 far (4,400). `k.q` is the level and `k.lite` is true for 3. `Garage` gives level 0 only to the nearest `rich` vehicles. `tests/vehicles.test.js` holds the limits.

**Two wheels:** the parts `body`, `fork` (turns with the handlebar), `crank` (pedals), `stand`, `mirrorL` and `mirrorR` are separate meshes. `fork: [y, z, rake]` is the steering axis. `rider` says where seat, hands and feet are, and `Person.ride()` in `client/src/engine/people.js` puts a citizen there.

## Adding a vehicle

1. Description in `cars.js` (or `tough.js`, `bikes.js`, a heavy file). Start with `derive(SUV, [width, height, length], { … })`, then change windows, roof line, face and wheels, so that its outline is its own.
2. Lists in `shared/catalog.js`: `CARS` or `WORK_CARS`, `CAR_SIZE`, `SEATS`. In `shared/vehicles.js`: `OWN` and `AXLES`. In `shared/trunk.js`: `SPACE`. In `client/src/drive/play.js`: `TALL`. For doors that open in an unusual way: `FORMS` in `shared/harm.js`.
3. Vehicles in the air or on water also get `for: 'air'` or `for: 'boat'`, so that they are stored at the airport or the harbour.
4. Pictures for the menus: in `tests/visual` run `node thumbs.js cars <type>` and `node thumbs.js carcolors <type>`, and look at them.
5. Tests: `node --test tests/vehicles.test.js tests/drive.test.js tests/steps.test.js tests/harm.test.js`, then `npm run check`.

Existing type names never change, because owned vehicles keep their type.

## Picture tools

All in `tests/visual`, run with Node. They need no browser. Pictures land in `/tmp/shots`.

| Command | Shows |
|---|---|
| `node garage.js suv 0 front,rear,side,wheel` | One model in one level of detail from fixed places. `COLOR=#24476b` sets the paint |
| `node cars.js …`, `node showcase.js …` | Cars in a real street, and the nine fixed views used for the Norvik |
| `node doors.js` | Two players: doors, boot, damage (`TYPE=van`) |
| `node riders.js`, `node twoup.js` | Riding, leaning, falling, and every two-wheeler with a passenger |
| `node ground.js` | Tyres and shoes on eight kinds of ground |
| `node offroad.js` | Along a dirt track; `QUICK=1` only the pictures at speed, `WET=1` where it is muddy |
| `node lamps.js` | Lamps at night, plates after a crash, roofs, wheels on the road |
| `node drive.js`, `node crash.js` | Drives real roads and crashes, and says whether the server pulled anybody back |
| `node lot.js` | A full car park, `node frames.js` measures the time for one picture |

## Doors, trunk, damage

- **Doors:** `v.open` is one number: bits 0 to 3 doors, 4 bonnet, 5 boot, 6 and 7 how full the boot looks. The owner, somebody with a key and whoever works with the vehicle may open them. They close by themselves, an open door bends or tears off when somebody drives into it.
- **Trunk:** `rearOf()` is the place for it, `bootOf()` says whether it is in front or behind. The lid opens while somebody looks into the trunk.
- **Damage:** `v.cond` is 0 to 100. Loss = 0.045 × (speed lost in m/s)² × hardness × `tough`, at most 40 for one crash. Everything within 1.6 seconds is one crash. `v.dents` has two bits for each of eight places, `v.harm` the broken parts. Below 40 percent the engine gets weaker, below 3 it stops.
- **Falling off:** `throws()` decides: 6.2 m/s from the front, 4.6 from the side, 8.5 on landing. The server puts everybody beside the vehicle, they lie for 2.6 seconds, and `v.over` keeps it on its side until somebody picks it up. The belt key puts a helmet on (only its effect exists, it is not seen yet).
- **Repair:** `makeWhole(v)`. Storing, recalling and a restart do the same. Staff can change crash loss, its limit, injuries and the weak point in Admin.

## How driving works

The browser moves its own vehicle 120 times a second with `Vehicle` and tells the server ten times a second. Each wheel has a spring, a load and a tyre. Numbers for each type in `OWN`:

| Number | Meaning | Feel |
|---|---|---|
| `m` | Weight in kg | Who pushes whom in a crash |
| `pull` | Start in m/s². Vehicles with gears on more than two wheels get 55 percent more (`LIVELY`) | Quick or lazy |
| `grip` | 1 = ordinary tyre on dry road. Everything with an engine gets 14 percent more, brakes too (`STICKY`) | Speed in bends |
| `brake` | 1 = ordinary brakes | |
| `turn` | Largest steering angle in radians. Falls with speed by itself | Agile in town |
| `cg` | Height of the weight in metres | How much it leans and dives |
| `soft` | Softness of the springs | Floating or tight |
| `gears`, `low` | Number of gears, and the speed of the first one as a share of the top speed | Sound and kicks |
| `loose` | How much driven wheels may spin | Power slides |
| `drive` | `f`, `r` or `a` | Pushes over the front, or swings its tail |
| `rough` | How much grass, sand and mud trouble it, 0 = not at all | |
| `tough` | Damage it takes, 1 = a car, less is stronger | |
| `voice` | Pitch of the engine, 0 = silent | |

In `physics.js`: `tyre()` is the grip by slip angle (most at about ten degrees, less beyond, so a slide starts gently and can be caught). The view and the front wheels help a little against spinning (`lead` and "a hand on the wheel"). The handbrake locks the rear wheels at 70 percent of their grip. A vehicle wedged between two things gives way after 1.2 seconds.

The camera (`Chase` in `play.js`): `yaw` looks where the vehicle is heading, `reach` sets back when it pulls away, `feel` does the wider view at speed (57 to 78 degrees), leaning in bends, looking ahead, and shaking by speed, rough ground, slides and crashes. A controller vibrates with `Pad.feel` and `Pad.thud` in `client/src/input.js`.

**Off the road:** `uneven()` in `shared/ground.js` adds bumps of up to 3 cm on grass, dirt, gravel and sand; the real ruts of a track come from `surface()`. On that ground (`LOOSE`) a tyre follows the curve `loose` instead of `tyre`: it lets go sooner and goes on holding while it slides, and driven rear wheels may dig. `stroke` is how far a wheel can go up: 16 cm, up to 25 cm for low `rough`. Dust, clods, mud and tyre tracks come from `Effects.dust`, `Effects.splash` (where `ruts.mud` of `shared/world.js` says a track is wet) and `Effects.mark`, the thuds of the springs from `Sound.thump`.

**How others are shown:** every position carries the moment it was measured (`ts` in the message `mv`), and the server passes on its age. `Trail` shows people and cars a little in the past, between two known positions; how long (130 to 650 ms) follows from how late messages really arrive. Only when you drive yourself are cars within about 90 metres carried on to this very moment, because you could bump into them. `tests/smooth.test.js` plays this over good, ordinary and poor connections. Never show a position by the time a message arrived: that was the reason for teleporting. Whoever rides along is moved with the car on the server and in the picture.

**Light on the road:** `lay()` in `show.js` lays the sheet of light over the real ground, so that kerbs and crests don't cut it; `garage.height` tells it how high the ground is.

**Lamps:** the glow is made in `halos()` in `show.js`, at the middle of all points of a lamp. It always faces the viewer and fades when one no longer looks into the lamp. Wheels are drawn after the light that street lamps paint on the road, or that light would cover the foot of the tyres.

**Against cheating:** the server allows a speed that grows with `pull` × 1.7 a second up to the top speed × 1.12, checks walls and heights, compares told speed with the way made, and works out crashes that the browser keeps quiet about. If you make vehicles faster, change `OWN` and `CARS`, never these limits, and run `tests/steps.test.js` and `tests/harm.test.js`.

## Boats and helicopters

- `CAR_SPEC[type].for` is `'boat'` or `'air'`. Everything that treats them in another way asks `craftOf(type)` in `shared/craft.js`, where their numbers are too (rotor, climb, ceiling, draught, turning).
- Physics: `Boat` and `Helicopter` in `shared/craft.js` have the same face as `Vehicle`. `driverOf()` in `client/src/drive/driver.js` picks the right one. `client/src/drive/craft.js` steers them in the game, draws the wake and throws up spray and dust.
- A helicopter holds its height by itself. Space and Shift (pedals on a phone, triggers on a controller) go up and down. Without fuel, or broken, it comes down by itself and can still be landed.
- The server: `craftHeight()` in `server/systems/roads.js` lets a helicopter climb only as fast as it can, never above the ceiling; a boat never leaves the water. `flown()` measures how hard it came down, whatever the browser says. With nobody at the controls `drift()` lets it come down or float to a stop.
- Nobody gets out in the air, and out of a boat only at a jetty or the shore (`landing()` in `server/game.js`).
- Sold where `soldAt()` says, kept and taken out on pads and in berths (`for` of a car park), filled at `f-air` and `f-boat`. They never stand in the garage at home and cannot be towed.
- Models: `loft.js` (round bodies and hulls), `helis.js`, `boats.js`; `craft3.js` adds turning parts and the disc of a fast rotor.
- `tests/craft.test.js` tests all this; `tests/visual/trip.js` flies and sails in the running game and takes pictures.

## The makers

| Maker | Kind | Models now |
|---|---|---|
| Suryon | Everyday, wide range | Zivano, Zivano E, Zerino, Brivano, Norvik, Norvik E, Trivana, two classics |
| Vajrak | Tough | Rudrak, Torvak (pickup), Gravorn, Kargano (van) |
| Orvanta | Modern city cars | Belvira, Arvelon |
| Selvano | Young, sharp | Tovari |
| Harukai | Neat saloons | Elvaro, Solvaro |
| Kaizuro | Long-lasting | Marvano |
| Bergwald | Sporty luxury | Velandro, Falkoren, Harvenn |
| Hohenfeld | Calm comfort | Arvessa, Orlenza, Rosvanta |
| Highmoor | Luxury off-roaders | Strathen, Cairnor |
| Kestria | Super cars and a grand tourer | Corvanto, Astrelle |
| Zephrane | Light super cars, all air | Aurenza, Sylphor |
| Tejvon | Scooters and motorcycles | Savelo, Turvano, Zarvik |
| Rajvana | Heavy cruisers | Dhurvak |
| Pavanta | Cycles | Chalvi |

The names of the last three makers and their models are a proposal the owner may still change. They stand only in `shared/catalog.js` and `badges.js`.

## Tank and battery

`shared/fuel.js` holds every number: metres on a full tank (about an hour of driving), how much more flat out costs, litres or kWh for the price. The server counts down by the way really driven (`server/systems/fuel.js`), warns at 15 and 5 percent with the nearest station, and treats an empty vehicle like one with a dead engine: it rolls out. The level is stored in `cars.tank`, the garage repairs but does not fill, and a vehicle comes out with at least 5 percent, once an hour for each, so nobody is stuck and nobody drives for nothing. Vehicles of the services fill up by themselves where they were given out. The setting `fuelUse` (Admin, Car parks) is the speed in percent; 0 switches it off and hides the gauge. `tests/fuel.test.js` covers all of it.

## Open, in a sensible order

1. **Driving feel, next round.** Speeds, grip, camera, smoothness and off-road were done after the owner's first try. Try it again with a keyboard, a controller and a phone in a real browser, which was not possible so far. Then: engines of other people's vehicles nearby, a sound for each kind (diesel, electric, motorcycle), water under the tyres, a view from the driver's seat, a horn.
2. **People inside:** `sits` of every model (`sitsOf` in `models.js`) says where the driver and passengers sit, hold on and put their feet; `insideOf` in `show.js` hands it to the figures. Heavy vehicles (bus, trucks, ambulance, army) have no `sits` yet, so they still look empty.
3. **Different outlines within one brand:** height, bonnet length and roof line are still too much alike from the front.
4. **Helmet** on the head of riders, a side bag or top case that opens, seat box of the scooter.
5. **Fuel: pumps.** Done: standing at a pump or post, price and payment, a can (`server/systems/pumps.js`). Still to build: the nozzle in the cap (`BUILD[type].cap`, [z, y] on the left side) while it runs. Pushing an empty vehicle by hand is open too; other vehicles can push it already.
6. **Organisation vehicles:** done on shared bodies in `kits.js`: patrol SUV, `police_fast`, `police_bike`, `police_van` (six places for prisoners, grilles), `fib_suv` and `fib_car` (dark, lamps nobody sees until they flash), `doctor`. Who may take which one stands in `fleet` in `shared/jobs.js`. Open: ladder truck, tow truck, road repair truck, school bus, lorry, small truck.
7. **Auto-rickshaw:** done as `auto` (`auto.js`): open sides, three on the bench, sold like a car. Open: fares with it, decoration.
8. **Boats:** done: rowing boat, jet ski, speedboat, fishing boat, motor yacht, police boat. See "Boats and helicopters". Open: a yacht to walk around on while it floats, a hull that takes water when damaged, the police boat handed out at its own berths.
9. **Helicopters:** done: a light one for citizens, police and rescue on the same body, a bigger one for the army. Open: a searchlight, a winch, a pad on the roofs of the hospital and the police, a pilot's licence.
10. **Luxury and super cars:** eleven are done (`luxury.js` bodies, `posh.js` faces). `swept()` works out windscreen and side windows of a low roof, `engineDeck()` the louvres and tail of a mid-engined car. Their showroom is Marine Drive Motors. Open: a third Highmoor, Kestria and Zephrane.
11. **Objects:** food and small things look too simple up close (bread, sandwich, fruit, sunglasses), then furniture, tools and shop goods.

## Things that went wrong before

- `B.about()` in the figures resets the arms: hands are placed after the head has turned (`holding` in `people.js`).
- Paving of public places is drawn in layers up to 5 cm above the ground. `paved(x, z)` in `shared/city.js` lifts vehicles and people onto it. New paving must go through `layer()`.
- Parked vehicles of the scenery get their solid body from `CAR_SIZE` in `shared/plans.js`. Don't write their size by hand.
- A flat piece laid on a curved skin flickers. Cut the panel out of the same shell instead.
- The numbers of a model (normals, colours) are packed. Read them with `fromBufferAttribute` or `getX`, never from `.array`: the cars in driveways (`parkCars` in `engine/props.js`) once did, and looked like crumpled foil when the packing changed. `tests/parked.test.js` and `node parked.js` watch that.
- A remark with `//` in the middle of one of the long lines swallows the code behind it. Use `/* */`.
- What fades or moves by itself must get its time from something that runs every frame for every vehicle (`Garage.rank`), not from `update()`: vehicles in the garage at home are never updated.
- More than 16 pictures in one material breaks on some graphics cards (`tests/cards.test.js`).
