# techomato-roleplay-city

**Techomato Citizens**: A 3D city in the browser, run by its players. Everyone who signs up becomes a citizen with a number (1, 2, 3 and so on), gets 5,000 in city money and a free hotel room, and can buy a plot of land at auction to build a home on, or buy or rent a flat. Citizens do the city's work: hospital, police, fire, City Hall, roads and traffic, buses and taxis, school, water and power, and deliveries.

## Play it on Windows

1. Install [Node.js](https://nodejs.org) 22 LTS or newer.
2. Open this folder in a terminal and run:

```powershell
npm install
npm start
```

3. Open http://localhost:3000.

The first start builds the game, which happens once. The city is saved in the `data` folder. Press Ctrl+C to close it.

**To play with someone else:** open a private window for a second citizen, or let another PC on your Wi-Fi open the network address that `npm start` prints. Windows asks once whether to let Node.js through the firewall; allow it on private networks.

| Command | What it does |
|---|---|
| `npm start` | Opens the city |
| `npm run dev` | The same, and the page updates while you edit the code |
| `npm run build` | Builds the page again after you change the code |
| `npm test` | Runs the automatic tests |
| `npm run check` | Everything a change has to pass before it goes live: the tests, the build, random play with the books checked, and 120 players at once. About two minutes |

To start with an empty city, close it and delete the `data` folder. To update, replace every file except `data`, then run `npm install`, `npm run build` and `npm start`. Your city stays: it is brought up to date by itself.

## Keys

W A S D walk or drive, mouse looks (click the city first), Shift runs, Space jumps or brakes, E uses or works (hold it), F car, G siren, B build, J jobs, M map and taxi, K wallet, I your bag, V your cars, L phone, C city and elections, P citizens, X emotes, T talk (hold it), Enter chat, H help.

## On a phone or with a controller

Open the same address on the phone. Left thumb walks or steers, right thumb looks around, two fingers zoom, the round button uses and works (hold it), and the menu is at the top right. Turn the phone sideways for the best view. **Add to Home Screen** in the phone's browser makes it open like an app.

A controller works as soon as you press a button on it: left stick walks or steers, right stick looks, the triggers drive, and Help in the game shows the rest.

The game keeps itself smooth: when frames drop for three seconds, it makes the picture a little simpler, and tries the better one again later. You can switch that off, choose the picture quality yourself, or show the frame rate and the slowest frame on the screen, all under **Settings** in the game.

## You are the owner

Citizen number 1 runs the city, so sign up first yourself. To give that to another citizen, set `OWNER` to their username. The owner sees **Admin** in the menu: the city at a glance, every citizen with tools for money, things, cars, jobs, licences, healing, moving and custody, the leaders of all services, shop prices, bonus time, the time of day, the treasury, reports, the city rules and words nobody may use. Under **Admin**, **Staff** the owner makes **chief admins**, who can do everything except make another chief admin. Owner and chief admins appoint **admins** (money, things, cars and jobs up to a daily limit), **senior moderators** and **moderators** (reports, warnings, muting, removing, help on the spot). Every use of a tool is written to the staff log, which nobody can change from the game.

## Settings you can add

The game runs without any of these. Set them as environment variables, for example `$env:OWNER="yourname"` before `npm start`.

| Setting | What it is for |
|---|---|
| `PORT` | Another port than 3000 |
| `OWNER` | The username that runs the city, instead of citizen number 1. Sign up with it first, then set `OWNER`: once the city has citizens, nobody can sign up with that name |
| `SMTP_URL` | Your mail server, so citizens can get a new password: `smtp://user:password@host:587`, or `smtps://` for port 465. Tmail works if it accepts SMTP sign-in. A special character in the password has to be written as a % code |
| `MAIL_FROM` | The sender, like `Techomato Citizens <city@techomato.com>` |
| `PUBLIC_URL` | The address people open, like `https://city.techomato.com`. Links in mails start with it |
| `DOORS` | For a busy city: how many helper programs share the work, like `4`, or `auto`. See below |
| `VOICE` | `off` turns voice off |
| `VOICE_STUN` | A STUN server, which helps two homes find each other, like `stun:stun.example.com:3478` |
| `VOICE_TURN` | A TURN relay for networks that block direct sound, like `turn:turn.example.com:3478` |
| `VOICE_TURN_SECRET` | The shared secret of that relay. The game makes a password from it that ends by itself. Or use `VOICE_TURN_USER` and `VOICE_TURN_PASS` |
| `VOICE_RELAY_ONLY` | `1` sends all sound through the relay, so citizens never learn each other's network address |

**Voice** works by itself between PCs on the same Wi-Fi when the page is on `localhost` or `https`. Browsers do not allow a microphone on a plain `http` address. For people in different homes you need at least a STUN server, and for some networks a TURN relay such as the free program coturn on a machine of yours. Without a relay, two people who talk can find out each other's network address, so set `VOICE_RELAY_ONLY=1` before you open the city to strangers.

Password mails need all three of the mail settings. Without them, the owner can make a password link for a citizen under Admin.

## When many people play

One program is enough for a few hundred people. For more, let it open doors, which are helper programs on the same computer:

```powershell
$env:DOORS="4"
npm start
```

Use about one door less than the processor has cores. Players notice nothing, and the address stays the same.

Doors can also run on other computers in the same private network. Give the city and each door the same secret of at least 16 letters and numbers:

| Where | Settings | Start with |
|---|---|---|
| The city | `LINK_SECRET` | `npm start` |
| Each door | `LINK_SECRET`, and `CITY_URL` such as `http://192.168.1.5:3000` | `npm run door` |

Doors hold no records, so you can start and stop them at any time. The connection between a door and the city is not encrypted: keep both on a network of your own.

`node tests/load.js 300 2` tries it out with 300 walking stand-in players and two doors.

## Put it on Techomato Cloud

The folder has a `Dockerfile`. Make an app from it, link a PostgreSQL database, and set:

| Setting | Value |
|---|---|
| Health check path | `/health` |
| Environment | `TRUST_PROXY`, see below |
| Instances | 1 |

**`TRUST_PROXY`** tells the city where to read a player's address, for the limits on sign-ins and new citizens. The owner sees under Admin, Overview whether it is right and which value to set, read from their own visit. Open it once over mobile data, because at home you may come in another way than everybody else.

| How players reach the game | Value |
|---|---|
| Directly, with nothing in front | leave it out |
| Through one proxy, such as the one of Techomato Cloud | `1` |
| Through Cloudflare with an open port on your router (a proxied address), then that proxy | `1`. Cloudflare is recognised by its own network addresses |
| Through a Cloudflare tunnel, and the proxy behind it passes addresses on | `1` |
| Through a Cloudflare tunnel, and the proxy behind it does not pass them on | `cloudflare`, but only when the tunnel is the only way in. With another way in, visitors could make up an address there |
| Through another public proxy before yours, not Cloudflare | `2` |

The platform gives `PORT` and `DATABASE_URL`. Tables are made at the first start. Keep it at **one instance**, because the live city is held in that program's memory. For more players, raise `DOORS` instead. Without `DATABASE_URL` the city is written to `/app/data`, so give that folder a volume.

## How it is built

- `shared/`: the rules both sides use. Streets and plots, prices, jobs, what may be built where.
- `server/`: Node.js with WebSockets, and PostgreSQL. With no `DATABASE_URL` it uses PGlite, which is PostgreSQL inside Node, so nothing has to be installed. The server decides everything: money, numbers, plots, jobs, positions.
- `client/`: React for the screens, three.js for the 3D city.
- `public/assets/`: models and pictures. [ASSETS.md](ASSETS.md) lists where each one comes from.
- `docs/DESIGN.md`: how the city works and what comes next. `docs/handover/SYSTEM_DESIGN.md`: how the program works, for whoever goes on with it.
- `tests/`: `npm test`. `tests/visual/` draws the game without a browser and has its own packages.

Why Node.js: the browser and the server share one set of building and street rules, so they can never disagree about them.
