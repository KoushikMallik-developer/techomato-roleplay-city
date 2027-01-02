# Where every model, picture and font comes from

Nothing in this game copies a real brand, logo or car livery. Shop, car and street names are invented.

## People

Nobody in the city is a picture of a citizen or of anyone we know. The faces, hair and clothes come from photographed textures of a free library of characters; which of them somebody wears, in which colour and on which body, is each player's choice.

| What | From | Licence |
|---|---|---|
| Bodies (`bodies.bin`) | MakeHuman base mesh "hm08" and its adult body and face targets, https://github.com/makehumancommunity/makehuman. Changed: a vest and shorts are modelled into the mesh in place of the skin below them, the age never goes under that of a grown-up, fewer triangles, our own bones and picture layout | CC0 1.0 |
| Movements (`moves.bin`, `moves2.bin`) | Mesh2Motion, https://github.com/Mesh2Motion/mesh2motion-app, animation library for humans. Changed: fitted to our bones, longer steps, an upright back. Standing at ease, and the movements for arrests, first aid, sweeping, car doors, counters and rowing are made by us (`tools/people/stand.py`, `jobs.py`) | CC0 1.0 |
| Skin of arms, hands and legs (`layers/body_m`, `body_f`) | Microsoft Rocketbox: the photographed skin of Sports_Male_01 and Sports_Female_01, laid on our own bodies | MIT |
| Faces (`heads/`, `fine/*_1`, `*_2`, and the own hair of one woman, `own_*`) | Microsoft Rocketbox, https://github.com/microsoft/Microsoft-Rocketbox, the original files with textures of 2048 px: Business_Female_01, Business_Female_03, Business_Female_04, Business_Male_01, Business_Male_02, Business_Male_03, Business_Male_04, Business_Male_05, Business_Male_06, Business_Male_07, Delivery_Male_01, Female_Adult_01, Female_Adult_02, Female_Adult_03, Female_Adult_04, Female_Adult_05, Female_Adult_06, Female_Adult_07, Female_Adult_08, Female_Adult_09, Female_Adult_11, Female_Adult_12, Female_Adult_13, Female_Adult_14, Female_Adult_15, Female_Adult_17, Female_Party_01, Female_Party_02, Male_Adult_01, Male_Adult_03, Male_Adult_04, Male_Adult_05, Male_Adult_06, Male_Adult_07, Male_Adult_08, Male_Adult_09, Male_Adult_10, Male_Adult_11, Male_Adult_12, Male_Adult_13, Male_Adult_14, Male_Adult_15, Male_Adult_17, Male_Adult_20, Medical_Female_03, Medical_Male_01, Medical_Male_02, Medical_Male_03, Police_Male_01, Police_Male_06, Police_Male_07, Sports_Female_02, Sports_Male_01, Sports_Male_02, Sports_Male_04 | MIT, text below |
| Clothes, shoes, uniforms (`wear/`, `fine/`) | Microsoft Rocketbox: Business_Female_01, Business_Female_02, Business_Female_03, Business_Female_04, Business_Male_01, Business_Male_02, Business_Male_04, Business_Male_05, Business_Male_06, Business_Male_07, Construction_Female_01, Construction_Male_08, Delivery_Male_01, Female_Adult_01, Female_Adult_02, Female_Adult_03, Female_Adult_04, Female_Adult_05, Female_Adult_07, Female_Adult_08, Female_Adult_09, Female_Adult_11, Female_Adult_12, Female_Adult_13, Female_Adult_14, Female_Adult_15, Female_Adult_17, Fire_Female_01, Fire_Male_03, Gardener_Male_01, Male_Adult_01, Male_Adult_02, Male_Adult_03, Male_Adult_04, Male_Adult_05, Male_Adult_06, Male_Adult_07, Male_Adult_08, Male_Adult_09, Male_Adult_10, Male_Adult_11, Male_Adult_12, Male_Adult_13, Male_Adult_14, Male_Adult_15, Male_Adult_16, Male_Adult_17, Male_Adult_18, Male_Adult_20, Medical_Female_01, Medical_Female_02, Medical_Female_03, Medical_Male_02, Medical_Male_03, Medical_Male_04, Military_Male_02, Military_Male_04, Military_Male_05, Police_Female_01, Police_Male_01, Police_Male_02, Police_Male_03, Security_Female_01, Sports_Female_02. Changed: cut from the bodies they came with, fitted to ours, split into light and two colours so that they can be dyed; flags, badges, makers' marks and printed drawings are painted over, some with our own signs (shield and star, heart with a pulse, flame, sunrise), and the kurti has our own border | MIT, text below |
| Hair (`locks_*`, `strands_straight`, `strands_curly`) | Made by us (`tools/people/cards.py`) | Ours |
| Hats, glasses, bags, watch, bangles, helmets, everything held in the hand | Made by us (`tools/people/extras.py`, `client/src/engine/figure/items.js`) | Ours |

The figures of children in Rocketbox are not used. `tools/people` makes all of these files from the originals.

The licence asks that this text stays with the files:

```text
MIT License

Copyright (c) 2020 Microsoft

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Furniture, plants and building surfaces

Poly Haven, https://polyhaven.com, CC0 1.0 (public domain, no credit needed; listed here anyway). Taken through the npm package `fitout-assets` 1.2.0, also CC0.

| File | Made by | Source |
|---|---|---|
| `art_frame_landscape` | James Ray Cock | https://polyhaven.com/a/hanging_picture_frame_02 |
| `art_frame_portrait` | James Ray Cock | https://polyhaven.com/a/hanging_picture_frame_01 |
| `art_frame_small` | James Ray Cock | https://polyhaven.com/a/hanging_picture_frame_03 |
| `bench_painted` | Kirill Sannikov | https://polyhaven.com/a/painted_wooden_bench |
| `cabinet_wood_modern` | Patrik Pangerl | https://polyhaven.com/a/modern_wooden_cabinet |
| `chair_arm_classic` | Kirill Sannikov | https://polyhaven.com/a/ArmChair_01 |
| `chair_arm_modern` | Vibrant Nordic | https://polyhaven.com/a/modern_arm_chair_01 |
| `chair_dining` | James Ray Cock | https://polyhaven.com/a/dining_chair_02 |
| `chair_lounge_midcentury` | Kuutti Siitonen | https://polyhaven.com/a/mid_century_lounge_chair |
| `chair_shell_stacking` | Ethan Place | https://polyhaven.com/a/SchoolChair_01 |
| `decor_books` | John Malcolm | https://polyhaven.com/a/book_encyclopedia_set_01 |
| `decor_vase_brass` | Rico Cilliers | https://polyhaven.com/a/brass_vase_01 |
| `decor_vase_ceramic` | James Ray Cock | https://polyhaven.com/a/ceramic_vase_01 |
| `decor_vase_tall` | James Ray Cock | https://polyhaven.com/a/ceramic_vase_03 |
| `light_pendant_industrial` | Kuutti Siitonen | https://polyhaven.com/a/hanging_industrial_lamp |
| `light_pendant_modern` | James Ray Cock | https://polyhaven.com/a/modern_ceiling_lamp_01 |
| `ottoman_round` | Caspian Fortune | https://polyhaven.com/a/Ottoman_01 |
| `outdoor_table_set` | James Ray Cock | https://polyhaven.com/a/outdoor_table_chair_set_01 |
| `plant_floor_02` | Rico Cilliers | https://polyhaven.com/a/potted_plant_02 |
| `plant_floor_tall` | Rico Cilliers | https://polyhaven.com/a/potted_plant_01 |
| `plant_table` | James Ray Cock | https://polyhaven.com/a/potted_plant_04 |
| `planter_box_long` | James Ray Cock | https://polyhaven.com/a/planter_box_02 |
| `planter_box_low` | James Ray Cock | https://polyhaven.com/a/planter_box_01 |
| `shelf_display_oak` | James Ray Cock | https://polyhaven.com/a/wooden_display_shelves_01 |
| `shelf_steel_frame` | James Ray Cock | https://polyhaven.com/a/steel_frame_shelves_02 |
| `shelf_steel_modern` | Ulan Cabanilla | https://polyhaven.com/a/steel_frame_shelves_03 |
| `sofa_three_seat` | Fran Calvente | https://polyhaven.com/a/sofa_03 |
| `sofa_two_seat` | Kirill Sannikov | https://polyhaven.com/a/sofa_02 |
| `stool_bar_metal` | Flo Tasser | https://polyhaven.com/a/metal_stool_03 |
| `table_cafe_round` | Ulan Cabanilla | https://polyhaven.com/a/round_wooden_table_02 |
| `table_coffee_industrial` | Ulan Cabanilla | https://polyhaven.com/a/industrial_coffee_table |
| `table_coffee_rect` | Amin | https://polyhaven.com/a/modern_coffee_table_01 |
| `table_coffee_round` | Ulan Cabanilla | https://polyhaven.com/a/coffee_table_round_01 |
| `table_side_low` | James Ray Cock | https://polyhaven.com/a/side_table_01 |
| `table_side_tall` | James Ray Cock | https://polyhaven.com/a/side_table_tall_01 |
| `fabric_boucle` | colormass, Rico Cilliers | https://polyhaven.com/a/wool_boucle |
| `fabric_leather` | Rob Tuytel | https://polyhaven.com/a/brown_leather |
| `fabric_linen` | colormass, Rico Cilliers | https://polyhaven.com/a/rough_linen |
| `fabric_velvet` | colormass, Rico Cilliers | https://polyhaven.com/a/velour_velvet |
| `floor_carpet_wool` | colormass, Rico Cilliers | https://polyhaven.com/a/poly_wool_herringbone |
| `floor_concrete` | Dimitrios Savva | https://polyhaven.com/a/smooth_concrete_floor |
| `floor_oak` | Dimitrios Savva | https://polyhaven.com/a/oak_wood_planks |
| `floor_oak_herringbone` | Jenelle van Heerden, Sergej Majboroda | https://polyhaven.com/a/herringbone_parquet |
| `floor_stone` | Charlotte Baglioni | https://polyhaven.com/a/marble_tiles |
| `floor_terrazzo` | Amal Kumar | https://polyhaven.com/a/terrazzo_tiles |
| `floor_tile` | Charlotte Baglioni | https://polyhaven.com/a/interior_tiles |
| `floor_walnut` | Amal Kumar | https://polyhaven.com/a/dark_wooden_planks |
| `timber_grey_oak` | Jenelle van Heerden | https://polyhaven.com/a/grey_oak_veneer_01 |
| `wall_brick_red` | Rob Tuytel | https://polyhaven.com/a/large_red_bricks |
| `wall_brick_white` | Charlotte Baglioni | https://polyhaven.com/a/whitewashed_brick |
| `wall_concrete` | Dimitrios Savva | https://polyhaven.com/a/concrete_slab_wall |
| `wall_oak` | Jenelle van Heerden | https://polyhaven.com/a/white_oak_veneer |
| `wall_plaster_clay` | Amal Kumar | https://polyhaven.com/a/clay_plaster |
| `wall_plaster_white` | Rob Tuytel | https://polyhaven.com/a/white_plaster_02 |
| `wall_stone` | Rob Tuytel | https://polyhaven.com/a/marble_01 |
| `wall_walnut` | Jenelle van Heerden | https://polyhaven.com/a/walnut_veneer |

Three more were made from these: `fabric_cloth` is `fabric_linen` without its colour, `timber_planks` is `timber_grey_oak` cut into boards, and `wall_clay` is a lighter `wall_plaster_clay`.

## Light and road

Also Poly Haven, CC0, the same files as in Techomato GameHub: `sky/day.hdr` (Modern Buildings 2), `sky/sunset.hdr` (Venice Sunset), `sky/night.hdr` (St. Peter's Square Night), and the asphalt photo texture.

## Made for this project

- Vehicles: modelled in code for this project (`client/src/vehicles`), with invented makers, badges and names.
- All buildings, streets, lamps, traffic lights, trees, roofs, kitchens, bathrooms, televisions, lamps and pools: drawn by the code in `client/src/engine`.
- Hats, glasses, bags, food and tools: drawn by the code in `client/src/engine/wear.js` and `things.js`. Clothes colours are laid over the original clothes.
- Grass, bark, paving (`pave_bond`, `pave_slab`, `pave_sett`), dark brick, ceiling and roof tile textures: generated. The leaves, grass and flowers (`foliage`), the insides of shop windows (`shops`), the paintings and posters on walls (`murals`) and the cracks, covers and fallen leaves on the ground (`decals`) are modelled and drawn by `tests/visual/foliage.js`, `shopwindows.js`, `murals.js` and `decals.js`.
- `siding`, `shingle` and `ashlar` (wooden boards, roof shingles, cut stone): generated.
- The map (`map/land.jpg`) and the far view (`map/far.*`): worked out by `tools/world`.
- `road_c`: made from the asphalt photo texture above.
- Sounds: made in the browser while you play. There are no sound files.
- Small pictures in the menus: rendered from the game itself with `tests/visual/thumbs.js` and `places.js`. The app icon is drawn for this game.

## Fonts

- Barlow Condensed (500, 600, 700), by Jeremy Tribby, for the whole interface. SIL Open Font License 1.1. The files and the licence text (`barlow-condensed-OFL.txt`) are in `public/assets/fonts`, taken from the official `@fontsource/barlow-condensed` package.
- Akshar (500, 600, 700), by Tall Chai, only for the rupee sign, which Barlow Condensed does not have. SIL Open Font License 1.1, licence text in `akshar-OFL.txt`, taken from `@fontsource/akshar`.
- Bricolage Grotesque (700, 800), for the signs in the city. SIL Open Font License 1.1, through the `@fontsource` package.

The icons of the interface (`client/src/ui/parts.jsx`, `client/src/ui/glyphs.jsx`) are our own drawings.

## Program libraries

three.js, React, Vite, ws, node-postgres (all MIT) and PGlite (Apache 2.0 and PostgreSQL licences).
