# The interface: look, rules, and how to go on

For whoever continues the work, a person or an AI. It holds the real values and the files they live in (state of 27 December 2026). A shorter list of ready parts is in `docs/DESIGN.md`, chapter "The interface". When this page and the code differ, the code is right; correct this page then.

## 1. What the owner wants

These wishes are built in. Keep them.

- The interface should be "the best". No bug anywhere is acceptable.
- A play screen like the big roleplay servers: map at the bottom left, money beside it, chat at the top left, server name at the top right, a narrow bold font. Only the arrangement is similar. All drawings, icons, colours and words are our own.
- It works on any device and any screen size.
- Health, food and drink are **bars under the map** (chosen from three designs).
- The player's own **name and job are not on the play screen**. They stand in the menu, phone and tablet. The target of a job shows only while there is one.
- Somebody who is knocked out can only call the medics: no moving, no inventory, no phone, no chat, no voice.
- The map screen has to be good: whole screen, search, filters, cards.
- Coordinates on the play screen and the map, for city staff only.
- Every vehicle has a trunk that opens beside the inventory.
- With every finished part he wants to see pictures.

## 2. The look

Dark, calm, clear. Large words in a narrow font, flat surfaces, almost square corners, one red action per window. The city stays visible behind everything.

### Colours (`client/src/look/base.css`)

| Name | Value | For |
| --- | --- | --- |
| `--ground` | `#0d0f13` | behind everything |
| `--panel`, `--panel2`, `--panel3` | `#14161c`, `#1e212a`, `#2a2e39` | window, card in it, pressed or raised part |
| `--line`, `--frame` | `#343945`, `#6c7588` | thin lines, frames of input fields |
| `--text`, `--soft`, `--pmuted` | `#f5f6f8`, `#c3c8d3`, `#9ba2b1` | words, second line, least important |
| `--accent`, `--accent2` | `#d63d22`, `#ef5236` | tomato: the one main action, and its hover |
| `--gold` | `#ffc93c` | money, the way, icons that open something |
| `--good`, `--bad`, `--info` | `#3fcf74`, `#ff6455`, `#46b1ff` | good, bad, plain news |
| `--paper`, `--ink` | `#f3f1ec`, `#17181c` | papers and announcements: dark words on light |
| `--glass` | `rgba(13,15,19,.72)` | small boxes over the city |
| `--tile` | radial, `#626b7e` to `#363c4a` | the ground behind every picture of a thing, car or person |
| `--shadow` | three soft shadows | words that stand directly on the city |

A colour never carries a meaning alone. A low value also gets a warning sign, a mistake also gets a word. Each window has its own quiet colour for its badge; it stands in `FACE` in `client/src/ui/parts.jsx`.

### Type

One family, **Barlow Condensed** (500, 600, 700), files in `public/assets/fonts`, licence OFL, listed in `ASSETS.md`. It has no rupee sign, so `₹` alone comes from **Akshar** through `unicode-range`. Signs inside the 3D city use another font (Bricolage Grotesque), that is part of the world and not of the interface.

| Use | Size and weight |
| --- | --- |
| Body | 1.125rem, 500, line 1.35, figures of equal width |
| Window title | about 1.75rem, 700, capitals |
| Heading in a window | about 1.25rem, 700 |
| Button | 1.125rem, 700 |
| Small line | 1 to 1.0625rem, 500, `--soft` |
| Speed | 4.25rem, 700 |

### Sizes

Everything is in `rem`, never in `px`. One rem is `clamp(14px, min(1.48vh, .834vw), 40px)` times the citizen's text size (0.9, 1, 1.15 or 1.3 from Settings). So a phone and a 4K screen show the same picture.

- Corners: `--r1` .1875rem (buttons, cards), `--r2` .375rem (windows), `--r3` .625rem (large round things).
- Gaps in steps of about .25rem. Cards stand .5 to .75rem apart, a window has about 1.125rem inside.
- A button is 2.75rem high, small 2.25rem, big 3.5rem. **For a finger everything is at least 3.2rem.**
- A window is 36rem wide, `wide` 68rem, admin 80rem, and at most 88 % of the height.

### Icons

Two sets, both our own drawings on a 24 by 24 grid.

- **Lines** in `ICONS` in `client/src/ui/parts.jsx`, used as `<Icon name="map" size={20} />` in windows and buttons.
- **Filled** in `client/src/map/signs.js`, used as `<Glyph name="fuel" />` (`ui/glyphs.jsx`) on the play screen and as signs on the map. They must stay readable at 14 pixels.

Never use the red cross on white. It is a protected emblem. Use a white cross on green or the heart.

### Movement

Short and calm, .12 to .35 seconds, only `opacity` and `translate`. Everything has to stand still under `.calm` ("Fewer movements" in Settings). Nothing may jump when words or numbers change.

## 3. The files

| File | Holds |
| --- | --- |
| `client/src/look/base.css` | font, colours, sizes |
| `client/src/look/ui.css` | shared parts: buttons, fields, tabs, windows, lists, cards, news, loading |
| `client/src/look/hud.css` | play screen, touch buttons, small arrangements |
| `client/src/look/screens.css` | screens with a shape of their own: sign-in, phone, inventory, menu, tablet, admin, building, map, bank |
| `client/src/main.jsx` | start, keys, loading screen, `Topline` |
| `client/src/input.js` | touch, controller, `slim`, `tight`, text size |
| `client/src/store.js` | everything the screens know. Read it with `useStore((s) => s.me)` |
| `client/src/ui/parts.jsx` | `Panel`, `Tabs`, `Icon`, `Money`, `Key`, `Wait`, `Nothing`, `Portrait`, `FACE`, `SCENE`, `scene()`, `thumb()` |
| `client/src/ui/Panels.jsx` | the list of all windows, `WINDOWS`, and the small ones |
| `client/src/ui/Hud.jsx`, `Vitals.jsx`, `Touch.jsx`, `Steps.jsx`, `Down.jsx` | play screen, the bars, thumb buttons and menu, first steps, knocked out |
| `client/src/ui/Safe.jsx` | fences: a broken window closes with a word, a broken part comes back by itself |
| `client/src/map/`, `client/src/ui/CityMap.jsx`, `Map.jsx` | the map, its screen, the small map and the ones inside windows |

The other files in `client/src/ui` are named after what they show (`Bank`, `Homes`, `Garage`, `Orgs`, `Tablet`, `Admin`, `Mirror` and so on).

## 4. The screens

**Play screen.** Bottom left: small map, under it health as one long bar, food and drink as two shorter ones. Beside it place, street, cash, bank, time and duty sign. Top left: chat, then the current job or the first steps. Top right: name of the game, citizen number, people online, five keys. Bottom right: news, and the speed dial while driving, with gear, limit, belt, vehicle condition, fuel and siren. Below the middle: what a key does here. Whatever comes by itself goes into `Topline` in `main.jsx`, one below the other, so nothing lies on top of something else.

**Small arrangement** (`body.slim`): thumbs, or a window under 940 by 540. Map at the top left, four round-cornered buttons at the top right, stick and buttons below. **`body.tight`** is for even less room (a very small phone, a notch, the largest text): place and money stand under the map.

**Windows.** Title bar with badge and, where it belongs to a place, a photo of the building; a body that scrolls; a row of buttons at the bottom that never scrolls away. On a small screen it fills the screen.

**Menu** (Tab): person, cash and bank, then tiles with an icon, name and key in three groups.

**Map** (M): the whole screen. Search, coloured filters that are the legend too (`KINDS` in `map/places.js`), signs that group when they are close, a card with photo, distance, who is on duty, way and taxi. Own pins, own cars and homes, friends who share where they are. Dark and light. It draws sheets ahead and only moves them, so dragging stays smooth. **Smugglers' places and people who have not shared where they are must never be on it, not even hidden: the browser must not get them.**

**Phone** (L): a real phone at the right side, the street stays visible. Messages, friends, taxi, events, voice, plan.

**Tablet** (J, on duty): a device in the middle with a home screen of apps. Windows opened inside it become pages by themselves (`InTablet`).

**Inventory** (I): left the person with eight clothing slots around, middle the tiles with filters and the space used, right the chosen thing. With a trunk open: inventory on the left, trunk on the right, one press moves a thing.

**Sign-in**: the city, the chosen person from head to foot with name and number, the form beside it. "Make it your own" opens the mirror. **Loading**: the city, a line worth knowing, a bar. **First steps**: seven small tasks at the place where the job stands later (`ui/Steps.jsx`).

## 5. A new window, step by step

1. Write the component in the file it belongs to, or in a new one in `client/src/ui`:

```jsx
import React from 'react';
import { set, useStore } from '../store.js';
import { Panel, Money, Nothing } from './parts.jsx';

const close = () => set({ panel: null, target: null });
export function Pharmacy({ g }) {
  const list = useStore((s) => s.pharmacy), cash = useStore((s) => s.me.funds);
  return <Panel title="Pharmacy" sub="City Hospital" onClose={close}>
    {!list?.length ? <Nothing icon="heart" title="Sold out">New medicine comes in the morning.</Nothing>
      : <ul className="calls">{list.map((q) => <li key={q.id}><div><b>{q.name}</b><small>{q.does}</small></div>
          <button className="btn small" disabled={cash < q.price} onClick={() => g.net.send({ t: 'buyPill', id: q.id })}>Buy <Money n={q.price} size={13} /></button></li>)}</ul>}
  </Panel>;
}
```

2. Add it to `WINDOWS` in `ui/Panels.jsx`. This puts it into its fence too.
3. Give it a sign and colour in `FACE`, or a place in `SCENE`, both in `parts.jsx`.
4. Open it with `set({ panel: 'pharmacy' })`. If it belongs in the menu, add a tile in `ALL` in `ui/Touch.jsx`, and a key in `MENU` in `main.jsx` and in `KEYS` in `Panels.jsx`.
5. Use the ready parts (table in `docs/DESIGN.md`). One `.btn`, everything else `.btn.ghost`. Think of four states: loading, empty, full, refused.
6. The server decides, always. The window only shows and asks. Never trust a price or a distance from the browser.
7. Add it to `tests/visual/screens.js` with long names and large amounts, and run the checks in chapter 7.

A new sign on the play screen goes into the list in `Hud.jsx` that `safely()` wraps.

## 6. Controls

| | Keyboard and mouse | Touch | Controller |
| --- | --- | --- | --- |
| Move, look | W A S D, mouse, Shift runs, Space jumps | left stick, drag on the right | left and right stick, Y jumps |
| Use, or hold to work | E | round button | A |
| Get in, get out | F | button beside it | X |
| Doors, bonnet, boot / belt | Y / U | own buttons | RB |
| Siren | G | button | LB |
| Voice | hold T | button | hold LB |
| Menu | Tab | top right | Start |
| Work, map, wallet, inventory | J, M, K, I | top right and menu | the cross |
| Phone, cars, homes | L, V, B | menu | menu, Back builds |
| City, people, emotes, help | C, P, X, H | menu | menu |
| Chat, close | Enter, Esc | button, cross | menu, B |

`state.how` is `keys`, `touch` or `pad` and follows the last thing used. `<Key k="E" />` shows the right sign for each by itself. In windows the cross of a controller jumps to the nearest thing that can be pressed (`nextFocus`), so use real `button` and `input` elements, and the focus has to stay visible.

## 7. Checks

Before every push, on the exact commit: `npm run check` (all tests, the production build, random play, 120 players). `tests/screens.test.js` opens every window and presses every tab.

For looks and sizes, in `tests/visual` (`npm install` there once; Python with `weasyprint` and `pillow`):

```
FLAT=1 SIZE=1600x900 node ui.js screens.js s [names]      # opens every screen and saves it to /tmp/shots
FLAT=1 SIZE=800x600 node ui.js screens.js sn [names]
FLAT=1 TOUCH=1 SIZE=844x390 node ui.js screens.js st [names]
python sizes.py s [names]            # measures them at 7 sizes
FULL=1 python sizes.py s [names]     # and at 22, about 17 minutes for everything
python pages.py s 1366 768 3 bag map # lays screens side by side into /tmp/shots/pages.png, to look at them
```

Names are parts of the screen's name with commas between, like `hud,bag`. Sizes that are measured: 320x568, 568x320, 360x740, 390x844, 844x390, 932x430, 768x1024, 1024x768, 1180x820 with fingers; 800x600, 1024x768, 1366x768, 1600x900, 1920x1080, 2560x1080, 3440x1440, 3840x2160 with keys; the largest text three times; a notch twice. It finds what is cut off, covered, on top of something else or too small for a finger.

**A print engine does this, not a browser.** Nothing here has been seen in a real browser or on a real phone by the ones who built it. That is the most important check still open.

## 8. Pictures

| Pictures | Where | How they are made, in `tests/visual` |
| --- | --- | --- |
| Things, furniture, cars, car colours | `public/assets/ui/thumbs/good_*`, `car_*` and others | `node thumbs.js items`, `homes`, `cars`, `carcolors`, `goods [names]` |
| Clothes | `thumbs/good_*` | `node wardrobe.js clothes [0/3]` |
| The twenty first people | `thumbs/look_*`, from head to foot `thumbs/big_*` | `node wardrobe.js looks [0/3]` |
| Heads, hair, beards for the mirror | `thumbs/face_*`, `hair_*`, `beard_*` | `node wardrobe.js heads` |
| Buildings, and the city for sign-in and loading | `public/assets/ui/place/*`, `ui/city.webp` | `node places.js [names]`, `TRY=1` only shows them |

They are drawn from the game's own models, so draw them again when a model changes. Things, cars and people have no ground of their own: the window puts `var(--tile)` behind them. People with a face of their own are drawn by the browser (`<Portrait look>`).

## 9. Words

- Plain English that a twelve-year-old understands. Whole sentences, short, no jargon, no exclamation marks.
- Buttons say what happens: "Buy", "Show the way", "Give back". Never "OK" or "Submit".
- A refusal says why and what to do: "Go to a clothes shop, or to the licence counter in City Hall".
- An empty list says what will fill it.
- Money always with `<Money>`: `₹12,43,215`, Indian grouping. Names in the city are mostly Indian.
- Call things by one name everywhere: Inventory, trunk, tablet, wallet, bank account, car park, City Hall.
- No real brands, makers or other games anywhere.

## 10. What is done

Play screen, all windows, phone, tablet, inventory with trunk, map, bank and cash machine, store, shops, garage, dealer, homes, agency, hotel, lift, building, organisations, government, admin, settings, knocked out, sign-in, mirror, loading, first steps, news of a new version that reloads at a harmless moment. Fuel stations, charging posts and the prison are on the map. All were measured at 22 sizes.

## 11. What is weak or missing

Known small faults:

- With the largest text on a phone lying down, the placing bar of the building screen covers four of its buttons, and one line of news can touch the hint in the middle. On 1366x768 with the largest text one line of news can touch a key.
- Announcements lie over the lower edge of an open window for a few seconds.
- The estate agency's floor plans are small and plain. Emotes have words but no pictures.
- The airport, the harbour, the college and the mall have no photo yet, because their buildings were not there when the photos were made.
- Some older scripts in `tests/visual` (`tour.js`, `phone.js`, `admin.js`) still expect the old windows.
- The interface has no sounds of its own.
- The interface is English only. The words stand in the components.

Screens that later parts will need. Each should use the parts above:

| Part | What the interface needs |
| --- | --- |
| Fuel | A window at the pump: kind of fuel, litres or money, a bar that fills while E is held, price and total. Charging with time left. The level beside the speed dial has its place, with a warning below 15 % |
| Licences | One page for all: driving, boat, helicopter, gun, trade. Each with state, points, how to get it, cost. The theory test (`driving`) can be used again for the others |
| Guns | Shop with licence check, ammunition in the inventory, a small sign with rounds at the bottom right, aim dot, choosing a weapon on a wheel (Q, a long press, the cross). A shooting range with results |
| Crime | Wanted level at the top right as stars with a word, a bar for a robbery with what the others have to do, "hands up" for the victim with the time left, marked notes in the wallet, evidence in the police tablet |
| Gangs | Page for the gang like an organisation, areas as colours on the map, home store beside the inventory, only for members |
| FBI | Cases in the tablet with people, places and evidence linked; searches that need a judge's or leader's word |
| Insurance | Card in the wallet, what it pays, weekly price, a choice at the hospital counter |
| Illnesses | A small sign beside the bars with name and time, pills in the inventory with what they help against, pharmacy window as in chapter 5 |
| Boats, helicopters | Instead of the dial: height, heading and speed; harbour and helipad as a garage with their own photo; the map with berths and pads; controls for touch (up, down, turn) |
| Trunk for all vehicles | The two-sided window takes any store: `ui/Trunk.jsx`. Home stores and organisation stores should use the same |
| Waiting list | If the city is full: place in the line and what happens next, on the loading screen |

Good next steps, in this order: look at it in real browsers and on real phones; repair what shows up; fuel window; then the parts in the order of `ROADMAP.md`.
