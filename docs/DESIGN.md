# How the city works, and what comes next

## The idea

A roleplay city where the players are the city. If you call the police, a person comes. When nobody is on duty, a simple city crew keeps things going, slower, so the city never stops.

## Playable now

**Citizens.** Sign up with a username and password. The number is given inside one database step, so two people who sign up at the same moment never get the same one and no number is skipped. Everyone starts with 5,000 and the next free plot.

**The city.** 11 by 11 blocks around City Hall, with the services in the middle and homes around them. Citizens live and get their calls in the inner blocks; two rings of spare streets lie around them. When the plots run low, a new ring of blocks opens by itself. Past the last road there is a seafront with a pier and a lighthouse in the south, a beach in the east, and stone walls with forest hills in the north and west. They move outwards with the city, and no plot ever moves. One city day is 24 minutes: 17 of light and 7 of night. Everyone sees the same time, the same traffic lights and the same cars. Traffic keeps left.

**Homes.** A plot is 24 by 34 metres and up to three floors high. There are 155 pieces: floors, walls, windows, doors, stairs, roofs, furniture, kitchens, bathrooms, lights and garden things. Walls go on a 2 metre grid, furniture is placed freely. Selling gives back 70%. Eight ready homes cost from 3,112 for a cottage to 22,162 for a villa with a pool. Only the owner, and friends they give that right, can build on a plot. The owner can lock the doors.

**Jobs.** Go to a service, step into the ring at the door, report for duty. You get the uniform and a work car. Take a call, follow the yellow line, hold E.

| Service | Work | Pay before tax |
|---|---|---|
| Medical, street | Treat the injured and drive them to hospital, revive citizens | 190 to 260 |
| Medical, ward | Give medicine, examine patients and choose the treatment | 95 to 175 |
| Police | Arrest thieves and wanted citizens, stop reckless drivers, take statements, fine, tow cars | 60 to 260 |
| Fire | Put out fires, with the engine close by | 260 |
| Government | Decide applications at the counter, inspect homes, approve home names | 45 to 150 |
| Roads & Traffic | Repair traffic lights, fill potholes, clear the road, empty the rubbish bins, help broken-down cars | 130 to 170 |
| Water & Power | Repair cable boxes, close burst pipes, read meters | 85 to 190 |
| Transport | Drive a bus along one of two lines, or a taxi for citizens and visitors | By stop and distance, and the fares |
| School | Teach a class of citizens, mark homework | By pupil and by paper |
| Courier | Take parcels to homes, goods to shops and medicine to the hospital | 90 to 150, and distance |

A quick answer pays up to 30% more. Every service has five ranks, reached after 5, 15, 35 and 70 jobs, and each rank adds 10%. The city keeps 10% of wages as tax, unless the mayor changes it.

**Buildings.** Every public building can be walked into: hospital, police, City Hall, fire station, roads depot, Motor House, the six shops, the bank, the school, the waterworks and the sports club. The rooms come from one plan in `shared/rooms.js`, so the server and the browser agree on every wall, desk and bed.

**Justice.** A citizen can rob a shop till while police are on duty. That makes them wanted. An officer who catches them puts them in handcuffs, takes them to Police Headquarters on foot or in the car, and books them in. The stolen money goes back. In the cell you can wait, pay bail, or leave at once for community work: clean spots around City Hall and the park. Leaving the game does not end the time. Cars left on the road can be towed, and the owner pays 200 to get one back. Officers can read a citizen's record on the police computer, inside headquarters only.

**Hospital.** Doctors and nurses have their own calls. In the treatment room they read the patient's signs and choose what helps; a wrong choice is not paid. Medicine is used up, and a courier has to bring more. Staff treat players for free, and reception does it for 60.

**Government.** Until citizens elect someone, a city council's standard values apply. The first election starts once three citizens have done three jobs each. Standing takes 12 hours, voting 12, a term is 7 days; the owner can change these. To stand you need 10 jobs and 200, to vote 3 jobs. The ballot is secret: who voted and how many votes someone got are stored apart. A tie goes to the candidate who did more jobs. The mayor sets income tax (0 to 30%), sales tax, shop rent, the speed limit, fines, citizen support and the pay of each service (60 to 150%), writes the laws, and can give public grants of 5,000 a term. Everyone is told at once, and every decision and the city's books are open under **City**. Half the voters of the last election can force a new one.

**The treasury.** It pays the wages and takes in taxes, fines, fees and everything bought from the city. Below 25,000 wages are cut to 75%, below 3,000 to 50%. The state pays a small amount each city day while the city is poor, so it always recovers.

**Licences.** Driving licence: eight questions at City Hall, then a drive around the centre in the school car. The server watches speed, red lights and the side of the road. Speeding costs 3 points, hitting someone 4, and 12 points cost the licence. Police can check papers; driving your own car without a licence costs 150. Work cars are covered by the city. A trade licence for a shop goes to a clerk; with no clerk on duty the office decides after ten minutes.

**Hunger and things.** A full citizen gets hungry after about an hour and thirsty after 45 minutes. Being hungry makes you weak: wounds stop healing. It never knocks anyone down. Everyone carries 24 things, or 40 with a bag. Clothes are colours for tops and trousers, hats, glasses and bags, and everyone sees them.

**Shops.** The six shops on Market Row sell food, clothes, furniture and car parts for the city. With a trade licence a citizen can rent one for 240 a day, choose what to sell, order at wholesale prices and set their own prices. A courier brings the orders; with no courier it takes a few minutes. The shop's name goes on the front. The mayor sets the rent and the sales tax. Passers-by buy a little too, so a stocked shop is never dead. When the rent runs out, the till and half the value of the stock go back to the owner.

**Trading.** Two citizens next to each other can swap money, things and cars. Nothing moves until both agree to the same offer.

**Cars** wear out with distance and with bumps. Below 30% they get slow, close to zero they crawl. A repair kit, tyres and oil, or the road crew get them going again. Car paint gives a new colour.

**City Bank.** Savings grow by 1% a real day up to 50,000. Loans depend on how much you have worked, cost 5% once, and a fifth of every wage pays them back.

**Water & Power.** Its crews repair cable boxes, close burst pipes and read meters. While a cable box is broken, the lamps, windows and homes of that block are dark. A home costs a small bill each city day while its owner is in the city, paid by itself. An unpaid bill of 300 turns off the lights at home.

**Buses and taxis.** The Bus & Taxi Station has a bus and a taxi for everyone on duty in Transport. There are 16 stops on two lines, each with a shelter and a sign. A driver stops at each one, and players can get in and ride. A ticket costs 4, or 8 across both lines. Taxis are called on the phone: the driver on duty gets the call, and the fare is by distance and paid on arrival. With no driver, the bus and the taxi on the map take you at once.

**School.** Six courses, each with an exam: four right answers out of five earn a diploma. A diploma adds 5% to the pay in its service, and the business diploma makes shop rent 10% cheaper. Pupils can learn alone, or in a class with a teacher who asks questions live.

**Sports.** Football at the Sports Ground with two teams, a real ball that the server moves, goals and a clock. Laps against the clock on the running track. The club keeps the city's records.

**Events.** Any citizen can plan a concert, a meeting, a football match, a running race or a street race for 100. It goes into the calendar on everyone's phone. Concerts put a lit stage in the park or in front of City Hall. Races have checkpoints, a countdown, and medals.

**The phone.** Messages, friends, taxi, events and voice settings. Messages wait for people who are away. A citizen can choose that only friends may write to them, and blocking works here too.

**Sharing a home.** An owner can give friends a key, with or without the right to build. What a friend builds, the friend pays for, and only the owner can sell or replace pieces. Friends can also be invited for a visit, which takes them to the door once.

**Voice.** Hold T to talk to people within about 25 metres; it gets quieter with distance. You are connected to the eight nearest at most. The sound goes from browser to browser. The server only decides who may hear whom, so blocked and muted people are not connected at all.

**Looks.** 20 citizens to choose from when you join. Later, City Hall or a clothes shop changes how you look for 250.

**Phones and controllers.** The game notices what you use and changes its buttons and hints. On a phone the left thumb walks or steers, the right thumb looks around, two fingers zoom, and the round button does whatever is possible here. In a car there are pedals. Building works by dragging and tapping. A controller drives everything, menus included. On a phone the game picks lighter pictures by itself, and it can be added to the home screen.

**Doors.** A city can have several doors: helper programs that keep the players' connections open and work out what each of them sees. The city sends each door one picture of the world ten times a second and stays free for the rules. A door only passes messages on; it decides nothing. It proves itself with a secret word. When a door stops, its players come back in through another one.

**The look.** Buildings are put together from parts: window frames, ledges, cornices, columns, awnings, signs and roofs. Behind the windows are rooms drawn by the graphics card, lit at night. Each service has its own shape and colour. Trees are made of leafy twigs. Streets have benches, bike stands, cafe tables, planters, bus shelters and street maps. Far away things are drawn more simply, and the lowest picture quality leaves out part of the street furniture.

**When nobody is on duty**

| Service | What happens |
|---|---|
| Medical | A hurt player can call the city ambulance for 150 |
| Police | Speed cameras fine you 60, less than an officer would |
| Fire, roads, water and power | The city crew closes a call after 4 minutes. Until then a broken light stays broken |
| Transport | The city bus and taxi take you at once for the same fare |
| School | You can learn and take exams alone |
| Government | Applications wait for the next clerk |

**Money.** Every change is one line in a ledger with the reason and the new balance. The browser can only ask; the server looks up the price and does the sum. A balance can never go below zero.

**Safety.** Everyone accepts the city rules and the lowest age when they join. Blocking works both ways: neither hears the other. A report goes to the moderators with what the reporter saw both people say in the last half hour. Moderators warn, mute, rename and remove; they cannot act on each other, and only the owner removes someone for good. Everything they do is written down, and the person is told why. Chat is kept in memory only, except the lines inside a report.

**Accounts.** An email is optional and counts once it is confirmed. Links work once, only their hash is stored, and asking for one never tells whether a citizen exists. Closing an account erases the name, username and email; the number stays used.

**Fair play.** The server checks how far you could have moved, times every job itself, and checks where you stand. Passwords are stored as salted scrypt hashes.

## Known limits

- The rules of the city run in one program, with one set of records. Doors take the heavy part off it (see below), so that program is no longer the first thing to get full, but it is still one program.
- In a test on a four-core machine that also ran the stand-in players, 300 people without doors and 600 people with two doors got all ten updates a second. With 1,000 people and three doors everyone stayed connected, but got about eight a second. Stand-in players walk and do nothing else, so this is not a promise for a real evening.
- Each player downloads about 40 KB a second in a busy street.
- In a crowd you see the 80 closest people, and a phone shows 20 to 35.
- Nothing here takes real money, and there is no gambling.

## The order I suggest

**1. Safe to open. (Done)** Moderators who can warn, mute, remove and rename. A block and report button. Sign-in with email and password reset. Age and conduct rules, written by you.

**2. A real justice loop. (Done)** Police stations and a hospital you can walk into. Jail time or community work. Impounded cars. Doctors and nurses inside, with treatment that needs supplies.

**3. A government people choose. (Done)** Elections for mayor. The mayor sets tax and wages from the city treasury, so services can really run out of money. Laws the citizens can read. Driving and trade licences from City Hall.

**4. Business. (Done)** Citizens rent the shops on Market Row and sell to each other: food, clothes, furniture, car repair. Water and power as services, with bills and crews. A bank with savings and loans in city money.

**5. A bigger life. (Done)** Voice chat with people near you. Buses and taxis driven by players. Schools, sports and events. Sharing a home with others, and visiting by invitation. Clothes and faces to choose. More furniture and house styles.

**6. Technical growth. (Done)** Phone and controller support. Several programs share the work of keeping players connected, so the city holds more people. I first planned to cut the city into districts. Doors turned out better: everyone stays in one city, nobody waits at a border, and a chase can cross the whole map.

## What could come later

Only ideas, nothing here is missing for playing: a city newspaper written by citizens, a court where a judge hears an appeal against a fine, and pets.
