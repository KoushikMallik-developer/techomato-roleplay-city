# 3D streets and nature: handover

For whoever works on the look of the city next: a person or an AI, on any computer. It says how streets, shop fronts, signs, trees, grass, parks, evening lights and small movements are made and placed, which limits hold, how to test, what is done and what is open. `docs/DESIGN.md` has the whole game; look there for the paragraphs "Full streets", "Boulevards, gateways, evenings" and "Parks and trees".

## The quality that is wanted

The city must look full, rich and alive, like a modern open-world game as far as a browser allows, and every district must have a character of its own. Test for every picture: *would a player stop and look?* Name its three weakest points and repair them before calling it finished. Fewer districts that make one stop are better than all of them half done.

Rules of the game that touch this part:

- **No bots.** Only real players walk and drive. No people, no driving traffic, no animals that look like characters. Birds far up are fine. The one exception is one receptionist per office.
- The city is American in design. Flags, names and a few designs are Indian. The Indian flag is drawn correctly, and never on clothes, vehicles or floors.
- No real brands, logos, makers, protected characters or copied designs. Look an invented name up before using it. No red cross emblem.
- No parked scenery cars on roads or in shared parking bays, only on private drives.
- **Nothing on a citizen's plot**, in front of a door, gate, drive, bay or bus stop. Pavements keep 1.6 m free.
- It must run on any device and any screen size, without dropped frames.
- Textures and models are made in code, or come from the CC0 sources named in `ASSETS.md`. Write a new source and its licence there.

## The basic idea

1. **`shared/` decides what stands where.** Server and browser run the same code and get the same answer, from fixed random numbers (`hash2(a, b, seed)`), never `Math.random()`. What is solid is decided there too, so nobody walks through something on one side only.
2. **`client/src/engine/` draws it**, one square of 96 m at a time (`AREA`). `CityView.making(i, j)` in `cityview.js` is a generator that builds a square in small steps, run by the queue in `jobs.js`. Put a `yield` after every bit of work.
3. There are two ways to draw:
   - **Kit** (`kit.js`): boxes, cylinders, quads and any three.js shape are melted into one mesh per material and square. For things that differ from place to place: buildings, lamps, gateways, paths.
   - **Herd** (`herd.js`): one shape, many copies, one drawing. For everything that repeats: trees, bushes, grass, benches, bins, fences. A copy is eight numbers: x, y, z, turn, size, height, colour, own number.
4. `lite` means a weak phone: fewer and simpler things, a smaller radius. Always say what `lite` leaves out.

## Which file does what

| Where | What |
|---|---|
| `shared/roadside.js` | street trees, lamps, power poles, traffic lights, stop signs, hydrants; `wild()` for forests and meadow trees |
| `shared/dressing.js` | what shops put outside (`TRADES`, `TASTE` per district, `shopsOf`), kerb furniture, gardens and back yards (`garden`, `rear`), median flowers, banners |
| `shared/lanes.js` | what is on the roads: green middle strips (`BOULEVARD` gives road and tree), zebra crossings, bicycle lanes |
| `shared/gates.js` | the 30 district gateways and the places that must stay free of them |
| `shared/welcome.js` | the square in front of the hotel, where new citizens arrive |
| `shared/parks.js` | all 22 parks: `THEME` (landmark, trees, density), `ROOM`, `BLOCKS` (solid parts of the landmarks), paths, groves, beds, playgrounds |
| `shared/shore.js`, `shore.data.js`, `engine/shore.js` | promenades, boardwalks, piers, jetties, lifeguard towers, kiosks and mountain view points: where they are, what is solid, and how they look |
| `client/src/play/dawn.js` | the first ten minutes of daylight for a new citizen |
| `engine/usa.js`, `facade.js` | the buildings and their fronts (shared with the world part) |
| `engine/props.js` | `MODELS`: every small thing, one function each |
| `engine/street.js`, `roadside.js` | lamps, benches, signals, signs, light patches under lamps |
| `engine/leaves.js`, `greens.js` | shapes of trees, bushes and flowers; which kind grows where (`kindOf`); short grass near the player (`Turf`) |
| `engine/evening.js` | strings of lamps, porch light, cinemas, light along the roads (`ribbon`), halos (`Halos`) |
| `engine/gates.js`, `parks.js`, `murals.js` | gateways in five styles; paths and landmarks (`MARK`); wall paintings, roof signs, tanks, painted switch boxes |
| `engine/decals.js` | cracks, patches, covers, arrows, bicycle signs, stains, fallen leaves |
| `engine/air.js` | birds, steam, falling leaves, all worked out from the clock in the shader |
| `engine/land.js` | the ground: colours of fields, sand and rock (`lookOf`), streets, kerbs, water |
| `engine/far.js` | everything farther away than the built squares, trees included |
| `tools/world/trees.mjs` | writes every tree of the world to `public/assets/map/trees.bin` for the far view |

Pictures that things are cut from are made by scripts in `tests/visual/`: `foliage.js`, `decals.js`, `murals.js`, `shopwindows.js`. Each writes `public/assets/tex/NAME.webp`, and `NAME_s.webp` for phones. Never paint over the pictures by hand.

## Lights at night

There are no real street lamps in the three.js sense, as each would cost every pixel. No light is ever added or removed while playing. Instead:

- `glow`, `lampOn`, `bulbs`, `bright` are materials that shine by themselves and follow the night (`Materials.setNight`).
- `pool` is a soft patch of light added on top of the ground. `stain()` lays one down, `ribbon()` lights whole roads, `pool()` in `roadside.js` follows slopes. On grass use a green tone (`#8c8a46`), or the lawn looks like sand.
- `Halos` draws the glow around the nearest lamps.
- Plants beside lamps have an own number above 0, and `Leaves.setNight` lights them.

## Sky, air and the lens

- `engine/heaven.js` works out the colour of the air (sunlight scattered in air and haze, `airColour()` is the same sum for the browser's own use) and real clouds: a ray is followed through a layer of 3D noise and lit from the sun. Both are painted into small maps of the whole sky, **one tile a picture**, and drift between two maps, so they cost little even on phones (512 dots and 22 steps there, 1536 and 40 elsewhere). When the hour jumps, six tiles a picture are painted.
- `engine/haze.js` replaces the fog of three.js in all materials at once: it glows towards the low sun, lies thicker near the ground and is mist in the early morning. All materials share the list `HAZE`; `sky.js` fills it.
- `engine/sky.js` holds the hours (`KEYS`), sun, moon, stars, Milky Way and the light on the land.
- `engine/lens.js` works on the finished picture: glow around lamps and signs, beams from the sun past houses and trees, motion blur. Balanced has glow and beams, Best also the blur, except on phones and tablets. Fast has none of it and draws straight on the screen. When frames drop (`pace.js`, from step 2 on) all of it goes off by itself. The own vehicle or person stays sharp. Settings has a switch for the blur; it starts off for people who asked for fewer movements.
- The cones of light under street lamps are in `Halos`, dust in the sun and fireflies in the parks in `Motes` (`air.js`). Neither exists on weak phones.
- `node tests/visual/sky.js 6,10,18.4,23 0 .25` paints the sky alone at these hours (turn from the sun, look up). `LENS=1 MOVE=30 node tests/visual/globe.js ...` shows a view through the lens at 30 metres a second.

## Words on signs

All signs are cut from one sheet that is drawn while playing (`letters()` in `materials.js`). It is half full after a tour through the whole city. A full sheet gives empty signs, so do not add hundreds of new words.

## How to add things

**A small thing** (say, a street organ): write a function in `MODELS` of `engine/props.js` with the distance up to which it is seen; place it with `put('name', x, y, z, turn, size, height, colour)` in `shared/dressing.js`; if one can bump into it, add `block(...)` right beside. Look at it with `node tests/visual/props.js name`.

**The character of a district**: `TASTE` in `dressing.js` (which shops), `STYLE` and colours in `gates.js` (gateway), `BOULEVARD` in `lanes.js` (trees of its main road), `kindOf` in `greens.js` (street trees), the walls in `murals.js`. Building kinds are in `shared/lots.js`.

**A park or landmark**: a line in `THEME`, a function in `MARK` of `engine/parks.js`, its size in `ROOM`, its solid parts in `BLOCKS`. The middle of Central Park must stay free: events are held there.

**Something at the water or a view point**: `node tools/world/shore.mjs` looks for the places and writes `shared/shore.data.js`; run it again when rivers, coast or roads change, then `trees.mjs`. `shoreIn(i, j)` puts railings, lamps, benches, reeds, umbrellas and boulders there. `built(x, z, r)` tells everybody else to keep away. Everything keeps 100 m from the harbour. Floors to walk on go into `decks`, a few centimetres longer than they look, so that no gap is left between two of them.

**After changing streets, parks, gardens or trees**: `node tools/world/trees.mjs` (about 20 seconds) and commit `trees.bin`, or the trees far away stand in other places than the near ones.

## Limits

| | medium | weak phones |
|---|---|---|
| draw calls | under 900 | under 350 |
| triangles | under 1.4 million | under 0.4 million |
| longest frame | under 33 ms | under 33 ms |
| one building step | aim for 2 ms, never above about 15 ms | the same |
| pictures in one material | at most 16 | at most 16 |

Measured on 2 January 2027 while driving (`frames.js`): medium about 860 calls and 1.1 million triangles, weak phones about 420 and 0.42 million, which is a little over the limit since the streets reach farther; standing still they need 230 to 330 calls. The heaviest known spot on medium is the highway near (-1260, 968) with 1.55 million triangles. This does not say how long a real graphics card needs.

## Tests, before every push

```
npm run check                                   # tests, build, random play, 120 players
node tests/visual/frames.js medium 2600         # speed on a fast drive; also with low
node tests/visual/drive.js hills,bridge,flyover,home,town   # must say "pulled back 0" everywhere
```

Run the speed test alone, as other work on the computer spoils it. `tests/dressing.test.js`, `gates.test.js` and `parks.test.js` check that nothing stands on roads or in ways, and that one can walk out of every park and the maze. `npm run check` needs about four minutes. Every push to `master` goes live by itself, so push only finished, tested work, and never force it.

## Pictures without a browser

Run `npm install` in the project, and once more in `tests/visual`.

```
OUT=/tmp/pics/ W=1280 H=720 node tests/visual/globe.js park=-652,590,3,-652,557,7,16,62
#   name = x, z, height over ground, look-at x, z, height, hour of the day, angle of view
OUT=/tmp/pics/ node tests/visual/globe.js road=r274,68,3,2,-32,21,60,4.6
#   name = r + road number, metres along it, metres to the side, height, look ahead, hour, angle, look-at height
LITE=1 ...   # as weak phones see it      R=2 ...   # squares around, as with medium
```

`plants.js`, `props.js` and `styles.js` show plants, small things and buildings side by side. Compare always the same view before and after, by day and at 21.

## Done

- Shop fronts with things on show, signs, awnings and goods outside in all districts; gardens, fences, back yards.
- Eight boulevards with trees down the middle, crossings, bicycle lanes, worn roads.
- 30 district gateways, cinemas, wall paintings, roof signs, strings of lamps, lit bus stops.
- Roads lit from end to end at night.
- 22 parks, each with a landmark: peacock, Ferris wheel, lighthouse, windmill, carousel, maze, balloon, pavilions and more.
- About 128,000 trees, all of them seen from far away too, also in back gardens. Pines high in the hills.
- The square in front of the hotel, and real flowers in the raised beds of all public places.
- Grass in uneven patches, with taller grass and weeds where nobody mows.
- Real clouds, true colours of dawn and dusk, morning mist, stars and Milky Way; glow, sunbeams, motion blur, cones of light under lamps, dust and fireflies.
- Water's edge: 9.4 km of promenade along the rivers with railings, lamps, benches, reeds and stones, 39 jetties, the lake shore, 3.7 km of boardwalk at the beach, three piers one can walk on, lifeguard towers, kiosks, umbrellas and nets.
- Mountains: boulders, dead wood, ferns and mushrooms in the forests, seven view points with railings and telescopes.
- First arrival in daylight: ten minutes, then a minute and a half in which the clock catches up (`dawn.js`). Only that citizen sees it.
- Shadows of the clouds wander over the land (`cloudShade()` in `haze.js`, for every material at once; not on weak phones). Gusts carry leaves in town and sand at the beach (`Gusts` in `air.js`).
- Bare paved ground downtown is furnished with trees in tubs, flower troughs, benches and tables (`dressing.js`, "paved ground downtown"). Bicycle lanes are green only near crossings.
- Suburbs: rows of trees behind the pavement and groups on the meadows between the houses, with bushes and wild flowers (`roadside.js`, "green between the lots"; marked `town`). Ends of house rows have windows or a painting (`rowEnds()` in `murals.js`).
- Weak phones draw the far land and the far woods in larger pieces, and fewer far trees and houses (`far.js`, `small`).
- Fuller tree crowns from near, lawns one can see at night.
- Harbour Square beside the harbour: a ship's signal mast on a stone compass, a small market, lawns and flowers (`quaypark` in `shared/plans.js`, `shipmast` in `engine/harbour.js`). Globe lamps and tall pair lamps of all public places now light the ground.

## Open, with ideas, most important first

1. **Tree crowns close up.** Much fuller now, but from under the tree single cards can still be told apart. Light coming through the leaves is `uShine` in `leaves.js`.
2. **Movement.** Far boats on the sea, more flags, turning signs, washing in the wind, sprinklers.
3. **District by district.** Walk through all 30 and give the plain ones something of their own. Weakest now: blank side walls, back alleys, flat roofs, and streets of homes without shops.
4. **The red circle at the hospital reception** is so wide that it lies under the counter. This is not nature, but it is still open.
5. **More for sky and air.** Rain and wet streets, dust behind tyres on dirt roads, blur of other cars that takes their own speed into account.
6. **A look on real phones**, weak ones first. Everything above was judged from pictures made without a browser.
7. **A second round for the shore.** Volleyball courts with lines, moored boats that rock, willows, rock faces with ledges and cracks in the mountains.
