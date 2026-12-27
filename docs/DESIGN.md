# How the city works, and what comes next

## The idea

A roleplay city where the players are the city. There are no computer people but one receptionist in each office: nobody else walks, drives, calls or buys in this city unless a real citizen does it. If you call the police, a person comes. When nobody is on duty, machines and screens do the least that is needed, so one citizen alone can still earn, eat, heal, travel and take the driving test.

## Playable now

**Citizens.** Sign up with a username and password. The number is given inside one database step, so two people who sign up at the same moment never get the same one and no number is skipped. Everyone starts with 5,000 and a free room in the City Hotel. Plots are bought.

**The city.** One designed world of 8.6 by 8.1 kilometres that never changes its shape: a downtown with towers and 30 districts, two rivers and side streams, Moti Lake, a long coast in the south and east, and mountains in the north and west. There are 414 kilometres of streets with hills, bridges and the Skyway, a flyover over the centre. It has 10,000 plots, 2,912 houses, 2,089 shops and offices, 33 sites for public buildings and 296 car parks, all on their own ground beside the streets. The city always keeps six plots on offer, near the hotel first; when one gets a bid the next one opens. Every plot is level inside, whatever the hill around it does. One city day is 24 minutes: 17 of light and 7 of night. Everyone sees the same time, the same traffic lights and the same cars, and every moving car has a citizen at the wheel. The city drives on the left.

**How the world is made.** `node tools/world/make.mjs` draws the plan (roads, plots, houses, shops) into `shared/world.data.js`, `parks.mjs` picks the lots that become car parks, and `far.mjs` works out what is seen from far away. Run them in this order after changing `roads.mjs`; the result is always the same. Plot numbers follow the plan, so a new plan moves homes: the database keeps the number, and `WORLD` in `server/game.js` tells the server to put everybody at their gate once. `shared/world.js` answers every question about a place, on the server and in the browser: `surface(x, z, y)` gives the ground or the bridge under a height, `solidsNear(x, z, r)` the walls, `roadNear`, `plotAt`, `padAt`, `near(i, j)` what stands in a square of 96 metres. `tests/world.test.js` checks that every plot is level, dry and opens onto a street, that all streets are connected, that no slope is too steep, no lane blocked and no parking bay on a road.

**Far away.** Beyond the squares around the player, `engine/far.js` draws the whole rest of the world first and very cheaply: the land with a picture of it from above, a plain box for every building, trees, bridges, the sea, and at night the lit windows and street lamps. Phones get the smaller version.

**Homes.** A plot is 24 by 34 metres and up to three floors high. There are 155 pieces: floors, walls, windows, doors, stairs, roofs, furniture, kitchens, bathrooms, lights and garden things. Walls go on a 2 metre grid, furniture is placed freely. Selling gives back 70%. Eight ready homes cost from 3,112 for a cottage to 22,162 for a villa with a pool. Only the owner, and friends they give that right, can build on a plot. The owner can lock the doors.

**Plots at auction.** Nobody gets a plot for free. The first price is 4,000 near the middle and 2,000 at the edge. The clock starts with the first bid and runs 15 minutes. The next bid must be 5% higher, at least 50, and a bid in the last minute gives everyone one minute more. A bid is paid at once and kept by the city, and whoever is outbid gets everything back in the same database step, also when they are away. The server closes every auction exactly once, also after a restart, and an absent winner finds the plot and a message. An owner can put a plot up for auction with the home on it: the buyer gets everything that stands there, and the city keeps 5%. An owner can take it back as long as nobody has bid. One citizen can have four homes at most. Empty plots and auctions they lead count too, and a home shared by a friend does not. One of them is the main home: citizens wake up there, and "Home" on the map and in the taxi means that one. The limit, the number of plots on offer, the running time and the prices are settings in the admin panel, and a lower limit never takes a home away.

**The City Hotel.** Citizens without a home have a free room there. It is a place to stay and nothing else: no shop, no staff, no jobs. A guest can invite friends who are online, and ask them to leave. When a citizen gets a home, the stay ends. Nobody goes in while wanted for prison, in handcuffs, hurt, just after a fight or in the middle of a task.

**Flats.** Surya Heights has twelve floors with two flats each, and the city opens the next wing (A, B, C and so on) when few are left for sale. Flat B-702 is wing B, floor 7, door 2. The lift takes people to a hallway, and the doors lead into the flats. Hallway and flat exist once in the world: every floor and every flat is a dimension of its own. A flat is a home like a house on a plot, stored in the same tables with numbers from 100000, so keys, locks, guests, names, bills and auctions work the same way. Kitchen, bathroom and walls are built in (`FLAT_BASE` in `shared/homes.js`), the rest is the owner's to furnish with B. Someone without a key can ring the bell. The city sells flats at the estate agency for a fixed price that rises with the floor.

**Renting.** Only the owner of a home can let it. They set a rent for a day and how many days are paid ahead (1, 3 or 7), and it appears on the screen of the estate agency with a drawing and a visit. Whoever wants it asks, and the owner chooses. The first stretch is paid in the same moment, and from then on the server moves the rent by itself, also while one of them is away. A lease remembers up to when it is paid, so no stretch is ever charged twice. A tenant who cannot pay has two days, then two days of notice; paying puts it right. An owner gives at least two days of notice, to the end of a paid stretch, and a new rent waits just as long. While a home is let, its owner neither gets in nor changes anything, and the tenant can furnish it but not touch walls or the owner's things. Whatever the tenant brought goes back into their bag at the end. When a let home is sold, the lease goes on with the new owner. The owner can also offer it to the tenant for a price. The home someone lives in cannot be let.

**Four homes at most.** Plots, houses, flats, rented homes and leading bids count together. The city staff can change the number, the price of flats, the highest rent and the days of notice under **Admin**, **City**.

**The garage and the bays.** Everyone has one garage, and it opens at every car park and at home. On foot in a free bay E shows one's own cars with picture, number plate and condition; the chosen one comes out in that very bay. In the driver's seat in any bay E puts the car into the garage of its owner, and everyone inside gets out beside it. No bay belongs to anyone. Taking a car out costs a small fixed fee, nothing at home and nothing in a citizen's first three days; putting it away is free. Two cars of one citizen may be out at once (fee and number are settings of the staff). A car that stands alone in a bay for three minutes goes into its garage by itself, and so does one whose driver does nothing for five; one on the road stays there and may be towed. A towed car costs a share of its price: paid at the police desk it is in the garage again, in the impound lot it comes out in the bay. Lots can belong to an organisation, and then only its people use them. An owner can give up to three friends a key; they can drive the car and put it away, nothing more, and the key ends when the car changes hands. Putting a car away makes it whole again, for free, however it got there. From any bay and from home an owner can recall a car that stands somewhere in the city, broken down or not: here for the usual fee, or into the garage for nothing. Not while someone sits in it, while it rolls, while the police look for the owner or when it was towed, and while it is on its way nobody gets in. Road engineers repair on the spot, for those who do not want to walk. Every car park has a kind (`for`): cars, `air` pads, `boat` berths. What decides where a car is are the cars that stand in the city at this moment (`server/systems/parking.js`): one that is not there and not towed is in the garage, so no restart can lose or double it. Car parks come from the city plan (`PLACES.parkings`, each with its `bays`); as long as a city has none, painted kerbs with a blue sign take their place (`shared/parking.js`).

**Restarts.** The city goes live again after every push, while people may be playing. Bids, leases, places and money are in the database the moment they count, so an auction goes on with the time it had left, rent that fell due in between is paid once, and whoever was in a lift, a flat or a hotel room stands at its door. `tests/restart.test.js` pulls the plug to prove it, and also breaks an update halfway.

**Dimensions.** There is one hotel room, and every guest has their own copy of it. Each player is in one dimension; the city is dimension 0. The server decides who is in which one, only opens the door to people who belong there, and sends nobody anything from another dimension: no positions, no talk, no voice. Whoever signs in or loses the connection in a room ends up in front of the building or back in the room, never stuck. The room itself is a list of the same furniture pieces as the homes, drawn above its building, so the windows look out over the city.

**Jobs.** Go to a service, step into the ring at the door, report for duty. You get the uniform and a work car. Take a call, follow the yellow line, hold E.

| Service | Work | Pay before tax |
|---|---|---|
| Medical, street | Revive and treat citizens, keep the first-aid boxes at the bus stops full | 125 to 260 |
| Medical, ward | Examine citizens who ask for a doctor and choose the treatment, solve textbook cases | 60 to 220 |
| Police | Patrol, arrest wanted citizens, take statements, fine, check papers, tow cars | 60 to 260 |
| Fire | Put out fires, with the engine close by | 260 |
| Government | Decide what citizens apply for, check the bills of the city, inspect homes and public buildings | 45 to 150 |
| Roads & Traffic | Repair traffic lights, fill potholes, clear the road, empty the rubbish bins, help broken-down cars | 130 to 170 |
| Water & Power | Repair cable boxes, close burst pipes, read meters | 85 to 190 |
| Transport | Drive a bus along one of two lines, or a taxi for citizens who call one | 260 a round, 120 a ride, and the fares |
| School | Teach a class of citizens, check the answer book | By pupil and by paper |
| Courier | Take parcels to homes and public buildings, goods to shops and medicine to the hospital | 90 to 150, and distance |

A quick answer pays up to 30% more. Every ten active minutes on duty also pay a salary, 40 to 130 by rank, so a quiet evening is still worth it. Every service has five ranks, reached after 5, 15, 35 and 70 jobs, and each rank adds 10%. The city keeps 10% of wages as tax, unless the mayor changes it.

**Organisations.** Medical, police, fire, City Hall, roads, water and power, and the school are organisations that citizens belong to, one at a time. Courier and transport are organisations with a leader too, but their work stays open: nobody has to join to start there, and a rank earned by jobs counts either way. Each organisation has a leader, a team list, a notice and a log. While someone leads it, new people write an application, and the leader or a senior member answers; after 24 hours without an answer they are in. While nobody leads it, reporting for the first shift is enough to join. Jobs decide on the first three ranks; the two highest are confirmed by the leader, who can also promote early by one rank, move people down or let them go. The third rank can take a free lead, a leader can hand it over, and the mayor can name another head. A leader who stays away for 7 days no longer holds things up, and after 14 the lead is free. Police and City Hall want three days without a police entry. Ranks earned before stay with a citizen and come back when they return. Everyone who worked before this existed became a member of the service they did most for.

**The tablet.** Everyone on duty carries one, and the job key opens it. Its home screen has the apps of the service: open calls on a map, colleagues and where they are, team chat, reports, finished jobs, and the organisation with ranks, applications and the leader's tools. Police add citizens, vehicles by number plate, the wanted list and case files. The hospital adds treatment histories, City Hall the city register and what waits at the counter, the school diplomas. A call for help shows colleagues where you are. The server sends only what the service and the rank may see: a cadet sees papers and cars, a constable also the record and the cases, a sergeant also the homes. Money, messages, email and passwords are never in a file. Every file that is opened is written down, 20 in five minutes at most, and the leader reads that log for 30 days. An officer from constable up can write someone up who stands near, for five small things with fixed fines, and a sergeant can strike it out. A new service gets its apps with a line in `shared/tablet.js`.

**Buildings.** Every public building can be walked into: hospital, police, City Hall, fire station, roads depot, Motor House, the six shops, the bank, the school, the waterworks and the sports club. The rooms come from one plan in `shared/rooms.js`, so the server and the browser agree on every wall, desk and bed.

**Justice.** A citizen can rob a shop till while police are on duty. That makes them wanted. An officer who catches them puts them in handcuffs, takes them to Police Headquarters on foot or in the car, and books them in. The stolen money goes back. In the cell you can wait, pay bail, or leave at once for community work: clean spots around City Hall and the park. Leaving the game does not end the time. Cars left on the road can be towed, and the owner pays 200 to get one back. Officers can read a citizen's record on the police computer, inside headquarters only.

**Hospital.** A citizen who feels ill can ask for a doctor at reception. The doctor examines them, reads the signs and chooses what helps; after a wrong choice they look again. With nobody waiting, doctors solve cases from the textbook in the treatment room. Medicine is used up, and a courier has to bring more. Staff treat citizens for free, and the treatment machine at reception does it for 60.

**Knocked out.** Someone whose health is gone lies where they fell, and their city turns grey. They have three minutes. They can call the medical staff with one press, and after 20 seconds the call goes out by itself. They see how many medics are on duty, who took the call and how far away they are. A medic on duty can bring them back, and so can anyone with a medikit, in six seconds next to them. While someone helps, the time stands still, and walking away ends the help. Whoever is brought back has 30 health and walks slowly for a minute. When the time is over they wake up in City Hospital, healthy, with a bill that never leaves less than nothing. Nobody who is knocked out can be hurt further. Calling the medics is the only thing they can do: no moving, no things, no phone, no chat, no voice, no windows but the settings. The server has one short list of what they may send (`DOWN_MAY` in `shared/care.js`) and refuses all the rest. They still hear and read what people near them say. An open trade and a called taxi end, a bid stays, and they get no new calls until they are up. Their microphone comes back by itself. The server keeps the time, and leaving the city does not end it. Medikits come only from the reception of City Hospital, at any hour, three to a person at most, and can be given to others. The first aid kit from the shops heals only light injuries of your own. The time, the bill, the weak minute and the price are settings in the admin panel.

**Government.** Until citizens elect someone, a city council's standard values apply. The first election starts once three citizens have done three jobs each. Standing takes 12 hours, voting 12, a term is 7 days; the owner can change these. To stand you need 10 jobs and 200, to vote 3 jobs. The ballot is secret: who voted and how many votes someone got are stored apart. A tie goes to the candidate who did more jobs. The mayor sets income tax (0 to 30%), sales tax, shop rent, the speed limit, fines, citizen support and the pay of each service (60 to 150%), writes the laws, and can give public grants of 5,000 a term. Everyone is told at once, and every decision and the city's books are open under **City**. Half the voters of the last election can force a new one.

**The treasury.** It pays the wages and takes in taxes, fines, fees and everything bought from the city. Below 25,000 wages are cut to 75%, below 3,000 to 50%. The state pays a small amount each city day while the city is poor, so it always recovers.

**Licences.** Driving licence: eight questions at City Hall, then a drive around the centre in the school car. The server watches speed, red lights and the side of the road. Speeding costs 3 points, hitting someone 4, and 12 points cost the licence. Police can check papers; driving your own car without a licence costs 150. Work cars are covered by the city. A trade licence for a shop goes to a clerk; with no clerk on duty the office decides after ten minutes.

**Hunger and things.** A full citizen gets hungry after about an hour and thirsty after 45 minutes. Being hungry makes you weak: wounds stop healing. It never knocks anyone down. Everyone carries 24 things, or 40 with a bag. Clothes are colours for tops and trousers, hats, glasses and bags, and everyone sees them.

**Shops.** The six shops on Market Row sell food, clothes, furniture and car parts for the city. With a trade licence a citizen can rent one for 240 a day, choose what to sell, order at wholesale prices and set their own prices. A courier brings the orders; with no courier it takes a few minutes. The shop's name goes on the front. The mayor sets the rent and the sales tax. Only citizens buy, so what sells depends on who lives here. When the rent runs out, the till and half the value of the stock go back to the owner.

**Trading.** Two citizens next to each other can swap money, things and cars. Nothing moves until both agree to the same offer.

**Cars** wear out with distance and with bumps. Below 30% they get slow, close to zero they crawl. A repair kit, tyres and oil, or a road engineer get them going again. Car paint gives a new colour.

**Vehicles.** All of them are our own designs, with invented makers, names, badges and a made-up region on the number plate. They are not files: `client/src/vehicles` builds them from numbers. `ring.js` and `shell.js` make the skin of a body and cut it into panels with real gaps, `car.js` makes a car of one description, `cars.js` changes a platform into other cars, `kits.js` puts police, taxi or school on an ordinary body. A worker builds them beside the game in three levels of detail, only the ones that are near in full. One material draws all of it: colour, roughness, metal and the lamp a point belongs to come with the point, and dents are bent in by the graphics card, so a car near by costs about six draw calls and a far one two. Names, prices and makers are in `shared/catalog.js`, the driving of each in `shared/vehicles.js`. `node tests/visual/garage.js hatch 0 front,rear` draws one alone, `tests/visual/cars.js` puts some on a street, `node tests/visual/thumbs.js cars` makes the pictures for the menus.

**Driving.** Every type has its own weight, engine, gears, grip, brakes and springs (`shared/vehicles.js`), and one piece of physics moves them all, on every device in steps of 1/120 of a second (`shared/physics.js`). The browser drives your own car with it, so the wheel answers at once. The server uses the same shapes and weights, limits how fast a car can gain speed, keeps it out of buildings, and works out every crash itself (`server/systems/roads.js`): how hard it can have been, how far the other car is pushed, dents in eight places, wear. Repairing a car takes the dents out. A car left while it moves rolls on. Cones, bins, crates and café chairs fly when they are hit, and stand again later. What is under a wheel comes from `shared/ground.js`: height, slope, grip and water. In deep water a crane puts the car back on the nearest road, in need of repair. `node tests/visual/drive.js` and `node tests/visual/crash.js` drive in the running game.

**Cash and the bank.** A citizen carries cash and has an account at City Bank. Wages, rents, takings and everything else that comes in goes to the account. Whoever pays a shop, a fee or a fine pays with the cash first, and the card pays the rest from the account (`change` in `server/bank.js`). Trades between two people are cash only, a transfer to a citizen number goes from account to account. Every line of the statement says how much of it moved on the account, so cash and account can both be added up at any time. The account grows by 1% a real day, counted up to 50,000, and the interest is in the statement. Loans depend on how much you have worked, cost 5% once, and a fifth of every wage pays them back.

**Bank card and cash machines.** The counter gives everyone a free card with a PIN of four digits, kept like a password. The 35 cash machines (`PLACES.atms` and the one in the bank) ask for it once, for as long as you stand there: cash in and out, transfers, bills and the last changes. Three wrong PINs keep the card out for 15 minutes, also for someone who leaves and comes back. A card can be blocked from the wallet; a new PIN at the bank opens it again.

**Receptions.** Each office and headquarters has one receptionist (`shared/reception.js`), the only people in the city who are not players. They open the windows of their place, say who is on duty, call someone from the team, and pass a message to the leader. They never treat, revive, fine or arrest: that is work for citizens. The server knows them only as places, so nobody can hurt or rob them and they never count as citizens. What they say is written, there is no service behind it.

**General store.** The city's own shop, always open and never for rent: a basket, and one payment at the self checkout. It asks 15% more than the shops, so renting one stays worth it. The staff set the percentage and what is on the shelves. It sells only things that do something.

**Water & Power.** Its people repair cable boxes, close burst pipes and read meters. While a cable box is broken, the lamps, windows and homes of that block are dark. A home costs a small bill each city day while its owner is in the city, paid by itself. An unpaid bill of 300 turns off the lights at home.

**Buses and taxis.** The Bus & Taxi Station has a bus and a taxi for everyone on duty in Transport. There are 16 stops on two lines, each with a shelter and a sign. A driver stops at each one, and citizens can get in and ride; each one who does adds to the driver's pay. A ticket costs 4, or 8 across both lines. Taxis are called on the phone: the driver on duty gets the call, and the fare is by distance and paid on arrival. With no driver, the driverless shuttle and the driverless taxi on the map take you at once.

**School.** Six courses, each with an exam: four right answers out of five earn a diploma. A diploma adds 5% to the pay in its service, and the business diploma makes shop rent 10% cheaper. Pupils can learn alone, or in a class with a teacher who asks questions live.

**Sports.** Football at the Sports Ground with two teams, a real ball that the server moves, goals and a clock. Laps against the clock on the running track. The club keeps the city's records.

**Events.** Any citizen can plan a concert, a meeting, a football match, a running race or a street race for 100. It goes into the calendar on everyone's phone. Concerts put a lit stage in the park or in front of City Hall. Races have checkpoints, a countdown, and medals.

**The phone.** Messages, friends, taxi, events and voice settings. Messages wait for people who are away. A citizen can choose that only friends may write to them, and blocking works here too.

**Sharing a home.** An owner can give friends a key, with or without the right to build. What a friend builds, the friend pays for, and only the owner can sell or replace pieces. Friends can also be invited for a visit, which takes them to the door once.

**Voice.** Hold T to talk to people within about 25 metres; it gets quieter with distance. You are connected to the eight nearest at most. The sound goes from browser to browser. The server only decides who may hear whom, so blocked and muted people are not connected at all.

**Looks and clothes.** A citizen is one body, one face, hair and the clothes they wear, put together in the browser into a single model (`client/src/engine/figure/`). A look is a short text that `shared/looks.js` reads and checks, and the server refuses anything else. Clothes are things (`shared/clothes.js`): bought in a shop, worn, taken off and kept in the bag. The body has a vest and shorts modelled in, with nothing below them, so that is what shows when nothing is worn. Uniforms come with being on duty and are nobody's to keep. There are 20 ready-made looks when you join; City Hall or a clothes shop changes yours for 250.

**Phones and controllers.** The game notices what you use and changes its buttons and hints. On a phone the left thumb walks or steers, the right thumb looks around, two fingers zoom, and the round button does whatever is possible here. In a car there are pedals and a handbrake, and the stick steers finely near its middle. A controller steers with the left stick and drives with the triggers. Building works by dragging and tapping. A controller drives everything, menus included. On a phone the game picks lighter pictures by itself, and it can be added to the home screen.

**Doors.** A city can have several doors: helper programs that keep the players' connections open and work out what each of them sees. The city sends each door one picture of the world ten times a second and stays free for the rules. A door only passes messages on; it decides nothing. It proves itself with a secret word. When a door stops, its players come back in through another one.

**Fair play.** The server never takes the browser's word for anything that matters. Each step on foot or in a car is compared with the same city plan the browser plays on (`server/systems/steps.js`): walls, floors, jumps and speed. A step that cannot be is put back, whatever the reason, and nobody is punished for it, because a bad connection can look the same for a moment. What goes on for a whole minute is counted for the moderators (Admin, Unusual). Work that takes a careful person a few seconds pays by the time it took, so a program that clicks earns no more than a reader, and hours of work without any pause are shown to the moderators. The money everybody starts with cannot be given away on the first day or before ten finished jobs (`gifts` in `shared/safety.js`), so making citizens to empty them is not worth it. Balances only ever come from the bank, and each trade names the exact offer it agrees to. `tests/steps.test.js` sends honest walkers and drivers, on good and bad connections, past the same checks.

**When something breaks.** Every window and every part of the play screen stands in a fence of its own (`client/src/ui/Safe.jsx`). If one breaks, it closes with a word, the rest goes on, and the server's log hears what happened. `tests/screens.test.js` runs the real page against a real server, opens every window and presses every tab. A new window belongs in `WINDOWS` in `client/src/ui/Panels.jsx`, and then it is opened there too.

**Smooth frames.** The browser only draws the streets near the player. A new street block is made in small pieces of about three milliseconds a frame, a few seconds before the player gets there, the nearest first, and it is handed to the graphics card mesh by mesh (`engine/jobs.js`). Rooms and homes use the same queue. Pictures and shader programs are prepared behind the loading screen, for day and for night. By day the lamps are taken out of the light sum, and at night a lamp that is out of reach is skipped. When frames still drop, the picture gets simpler by itself (`engine/pace.js`). `node tests/visual/frames.js low` or `medium` measures the longest frame on a fast drive through the city, and `tests/squares.test.js` draws the squares of the city without a screen to find mistakes. Rules for new code: nothing over two milliseconds in one frame, no lights added or taken away while playing, materials from `mats.get()`, shapes through `Kit`.

**The look.** Buildings are put together from parts: window frames, ledges, cornices, columns, awnings, signs and roofs. Behind the windows are rooms drawn by the graphics card, lit at night. Each service has its own shape and colour. Far away things are drawn more simply, and the lowest picture quality leaves out part of the street furniture.

**Full streets.** `shared/dressing.js` decides, always in the same way for everybody, what stands in front of shops, along the kerb, in gardens and back yards. Solid things are solid on the server too, nothing stands on a road, a citizen's plot, a bus stop or in front of a door, and every pavement keeps room to pass (`tests/dressing.test.js`). What stands in the city many times is drawn by `engine/herd.js`: every shape is kept once, and one drawing puts all copies that are near and in sight on the screen, simpler ones further away. The shapes are in `engine/props.js` (one material for all) and `engine/leaves.js` (trees, bushes, hedges, grass, flowers); `engine/greens.js` says what grows where, and each street has its own kind of tree. Shop windows look into a shop: the shader `shops` in `engine/materials.js` follows the line of sight into a photographed room. `engine/decals.js` puts cracks, patches, covers and leaves on the ground, `engine/air.js` moves birds, steam and falling leaves from the clock alone. The pictures are made by `tests/visual/foliage.js`, `shopwindows.js` and `decals.js`. Shop names are invented and were looked up on the web.

**Boulevards, gateways, evenings.** `shared/lanes.js` says what is on the roads themselves: green strips with trees down the middle of eight named roads (they can be driven over, only the trunks are solid), bicycle lanes, crossings between junctions; arrows, SLOW and chalk drawings come from `engine/decals.js`. `shared/gates.js` finds a place for the gateway of every district, `engine/gates.js` draws it in one of five manners; a new district gets one by itself (`tests/gates.test.js`). `engine/murals.js` puts own paintings on bare side walls, skins on the switch boxes, posters, and hoardings, letters and clock towers on roofs. `engine/evening.js` makes the night without a single real light: strings of lamps, porch lights, six cinemas with running lights, a glow around every street lamp.

**When nobody is on duty**

| Service | What happens |
|---|---|
| Medical | Citizens with a medikit help each other, whoever is knocked out wakes up in hospital after three minutes, and the machine at reception treats for 60 |
| Police | Speed cameras fine you 60, less than an officer would |
| Fire, roads, water and power | A call is closed from the control room after 4 minutes. Until then a broken light stays broken |
| Transport | The driverless shuttle and taxi take you at once for the same fare |
| School | You can learn and take exams alone |
| Government | The office decides on trade licences and home names after ten minutes |

**Money.** Every change is one line in a ledger with the reason and the new balance. The browser can only ask; the server looks up the price and does the sum. A balance can never go below zero.

**Homes from the inside.** A house stands on its plot for everybody, and one walks in through the door as ever. But what is indoors lies in a dimension of its own at the very same place: whoever is inside is gone for the street, cannot be heard or seen from there, and the page of somebody outside never gets the furniture, the stairs, the inner walls or who is there. A room is indoors when walls, windows and doors close it all round and it has a floor or a roof over at least three quarters of it; an arch, a railing or a missing wall leaves it open, so terraces, carports, yards and roof gardens belong to the street (`shared/indoors.js`). The server works that out from the plan of the house and decides who is where (`server/systems/indoors.js`), after every step and after every change to the walls. The page keeps its ceilings and brings the camera closer, below them and beside hanging lamps. Somebody without the right to be in there stands at the gate. Medics may go in where somebody is knocked out.

**The garage at home.** Every home, house or flat, leads to the one garage of its citizen, a room like the hotel's, in a dimension of their own. Every car has its bay, always the same one; a car that is out or towed leaves it empty with a sign. The room comes in three sizes, for 4, 10 and 20 cars, and past twenty there are more floors. Driving in at home puts the car away and the driver stands beside it; getting in there puts both in the street in front of the gate, for free. Friends come in by invitation, and only somebody with a key can drive a car out.

**The trunk.** Every car has one, from 15 things in a coupe to 150 in a van (`shared/trunk.js`, and the staff can change all of them in percent). One opens it at the back of a car that stands still, or beside the car in the garage at home; the owner and whoever has a key. What is in there belongs to the car in the records, so it stays through storing, calling home, repairs, towing and restarts, and a car can only be traded with an empty trunk. Each move is one step in the database that locks the citizen and then the car, so two hands on the same thing get it once. The owner reads who moved what in the last two weeks. The vehicles of a service share one store of 200 things: everybody in the team on duty puts in, trainees do not take out, and the log is there for all who may take. Officers may look into a trunk when its owner or driver is wanted, when somebody with a key says yes, or by order of a senior officer. They take nothing, the owner is always told, and the search is in the log of the tablet.

**Coordinates.** The staff can show a line with their position (key O, or the admin panel), and the map then has a grid. X is east, Y is north, Z is height and the last number is the compass direction: `812.4, -305.2, 14.6, 90`. The code counts z to the south and y upwards; `shared/coords.js` is the only place that turns one into the other. Admins and above can paste such a position and go there: only inside the city, on a floor, a bridge or the ground, never into a wall, water or a room, and it stands in the staff log.

**Ranks of the city staff.** Five ranks, in `shared/ranks.js`: city owner, chief admin, admin, senior moderator and moderator. The owner comes from the server's settings (`OWNER`, or citizen number 1) and is never made in the game. Only the owner makes and removes chief admins; a chief admin may do everything else and appoints the ranks below. Nobody acts on someone of their own rank or above, hands out their own rank, or changes their own. One table, `RIGHTS`, says from which rank on each tool works. The server asks it before every staff message (`server/systems/staff.js`) and reads the rank fresh from the database each time, so a rank that is taken away stops working at once. Staff acts run one after the other in the whole city, so two people can never act on what was true a moment ago.

An admin can give and take money, things and cars up to a daily limit, counted together by price over 24 hours (`staffDay`, 50,000 to start with). Money, things, cars, plots, ranks and password links need a reason. The owner gets a message about new ranks, about anyone who moves a lot in a day, and about bans for good. A new rank cancels password links that were made before. A report about someone on the staff is seen only by those above them.

**Admin panel.** The owner can use the tools on their own citizen, to try things out; nobody else can. The owner and chief admins name leaders, and a leader does not have to be a member first. Money given or taken goes through the ledger like everything else. Every use is a line in `modlog`; the game only ever adds to it. Private messages, passwords and email addresses are never sent to the panel. Every line keeps the rank it was done with. The owner and chief admins read all of it, others the lines of their own rank and below.

**Safety.** Everyone accepts the city rules and the lowest age when they join. Blocking works both ways: neither hears the other. A report goes to the moderators with what the reporter saw both people say in the last half hour. Moderators warn, mute, rename and remove; they cannot act on each other, and only the owner and chief admins remove someone for good. Everything they do is written down, and the person is told why. Chat is kept in memory only, except the lines inside a report.

**Accounts.** An email is optional and counts once it is confirmed. Links work once, only their hash is stored, and asking for one never tells whether a citizen exists. Closing an account erases the name, username and email; the number stays used.

**Fair play.** The server checks how far you could have moved, times every job itself, and checks where you stand. Passwords are stored as salted scrypt hashes.

## Known limits

- The rules of the city run in one program, with one set of records. Doors take the heavy part off it (see below), so that program is no longer the first thing to get full, but it is still one program.
- In a test on a four-core machine that also ran the stand-in players, 300 people without doors and 600 people with two doors got all ten updates a second. With 1,000 people and three doors everyone stayed connected, but got about eight a second. Stand-in players walk and do nothing else, so this is not a promise for a real evening.
- Each player downloads about 40 KB a second in a busy street.
- In a crowd you see the 80 closest people, and a phone shows 20 to 35.
- Nothing here takes real money, and there is no gambling.

## The interface

One look for every screen, on any device. The parts below are ready to use; a new screen should need no style of its own, or two or three lines.

**Where things are.** `client/src/look/base.css` has the font, colours and sizes. `ui.css` has the shared parts: buttons, fields, tabs, windows, lists, cards. `hud.css` is the play screen. `screens.css` holds the few screens with a shape of their own (sign-in, phone, inventory, menu, tablet, admin, building, knocked out). There is no `styles.css` any more: add a style to the file it belongs to.

**Sizes are in `rem`, never in `px`.** One rem grows with the screen, from 14 px on a phone to 40 px on a very large one, and with the citizen's text size, so everything keeps its proportions. A finger needs 3.2rem. Use the colour names (`--panel2`, `--soft`, `--accent`, `--good`, `--bad`, `--gold`) and not new colours. Red (`.btn`) is the one main action of a window, everything else is `.btn.ghost`. A warning always has a sign or a word as well, never only a colour.

**A window.** `<Panel title sub onClose foot wide>` from `ui/parts.jsx` gives the frame, the close button with its key, the scrolling body and the row of buttons at the bottom. On a small screen it fills the screen by itself, and inside the tablet it becomes a page. Register it in `WINDOWS` in `ui/Panels.jsx`. Its sign and colour stand in `FACE` in `parts.jsx`.

| You need | Use |
| --- | --- |
| Buttons | `.btn`, `.btn.ghost`, `.btn.small`, `.btn.big`, side by side in `.rowbtns` |
| A field with its name | `<label className="field">Name<input /></label>`, several in `.line` |
| Choices, one of a few | `.choices` with `aria-pressed` on the buttons |
| On and off | `<label className="switch"><input type="checkbox" /> Words</label>` |
| Tabs | `<Tabs list value onChange>` |
| People or things with buttons | `<ul className="calls"><li><div><b>Name</b><small>More</small></div><button …/></li></ul>` |
| A row of actions, each with its sign | `.deeds` |
| Money in and out | `.ledger` |
| Facts | `<dl className="facts"><div><dt>What</dt><dd>Value</dd></div></dl>` |
| Goods with pictures | `.goods`, cars `.cars`, services `.services` |
| Money | `<Money n={…} />`, always with the rupee sign |
| A key | `<Key k="E" />`, which shows the controller's button or nothing by itself |
| Still loading, nothing there | `<Wait>`, `<Nothing title icon>` |
| A question or warning in a window | `.ask2`, small print `.note` |
| Short news | `toast(text, 'good' or 'bad' or 'call')`. It finds its own place |

**Pictures.** Pictures of things, cars, clothes and people have no ground of their own: they are cut out, and the window puts `background: var(--tile)` behind them, so all windows look alike. A person is always `face(look)`, or `face(look, 'big')` from head to foot; somebody with a face of their own making gets the closest of the twenty first looks. A place is `scene(name)` in `parts.jsx`. Draw them again in `tests/visual` when a model changes: `node thumbs.js items|homes|cars|goods [names]`, `node wardrobe.js clothes|looks`, `node clerks.js`, `node places.js [names]` (the buildings, and `city` for the sign-in and loading screen).

**The map.** `client/src/map/` holds the drawing: `atlas.js` (the sheets), `chart.js` (moving and zooming), `places.js` (every sign and the filters, `KINDS`), `signs.js` (the filled signs, also used on the play screen). A new kind of place is one line in `MORE` or a few in `fixedPlaces`. Hidden places never go in there, not even switched off.

**The play screen.** Bottom left the map with health, food and drink under it, then place, money and time. Top left chat and work, top right the city and the keys, bottom right news and the car. Everything that comes by itself (an announcement, a question, news on a small screen) goes into `Topline` in `main.jsx`, one below the other, so nothing can lie on top of something else. Every part stands in its own fence (`safely`, `ui/Safe.jsx`).

**Three ways to play.** `state.how` is `keys`, `touch` or `pad`, and `body` has the classes `touch`, `pad` and `slim` (thumbs, or a window under 940 x 540). Write rules for small screens with `.slim`, and with a width only where a layout really has to turn. Keep clear of the notch with `var(--safe-t)` and its three sisters.

**Check it.** Add the screen to `tests/visual/screens.js`, then run in `tests/visual`:

```
FLAT=1 SIZE=1600x900 node ui.js screens.js s
FLAT=1 SIZE=800x600 node ui.js screens.js sn
FLAT=1 TOUCH=1 SIZE=844x390 node ui.js screens.js st
python sizes.py s            # every screen at 7 sizes, one name behind it checks only that one: python sizes.py s bag
FULL=1 python sizes.py s     # 24 sizes from 320 x 568 to 3840 x 2160, with large text and notches
```

It says what is cut off, hidden, lying on something else or too small for a finger. A print engine does the arithmetic, not a browser, so a real phone still has the last word.

## The order I suggest

**1. Safe to open. (Done)** Moderators who can warn, mute, remove and rename. A block and report button. Sign-in with email and password reset. Age and conduct rules, written by you.

**2. A real justice loop. (Done)** Police stations and a hospital you can walk into. Jail time or community work. Impounded cars. Doctors and nurses inside, with treatment that needs supplies.

**3. A government people choose. (Done)** Elections for mayor. The mayor sets tax and wages from the city treasury, so services can really run out of money. Laws the citizens can read. Driving and trade licences from City Hall.

**4. Business. (Done)** Citizens rent the shops on Market Row and sell to each other: food, clothes, furniture, car repair. Water and power as services, with bills and crews. A bank with savings and loans in city money.

**5. A bigger life. (Done)** Voice chat with people near you. Buses and taxis driven by players. Schools, sports and events. Sharing a home with others, and visiting by invitation. Clothes and faces to choose. More furniture and house styles.

**6. Technical growth. (Done)** Phone and controller support. Several programs share the work of keeping players connected, so the city holds more people. I first planned to cut the city into districts. Doors turned out better: everyone stays in one city, nobody waits at a border, and a chase can cross the whole map.

## What could come later

Only ideas, nothing here is missing for playing: a city newspaper written by citizens, a court where a judge hears an appeal against a fine, and pets.
