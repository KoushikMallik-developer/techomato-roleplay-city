# Techomato Citizens: start here

A 3D roleplay city in the browser, run by its players. These files let you go on with it on another computer, with another person or with another AI.

| File | What it holds |
|---|---|
| `MEMORY.md` | The owner's wishes and decisions, and how they want work done |
| `PRODUCT.md` | What the game is, who it is for, what a player does, what is live |
| `ROADMAP.md` | What is open, in order, and what "finished" means for each part |
| `SYSTEM_DESIGN.md` | Server, database, protocol, security, tests, running and deploying |
| `GAME_SYSTEMS.md` | Every rule of the roleplay with its numbers, and plans for the parts not built |
| `UI_DESIGN.md` | Look, colours, type, windows, HUD, map, phone, controls |
| `3D_WORLD.md` | Map, roads, terrain, buildings, rooms, headquarters |
| `3D_STREETS_AND_NATURE.md` | Shop fronts, street furniture, trees, night lights, movement |
| `3D_VEHICLES.md` | Vehicles, doors, damage, driving |
| `3D_CHARACTERS.md` | Bodies, faces, hair, clothes, movements |

Older notes are in `docs/DESIGN.md`. Licences of outside material are in `ASSETS.md`. If a file in the table is missing, its part was not written before the work moved; the code and `docs/DESIGN.md` are then the source. Where a file and the code differ, the code is right.

## Set up a new computer

1. Install Git and Node.js 22.12 or newer.
2. Clone this repository and run `npm install`.
3. Run `npm run dev` and open http://localhost:3000. Without `DATABASE_URL` or similar settings the game keeps its city in the `data` folder, so no database server is needed.
4. Sign up. Citizen number 1 is the owner of that city.
5. Before a push, run `npm run check`.

The live city has its own database. A new computer starts with an empty city, and nothing done there touches the live one.

## First message for another AI

Paste this:

> Read AGENTS.md, then docs/handover/README.md, MEMORY.md, PRODUCT.md and ROADMAP.md. Open the design file for the part you work on. Tell me in a few lines what you understood and which open part you suggest first. Then build one part at a time, with tests, run `npm run check`, show me pictures before and after, and push to master only when it passes.

## Working with several people or AIs at once

- Take the newest `master` before you start and again before you push.
- One part belongs to one worker at a time: world, streets and nature, vehicles, characters, screens, roleplay rules, tests.
- A database migration takes the next free number on `master`. Never change one that is already there.
