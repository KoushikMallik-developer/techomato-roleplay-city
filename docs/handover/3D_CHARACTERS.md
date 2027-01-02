# People: bodies, faces, hair, clothes and movements

Everything a person or another AI needs to go on with the citizens. Read `ASSETS.md` for the full list of sources, and the paragraph "Looks and clothes" in `docs/DESIGN.md` for the idea.

## In one minute

- A citizen is one body, one face, hair and the clothes they wear. The browser joins them into **one** skinned mesh with **one** material, so a person is one draw call.
- A look is a short text (49 signs). `shared/looks.js` writes, reads and checks it. The server refuses anything else.
- Clothes are things in the bag. `shared/clothes.js` says what exists, what fits whom, what a uniform is made of and what somebody has on. No drawing in there, so the server uses it too.
- With nothing on, a vest and shorts show. They are part of the body itself. **Never** change this: there is nothing modelled or drawn below them, and all bodies are adults.
- If a picture does not arrive, cloth is plain slate blue and hair is a dark cap (`style.js`), so nobody ever looks undressed.

## Where everything comes from

| What | Source | Licence |
|---|---|---|
| Bodies, body shapes, face shapes | MakeHuman base mesh hm08 and its adult targets | CC0 1.0 |
| Most movements | Mesh2Motion, animation library for humans | CC0 1.0 |
| Standing, arrests, first aid, sweeping, car doors, counter, rowing and more | made by us: `stand.py`, `jobs.py` | ours |
| Faces, clothes, shoes, uniforms | Microsoft Rocketbox, the 2048 px originals | MIT, text in `ASSETS.md` |
| Hair, long and short | made by us: `cards.py`. A few men keep the painted hair of their photograph, one woman her own short cut | ours |
| Hats, glasses, bags, helmets, things in the hand | made by us: `extras.py`, `more.py` (sari with blouse, headscarf, kufi, dupatta, juttis), `client/src/engine/figure/items.js` | ours |

Rocketbox also holds figures of children. They are not used, and must not be. Badges, flags and brand names on the originals are painted over (`unbrand`, `clean_signs` in `photo.py`). Emblems are invented.

## The files the browser loads

All in `public/assets/people/`:

| File | Holds |
|---|---|
| `bodies.bin` | both bodies, every shape (thin, heavy, soft, strong, short, tall, old, face shapes), weights, three levels of detail |
| `moves.bin`, `moves2.bin` | movements: what everybody needs first, then work, sport and fighting |
| `heads/<face>.bin` | one of 53 photographed heads, with blink, talk and smile |
| `wear/<piece>_m.bin`, `_f.bin` | a piece of clothing, cut for each body. `own_*`: photographed hair, one woman only. `locks_*`: hair made of locks |
| `fine/1024, 512, 256/<name>.webp` | pictures: four grey ones side by side, which become the four channels of one (see below) |
| `layers/<name>.webp` | shared pictures in 512: body, eyes, brows, beards, make-up, hats |

A `.bin` file is 4 bytes with the length of a JSON table of contents, that table, then plain number lists. Reader: `figure/data.js`. Writer: `Bin` in `tools/people/export.py`. Every point of a garment is tied to a triangle of the body (`bi`, `bw`, `off`), so clothes and hair follow every body shape without extra work.

Channels of a `fine` picture: cloth and hair have light (R), fold direction (G, B; for hair the same) and for hair how solid it is (A). Clothes have light (R), first or second colour (G), folds (B, A). Heads use two pictures: `_1` is skin against the plain tone, and in A where their own hair is. `_2` is folds, shine, lashes.

## The code

| File | Does |
|---|---|
| `client/src/engine/people.js` | `People` (pictures, movements) and `Person`: `dress(look, things)`, `play(act)`, `hold(thing)`, `ride(points)`, `update(dt, speed)`, `far(distance)` |
| `figure/style.js` | look + things to pieces, pictures and colours |
| `figure/build.js`, `make.js`, `crew.js` | joins the mesh, in a worker |
| `figure/skin.js` | the one material: skin, hair with light running across the strands, cloth, metal |
| `figure/stack.js` | the stacks of pictures on the graphics card, who gets a place and who waits |
| `figure/acts.js` | what the body does for each act of the server |
| `figure/items.js` | things in the hand |
| `client/src/engine/booth.js` | the studio behind the menu, and the small portraits |
| `client/src/ui/Mirror.jsx`, `Gate.jsx` | the menu, at sign-up and later |
| `server/systems/social.js` (`newLook`) | checks place, look and money (250) for a new look |

`ride({ seat, handL, handR, footL, footR, back, toes, knees, pedal, clip })` puts somebody on a cycle or into a seat: points in metres in the person's own space, y up, z forward. `ride(null)` ends it. Walking is made for 2.1 m/s and running for 6.4 m/s.

## Detail and memory

- Three versions of each person: nearest up to 9 m on high (7 medium, 4.5 low), middle up to 30 m (22, 14), then far.
- Pictures on the graphics card, about: high 260 MB, medium 170 MB, low 80 MB (`TIERS` in `people.js`; it was 372, 168 and 74). There is room for nearly every picture at once now, and whoever is nearest asks again first when one is missing.
- A dressed person costs about 0.03 to 0.08 ms of work per frame in our measurements on a server computer, without a graphics card. Not measured on real phones.

## How to build

Needed: Python 3 with numpy, scipy and Pillow, a C compiler (`geo.c` is compiled at first use), Node.

1. MakeHuman: clone https://github.com/makehumancommunity/makehuman and set `MAKEHUMAN` to it.
2. Work folder: unpack `people-work-essentials.tar.gz` and `people-work-pictures.tar` into one folder and set `PEOPLE_WORK` to it. They are **not** in the repository. They lie in the project files under `techomato-citizens-handover/characters`: finished clips, caches, the pictures of all heads and clothes in full size, the first cut of every garment.
3. Only to cut **new** heads or clothes: unpack `rocketbox-shapes.tar.gz` from the same place (the shapes of the Rocketbox people, already read out of their FBX files), clone https://github.com/microsoft/Microsoft-Rocketbox (large) for the pictures, turn them into PNG with `rocketbox_conv.py` (look at the folders in it first), and set `ROCKETBOX` to the folder with both. The script that read the FBX files is lost; `rocketbox_dump.mjs` only lists what is in them.

Then, in `tools/people`:

```sh
python cards.py long bob            # hair made of locks; without a name: all of them and the picture of strands
python photo.py tee                 # a garment (without a name: all)
python heads.py Female_Adult_07     # a head
python moves.py                     # both files of movements
python headlayers.py                # packs every new picture into its three sizes. Always last
```

`export.py` writes `bodies.bin`. It still needs a file of the very first characters that is no longer kept, so change the bodies only after removing that step (the `own_*` shapes at the end).

`node --test tests/people.test.js` names every file that is missing or that nobody uses. Rebuilt but unused files must not be committed.

## How to add

**A hairstyle.** Add a line to `STYLE` in `cards.py`: `part` (where the parting is, metres from the middle), `end` (chin, neck, shoulder, chest), `thick`, `wave` and `period`, `bangs` for a fringe, or `kind='tied'` with `tie` (height of the knot in degrees) and a `tail`, `bun` or `plait`. `kind='short'` is for hair of 2 to 8 cm: how long it is on top, at the sides and at the neck, and where it is combed to; what is shorter than 2 cm is not made of locks but painted on the head. Curly styles are named in `CURLY` in `figure/style.js` and use the curly picture of strands. Build it, add it to `LOCKS`, `HAIR` and `HAIR_NAMES` in `shared/looks.js`, and to the **end** of `STYLES`: looks store the number, so never change the order. Draw its small picture with `node tests/visual/wardrobe.js heads`.

**A piece of clothing.** Add it to `MADE` in `photo.py` (layer, whose clothes for him and for her, options), build, `headlayers.py`, then a line in `LIST` in `shared/clothes.js` (place, name, price, colours) and its picture with `node tests/visual/wardrobe.js clothes`. Hats and glasses: `extras.py`.

**A uniform.** A line in `UNIFORMS` in `shared/clothes.js`, made of pieces that exist. Check it on a man and a woman. Its colour must be clearly different from skin.

**Feet on the ground.** `onGround` in `engine/people.js` is inverse kinematics: heel and toes of each foot ask `people.ground(x, z, y, person)` (set in `game.js`, `footing`) for the height below them, the foot goes there and turns with the slope, knees bend, and the hips sink for the lower foot. Over the edge of a step the foot rests on the step. Only for people near the camera who stand or walk; `reach` in `figure/rig.js` is the two-bone solver, and hands use it too (`holding`). A new floor or stair works by itself once `floorY` in `engine/body.js` knows it.

**A movement.** By hand: a pose list in `jobs.py`, using the tools at the top of `stand.py`. From Mesh2Motion: `clips.mjs`, then `moves.py`. Then a line in `figure/acts.js`: `clip` for the whole body, or `arms` for the arms alone while the legs walk.

## Pictures to look at

In `tests/visual` (software drawing, no graphics card needed; `npm ci` there once):

- `close.js name f long,bob .5,2.6`: heads close by, any hair, any side. The best tool for hair.
- `figures.js file.json`: any people in any pose.
- `wardrobe.js clothes|looks|heads 0/4`: the small pictures of the menus, in parts.
- `SIZE=390x844 TOUCH=1 node ui.js mirror.js name Hair citizen_f6`: the menu as on a phone.

## The quality wanted

Koushik: "the characters should look far better", "make everything best", "no fully naked characters". What we hold every picture against:

- Skin with fine relief and warm soft shadows, moist eyes that look somewhere, real lashes.
- Hair of single strands with soft ends, never a cap, no skin through it.
- Cloth that hangs plainly and modestly, with folds and clean hems. No real brands.
- Quiet, upright, natural movement. No sliding feet.
- Before something counts as done: put old beside new, name the three weakest points, mend them.

## Movements made for other parts, and what each waits for

| Movement (act) | Waits for |
|---|---|
| `opendoor`, `shutdoor`, `pullin`, `boot`, `bonnet` | the car code to play them when a door, the boot or the bonnet moves |
| `kneel`, `treat`, `press`, `up` | already usable by medics; the rescue code should name them for helper and patient |
| `cuffed`, `handsup`, search | escort: walking with the officer holding the arm |
| `type`, `tablet`, `namaste`, counter | desks and receptions |
| sweeping, folding, bench, tray, phone behind glass, number board | prison work and visits |
| `row`, `ride` | boats, cycles, motorcycles, helicopter seats |
| `hose`, `board`, `bag` | the hand still sits a little wrong: bag sideways, number board not between the hands |

## Done

Bodies, 53 faces, 38 hairstyles, more than 290 pieces and colours of clothing, 16 uniforms (`fbi` is a dark suit, `fbi_field` field gear: navy field jacket and cap; agents in plain clothes keep their own), the menu at sign-up and in the city, the small pictures, the server's checks, moving old citizens over (migration 19), walking, running and standing.

Body build (`build.js`, `mix`): the middle of the sliders is somebody with some muscle and little fat. Skin of arms, hands and legs is photographed (`paint.py`, `photographed`). Standing: weight on one straight leg, hips and shoulders tip against each other, shoulders hang (`stand.py`). Walk and run are mirrored and averaged, so left and right swing alike; `long` in `moves.py` sets the length of the step, and `STEP` in `people.js` must be the metres that a standing foot travels back in one cycle, or feet slide. Skin has pores near by and the eye a small light of the sky (`skin.js`).

Short hair (`cards.py`): `front`, `over`, `fade`, `bangs` lay the front row, `tame` keeps every lock within 4 cm of the head. Jumping and falling use the clips `air` or `jump_run`, landing bends the knees by the height fallen (`knock` in `people.js`). `grip` in `people.js` closes the hands round a handlebar: `rider.hand` is the middle of the left grip and `rider.bar` how it runs (`bikes.js`). Helmets, headset and life jacket are drawn in `more.py`.

Hair in the wind: `hair()` in `people.js` is a spring that follows speed, turns, steps and a light wind; `uSway` in `skin.js` moves the loose ends, never into the neck. Long hair lies over whatever is worn (`thick` in `build.js`), and the lower end of a photographed neck steps back under a shirt. The hem of the vest is drawn through the triangles the game draws (`paint.py`, `skin`), not through the finer ones it was made on: that was why it looked wavy. `level` in `photo.py` cuts a ragged lower edge level.

Collars (`photo.py`): `LIGHTCOLLAR` and `COLLAR` name the shirts and jackets that keep the inner side of their collar; for the others it is cut away as lining, because there it only made dark corners.

Shirts under jackets (`photo.py`, `sink` and `find`): the pieces of the shirt are found by their colour, lie a few millimetres deeper than the jacket and take the second colour all over, so nothing white shows through a lapel.

Hats (`build.js`, `rim`): hair in front is tucked under the rim, the forehead goes on under it, and the skin there has no colour of hair.

People in cars (`sitting`, `nodding`, `grip` in `people.js`, `insideOf` in `vehicles/show.js`): one leans back from the hips as far as the roof asks for, the head stays level, and the driver's hands close round the rim.

Faces (`heads.py`): hair that hung over neck or cheeks in the photograph is painted over (`neck cleaned`), `PHOTOHAIR` lists the men who keep their photographed short hair and lose our skull under it, and the lower end of a head takes the normals of the body (`build.js`), so no line shows round the neck.

## Open, in the order I would take it

1. Steep slopes while walking: the trailing foot stays on its toes, and nobody leans on a hand.
2. Swimming: the rules let nobody swim (`tooDeep` in `walker.js` and `server/game.js`), so there is no movement for it. It needs that rule changed on both sides first.
3. A look at everything in a real browser on real phones. So far it was only seen in our own drawing tool.
