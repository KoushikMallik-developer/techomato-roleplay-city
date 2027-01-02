// The shape of the city's records, in steps. Each step runs once per city, in order, so a saved city keeps everything after an update.
// Never change a step that has been released: add a new one at the end.
export const MIGRATIONS = [
  // 1: the first playable city. Safe on a city saved before steps were counted.
  `
CREATE TABLE IF NOT EXISTS city (id int PRIMARY KEY CHECK (id = 1), next_citizen int NOT NULL, next_plot int NOT NULL, treasury bigint NOT NULL, grants bigint NOT NULL DEFAULT 0);
INSERT INTO city (id, next_citizen, next_plot, treasury) VALUES (1, 1, 0, 1000000) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS citizens (
  id int PRIMARY KEY CHECK (id > 0), username text NOT NULL, username_key text NOT NULL UNIQUE, pass text NOT NULL, name text NOT NULL, look text NOT NULL,
  money bigint NOT NULL CHECK (money >= 0), hp int NOT NULL DEFAULT 100, x real, z real, created timestamptz NOT NULL DEFAULT now(), seen timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS sessions (token_hash text PRIMARY KEY, citizen_id int NOT NULL REFERENCES citizens(id) ON DELETE CASCADE, expires timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS plots (idx int PRIMARY KEY, citizen_id int NOT NULL UNIQUE REFERENCES citizens(id), name text, locked boolean NOT NULL DEFAULT false);
CREATE TABLE IF NOT EXISTS pieces (id bigserial PRIMARY KEY, plot int NOT NULL REFERENCES plots(idx) ON DELETE CASCADE, t text NOT NULL, x real NOT NULL, z real NOT NULL, l smallint NOT NULL, r smallint NOT NULL, c smallint NOT NULL, w smallint NOT NULL, d smallint NOT NULL, paid int NOT NULL);
CREATE INDEX IF NOT EXISTS pieces_plot ON pieces(plot);
CREATE TABLE IF NOT EXISTS cars (id bigserial PRIMARY KEY, citizen_id int NOT NULL REFERENCES citizens(id), type text NOT NULL, color smallint NOT NULL);
CREATE INDEX IF NOT EXISTS cars_owner ON cars(citizen_id);
CREATE TABLE IF NOT EXISTS ledger (id bigserial PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(), citizen_id int NOT NULL REFERENCES citizens(id), delta bigint NOT NULL, balance bigint NOT NULL, reason text NOT NULL);
CREATE INDEX IF NOT EXISTS ledger_citizen ON ledger(citizen_id, id DESC);
CREATE TABLE IF NOT EXISTS service (citizen_id int NOT NULL REFERENCES citizens(id), dept text NOT NULL, done int NOT NULL DEFAULT 0, earned bigint NOT NULL DEFAULT 0, PRIMARY KEY (citizen_id, dept));
CREATE TABLE IF NOT EXISTS requests (id bigserial PRIMARY KEY, citizen_id int NOT NULL REFERENCES citizens(id), kind text NOT NULL, body text NOT NULL, status text NOT NULL DEFAULT 'open', decided_by int, at timestamptz NOT NULL DEFAULT now());
`,
  // 2: safe to open. Roles, email, rules, blocking, reports and what moderators did.
  `
ALTER TABLE citizens ADD COLUMN role text NOT NULL DEFAULT 'citizen', ADD COLUMN email text, ADD COLUMN email_ok boolean NOT NULL DEFAULT false, ADD COLUMN muted_until timestamptz, ADD COLUMN banned_until timestamptz, ADD COLUMN ban_reason text, ADD COLUMN rules_at timestamptz, ADD COLUMN closed boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX citizens_email ON citizens (lower(email)) WHERE email IS NOT NULL AND email_ok;
CREATE TABLE settings (key text PRIMARY KEY, value jsonb NOT NULL);
CREATE TABLE tokens (hash text PRIMARY KEY, citizen_id int NOT NULL REFERENCES citizens(id) ON DELETE CASCADE, kind text NOT NULL, email text, expires timestamptz NOT NULL);
CREATE TABLE blocks (citizen_id int NOT NULL REFERENCES citizens(id), other int NOT NULL REFERENCES citizens(id), PRIMARY KEY (citizen_id, other));
CREATE TABLE reports (id bigserial PRIMARY KEY, by_id int NOT NULL REFERENCES citizens(id), about int NOT NULL REFERENCES citizens(id), kind text NOT NULL, body text NOT NULL, evidence jsonb NOT NULL DEFAULT '[]', status text NOT NULL DEFAULT 'open', closed_by int, answer text, at timestamptz NOT NULL DEFAULT now(), closed_at timestamptz);
CREATE INDEX reports_open ON reports (status, id);
CREATE TABLE modlog (id bigserial PRIMARY KEY, by_id int NOT NULL, about int, action text NOT NULL, note text NOT NULL DEFAULT '', at timestamptz NOT NULL DEFAULT now());
CREATE INDEX modlog_about ON modlog (about, id DESC);
CREATE TABLE notices (id bigserial PRIMARY KEY, citizen_id int NOT NULL REFERENCES citizens(id) ON DELETE CASCADE, title text NOT NULL, body text NOT NULL, at timestamptz NOT NULL DEFAULT now());
`,
  // 3: courts and care. Time to serve, records, impounded cars, hospital supplies.
  `
ALTER TABLE citizens ADD COLUMN jail int NOT NULL DEFAULT 0, ADD COLUMN labour int NOT NULL DEFAULT 0, ADD COLUMN wanted jsonb NOT NULL DEFAULT '[]';
ALTER TABLE cars ADD COLUMN impounded boolean NOT NULL DEFAULT false;
CREATE TABLE offences (id bigserial PRIMARY KEY, citizen_id int NOT NULL REFERENCES citizens(id), what text NOT NULL, outcome text NOT NULL, officer int, at timestamptz NOT NULL DEFAULT now());
CREATE INDEX offences_citizen ON offences (citizen_id, id DESC);
CREATE TABLE stock (place text NOT NULL, item text NOT NULL, qty int NOT NULL CHECK (qty >= 0), PRIMARY KEY (place, item));
INSERT INTO stock VALUES ('hospital', 'medicine', 40);
`,
  // 4: a government. Mayor, elections, the city's own books, licences.
  `
ALTER TABLE city ADD COLUMN mayor int, ADD COLUMN mayor_until timestamptz, ADD COLUMN mayor_grants int NOT NULL DEFAULT 0;
CREATE TABLE cityledger (day date NOT NULL, kind text NOT NULL, amount bigint NOT NULL, PRIMARY KEY (day, kind));
CREATE TABLE citylog (id bigserial PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(), citizen_id int, body text NOT NULL);
CREATE TABLE elections (id serial PRIMARY KEY, state text NOT NULL DEFAULT 'open', made timestamptz NOT NULL, vote_from timestamptz NOT NULL, ends timestamptz NOT NULL, winner int);
CREATE UNIQUE INDEX elections_open ON elections (state) WHERE state = 'open';
CREATE TABLE candidates (election int NOT NULL REFERENCES elections(id), citizen_id int NOT NULL REFERENCES citizens(id), pitch text NOT NULL, votes int NOT NULL DEFAULT 0, PRIMARY KEY (election, citizen_id));
CREATE TABLE voted (election int NOT NULL REFERENCES elections(id), citizen_id int NOT NULL REFERENCES citizens(id), PRIMARY KEY (election, citizen_id));
CREATE TABLE petition (citizen_id int PRIMARY KEY REFERENCES citizens(id), at timestamptz NOT NULL DEFAULT now());
CREATE TABLE licences (citizen_id int NOT NULL REFERENCES citizens(id), kind text NOT NULL, state text NOT NULL, points int NOT NULL DEFAULT 0, name text, at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (citizen_id, kind));
`,
  // 5: business. Things people carry, hunger, shops, savings and loans, bills, worn cars.
  `
ALTER TABLE citizens ADD COLUMN food real NOT NULL DEFAULT 80, ADD COLUMN drink real NOT NULL DEFAULT 80, ADD COLUMN wear jsonb NOT NULL DEFAULT '{}', ADD COLUMN savings bigint NOT NULL DEFAULT 0 CHECK (savings >= 0), ADD COLUMN loan bigint NOT NULL DEFAULT 0 CHECK (loan >= 0), ADD COLUMN bill int NOT NULL DEFAULT 0, ADD COLUMN autopay boolean NOT NULL DEFAULT true;
ALTER TABLE cars ADD COLUMN cond real NOT NULL DEFAULT 100;
CREATE TABLE items (citizen_id int NOT NULL REFERENCES citizens(id), item text NOT NULL, qty int NOT NULL CHECK (qty >= 0), PRIMARY KEY (citizen_id, item));
CREATE TABLE shops (id int PRIMARY KEY, owner int UNIQUE REFERENCES citizens(id), kind text, name text, until timestamptz, till bigint NOT NULL DEFAULT 0 CHECK (till >= 0));
INSERT INTO shops (id) VALUES (0), (1), (2), (3), (4), (5);
CREATE TABLE shopstock (shop int NOT NULL REFERENCES shops(id), item text NOT NULL, qty int NOT NULL CHECK (qty >= 0), price int NOT NULL CHECK (price > 0), PRIMARY KEY (shop, item));
CREATE TABLE freight (id bigserial PRIMARY KEY, shop int NOT NULL REFERENCES shops(id), item text NOT NULL, qty int NOT NULL, at timestamptz NOT NULL DEFAULT now());
`,
  // 6: a bigger life. Friends and messages, keys to a home, diplomas, sports, events.
  `
ALTER TABLE citizens ADD COLUMN dm_friends boolean NOT NULL DEFAULT false;
CREATE TABLE friends (citizen_id int NOT NULL REFERENCES citizens(id), other int NOT NULL REFERENCES citizens(id), ok boolean NOT NULL DEFAULT false, PRIMARY KEY (citizen_id, other));
CREATE INDEX friends_other ON friends (other);
CREATE TABLE messages (id bigserial PRIMARY KEY, from_id int NOT NULL REFERENCES citizens(id), to_id int NOT NULL REFERENCES citizens(id), body text NOT NULL, at timestamptz NOT NULL DEFAULT now(), seen boolean NOT NULL DEFAULT false);
CREATE INDEX messages_pair ON messages (LEAST(from_id, to_id), GREATEST(from_id, to_id), id DESC);
CREATE INDEX messages_new ON messages (to_id) WHERE NOT seen;
CREATE TABLE homekeys (plot int NOT NULL REFERENCES plots(idx), citizen_id int NOT NULL REFERENCES citizens(id), build boolean NOT NULL DEFAULT false, PRIMARY KEY (plot, citizen_id));
CREATE TABLE diplomas (citizen_id int NOT NULL REFERENCES citizens(id), course text NOT NULL, at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (citizen_id, course));
CREATE TABLE sport (citizen_id int PRIMARY KEY REFERENCES citizens(id), goals int NOT NULL DEFAULT 0, games int NOT NULL DEFAULT 0, wins int NOT NULL DEFAULT 0, lap real, street real, medals int NOT NULL DEFAULT 0);
CREATE TABLE events (id bigserial PRIMARY KEY, by_id int REFERENCES citizens(id), kind text NOT NULL, name text NOT NULL, place text NOT NULL, at timestamptz NOT NULL, state text NOT NULL DEFAULT 'planned');
CREATE INDEX events_open ON events (at) WHERE state = 'planned';
`,
  // 7: organisations. Members with a rank, a leader, applications. Everyone who worked for a service already belongs to the one they did most for, with the rank they earned.
  `
CREATE TABLE members (citizen_id int PRIMARY KEY REFERENCES citizens(id), org text NOT NULL, rank int NOT NULL DEFAULT 0, at timestamptz NOT NULL DEFAULT now());
CREATE INDEX members_org ON members (org);
INSERT INTO members (citizen_id, org, rank) SELECT DISTINCT ON (s.citizen_id) s.citizen_id, s.dept, CASE WHEN s.done >= 70 THEN 4 WHEN s.done >= 35 THEN 3 WHEN s.done >= 15 THEN 2 WHEN s.done >= 5 THEN 1 ELSE 0 END FROM service s JOIN citizens c ON c.id = s.citizen_id WHERE s.done > 0 AND NOT c.closed AND s.dept IN ('medical', 'police', 'fire', 'gov', 'roads', 'utility', 'school') ORDER BY s.citizen_id, s.done DESC, s.dept;
CREATE TABLE orgs (org text PRIMARY KEY, lead int UNIQUE REFERENCES citizens(id), lead_at timestamptz, mode text NOT NULL DEFAULT 'apply', notice text NOT NULL DEFAULT '');
CREATE TABLE applications (citizen_id int NOT NULL REFERENCES citizens(id), org text NOT NULL, body text NOT NULL, at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (citizen_id, org));
CREATE TABLE orgbars (citizen_id int NOT NULL REFERENCES citizens(id), org text NOT NULL, until timestamptz NOT NULL, PRIMARY KEY (citizen_id, org));
CREATE TABLE orglog (id bigserial PRIMARY KEY, org text NOT NULL, citizen_id int REFERENCES citizens(id), body text NOT NULL, at timestamptz NOT NULL DEFAULT now());
CREATE INDEX orglog_org ON orglog (org, id DESC);
`,
  // 8: plots are bought at auction. A plot can belong to nobody, a citizen can have several, and one of them is the home they wake up in. Everyone who has a plot keeps it.
  `
ALTER TABLE plots ALTER COLUMN citizen_id DROP NOT NULL;
ALTER TABLE plots DROP CONSTRAINT IF EXISTS plots_citizen_id_key;
CREATE INDEX plots_citizen ON plots (citizen_id);
ALTER TABLE citizens ADD COLUMN home int REFERENCES plots(idx), ADD COLUMN room_day date;
UPDATE citizens c SET home = p.idx FROM plots p WHERE p.citizen_id = c.id;
CREATE TABLE auctions (id bigserial PRIMARY KEY, plot int NOT NULL REFERENCES plots(idx), seller int REFERENCES citizens(id), start bigint NOT NULL CHECK (start > 0), bid bigint CHECK (bid >= start), bidder int REFERENCES citizens(id), bids int NOT NULL DEFAULT 0, at timestamptz NOT NULL DEFAULT now(), ends timestamptz, state text NOT NULL DEFAULT 'open', CHECK ((bid IS NULL) = (bidder IS NULL)));
CREATE UNIQUE INDEX auctions_open ON auctions (plot) WHERE state = 'open';
CREATE INDEX auctions_bidder ON auctions (bidder) WHERE state = 'open';
CREATE TABLE bids (id bigserial PRIMARY KEY, auction bigint NOT NULL REFERENCES auctions(id), citizen_id int NOT NULL REFERENCES citizens(id), amount bigint NOT NULL, at timestamptz NOT NULL DEFAULT now());
`,
  // 9: the tablet of the services. Every look into a citizen's file is written down, cases have notes, and teams write reports.
  `
CREATE TABLE lookups (id bigserial PRIMARY KEY, org text NOT NULL, citizen_id int NOT NULL REFERENCES citizens(id), about int NOT NULL REFERENCES citizens(id), what text NOT NULL, at timestamptz NOT NULL DEFAULT now());
CREATE INDEX lookups_org ON lookups (org, id DESC);
CREATE TABLE cases (id bigserial PRIMARY KEY, org text NOT NULL, title text NOT NULL, state text NOT NULL DEFAULT 'open', result text, by_id int NOT NULL REFERENCES citizens(id), at timestamptz NOT NULL DEFAULT now(), moved timestamptz NOT NULL DEFAULT now());
CREATE INDEX cases_org ON cases (org, state, moved DESC);
CREATE TABLE casenotes (id bigserial PRIMARY KEY, case_id bigint NOT NULL REFERENCES cases(id), by_id int NOT NULL REFERENCES citizens(id), body text NOT NULL, at timestamptz NOT NULL DEFAULT now());
CREATE INDEX casenotes_case ON casenotes (case_id, id);
CREATE TABLE casepeople (case_id bigint NOT NULL REFERENCES cases(id), citizen_id int NOT NULL REFERENCES citizens(id), PRIMARY KEY (case_id, citizen_id));
CREATE INDEX casepeople_citizen ON casepeople (citizen_id);
CREATE TABLE treatments (id bigserial PRIMARY KEY, citizen_id int NOT NULL REFERENCES citizens(id), by_id int REFERENCES citizens(id), what text NOT NULL, at timestamptz NOT NULL DEFAULT now());
CREATE INDEX treatments_citizen ON treatments (citizen_id, id DESC);
CREATE TABLE teamreports (id bigserial PRIMARY KEY, org text NOT NULL, by_id int NOT NULL REFERENCES citizens(id), body text NOT NULL, at timestamptz NOT NULL DEFAULT now());
CREATE INDEX teamreports_org ON teamreports (org, id DESC);
CREATE TABLE jobsdone (id bigserial PRIMARY KEY, org text NOT NULL, citizen_id int NOT NULL REFERENCES citizens(id), kind text NOT NULL, place text NOT NULL, at timestamptz NOT NULL DEFAULT now());
CREATE INDEX jobsdone_org ON jobsdone (org, id DESC);
`,
  // 10: knocked out. The seconds that are left are kept, so leaving the city does not end them.
  `
ALTER TABLE citizens ADD COLUMN down_left int, ADD COLUMN down_why text;
`,
  // 11: homes to let. Furniture a tenant brings belongs to the tenant, and a lease remembers up to when its rent is paid.
  `
ALTER TABLE pieces ADD COLUMN who int REFERENCES citizens(id);
CREATE TABLE tolet (plot int PRIMARY KEY REFERENCES plots(idx), rent int NOT NULL CHECK (rent > 0), days int NOT NULL CHECK (days > 0), note text NOT NULL DEFAULT '', at timestamptz NOT NULL DEFAULT now());
CREATE TABLE letasks (plot int NOT NULL REFERENCES plots(idx), citizen_id int NOT NULL REFERENCES citizens(id), note text NOT NULL DEFAULT '', at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (plot, citizen_id));
CREATE INDEX letasks_citizen ON letasks (citizen_id);
CREATE TABLE leases (id bigserial PRIMARY KEY, plot int NOT NULL REFERENCES plots(idx), owner int NOT NULL REFERENCES citizens(id), tenant int NOT NULL REFERENCES citizens(id), rent int NOT NULL CHECK (rent > 0), days int NOT NULL CHECK (days > 0), state text NOT NULL DEFAULT 'open', began timestamptz NOT NULL DEFAULT now(), paid_to timestamptz NOT NULL, late timestamptz, ends timestamptz, why text, next_rent int, next_at timestamptz, offer bigint, ended timestamptz, CHECK (owner <> tenant OR state = 'ended'));
CREATE UNIQUE INDEX leases_open ON leases (plot) WHERE state = 'open';
CREATE INDEX leases_tenant ON leases (tenant) WHERE state = 'open';
CREATE INDEX leases_owner ON leases (owner) WHERE state = 'open';
`,
// 12: ranks of the staff. Every line of the log keeps the rank it was done with and what it was worth.
`
ALTER TABLE modlog ADD COLUMN rank text, ADD COLUMN worth bigint NOT NULL DEFAULT 0;
UPDATE modlog SET rank = c.role FROM citizens c WHERE c.id = modlog.by_id AND c.role <> 'citizen';
CREATE INDEX modlog_by ON modlog (by_id, at DESC);
  `,
  // 13: car parks. place: a car park, home:number, or nothing while the car is out. tank: petrol or charge, in percent.
`
ALTER TABLE cars ADD COLUMN place text, ADD COLUMN x real, ADD COLUMN z real, ADD COLUMN ready_at timestamptz, ADD COLUMN parked_at timestamptz, ADD COLUMN tank real NOT NULL DEFAULT 100;
`,
// 14: what cannot come from honest play, one line for each citizen, kind and day
`
CREATE TABLE oddities (citizen_id int NOT NULL REFERENCES citizens(id), kind text NOT NULL, day date NOT NULL, n int NOT NULL, note text, at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (citizen_id, kind, day));
CREATE INDEX oddities_at ON oddities (at DESC);
`,
// 15: keys lent to friends. They end when the car changes hands.
`
CREATE TABLE carkeys (car bigint NOT NULL REFERENCES cars(id) ON DELETE CASCADE, citizen_id int NOT NULL REFERENCES citizens(id) ON DELETE CASCADE, at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (car, citizen_id));
CREATE INDEX carkeys_citizen ON carkeys (citizen_id);
`,
// 16: the trunk of every car, one store for the vehicles of each service, and who moved what
`
CREATE TABLE trunk (car bigint NOT NULL REFERENCES cars(id) ON DELETE CASCADE, item text NOT NULL, qty int NOT NULL CHECK (qty > 0), PRIMARY KEY (car, item));
CREATE TABLE orgtrunk (org text NOT NULL, item text NOT NULL, qty int NOT NULL CHECK (qty > 0), PRIMARY KEY (org, item));
CREATE TABLE trunklog (id bigserial PRIMARY KEY, car bigint REFERENCES cars(id) ON DELETE CASCADE, org text, citizen_id int NOT NULL REFERENCES citizens(id), item text NOT NULL, n int NOT NULL, at timestamptz NOT NULL DEFAULT now());
CREATE INDEX trunklog_car ON trunklog (car, id);
CREATE INDEX trunklog_org ON trunklog (org, id);
`,
// 17: the city has hills and bridges now, so a saved place needs a height
`
ALTER TABLE citizens ADD COLUMN y real;
`,
// 18: own pins on the map, and whether friends may see where you are
`
CREATE TABLE pins (id bigserial PRIMARY KEY, citizen_id int NOT NULL REFERENCES citizens(id) ON DELETE CASCADE, name text NOT NULL, x real NOT NULL, z real NOT NULL, at timestamptz NOT NULL DEFAULT now());
CREATE INDEX pins_citizen ON pins (citizen_id);
ALTER TABLE citizens ADD COLUMN map_share boolean NOT NULL DEFAULT false;
`,
// 19: clothes are things now. Whoever came before keeps what their look had painted on, as clothes of their own; what they bought and wear stays on.
`
UPDATE citizens SET wear = '{"t":"leather","l":"cargo","s":"hightops"}'::jsonb || wear WHERE look = 'citizen_m1';
UPDATE citizens SET wear = '{"t":"top4","l":"jeans_worn","s":"sneakers"}'::jsonb || wear WHERE look = 'citizen_m2';
UPDATE citizens SET wear = '{"t":"denim","l":"jeans","s":"sneakers"}'::jsonb || wear WHERE look = 'citizen_m3';
UPDATE citizens SET wear = '{"t":"track","l":"jeans_dark","s":"runners"}'::jsonb || wear WHERE look = 'citizen_m4';
UPDATE citizens SET wear = '{"t":"tweed","l":"suitpants","s":"formals"}'::jsonb || wear WHERE look = 'citizen_m5';
UPDATE citizens SET wear = '{"t":"shirt","l":"jeans_dark","s":"loafers"}'::jsonb || wear WHERE look = 'citizen_m6';
UPDATE citizens SET wear = '{"t":"zip","l":"joggers","s":"runners"}'::jsonb || wear WHERE look = 'citizen_m7';
UPDATE citizens SET wear = '{"t":"argyle","l":"jeans_dark","s":"ankleboots"}'::jsonb || wear WHERE look = 'citizen_m8';
UPDATE citizens SET wear = '{"t":"kurta","l":"pajama","s":"loafers"}'::jsonb || wear WHERE look = 'citizen_m9';
UPDATE citizens SET wear = '{"t":"suit_check","l":"suitpants","s":"formals"}'::jsonb || wear WHERE look = 'citizen_m10';
UPDATE citizens SET wear = '{"t":"blazer","l":"jeans_dark","s":"heels"}'::jsonb || wear WHERE look = 'citizen_f1';
UPDATE citizens SET wear = '{"t":"leather","l":"capris","s":"boots"}'::jsonb || wear WHERE look = 'citizen_f2';
UPDATE citizens SET wear = '{"t":"tee_print","l":"jeans_worn","s":"ankleboots"}'::jsonb || wear WHERE look = 'citizen_f3';
UPDATE citizens SET wear = '{"t":"polo","l":"jeans_slim","s":"formals"}'::jsonb || wear WHERE look = 'citizen_f4';
UPDATE citizens SET wear = '{"t":"shirt_short","l":"jeans","s":"loafers"}'::jsonb || wear WHERE look = 'citizen_f5';
UPDATE citizens SET wear = '{"t":"tunic","l":"chinos","s":"formals"}'::jsonb || wear WHERE look = 'citizen_f6';
UPDATE citizens SET wear = '{"t":"kurti_1","l":"pajama","s":"loafers"}'::jsonb || wear WHERE look = 'citizen_f7';
UPDATE citizens SET wear = '{"t":"dress","s":"boots"}'::jsonb || wear WHERE look = 'citizen_f8';
UPDATE citizens SET wear = '{"t":"zip","l":"shorts","s":"sneakers"}'::jsonb || wear WHERE look = 'citizen_f9';
UPDATE citizens SET wear = '{"t":"cardigan","l":"jeans_slim_4","s":"loafers"}'::jsonb || wear WHERE look = 'citizen_f10';
`,
// 20: every line of a statement says how much of it was on the bank account; the rest was cash. What is on the accounts today becomes the first such line,
// so nobody's money changes. And the bank card, with its PIN kept like a password.
`
ALTER TABLE ledger ADD COLUMN bank bigint NOT NULL DEFAULT 0;
INSERT INTO ledger (citizen_id, delta, bank, balance, reason) SELECT id, savings, savings, money + savings, 'Your savings, now your bank account' FROM citizens WHERE savings <> 0;
ALTER TABLE citizens ADD COLUMN card smallint NOT NULL DEFAULT 0, ADD COLUMN pin text, ADD COLUMN pin_bad smallint NOT NULL DEFAULT 0, ADD COLUMN pin_until timestamptz;
INSERT INTO notices (citizen_id, title, body) SELECT id, 'Your money: cash and a bank account', 'From now on you carry cash and have an account at City Bank. Nothing is missing: you have ' || money || ' in cash' || CASE WHEN savings > 0 THEN ' and your ' || savings || ' of savings are on your account' ELSE '' END || '. Wages go to the account. Shops take your cash first, and your account pays the rest. For cash machines, City Bank gives you a free card with a PIN.' FROM citizens WHERE NOT closed;
`,
// 21: the best a citizen has done at something, like the training course of the army or its shooting range
`
CREATE TABLE records (citizen_id int NOT NULL REFERENCES citizens(id) ON DELETE CASCADE, kind text NOT NULL, best int NOT NULL, at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (citizen_id, kind));
CREATE INDEX records_kind ON records (kind, best);
`,
// 22: organisations make their own ranks. Four of them stay: police, FIB, army and hospital, and the staff can found gangs. All other services are plain jobs
// from now on: nobody belongs to them, and what people have done there keeps counting. Members and heads of the police, the army and the hospital stay what they are.
`
ALTER TABLE orgs ADD COLUMN name text, ADD COLUMN color text, ADD COLUMN base text, ADD COLUMN made_by int, ADD COLUMN made_at timestamptz NOT NULL DEFAULT now(), ADD COLUMN gone timestamptz;
CREATE UNIQUE INDEX orgs_base ON orgs (base) WHERE base IS NOT NULL;
CREATE SEQUENCE gangs;
CREATE TABLE orgranks (org text NOT NULL REFERENCES orgs(org) ON DELETE CASCADE, n int NOT NULL, name text NOT NULL, rights text[] NOT NULL DEFAULT '{}', PRIMARY KEY (org, n));
ALTER TABLE orglog ADD COLUMN kind text NOT NULL DEFAULT 'team';
INSERT INTO notices (citizen_id, title, body) SELECT m.citizen_id, 'Your work is a free job now', 'Fire, roads, water and power, City Hall, school, transport and courier are plain jobs from now on. Anybody can go on duty there, you too, and nobody belongs to them any more. The jobs you have done still count for your pay. You are free to join the police, the FIB, the army or the hospital.' FROM members m WHERE m.org IN ('fire', 'gov', 'roads', 'utility', 'school', 'transport', 'courier');
DELETE FROM members WHERE org NOT IN ('police', 'army', 'medical');
DELETE FROM orgs WHERE org NOT IN ('police', 'army', 'medical');
INSERT INTO orgs (org) VALUES ('police'), ('fbi'), ('army'), ('medical') ON CONFLICT DO NOTHING;
INSERT INTO orgranks (org, n, name, rights) VALUES
('police', 0, 'Cadet', '{vehicles,files,arrest,jail}'), ('police', 1, 'Constable', '{vehicles,files,arrest,jail,store,charge,cases}'), ('police', 2, 'Sergeant', '{vehicles,files,arrest,jail,store,charge,cases,strike}'), ('police', 3, 'Inspector', '{vehicles,files,arrest,jail,store,charge,cases,strike,order,hire,log}'), ('police', 4, 'Superintendent', '{vehicles,files,arrest,jail,store,charge,cases,strike,order,hire,log,members,notice}'),
('fbi', 0, 'Analyst', '{vehicles,files}'), ('fbi', 1, 'Agent', '{vehicles,files,arrest,jail,store,charge,cases}'), ('fbi', 2, 'Senior agent', '{vehicles,files,arrest,jail,store,charge,cases,strike,order,hire,log}'),
('army', 0, 'Recruit', '{vehicles}'), ('army', 1, 'Soldier', '{vehicles,store,gate}'), ('army', 2, 'Corporal', '{vehicles,store,gate,heavy}'), ('army', 3, 'Sergeant', '{vehicles,store,gate,heavy,hire,log}'), ('army', 4, 'Major', '{vehicles,store,gate,heavy,hire,log,members,notice}'),
('medical', 0, 'Trainee', '{vehicles,files}'), ('medical', 1, 'Paramedic', '{vehicles,files,store}'), ('medical', 2, 'Doctor', '{vehicles,files,store}'), ('medical', 3, 'Senior doctor', '{vehicles,files,store,hire,log}'), ('medical', 4, 'Head doctor', '{vehicles,files,store,hire,log,members,notice}');
UPDATE members SET rank = 0 WHERE rank < 0; UPDATE members SET rank = 4 WHERE rank > 4;
DROP TABLE applications;
DROP TABLE orgbars;
`,
// 23: the police, the FIB, the army and the hospital have vehicles with a place of their own. The staff sets them. spot: a bay of the headquarters, by its number
`
CREATE TABLE slots (id serial PRIMARY KEY, org text NOT NULL REFERENCES orgs(org) ON DELETE CASCADE, type text NOT NULL, label text NOT NULL DEFAULT '', spot int, x double precision, y double precision, z double precision, h double precision, made_by int, made_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX slots_org ON slots (org);
ALTER TABLE orgs ADD COLUMN slotted boolean NOT NULL DEFAULT false;
`,
// 24: time to serve, with what somebody has worked off already, and what the police took as evidence
`
CREATE TABLE sentences (id serial PRIMARY KEY, citizen_id int NOT NULL REFERENCES citizens(id) ON DELETE CASCADE, officer int, what text NOT NULL DEFAULT '', secs int NOT NULL, worked int NOT NULL DEFAULT 0, place text NOT NULL, at timestamptz NOT NULL DEFAULT now(), done timestamptz, complained boolean NOT NULL DEFAULT false);
CREATE INDEX sentences_open ON sentences (citizen_id) WHERE done IS NULL;
CREATE TABLE evidence (id serial PRIMARY KEY, citizen_id int REFERENCES citizens(id) ON DELETE SET NULL, officer int, org text NOT NULL, item text NOT NULL, qty int NOT NULL, place text NOT NULL DEFAULT '', at timestamptz NOT NULL DEFAULT now());
CREATE INDEX evidence_who ON evidence (citizen_id, at);
`,
];
