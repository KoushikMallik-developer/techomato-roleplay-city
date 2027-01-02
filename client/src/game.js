// The game in the browser: draws the city, moves you, and shows what the server says about everyone else.
import { RANGE } from './engine/range.js'; import { mark, twin } from './engine/fade.js';
import * as THREE from 'three';
import { P, PLACES, LAND, SPAWN, plotInfo, plotsOfBlock, openPlots, plotAt, placeName, landY, standY, toLocal, toWorld, roomAt, paved, fenceSpots, setFence, openGates } from '../../shared/city.js';
import { flipCoords } from './ui/Coords.jsx';
import { bayAt, homeAt, openTo } from '../../shared/parking.js';
import { CAR_SPEC, CAR_SIZE, CAR_COLORS, ITEM, isTwo } from '../../shared/catalog.js';
import { box, levelY } from '../../shared/build.js';
import { mayDrive } from '../../shared/fleet.js';
import { DEPTS, TASKS, dayTime, uniformOf } from '../../shared/jobs.js';
import { isLaw, isOrg } from '../../shared/orgs.js';
import { answer } from './asked.js';
import { WEAK_PACE } from '../../shared/care.js';
import { Materials } from './engine/materials.js';
import { CityView } from './engine/cityview.js';
import { Pace, STEPS } from './engine/pace.js';
import { Sky } from './engine/sky.js';
import { Lens } from './engine/lens.js';
import { Mirror } from './engine/water.js';
import { Cars } from './engine/cars.js';
import { plateOf } from '../../shared/tablet.js';
import { People, Person, nameTag } from './engine/people.js';
import { Clerks } from './play/clerks.js';
import { Army } from './play/army.js';
import { HomeView, Furniture } from './engine/homes.js';
import { Rooms } from './engine/rooms.js';
import { Walker, around, clearTo, turned, floorY } from './engine/body.js';
import { fly } from './drive/walker.js';
import { outfitOf } from '../../shared/clothes.js';
import { Booth, Portraits } from './engine/booth.js';
import { faces } from './faces.js';
import { heightAt, surface } from '../../shared/ground.js';
import { Traffic, Chase, specOf } from './drive/play.js';
import { craft, craftOf } from '../../shared/craft.js';
import { Trail } from './drive/motion.js';
import { Ball, Stage, Blaze, Leak, Spray, Marker, callObject, deptColor } from './engine/fx.js';
import { Builder } from './engine/builder.js';
import { Sound } from './engine/audio.js';
import { PITCH, whereOf } from '../../shared/life.js';
import { Voice } from './voice.js';
import { Net } from './net.js';
import { dawn, arrived, arrival } from './play/dawn.js';
import { DOWN_MAY } from '../../shared/care.js';
import { isFlat, isGarage, flatIdx, flatOf, homeInfo } from '../../shared/homes.js';
import { state, set, toast } from './store.js';
import { nearestCall } from './work.js';
import { oops, tellTo } from './oops.js';
import { Inside, blink } from './play/inside.js';
import { GarageRoom } from './play/garage.js';
import { FALLS, bootOf } from '../../shared/harm.js';
import { pumpOf, suits } from '../../shared/pumps.js';
import { hallOffer, pointNear } from './points.js';
import { thingFor } from './play/things.js';

export const KICK_OK = () => state.match?.state === 'play' && !!state.me?.team && !state.panel;
const PHONE = globalThis.matchMedia?.('(pointer: coarse)').matches && !globalThis.matchMedia('(any-pointer: fine)').matches; // a small sharp screen, so it needs a finer picture to look the same
export const QUALITY = { low: { shadow: 0, ...RANGE.low, ratio: PHONE ? 1.25 : 0.8, homes: 45, see: PHONE ? 20 : 35 }, medium: { shadow: 2048, ...RANGE.medium, ratio: PHONE ? 1.6 : 1, homes: 70, see: PHONE ? 35 : 60 }, high: { shadow: 4096, ...RANGE.high, ratio: 2, homes: 110, see: 80 } };
export const groundY = (q) => q.y ?? standY(q.x, q.z); // places know their height; a point on the map does not
const lerp = (a, b, f) => a + (b - a) * f, lerpA = (a, b, f) => a + ((((b - a) % 6.28319) + 9.42478) % 6.28319 - 3.14159) * f;
const FEET = {};
export const clothesFor = (who) => outfitOf(who, uniformOf(who.dept, who.post));
// where the current step of a call happens
export function spotOf(c) { const s = TASKS[c.kind].steps[c.step]; return s?.to ? PLACES[c.dept][s.to] : c.goal || c; }

// inside a building the bar on top says what its sign says
const signName = (s) => s && (s.length < 4 ? s : s.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()));
const SHOWN = new Set(['papersOf', 'pharmacy', 'gunshop', 'gunDone', 'armoury', 'wheel', 'heist', 'frisk', 'booking', 'prison', 'gang', 'craft', 'bureau', 'hearing']);
export class Game {
  constructor({ canvas, renderer, base = '', load, loadHdr, loader, loadFar, pixels, quality = state.quality, socket = true } = {}) {
    const q = (this.q = QUALITY[quality]); this.canvas = canvas; this.renderer = renderer || new THREE.WebGLRenderer({ canvas, antialias: quality !== 'low', powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.shadowMap.enabled = q.shadow > 0; this.renderer.shadowMap.type = quality === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(58, 16 / 9, 0.12, 1800); this.mats = new Materials({ base, plain: q.shadow === 0, ...(loader && { loader }) }); this.sky = new Sky({ scene: this.scene, renderer: this.renderer, shadow: q.shadow, base, loadHdr }); this.cars3 = new Cars({ fine: quality !== 'low', rich: PHONE || quality === 'low' ? 0 : quality === 'high' ? 4 : 3, far: quality === 'high' ? 1.25 : PHONE || quality === 'low' ? 0.6 : 1 }); this.sky.ready.then(() => { if (!this.gone) this.cars3.reflect(this.renderer, this.sky); }).catch(() => {}); this.city = new CityView({ scene: this.scene, mats: this.mats, cars: this.cars3, radius: q.radius, reach: q.reach, lite: q.shadow === 0, base, loadFar }); this.far = this.city.far; this.far.sky(this.sky); this.trees = this.city.trees; this.furn = new Furniture({ base, load }); this.jobs = this.city.jobs; this.rooms = new Rooms({ scene: this.scene, mats: this.mats, cars: this.cars3, furn: this.furn, jobs: this.jobs }); const shots = new Portraits(() => this.studio()); faces.get = (l, t) => shots.get(l, t); this.people3 = new People({ base, renderer: this.renderer, tier: PHONE || quality === 'low' ? 'low' : quality === 'high' ? 'high' : 'medium', ...(load && { load }), ...(pixels && { pixels }) }); this.people3.ground = (x, z, y, o) => this.footing(x, z, y, o); this.people3.ground = (x, z, y) => (this.inside ? null : floorY(x, z, y, this.homes));
    Object.assign(this, { homes: new Map(), people: new Map(), cars: new Map(), calls: new Map(), who: new Map(), callFx: new Map(), keys: {}, stick: { x: 0, y: 0, gas: null }, yaw: 0, pitch: 0.24, dist: 5.2, t: 0, sent: 0, looked: 0, money: 0, sound: new Sound(state.sound) });
    this.marks = Object.entries(DEPTS).map(([d, v]) => ({ d, m: new Marker(v.color) })); this.marks.push({ d: 'dealer', m: new Marker('#c8381f') }); for (const k of this.marks) { const q2 = PLACES[k.d].duty; k.m.at(q2.x, groundY(q2), q2.z); this.scene.add(k.m.root); }
    this.goal = new Marker('#ffd35a', true); this.goal.root.visible = false; this.scene.add(this.goal.root); this.spray = new Spray(); this.scene.add(this.spray.root);
    this.lens = quality === 'low' ? null : new Lens(this.renderer, { blur: quality === 'high' && !PHONE }); this.pond = quality === 'high' && !PHONE ? new Mirror(this.renderer, this.city.sea) : null; this.pace = new Pace({ on: state.auto !== false, step: state.auto !== false ? state.pace?.[quality] || 0 : 0 }); this.quality = quality; this.usePace(); this.nights = new THREE.Group(); this.scene.add(this.nights); // the lamps are all in one group: by day it is switched off, so the graphics card does not work for them
    this.lamps = Array.from({ length: q.shadow ? 7 : 4 }, () => { const l = new THREE.PointLight(0xffd9a0, 0, 24, 1.6); this.nights.add(l); return l; }); this.beams = [-1, 1].map(() => { const l = new THREE.SpotLight(0xfff2dc, 0, 60, 0.5, 0.6, 1.3); this.nights.add(l, l.target); return l; });
    this.city.onBlock = (i, j, on) => this.block(i, j, on); this.ui = set; this.traffic = new Traffic(this); this.clerks = new Clerks(this); this.army = new Army(this); this.chase = new Chase(); this.ball = new Ball(); this.scene.add(this.ball.root); this.stages = new Map(); this.voice = new Voice(this); if (socket) this.net = new Net((m) => this.on(m), (s, restart) => set({ link: s, ...(s === 'on' ? { restart: false } : restart ? { restart: true } : {}) })); tellTo((m) => { if (this.net?.ws.readyState === 1) this.net.ws.send(JSON.stringify(m)); }); if (this.net) this.net.mute = (m) => this.down && !DOWN_MAY.has(m.t) && !['ping', 'see'].includes(m.t); // knocked out: nothing but the call for a medic
  }
  say(t, k) { toast(t, k); if (k === 'bad') this.sound.bad(); }

  /* ---------- what the server tells us ---------- */
  on(m) { if (SHOWN.has(m.t)) return this.shown(m); const f = this[`on_${m.t}`]; if (f) try { f.call(this, m); } catch (e) { oops(`message ${m.t}`, e); } }
  on_hello(m) {
    this.net.sync(m.now); this.came = m.first ? arrived(m.now / 1000) : arrival(); this.net.send({ t: 'see', n: this.q.see }); this.you = m.you; this.who = new Map(m.people.map((p) => [p.id, p])); for (const p of this.people.values()) p.o.dispose(); this.people.clear(); for (const c of this.cars.values()) c.o.dispose(); this.cars.clear(); this.drive = null; this.ride = null; this.inside?.dispose(); this.inside = null;
    { const l = new Set(m.fence || []); for (const s of fenceSpots()) setFence(s.id, l.has(s.id)); }
    openGates(m.city.gates); set({ you: m.you, rules: m.rules, account: m.account, medicine: m.medicine, bag: m.bag, wear: m.you.wear || {}, deal: null, lots: m.lots || [], pins: m.pins || [], share: !!m.share, mapSee: null, dim: 0, city: m.city, people: Object.fromEntries(this.who), car: null, events: m.events || [], match: m.match || null, voice: { can: m.voice, on: false, open: this.voice.open, live: false, talkers: [] }, lesson: null }); if (this.voice.on) { this.voice.off(); } this.city.broken = new Set(m.broken); this.on_shops({ list: m.shops }); this.city.setOut(m.out); this.dark = new Set(m.dark);
    if (!this.walk || m.first) { this.walk = new Walker(m.you.x, m.you.z, m.first ? SPAWN.h : 0, m.you.y); this.yaw = m.first ? SPAWN.h : 0; } else Object.assign(this.walk, { x: m.you.x, z: m.you.z, y: m.you.y ?? standY(m.you.x, m.you.z), sp: 0 }); if (!this.self) { this.self = new Person(this.people3, null, [], { fine: true }); this.scene.add(this.self.root); } this.self.dress(m.you.look, clothesFor(m.you)); this.self.hold(m.you.h); for (const h of this.homes.keys()) this.askPlots([h]); if (m.first) set({ help: true });
  }
  on_me(m) { if (this.you && m.plot !== undefined && m.plot !== this.you.plot) { this.you.plot = m.plot; this.you.address = m.plots.find((q) => q.idx === m.plot)?.address || null; set({ you: { ...this.you } }); } const up = m.funds - this.money; this.money = m.funds; const was = state.me; if (was && was.role !== m.role) set({ mod: null, admHome: null, admList: null, admSee: null, admLog: null, admStaff: null, admOdd: null, resetLink: null }); set({ me: m, moneyUp: was && up ? { v: up, k: performance.now() } : state.moneyUp || null }); if (this.you && this.you.dept !== m.dept) { this.you.dept = m.dept; if (m.dept && state.panel === 'duty') set({ panel: 'jobs' }); this.redress(); } if (this.you && !!this.you.vest !== !!m.labour) { this.you.vest = m.labour ? 1 : 0; this.redress(); } this.litter(m.labour?.at); if (!!m.downed !== !!this.down) { this.down = !!m.downed; document.body?.classList?.toggle('knocked', this.down); if (this.down) { document.exitPointerLock?.(); set({ panel: null, target: null, typing: false, near: null, hold: null, desk: null, case: null, theory: null, deal: null }); this.closeBuild(); this.keys = {}; this.eHold = false; this.holding = null; this.stick.x = this.stick.y = 0; this.stick.gas = null; } this.voice.gate(); } }
  on_city(m) { const { t: _, ...city } = m; openGates(city.gates); set({ city }); }
  redress() { if (this.you && this.self) { this.self.dress(this.you.look, clothesFor(this.you)); this.self.hold(this.you.h); } }
  on_who(m) { this.who.set(m.who.id, m.who); const p = this.people.get(m.who.id); if (p) { p.o.dress(m.who.look, clothesFor(m.who)); p.o.hold(m.who.h); this.tag(p, m.who); } else if (m.who.id === this.you?.id) { const n = this.you.look !== m.who.look; Object.assign(this.you, { look: m.who.look, wear: m.who.wear, team: m.who.team, h: m.who.h }); this.redress(); if (n) set({ you: { ...this.you } }); } set({ people: Object.fromEntries(this.who) }); }
  on_join(m) { this.on_who(m); toast(`${m.who.name} (#${m.who.id}) entered the city`); }
  on_left(m) { this.who.delete(m.id); const p = this.people.get(m.id); if (p) { p.o.dispose(); this.people.delete(m.id); } set({ people: Object.fromEntries(this.who) }); }
  on_bye(m) { set({ bye: m.text }); }
  on_notice(m) { set((s) => ({ notices: [...s.notices, m] })); document.exitPointerLock?.(); }
  on_announce(m) { set({ announce: m }); this.sound.call(); }
  on_rules(m) { set({ rules: m.rules }); }
  on_account(m) { set({ account: m }); }
  on_renamed(m) { this.you.name = m.name; set({ you: { ...this.you } }); }
  on_mod(m) { set({ mod: m }); }
  on_admHome(m) { set({ admHome: m }); }
  on_admList(m) { set((s) => ({ admList: m.skip && s.admList ? { ...m, list: [...s.admList.list, ...m.list] } : m })); }
  on_admCar(m) { set({ admCar: m.c }); }
  on_admOdd(m) { set({ admOdd: m.list }); }
  on_admStaff(m) { set({ admStaff: m }); }
  on_admSee(m) { set({ admSee: m.c }); }
  on_admLog(m) { set((s) => ({ admLog: m.before && s.admLog ? { ...m, list: [...s.admLog.list, ...m.list] } : m })); }
  on_found(m) { set({ found: m.list }); }
  on_link(m) { set({ resetLink: m }); }
  on_toast(m) { toast(m.text, m.kind); if (m.kind === 'bad') this.sound.bad(); if (m.kind === 'call') this.sound.call(); }
  on_paid(m) { set({ paid: { ...m, k: performance.now() } }); this.sound.paid(); }
  on_chat(m) { set((s) => ({ chat: [...s.chat.slice(-60), { ...m, k: performance.now() }] })); const p = this.people.get(m.id); if (m.ch === 'near') { const o = m.id === this.you.id ? this.self : p?.o; if (o) this.bubble(o, m.text); } }
  on_broken(m) { this.city.broken = new Set(m.list); }
  on_calls(m) { this.calls = new Map(m.list.map((c) => [c.id, c])); this.callsChanged(); }
  on_call(m) { this.calls.set(m.c.id, m.c); this.callsChanged(); }
  on_uncall(m) { this.calls.delete(m.id); this.callsChanged(); }
  // the thing to clean up during community work
  litter(at) { const k = at ? `${at.x},${at.z}` : ''; if (k === this.litterKey) return; this.litterKey = k; this.litterObj?.removeFromParent(); this.litterObj = null; if (!at) return; const o = callObject({ kind: 'litter', x: at.x, z: at.z, y: at.y, id: 1 }, this.mats); this.litterObj = o; this.scene.add(o); }
  callsChanged() { set({ calls: Object.fromEntries(this.calls) }); for (const [id, f] of this.callFx) if (!this.calls.has(id)) { f.root.removeFromParent(); f.root.traverse?.((o) => o.geometry?.dispose()); this.callFx.delete(id); } for (const c of this.calls.values()) { const at = `${c.x},${c.z},${c.step}`, was = this.callFx.get(c.id); if (was && c.legs && was.leg !== at) { was.root.removeFromParent(); this.callFx.delete(c.id); } if (this.callFx.has(c.id) || (c.kind === 'bins' && c.step)) continue; if (c.kind === 'blaze' || c.kind === 'leak') { const b = c.kind === 'blaze' ? new Blaze() : new Leak(); b.root.position.set(c.x, groundY(c), c.z); if (c.kind === 'leak') b.root.add(callObject({ ...c, x: 0, y: 0, z: 0 }, this.mats)); this.scene.add(b.root); this.callFx.set(c.id, b); } else { const o = thingFor(c, this.mats); if (o) { this.scene.add(o); this.callFx.set(c.id, { root: o, leg: at }); } } } }
  // life after work
  on_pose(m) { this.emote = m.a; }
  on_phone(m) { set({ phone: m }); }
  on_dm(m) { const other = m.m.from === this.you.id ? m.m.to : m.m.from; set((s) => ({ dms: s.dms?.id === other ? { ...s.dms, list: [...s.dms.list, m.m] } : s.dms })); if (m.m.from !== this.you.id) { this.sound.ring(); if (state.panel === 'phone' && state.dms?.id === other) this.net.send({ t: 'dmOpen', id: other }); else if (state.panel !== 'phone') toast(`${m.name}: ${m.m.text}`, 'call'); } if (state.panel === 'phone') this.net.send({ t: 'phone' }); }
  on_dms(m) { set({ dms: m }); }
  on_lesson(m) { const was = state.lesson; set({ lesson: m.l }); if (m.l && (m.l.in || m.l.by === this.you.id) && (m.l.state !== was?.state || m.l.k !== was?.k)) document.exitPointerLock?.(); if (!m.l && this.emote === 'sit') this.emote = null; }
  on_study(m) { set({ study: m, studyDone: null, panel: 'school' }); }
  on_studyDone(m) { set({ study: null, studyDone: m }); }
  on_marking(m) { set({ marking: m.list, markDone: null, panel: 'marking' }); document.exitPointerLock?.(); }
  on_markDone(m) { set({ marking: null, markDone: m }); }
  on_match(m) { const was = state.match; set({ match: m.m }); if (!m.m) this.ball.root.visible = false; if (this.you?.team && m.m?.state === 'play' && was?.state !== 'play') this.sound.whistle(); }
  on_ball(m) { this.ball.at(m.b); }
  on_goal(m) { set({ goal: { ...m, k: performance.now() } }); if (Math.hypot((this.walk?.x || 0) - PITCH.x, (this.walk?.z || 0) - PITCH.z) < 90) this.sound.whistle(); }
  on_board(m) { set({ board: m }); }
  on_events(m) { set({ events: m.list }); }
  on_voice(m) { this.voice.answer(m); }
  on_vpeers(m) { this.voice.people(m.list); }
  on_vsig(m) { this.voice.hear(m); }
  speaking(id, on) { const p = this.people.get(id); if (!p || p.talking === on) return; p.talking = on; p.o.speak(on ? 0.8 : 0); const w = this.who.get(id); if (w) this.tag(p, w); }
  // the camera looks where the ball will fly
  kick() { if (!this.you?.team && !state.me?.team) return; this.walk.h = this.yaw; this.net.send({ t: 'kick', h: this.yaw, up: Math.max(0, 0.45 - this.pitch) * 1.4 }); if (Math.hypot(this.ball.to.x - this.walk.x, this.ball.to.z - this.walk.z) < PITCH.kick) this.sound.thump(); }
  stagesNear(me) {
    const want = new Set(); for (const e of state.events || []) { if (e.kind !== 'party' || e.state !== 'on') continue; const w = whereOf(e), h = w.home && homeInfo(e.plot); if (h) continue; want.add(e.id); if (!this.stages.has(e.id)) { const s = new Stage(this.mats); s.root.position.set(w.x, standY(w.x, w.z - 9), w.z - 9); this.scene.add(s.root); this.stages.set(e.id, s); } }
    for (const [id, s] of this.stages) if (!want.has(id)) { s.root.removeFromParent(); s.root.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); this.stages.delete(id); }
    let near = 0; for (const e of state.events || []) if (e.kind === 'party' && e.state === 'on') { const w = whereOf(e), q = w.home ? homeInfo(e.plot) : w; near = Math.max(near, 1 - Math.hypot(q.x - me.x, q.z - me.z) / 75); } this.party = Math.max(0, near);
  }
  homeOf(idx) { return this.inside?.idx === idx ? this.inside.home : this.homes.get(idx); }
  rents(idx) { return state.plots[idx]?.tenant === this.you?.id; } // we live there, but it belongs to someone else
  on_plot(m) { const h = this.homeOf(m.d.idx); if (h) h.set(m.d.pieces, m.d); set((s) => ({ plots: { ...s.plots, [m.d.idx]: { owner: m.d.owner, ownerName: m.d.ownerName, name: m.d.name, locked: m.d.locked, lock: m.d.lock, mates: m.d.mates, guests: m.d.guests, build: m.d.build, tenant: m.d.tenant, tenantName: m.d.tenantName, tolet: m.d.tolet, n: m.d.pieces.length } } })); }
  on_pieces(m) { const h = this.homeOf(m.plot); if (h) h.set(h.pieces.filter((p) => !m.gone.includes(p.id)).concat(m.added)); if ((m.plot === this.you.plot || m.plot === this.build?.idx) && h) set((s) => ({ plots: { ...s.plots, [m.plot]: { ...s.plots[m.plot], n: h.pieces.filter((p) => p.id > -1000).length } } })); }
  on_plotInfo(m) { const h = this.homeOf(m.idx); if (h?.meta) { Object.assign(h.meta, { name: m.name, lot: m.lot, owner: m.owner, ownerName: m.ownerName }); h.relock(m.locked); h.board(); } set((s) => ({ plots: { ...s.plots, [m.idx]: { ...s.plots[m.idx], owner: m.owner, ownerName: m.ownerName, name: m.name, locked: m.locked, lock: m.lock, mates: m.mates, guests: m.guests, build: m.build, tenant: m.tenant, tenantName: m.tenantName, tolet: m.tolet } } })); }
  on_push(m) { this.traffic.on_push(m); }
  on_fix(m) { if (this.drive) { this.drive.moveTo(m.x, m.z, m.h, m.hard || (this.drive.craft && Math.abs((m.y ?? this.drive.y) - this.drive.y) > 2.5) ? m.y : undefined); if (m.hard) this.yaw = m.h; return; } const w = this.walk; w.x = m.x; w.z = m.z; if (this.inside) { w.y = this.inside.y; w.vy = w.vx = w.vz = 0; w.air = false; if (m.hard) { w.h = m.h || 0; this.yaw = w.h; } return; } w.y = m.y ?? standY(m.x, m.z, w.y + 1); w.vy = w.vx = w.vz = 0; if (m.hard) { if (m.h !== undefined) this.yaw = w.h = m.h; /* out of a door, into the street */ this.city.update(m.x, m.z, 3); } }
  on_in(m) { this.ride = m.v; set({ car: { id: m.v, type: m.type, seat: m.seat, siren: false, cond: m.cond ?? 100 }, near: null }); if (m.seat === 0) { this.drive = this.traffic.start(m); this.yaw = m.h; } if (m.seat === 0 && craftOf(m.type) === 'air' && !this.flewOnce) { this.flewOnce = true; this.say(state.how === 'touch' ? 'Hold Up until it lifts off. The left thumb flies and turns it.' : state.how === 'pad' ? 'RT lifts off, LT goes down. The left stick flies and turns it.' : 'Hold Space until it lifts off. Shift goes down, W and S fly, A and D turn.', 'info'); } }
  on_out(m) { this.traffic.leave(); this.drive = null; this.ride = null; this.sound.engine(null); this.sound.skid(0); Object.assign(this.walk, { x: m.x, z: m.z, h: m.h, y: m.y ?? standY(m.x, m.z, this.walk.y + 1.5), sp: 0, vx: 0, vz: 0, vy: 0, air: false }); this.fell = m.fell ? performance.now() + m.fell : 0; if (m.fell) this.sound.bump(6); set({ car: null }); }
  on_hold(m) { this.holding = m.on ? { t: performance.now(), s: m.s, act: m.act } : null; set({ hold: this.holding }); }
  on_hit() { set({ hitAt: performance.now() }); this.sound.bump(8); }
  on_desk(m) { set({ desk: m, deskDone: null, panel: 'desk' }); document.exitPointerLock?.(); }
  on_deskDone(m) { set({ deskDone: m, desk: null }); }
  on_case(m) { set({ case: m, cured: null, panel: 'case' }); document.exitPointerLock?.(); }
  on_cured(m) { set({ cured: m, case: null }); }
  on_record(m) { set({ record: m }); }
  on_medicine(m) { set({ medicine: m.n }); }
  on_org(m) { set({ org: m }); }
  on_inmates(m) { set({ inmates: m.list }); }
  on_tab(m) { set((s) => ({ tab: { ...s.tab, [m.app]: m.data } })); }
  on_down(m) { if (state.me?.downed) set((s) => ({ me: { ...s.me, downed: { ...m, at: performance.now() } } })); }
  on_held(m) { const w = this.who.get(m.id); if (w) { w.h = m.h || undefined; this.people.get(m.id)?.o.hold?.(m.h); if (m.id === this.you?.id) this.self?.hold?.(m.h); } }
  on_gov(m) { set({ gov: m }); }
  on_theory(m) { set({ theory: m.list, theoryDone: null, panel: 'licences' }); }
  on_theoryDone(m) { set({ theory: null, theoryDone: m, panel: 'licences' }); }
  on_bag(m) { set({ bag: m.bag, wear: m.wear }); }
  on_pins(m) { set({ pins: m.list, share: m.share }); }
  on_mapSee(m) { set({ mapSee: { people: m.people, cars: m.cars } }); }
  on_shops(m) { set({ shops: m.list }); this.rooms.shops = Object.fromEntries(m.list.map((s) => [s.id, s])); this.city.setShops(m.list); }
  on_shop(m) { set({ shop: m }); }
  on_trunk(m) { if (m.shut) { set({ trunk: null, ...(state.panel === 'trunk' && { panel: null, target: null }) }); return; } set({ trunk: m, ...(m.open && { panel: 'trunk', target: null }) }); if (m.open) document.exitPointerLock?.(); }
  on_ask(m) { set((s) => ({ asked: [...s.asked.filter((q) => q.id !== m.id), m] })); this.sound.call(); }
  on_askGone(m) { set((s) => ({ asked: s.asked.filter((q) => q.id !== m.id) })); }
  on_plea(m) { set({ plea: { ...m, left: m.ms } }); }
  on_deal(m) { set({ deal: m.on ? m : null }); if (m.on) document.exitPointerLock?.(); }
  on_power(m) { this.city.setOut(m.blocks); }
  on_dark(m) { this.dark = new Set(m.plots); }
  get carWeak() { return state.city?.carWeak; }
  on_belt(m) { if (state.car) set({ car: { ...state.car, belt: m.on } }); this.sound.click?.(); }
  on_cond(m) { if (this.drive && m.v === this.ride) { this.drive.tune(specOf(state.car.type, m.c, this.cars.get(m.v)?.harm, state.city?.carWeak, this.traffic.dry)); set({ car: { ...state.car, cond: m.c } }); } }
  // n: what is in the tank or the battery. null: nobody needs to fill up
  on_pumpAt(m) { set({ pumpAt: m }); } on_pump(m) { const was = state.pump; set({ pump: m.o }); if (m.o?.on && !was?.on) { set({ pumpDone: null }); this.sound.click(); } else if (was?.on && m.o && !m.o.on) this.sound.call(); else if (m.o?.on) this.sound.pump(m.o.kind === 'electric'); }
  on_pumpDone(m) { set({ pump: null, pumpDone: m }); this.sound.paid(); } on_pumpOpen(m) { set({ panel: 'pump', target: { st: m.st, bay: m.bay } }); }
  on_fuel(m) { if (m.v !== this.ride || !state.car) return; const dry = m.n === 0; set({ car: { ...state.car, fuel: m.n ?? undefined } }); if (this.drive && dry !== this.traffic.dry) { this.traffic.dry = dry; this.drive.tune(specOf(state.car.type, state.car.cond ?? 100, this.cars.get(m.v)?.harm, state.city?.carWeak, dry)); } }
  on_atm(m) { set({ atm: { i: m.i, k: performance.now() } }); if (m.i !== null) this.sound.call(); }
  // what a window shows and nothing else in the game needs: kept as it came, under its own name. `off` takes it away, `open` opens the window of that name
  shown({ t, open, off, ...m }) { set({ [t]: off ? null : m, ...(open && !state.me?.downed ? { panel: t, target: null } : off && state.panel === t ? { panel: null } : {}) }); if (open) document.exitPointerLock?.(); }
  // is that citizen within so many metres, in the same room?
  reach(id, r) { const p = this.people.get(Number(id)), a = p?.o?.root?.position, w = this.walk; return !!a && !!w && Math.hypot(a.x - w.x, a.z - w.z) <= r && Math.abs(a.y - (w.y ?? a.y)) < 2.5; }
  on_reception(m) { set({ reception: m }); }
  on_store(m) { set({ store: m }); }
  on_course(m) { this.army.on_course(m); } on_range(m) { this.army.on_range(m); } on_rangeHit(m) { this.army.on_rangeHit(m); } on_rangeBang(m) { this.army.on_rangeBang(m); } on_rangeDone(m) { this.army.on_rangeDone(m); } on_armyBoard(m) { set({ armyBoard: m }); }
  on_storeDone(m) { set({ storeDone: m }); this.sound.paid(); }
  on_ledger(m) { set({ ledger: m.list }); }
  // another dimension: the room is put up, everyone else disappears with the next picture from the server
  on_dim(m) {
    blink(); this.closeBuild(); this.inside?.dispose(); this.inside = null; for (const p of this.people.values()) p.o.dispose(); this.people.clear(); this.lampAt = -9; this.darkAt = -9; const hall = m.set === 'hall' ? { wing: m.wing, floor: m.floor, idx: [0, 1].map((d) => flatIdx(m.wing, m.floor, d)) } : null; if (hall) this.rooms.plates('hallway', hall.idx.map((i) => flatOf(i).no)); else if (m.dim) this.inside = isGarage(m.set) ? new GarageRoom(this, m) : new Inside(this, m);
    set({ dim: m.dim, house: null, houseName: null, near: null, hall, flat: m.set === 'flat' ? m.home ?? null : null, dimName: m.dim ? m.name : null, panel: ['room', 'hotel', 'lift', 'agency', 'homes'].includes(state.panel) ? null : state.panel });
  }
  // in or out of a house: the same place, only that nobody out there sees us now
  on_house(m) { set({ house: m.home ?? null, houseName: m.home !== null && m.home !== undefined ? m.name : null, near: null }); this.nearKey = null; }
  on_garage(m) { this.inside?.fill?.(m.list, m.level); this.nearKey = null; }
  on_lots(m) { set({ lots: m.list }); }
  on_homes(m) { set({ homes: m }); }
  on_agency(m) { set({ agency: m }); }
  on_way(m) { set({ waypoint: { x: m.x, z: m.z } }); toast(`The way to ${m.text === 'Your car' ? 'your car' : m.text} is on the map`); }
  on_mark(m) { this.pin = { ...m, until: performance.now() + 90000 }; }
  on_s(m) {
    const seen = new Set(); this.taskAt = m.g;
    const here = this.net ? this.net.now() : m.now; for (const [id, x, y, z, h, a, car, seat, age = 0] of m.p) { seen.add(id); let p = this.people.get(id); if (!p) { const w = this.who.get(id); if (!w) continue; p = { o: new Person(this.people3, w.look, clothesFor(w)), k: new Trail() }; p.o.hold(w.h); this.tag(p, w); this.scene.add(p.o.root); this.people.set(id, p); } p.k.add(m.now, age, here, { x, y, z, h }); p.a = a; p.car = car; p.seat = seat; }
    for (const [id, p] of this.people) if (!seen.has(id)) { p.o.dispose(); this.people.delete(id); }
    seen.clear(); for (const [id, type, color, x, z, h, v, st, siren, d, r, owner, cond, dents, y, garage, open, harm, age] of m.v) { seen.add(id); let c = this.cars.get(id); if (!c) { c = { o: this.cars3.make(CAR_SPEC[type].style, LIVERY[type] || CAR_COLORS[color], { text: garage ? plateOf(garage) : `TC ${String(1 + (id % 9)).padStart(2, '0')} G ${String(id % 10000).padStart(4, '0')}`, yellow: PAID.has(type) }), type }; this.scene.add(c.o.root); this.cars.set(id, c); } this.traffic.row(c, m.now, x, z, h, v, st, siren, d, dents, y, open, harm, age, here); c.health = cond * 10; c.cond = cond; c.d = d; c.o.driven = !!d; c.r = r; c.owner = owner; c.garage = garage; }
    for (const [id, c] of this.cars) if (!seen.has(id)) { c.o.dispose(); this.cars.delete(id); }
  }
  tag(p, w) { p.tag?.removeFromParent(); p.tag = nameTag(`${w.mayor ? 'Mayor ' : ''}${w.name}${p.talking ? '  \u25CF' : ''}`, w.id, p.talking ? '#7fe0a0' : w.mayor ? '#ffd35a' : w.team ? { red: '#ff8d73', blue: '#8dbcff' }[w.team] : w.dept ? deptColor(w.dept) : '#ffffff'); p.o.root.add(p.tag); }
  bubble(o, text) { o.bub?.removeFromParent(); const s = nameTag(text.length > 42 ? `${text.slice(0, 41)}…` : text, '', '#ffffff'); s.position.y = 2.32; o.root.add(s); o.bub = s; clearTimeout(o.bt); o.bt = setTimeout(() => s.removeFromParent(), 6000); }

  /* ---------- homes near us ---------- */
  block(i, j, on) { const ids = plotsOfBlock(i, j).filter((n) => !on || n < openPlots()); if (on) { const want = []; for (const idx of ids) if (!this.homes.has(idx)) { const h = new HomeView({ scene: this.scene, mats: this.mats, furn: this.furn, trees: this.trees, idx, jobs: this.jobs }); h.onBuilt = (n, on) => this.city.setBuilt(n, on); this.homes.set(idx, h); want.push(idx); } if (want.length) this.askPlots(want); } else for (const idx of ids) { if (this.build && idx === this.build.idx) continue; this.homes.get(idx)?.dispose(); this.homes.delete(idx); } }
  askPlots(ids) { this.net?.send({ t: 'plots', ids }); }

  /* ---------- input ---------- */
  key(code, down) {
    this.keys[code] = down; if (code === 'KeyT' && this.voice.on) this.voice.push(down); if (!down) { if (code === 'KeyE' && this.eHold) { this.eHold = false; this.net.send({ t: 'hold', on: false }); } return; }
    if (down && state.how === 'keys' && state.asked.length && (code === 'KeyY' || code === 'KeyN') && !this.build && answer(this, code === 'KeyY')) return;
    if (this.army.aim) { this.army.key(code); return; }
    if (this.build) { if (code === 'KeyB') this.closeBuild(); else if (!this.build.key(code) && code === 'Escape') this.closeBuild(); return; }
    if (code === 'KeyZ') this.handsOrCuffs(); else if (code === 'KeyE') this.use('E'); else if (code === 'KeyF') this.use('F'); else if (code === 'KeyG' && state.car?.seat === 0) { const c = this.cars.get(this.ride), on = !c?.siren; this.net.send({ t: 'siren', on }); set({ car: { ...state.car, siren: on } }); } else if (code === 'KeyB') this.openBuild(); else if (code === 'KeyO') flipCoords(); else if (code === 'KeyN') this.takeNearest(); else if (code === 'KeyY' && state.near?.part && !this.ride) this.net.send(this.inside ? { t: 'garageDoor', id: state.near.part.id, n: state.near.part.n } : { t: 'door', v: state.near.part.id, n: state.near.part.n }); else if (code === 'KeyU' && this.ride) this.net.send({ t: 'belt', on: !state.car?.belt }); else if (['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(code)) this.emote = null;
  }
  on_fence(m) { setFence(m.id, m.broken); }
  takeNearest() { if (!state.me?.dept || state.me.task || this.down) return; const a = nearestCall(state, this.drive || this.walk); if (a) this.net.send({ t: 'take', id: a.q.id }); else this.say('No open call for you right now'); }
  use(k) { const n = state.near; if (this.down) { if (k === 'E' && !state.me.downed.called) this.net.send({ t: 'callMedic' }); return; } if (k === 'F') { if (this.ride) this.net.send({ t: 'exit' }); else if (n?.car) this.net.send(n.car.send || { t: 'enter', v: n.car.id }); return; } if (!n?.e) return; if (n.e.kick) this.kick(); else if (n.e.hold) { this.eHold = true; this.net.send({ t: 'hold', on: true, ...(n.e.hold === true ? {} : n.e.hold) }); } else if (n.e.send) this.net.send(n.e.send); else if (n.e.panel) { set({ panel: n.e.panel, target: n.e.target ?? null }); document.exitPointerLock?.(); } }
  bag() { return state.bag; }
  // the same key for both sides of an arrest: an officer puts handcuffs on whoever stands closest, everybody else puts their hands up
  handsOrCuffs() {
    const s = state.me; if (!s || this.ride || this.inside || s.cuffed || s.jail) return; if (!(isLaw(s.dept) && s.org?.rights.includes('arrest'))) { if (this.emote === 'handsup') this.emote = null; else this.play('handsup'); return; }
    if (s.escort) { this.net.send({ t: 'lead', on: !!s.captive?.stay }); return; } let id = null, b = 3; for (const [k, p] of this.people) { const d = p.o.root.position.distanceTo(this.self.root.position); if (!p.car && d < b) { b = d; id = k; } } if (id === null) toast('Nobody is close enough'); else this.net.send({ t: 'hold', on: true, k: 'arrest', id });
  }
  play(e) { if (this.ride) return; this.emote = e; this.net.send({ t: 'emote', e }); }
  look(dx, dy) { if (this.build) { this.build.turn(dx, dy); return; } if (this.army.aim) { this.army.turn(dx, dy); return; } this.yaw -= dx * 0.0024; this.pitch = Math.max(-0.35, Math.min(1.2, this.pitch + dy * 0.0021)); const t = performance.now(); this.nudge = Math.min(30, (this.nudge || 0) * Math.exp(-(t - (this.nudged || 0)) / 250) + Math.hypot(dx, dy)); this.nudged = t; if (!this.ride || this.nudge > 9) this.looked = t; } // a hand resting on the mouse must not hold the camera while driving
  wheel(d) { if (this.build) this.build.zoom(d); else this.dist = Math.max(1.6, Math.min(11, this.dist * (d > 0 ? 1.12 : 0.89))); }
  openBuild() {
    if (this.ride || this.down) return; if (this.inside?.idx && state.plots[this.inside.idx]?.build) { document.exitPointerLock?.(); this.build = new Builder(this, this.inside.idx); set({ panel: null }); this.build.tell(); return; } if (state.dim) { this.say(this.inside?.idx ? 'Only whoever lives here can furnish it' : 'Go outside first', 'bad'); return; } const w = this.walk, at = plotAt(w.x, w.z), all = (state.me?.plots || []).map((q) => q.idx), own = all.filter((i) => !isFlat(i)), mate = (state.me?.homes || []).some((h) => h.plot === at && h.build), idx = mate || own.includes(at) ? at : own.length ? own.map((i) => [Math.hypot(w.x - plotInfo(i).x, w.z - plotInfo(i).z), i]).sort((a, b) => a[0] - b[0])[0][1] : null;
    if (idx === null && all.length) { this.say('Go into your flat to furnish it', 'bad'); return; } if (idx === null) { document.exitPointerLock?.(); set({ panel: 'homes', target: 'lots' }); return; } const p = plotInfo(idx); if (Math.hypot(w.x - p.x, w.z - p.z) > 40) { this.say(`Go to your plot to build: ${p.address}`, 'bad'); return; } document.exitPointerLock?.(); this.build = new Builder(this, idx); set({ panel: null }); this.build.tell(); }
  closeBuild() { if (!this.build) return; this.build.close(); this.build = null; set({ build: null }); }

  /* ---------- smooth frames ---------- */
  usePace() {
    const s = STEPS[this.pace.step], q = this.q; this.shadowEvery = s.shadow; this.renderer.shadowMap.autoUpdate = s.shadow === 1; if (this.sky) { const on = q.shadow > 0 && s.shadow > 0; if (this.sky.sun.castShadow !== on) this.sky.sun.castShadow = on; }
    if (this.lens) this.lens.on = this.pace.step < 2; // the glow, the beams and the blur go before the picture gets much coarser
    if (this.city) this.city.reach = q.reach * (this.pace.step > 2 ? 0.75 : 1); // the last thing to give up: how far the streets reach
    this.ratio = q.ratio * s.ratio; if (this.w) this.resize(this.w, this.h);
  }
  // while the loading screen is up: everything that would stop the picture later is done now. One thing per frame
  warmUp() {
    this.warm ||= this.warming(); const end = performance.now() + 40; let r; do r = this.warm.next(); while (!r.done && performance.now() < end); if (!r.done) { set({ loading: Math.min(99, 80 + r.value * 19) }); return; }
    this.ready = true; this.city.soft = true; this.pace.n = this.pace.sum = 0; set({ loading: 100 });
  }
  *warming() {
    while (!this.jobs.run(30) || this.cars3.waiting) yield 0; const names = this.mats.all(), t0 = performance.now(); this.city.herd.ready(); for (const n of names) { this.mats.get(n); } yield 0.05;
    let air = false; this.sky.ready.then(() => { air = true; }, () => { air = true; }); while ((!air || this.mats.waiting()) && performance.now() - t0 < 12000) yield 0.1; // pictures still on their way
    while ((!this.self?.mesh || this.people3.waiting) && performance.now() - t0 < 6000) yield 0.1; // you, dressed
    let there = false; this.far.ready.then(() => { there = true; }); while (!there && performance.now() - t0 < 12000) yield 0.1; while (this.far.steps && !this.far.work(12)) yield 0.1;
    const tex = [...this.mats.tex.values(), ...(this.far.pic ? [this.far.pic] : [])]; for (const [i, t] of tex.entries()) { if (t.image?.width || t.image?.data) this.renderer.initTexture?.(t); yield 0.1 + (0.4 * i) / tex.length; }
    // one small shape of every material, so that its program is built. Once with the lamps of the night, once without
    const g = new THREE.Group(), tri = new THREE.PlaneGeometry(0.01, 0.01), n = tri.attributes.position.count; tri.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); const soft = mark(tri.clone()); for (const name of names) { const m = new THREE.Mesh(tri, this.mats.get(name)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); const b = m.clone(); b.receiveShadow = false; g.add(b); const c = new THREE.Mesh(soft, twin(m.material)); c.receiveShadow = true; c.frustumCulled = false; g.add(c); } if (this.people3.near) g.add(this.people3.speck()); g.position.copy(this.cam.position); g.position.y -= 40; this.scene.add(g);
    for (const [i, t] of ['hatch', 'suv'].entries()) { const c = this.cars3.make(t, '#888888', { text: 'TC 01 AA 0001' }); c.root.position.set(i * 3, 0, 0); c.show?.(i ? 2 : 1); if (c.halo) c.halo.visible = c.pool.visible = true; g.add(c.root); } const was = this.nights.visible, off = []; this.scene.traverse((m) => { if (m.frustumCulled && (m.isMesh || m.isPoints)) { m.frustumCulled = false; off.push(m); } }); yield 0.55;
    for (const on of [true, false]) { this.nights.visible = on; this.renderer.compile?.(this.scene, this.cam); this.renderer.compile?.(this.far.scene, this.cam); yield on ? 0.65 : 0.8; this.far.light(this.sky); if (on && this.far.lamps) this.far.lamps.visible = true; this.show(0.016, this.walk, false); this.show(0.016, this.walk, false); yield on ? 0.75 : 0.95; }
    for (const m of off) m.frustumCulled = true; this.nights.visible = was; g.removeFromParent(); tri.dispose();
  }
  /* ---------- every frame ---------- */
  // the small studio for the mirror and for portraits. It is built when somebody needs it first, and stays
  studio() { return (this.studio3 ||= this.people3.near ? new Booth({ renderer: this.renderer, people: this.people3 }) : null); }
  mirror(on) { if (on) { this.keys = {}; this.booth = this.studio(); return this.booth; } this.booth?.leave(); this.booth = null; return null; }
  resize(w, h) { this.w = w; this.h = h; this.renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, this.q.ratio) * (this.ratio / this.q.ratio)); this.renderer.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); if (this.city) this.city.tall = h * this.renderer.getPixelRatio(); }
  start() { let last = performance.now(), n = 0, at = last; const loop = (now) => { this.raf = requestAnimationFrame(loop); if (this.pace.frame(now - last) && this.ready) { this.usePace(); const p = { ...state.pace, [this.quality]: this.pace.step }; set({ pace: p, step: this.pace.step }); try { localStorage.setItem('tc_pace', JSON.stringify(p)); } catch { /* private window */ } } const dt = Math.min(0.1, (now - last) / 1000); last = now; n++; if (now - at > 1000) { if (Math.abs(state.fps - n) > 3 || state.readout) set({ fps: n, slowest: Math.round(this.pace.worst), work: this.work && { ...this.work }, step: this.pace.step }); this.work = { game: 0, draw: 0 }; n = 0; at = now; } try { this.frame(dt); } catch (e) { oops('picture', e); } }; this.raf = requestAnimationFrame(loop); }
  stop() { cancelAnimationFrame(this.raf); faces.get = null; this.booth = null; this.studio3?.dispose(); this.people3.dispose(); this.voice.off(); this.lens?.dispose(); this.pond?.dispose(); this.sky.heaven.dispose(); this.net?.close(); this.sound.c?.close(); this.renderer.dispose(); }
  frame(dt) {
    const t0 = performance.now(); this.t += dt; this.pad?.update(dt); if (!this.walk) return; const server = (this.net ? this.net.now() : Date.now()) / 1000, now = server * 1000; this.move(dt); const me = this.drive || this.walk;
    if (this.ride && !this.drive) this.along();
    // the streets ahead are prepared before we get there: `soon` is where we are in a few seconds
    const v = this.drive ? this.drive.v : 0, soon = Math.abs(v) > 4 ? [me.x + Math.sin(me.h) * v * 2.4, me.z + Math.cos(me.h) * v * 2.4] : null, all = this.city.update(me.x, me.z, this.ready ? 0 : 3, soon);
    if (this.ready) { const here = this.city.blocks.has(`${Math.round(me.x / P)},${Math.round(me.z / P)}`); this.jobs.run(here ? 3 : 12, here ? 8e5 : 4e6); } else if (!all) set({ loading: Math.min(80, 80 * (this.city.blocks.size / this.city.wants)) }); else this.warmUp(server);
    this.inside?.update(dt); this.others(dt, now); if (this.ride && !this.drive) this.along(); this.city.animate(server); if (this.ready) this.rooms.update(this.t, dt, this.city.blocks, me.x, me.z, [...(this.ride ? [] : [this.walk]), ...[...this.people.values()].filter((p) => !p.car).map((p) => p.o.root.position)]); for (const f of this.callFx.values()) f.update?.(this.t);
    const hour = this.build?.day ? 11 : this.hourFix ?? state.city?.hour ?? (this.came ? dawn(dayTime(server), server - this.came) : dayTime(server)); if (this.build) this.build.camera(this.cam, dt, this.keys); else if (this.army.aim) this.army.view(this.cam, dt); else this.camera(dt); this.city.look(this.cam, dt); this.sky.update(hour, this.build ? { x: this.build.info.x, y: this.build.y, z: this.build.info.z } : me, this.t); this.far.light(this.sky); this.cars3.frame(); this.inside?.glow?.(this.sky); if (this.far.steps && this.ready) this.far.work(1.5); if (Math.abs((this.wasNight ?? -1) - this.sky.night) > 0.01) { this.wasNight = this.sky.night; this.mats.setNight(this.sky.night); this.cars3.setNight(this.sky.night); this.trees.setNight(this.sky.night); }
    this.lights(me); this.ball.update(dt); for (const s of this.stages.values()) s.update(server, this.sky.night); this.sound.music(this.party || 0, server); this.voice.update(); this.build?.update(this.cam); this.homesNear(dt, me); this.markers(me);
    if (this.t - (this.slow || -1) > 0.15) { this.slow = this.t; this.look4(me, hour); this.stagesNear(me); }
    if (this.t - this.sent >= 0.1) { this.sent = Math.max(this.sent + 0.1, this.t - 0.05); this.tellServer(); } // ten times a second on average, whatever the frame rate
    this.people3.tick(); const t1 = performance.now(); if (this.shadowEvery > 1) this.renderer.shadowMap.needsUpdate = (this.n = (this.n || 0) + 1) % this.shadowEvery === 0; if (this.booth) this.booth.frame(dt, this.w, this.h); else this.show(dt, me, this.cam.position.z > 4600); if (this.work) { this.work.game = Math.max(this.work.game, t1 - t0); this.work.draw = Math.max(this.work.draw, performance.now() - t1); }
  }
  // the city through the lens (engine/lens.js), or straight on the screen. away: inside a room outside the city
  show(dt, me, away) {
    if (this.pond) this.pond.update(this.cam, dt, (c) => this.far.paint(this.renderer, this.scene, c), !away && !this.inside && this.pace.step < 1); // the first thing to go when the device can't keep up
    const draw = () => this.far.paint(this.renderer, this.scene, this.cam, away), L = this.lens; if (!L) return draw(); L.still = !state.blur || away || !!this.build; let own = null;
    if (L.blur) { const car = this.ride && this.cars.get(this.ride)?.o.root; own = this.ownBox ||= { m: new THREE.Matrix4(), box: new THREE.Vector3() }; if (car) { const [w, l] = CAR_SIZE[state.car?.type] || [1.9, 4.6]; car.updateWorldMatrix(true, false); own.m.copy(car.matrixWorld); own.box.set(w / 2 + 0.25, 3, l / 2 + 0.3); } else { own.m.makeTranslation(me.x, (me.y || 0) + 1, me.z); own.box.set(0.8, 1.3, 0.8); } }
    L.paint(draw, this.cam, this.sky, dt, own);
  }
  move(dt) {
    const k = this.keys, q = this.stick, lim = (v) => Math.max(-1, Math.min(1, v)), s = lim((k.KeyA || k.ArrowLeft ? 1 : 0) - (k.KeyD || k.ArrowRight ? 1 : 0) - (this.drive ? q.x * Math.sqrt(Math.abs(q.x)) : q.x)); let f = lim((k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) + (this.drive ? 0 : q.y)); let lift = 0; if (this.drive?.craft === 'air') { f = lim(f + q.y); lift = lim((k.Space ? 1 : 0) - (k.ShiftLeft || k.ShiftRight ? 1 : 0) + (q.gas ?? 0)); } else if (this.drive && q.gas !== null) f = lim(q.gas); if (q.x || q.y) this.emote = null;
    const st = state.me?.staff, far = st?.watch && this.people.get(st.watch.id)?.o.root.position; if (st?.watch) { if (far) Object.assign(this.walk, { x: far.x, y: far.y, z: far.z, sp: 0, vx: 0, vz: 0, vy: 0, air: false }); return; } // the eyes of somebody who watches are with the other person
    if (st?.fly && !this.ride && !this.inside && !this.build && !this.down) { fly(this.walk, dt, f, s, this.yaw, this.pitch, k); return; }
    if (state.me?.frozen) { f = 0; if (!this.drive) { this.walk.sp = 0; return; } this.traffic.drive(dt, 0, 0, true); return; }
    if (this.drive) { this.traffic.drive(dt, this.build ? 0 : f, this.build ? 0 : s, !!k.Space && !lift, lift); this.yaw = this.chase.yaw(this.yaw, this.drive, dt, performance.now() - this.looked < 900); return; }
    const lead = state.me?.cuffed && this.people.get(state.me.cuffed); if (lead && !this.ride) { const r = lead.o.root, w = this.walk, h = r.rotation.y, x = r.position.x - Math.sin(h) * 1.1 + Math.cos(h) * 0.4, z = r.position.z - Math.cos(h) * 1.1 - Math.sin(h) * 0.4, d = Math.hypot(x - w.x, z - w.z); w.sp = Math.min(6.4, d / Math.max(dt, 0.02)); const f = Math.min(1, 9 * dt); w.x += (x - w.x) * f; w.z += (z - w.z) * f; w.y = r.position.y; w.h = lerpA(w.h, h, f); w.sp = Math.min(6.4, (d * f) / Math.max(dt, 0.001)); return; }
    if (this.inside && !this.down && !this.build) { const m = Math.hypot(f, s), l = Math.max(1, m), sin = Math.sin(this.yaw), cos = Math.cos(this.yaw), stay = this.holding || !m; this.inside.step(this.walk, dt, stay ? { x: 0, z: 0 } : { x: (sin * f + cos * s) / l, z: (cos * f - sin * s) / l }, !!(k.ShiftLeft || k.ShiftRight) || Math.hypot(q.x, q.y) > 0.96, !!k.Space); this.foot = (this.foot || 0) + this.walk.sp * dt; if (this.foot > 0.78 && !this.walk.air) { this.foot = 0; this.sound.step(false); } return; }
    if (this.ride || this.build || this.down || this.army.aim || this.fell > performance.now()) { this.walk.step(dt, { x: 0, z: 0 }, false, false, this.homes); return; }
    const weak = state.me?.weak > 0, m = Math.hypot(f, s), l = Math.max(1, m), run = !weak && (!!(k.ShiftLeft || k.ShiftRight) || Math.hypot(q.x, q.y) > 0.96), sin = Math.sin(this.yaw), cos = Math.cos(this.yaw); // the camera looks along (sin, cos)
    const w = { x: ((sin * f + cos * s) / l) * (f || s ? 1 : 0), z: ((cos * f - sin * s) / l) * (f || s ? 1 : 0) }; if (weak) { w.x *= WEAK_PACE; w.z *= WEAK_PACE; } if (this.holding) { w.x = w.z = 0; } this.walk.step(dt, w, run, !!k.Space, this.homes, this.traffic.boxes(this.walk)); if (this.walk.landed > 3.4) { this.dip = Math.min(0.22, this.walk.landed * 0.03); this.sound.step(true); }
    this.foot = (this.foot || 0) + this.walk.sp * dt; if (this.foot > (this.walk.sp > 3 ? 1.5 : 0.78) && !this.walk.air) { this.foot = 0; this.sound.step(!['road', 'deck'].includes(surface(this.walk.x, this.walk.z, this.walk.y + 0.3, FEET).kind)); }
  }
  disc1(p, o) { const out = []; this.discs(out, p, o); return out; }
  discs(out, p, o) { const L = o.T.L, r = o.T.W / 2; for (const q of [-(L / 2 - r), 0, L / 2 - r]) out.push({ x: p.x + Math.sin(o.root.rotation.y) * q, z: p.z + Math.cos(o.root.rotation.y) * q, r }); }
  moveName() {
    if (this.down) return 'down'; const fell = this.fell - performance.now(); if (fell > 0) return fell > FALLS.up ? 'down' : 'up'; if (this.army.aim) return 'aimlong'; const s = this.walk.sp; if (this.holding) return this.holding.act?.startsWith('Reviv') ? 'treat' : { aidbox: 'work', clinic: 'note', downed: 'treat', patrol: 'note', report: 'note', inspect: 'note', light: 'work', pothole: 'dig', debris: 'work', blaze: 'hose', parcel: 'work', leak: 'fix', powercut: 'work', meter: 'note', bins: 'sweep', border: 'note', tracks: 'kneel', fence: 'fix', beacon: 'work', crossing: 'note' }[this.calls.get(state.me?.task)?.kind] || 'work';
    if (state.me?.cuffed) return 'cuffed'; if (state.me?.weak > 0) return 'weak'; return s > 3.2 ? 'run' : s > 0.25 ? 'walk' : this.emote || 'idle';
  }
  // riding along: we are where the car is drawn in this very picture, or it would jump to and fro before our eyes
  along() { const c = this.cars.get(this.ride), r = c?.o.root; if (r && c.m) Object.assign(this.walk, { x: r.position.x, z: r.position.z, h: r.rotation.y, y: r.position.y }); }
  others(dt, now) {
    if (this.self) { const w = this.walk; const c = this.cam.position; this.self.root.visible = !this.ride && !this.build && !this.army.aim && !state.me?.staff?.watch && this.dist > 0.9 && Math.hypot(c.x - w.x, c.y - w.y - 1.5, c.z - w.z) > (state.panel ? 2.4 : 0.8); // a wall can push the camera right behind your head: then it would fill the picture
      this.self.root.position.set(w.x, w.y + this.soles(this, w.x, w.z, dt), w.z); this.self.root.rotation.y = w.h; const a = this.moveName(), o = this.self; if (a !== o.a && a !== o.once) o.play(a); o.air = w.air && w.off > 0.12; if (this.voice.level !== undefined) o.speak(this.voice.level); this.self.update(dt, w.sp); }
    const crowd = (p, vis) => { const s = p.k; if (!s.b.length) return; s.step(now, dt); const r = p.o.root, d = Math.hypot(r.position.x - s.x, r.position.z - s.z); p.sp = THREE.MathUtils.damp(p.sp || 0, dt > 0 ? Math.min(8, d / dt) : 0, 9, dt); r.position.set(s.x, this.inside ? s.y + this.inside.y : s.y + this.soles(p, s.x, s.z, dt), s.z); r.rotation.y = s.h; r.visible = vis; const a = p.a, gy = standY(s.x, s.z, s.y + 0.4); if (Math.abs(s.y - (p.y0 ?? s.y)) > dt * 1.6) p.fell = now; p.o.air = !this.inside && s.y > gy + 0.25 && now - (p.fell ?? -1e9) < 220; /* at the top of a jump nobody moves up or down for a moment */ p.y0 = s.y; if (a !== p.o.a) p.o.play(a); if (vis) p.o.watch(this.cam, dt, p.sp); };
    for (const p of this.people.values()) crowd(p, !p.car);
    this.clerks.update(dt, this.walk); this.army.update(dt, this.drive || this.walk); this.sound.siren(this.traffic.others(dt));
    // on two wheels one is seen: the figures sit on what they ride, lean with it and hold the handlebar
    const c = this.cam.position; if (this.self) { const on = this.riding(this.self, this.ride, state.car?.seat || 0), p = this.self.root.position; this.self.root.visible = on ? Math.hypot(c.x - p.x, c.y - p.y - 1, c.z - p.z) > 1.1 : this.self.root.visible; } for (const p of this.people.values()) if (this.riding(p.o, p.car, p.seat)) { p.o.root.visible = true; p.o.air = false; p.o.watch(this.cam, dt, 0); }
  }
  // the paving of public places lies a little above the ground: shoes stand on it, not in it
  soles(o, x, z, dt) { if (this.inside) return 0; const up = paved(x, z); return (o.up = o.up === undefined ? up : o.up + (up - o.up) * Math.min(1, dt * 12)); }
  // how high the ground is below a foot of somebody whose shoes are at height y. What is solid around them is looked up again only after a few steps
  footing(x, z, y, o) {
    if (this.inside) return null; const w = (o.near3 ||= { x: 1e9, z: 0, t: 0, all: null }); if (Math.abs(x - w.x) > 0.7 || Math.abs(z - w.z) > 0.7 || this.t - w.t > 1) { w.x = x; w.z = z; w.t = this.t; w.all = around(x, z, this.homes, 1.6).filter((s) => !s.carOnly); }
    return floorY(x, z, y, this.homes, w.all) + paved(x, z);
  }
  riding(o, id, seat) { const c = id && this.cars.get(id), s = c && c.o.root.visible && c.o.seatOf?.(seat); if (!s) { if (o.rides) { o.rides = false; o.ride(null); o.root.rotation.set(0, o.root.rotation.y, 0); } return false; } const r = c.o.root; o.rides = true; o.ride(s); o.root.position.copy(r.position); o.root.rotation.set(r.rotation.x, r.rotation.y, r.rotation.z, 'YXZ'); return true; }
  camera(dt) {
    const d = this.drive, r = !d && this.ride, me = d || this.walk, what = this.ride && craftOf(state.car?.type), long = this.ride ? (CAR_SIZE[state.car?.type]?.[1] || 5) * (what === 'air' ? 1.9 : what ? 1.15 : 1) : 0, want = this.ride ? long * 0.75 + this.dist * 0.75 + (d ? this.chase.reach(d, dt) : 0) : this.dist, up = this.ride ? (what ? craft(state.car.type).tall * 0.72 + 0.4 : 1.5) : 1.52, home = !this.inside && !this.ride && this.indoors(me), inside = !!this.inside || home || (!this.ride && roomAt(me.x, me.z)); const p = this.pitch + (inside ? 0.16 : 0) + (what === 'air' ? 0.13 : this.ride ? -0.02 : 0) - (d ? this.chase.tilt(d, dt) : 0); if (r && performance.now() - this.looked > 900) this.yaw = lerpA(this.yaw, me.h, 1 - Math.exp(-3 * dt));
    const feel = d && this.chase.feel(d, dt, this.t, this.traffic.shake); const a = { x: me.x, y: (d ? d.y : r ? this.cars.get(this.ride)?.o.root.position.y ?? this.walk.y : this.walk.y) + up - (feel ? feel.drop : 0), z: me.z }; const dir = { x: -Math.sin(this.yaw) * Math.cos(p), y: Math.sin(p), z: -Math.cos(this.yaw) * Math.cos(p) }, side = this.ride || inside ? 0 : 0.38; a.x -= Math.cos(this.yaw) * side; a.z += Math.sin(this.yaw) * side; const L = home ? Math.min(want, 3.1) : inside ? Math.min(want, 4.2) : want, b = { x: a.x + dir.x * L, y: a.y + dir.y * L, z: a.z + dir.z * L }; if (!this.inside) for (const f of [0.35, 0.7, 1]) { const g = heightAt(a.x + (b.x - a.x) * f, a.z + (b.z - a.z) * f, a.y + 0.5) + 0.35, y = a.y + (b.y - a.y) * f; if (y < g) b.y += (g - y) / f; } const solids = this.inside ? [...this.inside.solids.filter((s) => s.y1 - s.y0 > 1.6), this.inside.lid] : around(me.x, me.z, this.homes, 16).filter((s) => !s.carOnly && s.y1 - s.y0 > (this.ride ? 2.4 : 1.6) && (this.ride ? Math.max(s.W, s.L) > 1.6 : s.W + s.L > 1.2)); /* while driving only walls and buildings matter: a pole, a tree or a fence that flies past must not pull the camera in */ if (home) for (const l of home.lids) { const b = turned(home.info, l); if (b.y1 > me.y + 1) solids.push(b); } if (!this.ride) for (const [id, c] of this.cars) { const q = c.o.root.position; if (Math.hypot(q.x - me.x, q.z - me.z) < 14) { const h = c.o.T.H || 1.5; for (const e of this.disc1(q, c.o)) solids.push({ x0: e.x - e.r, x1: e.x + e.r, z0: e.z - e.r, z1: e.z + e.r, y0: q.y, y1: q.y + h }); } } const f = Math.max(this.ride ? Math.min(1, (long * 0.5 + 1.1) / L) : 0.12, clearTo(a, b, solids) - 0.04), was = this.cf ?? 1; /* never into the car itself */ this.cf = this.ride ? THREE.MathUtils.damp(was, f, f < was ? 16 : 3, dt) : f < was ? f : THREE.MathUtils.damp(was, f, 5, dt); const y = THREE.MathUtils.damp(this.cy ?? a.y, a.y, d ? 14 - 7 * (d.loose || 0) : 14, dt); /* off the road the car moves in the picture, not the picture with the car */ this.cy = y;
    this.cam.position.set(a.x + (b.x - a.x) * this.cf, y + (b.y - a.y) * this.cf, a.z + (b.z - a.z) * this.cf); if (this.dip > 0.002) { this.cam.position.y -= this.dip; this.dip *= Math.exp(-9 * dt); } if (feel) { const s1 = Math.sin(d.h), c1 = Math.cos(d.h), cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), tx = a.x + s1 * feel.ahead + c1 * feel.side, tz = a.z + c1 * feel.ahead - s1 * feel.side; this.cam.position.x -= cy * feel.x; this.cam.position.z += sy * feel.x; this.cam.position.y += feel.y; this.cam.lookAt(tx - cy * feel.x * 0.4, y + feel.y * 0.4 + (d.pitch || 0) * feel.ahead * 0.6, tz + sy * feel.x * 0.4); this.cam.rotateZ(feel.lean); } else { const sk = this.traffic.shake; if (sk > 0.01) { this.cam.position.x += Math.sin(this.t * 71) * sk * 0.09; this.cam.position.y += Math.sin(this.t * 83 + 1) * sk * 0.09; } this.cam.lookAt(a.x, y, a.z); } const fov = feel ? feel.fov : 58; if (Math.abs(fov - this.cam.fov) > 0.1) { this.cam.fov = lerp(this.cam.fov, fov, Math.min(1, 4 * dt)); this.cam.updateProjectionMatrix(); }
  }
  // the home we are inside of, if there is a roof or a floor over our head
  indoors(me) { const idx = plotAt(me.x, me.z), h = idx >= 0 && this.homes.get(idx); if (!h || !h.pieces.length) return null; const [u, v] = toLocal(plotInfo(idx), me.x, me.z), f = h.shape.floors.some((q) => q.y < 7 && u > q.b[0] - 0.1 && u < q.b[2] + 0.1 && v > q.b[1] - 0.1 && v < q.b[3] + 0.1 && Math.abs(q.y + LAND + h.info.y - me.y) < 0.8 && q.y >= 0.1); return f && h.pieces.some((p) => { const k = ITEM[p.t].kind; if (k !== 'roof' && (k !== 'floor' || levelY(p.l) + LAND + h.info.y < me.y + 1)) return false; const b = box(p); return u > b[0] && u < b[2] && v > b[1] && v < b[3]; }) ? h : null; }
  homesNear(dt, me) { for (const [idx, h] of this.homes) { const far = Math.hypot(h.info.x - me.x, h.info.z - me.z), [u, v] = toLocal(h.info, this.walk.x, this.walk.z); h.update(dt, this.ride ? 99 : u, this.ride ? 99 : this.walk.y - LAND - h.info.y, v, far < this.q.homes || !!this.build); if (!(this.build && idx === this.build.idx)) h.show(9); } }
  lights(me) {
    const n = this.sky.night; if (this.dark && this.t - (this.darkAt ?? -9) > 1) { this.darkAt = this.t; for (const [idx, h] of this.homes) h.power(!this.dark.has(idx) && !this.city.out.has(`${h.info.i},${h.info.j}`)); if (this.inside?.idx) this.inside.power(!this.dark.has(this.inside.idx)); } if (this.t - (this.lampAt ?? -9) > 0.4) { this.lampAt = this.t; const l = n > 0.08 ? this.city.nearLamps(me.x, me.z, 5) : []; const home = []; for (const h of this.homes.values()) if (!h.off && Math.hypot(h.info.x - me.x, h.info.z - me.z) < 40) for (const q of h.lights) { const [x, z] = toWorld(h.info, q.x, q.z); home.push({ x, y: q.y + LAND + h.info.y, z, c: q.c, home: true }); } if (this.inside) home.length = 0; const room = this.inside ? this.inside.lamps : this.ride ? [] : this.rooms.lampsNear(me.x, me.z); if (room.length) { home.length = 0; home.push(...room); } home.sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z)); const fires = [...this.callFx.values(), ...this.stages.values()].filter((f) => f.light?.at && f.root.visible !== false).map((f) => ({ f, p: f.root.localToWorld(f.light.at.clone()) })).filter(({ p }) => Math.hypot(p.x - me.x, p.z - me.z) < 70).slice(0, 2).map(({ f, p }) => ({ x: p.x, y: p.y, z: p.z, c: f.light.color, src: f.light })), all = [...fires, ...home.slice(0, room.length ? 5 : l.length ? 3 : 5), ...l]; this.lamps.forEach((q, i) => { const s = all[i]; q.userData.on = !!s; if (!s) return; q.position.set(s.x, s.y, s.z); q.color.set(s.c || '#ffd49a'); q.userData.src = s.src; q.distance = s.src ? s.src.distance : s.room ? 17 : s.home ? 11 : 24; q.userData.k = s.room ? 19 : s.home ? 9 : 85; }); }
    const lit = n > 0.02 || (!this.ride && this.lamps.some((q) => q.userData.on)); if (lit !== this.nights.visible && this.ready) this.nights.visible = lit;
    for (const q of this.lamps) q.intensity = q.userData.on && q.userData.src ? (q.color.copy(q.userData.src.color), q.userData.src.intensity) : q.userData.on ? q.userData.k * (q.userData.k < 20 ? 0.35 + 0.65 * n : n) : 0;
    const c = this.drive; this.beams.forEach((b, i) => { b.intensity = c && n > 0.1 ? (c.craft === 'air' ? 320 : 90) * n : 0; if (!c) return; const L = CAR_SIZE[state.car.type][1] / 2, s = (i ? 1 : -1) * (isTwo(state.car.type) ? 0.04 : 0.65), sx = Math.sin(c.h), cx = Math.cos(c.h); b.position.set(c.x + sx * L + cx * s, c.y + 0.8, c.z + cx * L - sx * s); b.target.position.set(c.x + sx * (L + 20) + cx * s * 2, c.y + 0.2 + (c.craft === 'air' ? -13 : (c.pitch || 0) * 20), c.z + cx * (L + 20) - sx * s * 2); });
  }
  markers(me) {
    for (const k of this.marks) { const r = k.m.root; r.visible = !this.inside && Math.hypot(r.position.x - me.x, r.position.z - me.z) < 90 && !this.build; if (r.visible) k.m.update(this.t); }
    const c = this.calls.get(state.me?.task), pin = this.pin && performance.now() < this.pin.until && !this.ride && !this.holding && Math.hypot(this.pin.x - me.x, this.pin.z - me.z) > 4 && !(c && c.step) ? this.pin : null; let g = this.army.goal(); if (g) { /* the next point of the course goes first */ } else if (pin) g = pin; else if (c) g = this.callSpot(c); else if (state.me?.labour?.at) g = state.me.labour.at; else if (state.me?.term?.chore && !state.waypoint) g = state.me.term.chore.at; else if (state.me?.test && this.ride === state.me.test.car) g = state.me.test.next; else if (state.me?.race) g = state.me.race.next; else if (state.waypoint) g = state.waypoint; this.goalAt = g; this.goal.root.visible = !!g && !this.build && !this.inside; if (g) { const far = Math.hypot(g.x - me.x, g.z - me.z) > 9; this.goal.beam.visible = this.goal.pin.visible = far; this.goal.at(g.x, groundY(g), g.z); this.goal.update(this.t); } if (this.pin && (this.ride || !pin)) this.pin = null; if (state.waypoint && Math.hypot(state.waypoint.x - me.x, state.waypoint.z - me.z) < 6) set({ waypoint: null });
    const on = this.holding && c?.kind === 'blaze'; this.spray.root.visible = !!on; if (on) { const w = this.walk; w.h = Math.atan2(c.x - w.x, c.z - w.z); this.spray.update(this.t, { x: w.x + Math.sin(w.h) * 0.5, y: w.y + 1.15, z: w.z + Math.cos(w.h) * 0.5 }, { x: c.x, y: groundY(c) + 1.2, z: c.z }); }
  }
  callSpot(c) { const t = c.id === state.me?.task && this.taskAt; return t ? { x: t[0], y: t[2], z: t[1] } : spotOf(c); }
  // what can be done here with E and F
  look4(me, hour) {
    let e = null, car = null, part = null; const s = state.me, near = (q, r) => Math.hypot(q.x - me.x, q.z - me.z) <= r, c = this.calls.get(s?.task);
    if (this.army.aim || this.army.run) e = null; else if (this.inside && !this.down) { e = this.inside.offer(me); car = e?.drive || null; part = this.inside.part?.(me) || null; } else if (state.hall && !this.down) e = hallOffer(me, state);
    else if (!this.down && !this.build && s) {
      const st = c && TASKS[c.kind].steps[c.step]; const g = c && this.callSpot(c); if (st && !st.auto && near(g, st.r) && (!this.ride || st.car)) e = { label: st.act, hold: true };
      if (!e && this.drive && Math.abs(this.drive.v) < 1.5) { const v = this.cars.get(this.ride), o = v?.garage && bayAt(this.drive); if (o ? openTo(o.k, s.org?.id) : v?.garage && homeAt(this.drive, (s.plots || []).map((q) => q.idx)) !== null) e = { label: 'Put it into the garage', send: { t: 'carIn' } }; }
      if (!e && this.drive && Math.abs(this.drive.v) < 1.5 && state.car?.fuel !== undefined && state.car.fuel < 97) { const o = pumpOf(this.drive); if (o && suits(o.s, state.car.type)) e = { label: o.s.kind === 'charge' ? 'Get out and charge' : 'Get out and fill up', send: { t: 'pumpOut' } }; }
      if (!e && !this.ride) {
        if (s.dept === 'gov' && near(PLACES.gov.desk, 3.6)) e = { label: 'Take the next paper', send: { t: 'deskNext' } };
        if (!e && s.team && state.match?.state === 'play' && near(this.ball.to, 1.9)) e = { label: 'Kick the ball', kick: true };
        if (!e) e = pointNear(this, me, s, state);
        for (const d of Object.keys(DEPTS)) if (!e && near(PLACES[d].duty, d === 'courier' ? 4 : 2.6)) e = s.dept === d ? { label: `${DEPTS[d].name} desk`, panel: 'jobs' } : s.dept ? null : { label: isOrg(d) && s.org?.id !== d ? `${DEPTS[d].name}: how to join` : `Work here: ${DEPTS[d].role}`, panel: 'duty', target: d };
        if (!e) for (const k of ['dealer', 'showroom', 'airport', 'harbour']) if (near(PLACES[k].duty, k === 'airport' || k === 'harbour' ? 3.5 : 5)) e = { label: k === 'airport' ? 'Look at helicopters' : k === 'harbour' ? 'Look at boats' : 'Look at cars', panel: 'dealer', target: k };
        if (!e) { let b = 3; for (const [id, p] of this.people) { const d = p.o.root.position.distanceTo(this.self.root.position); if (!p.car && d < b) { b = d; const q = this.who.get(id); e = p.o.a === 'down' ? (s.dept === 'medical' || state.bag?.medikit > 0 ? { label: `Revive ${q?.name || 'them'}`, hold: { k: 'revive', id } } : { label: `${q?.name || 'Someone'} is knocked out. A medikit helps`, panel: 'person', target: id }) : (q?.wanted || p.o.a === 'handsup') && isLaw(s.dept) && s.org?.rights.includes('arrest') && !s.escort ? { label: `Handcuffs on ${q?.name || 'them'}`, hold: { k: 'arrest', id } } : { label: `${q?.name || 'Citizen'} (#${id})`, panel: 'person', target: id }; } } }
        let b = 4.6; for (const [id, q] of this.cars) { const p = q.o.root.position, d = Math.hypot(p.x - me.x, p.z - me.z) - q.o.T.L / 2 + 1.6 - (q.o.kind === 'boat' ? 2.5 : 0) + (Math.abs(p.y - me.y) > 3 ? 99 : 0), mine = q.owner === this.you.id || (q.garage && s.lent?.includes(q.garage)) || s.test?.car === id || (s.dept && mayDrive(s.dept, s.post, q.type, s.org?.rights)); if (d < b && state.house === null && (q.d ? !q.r : mine)) { b = d; car = { id, label: isTwo(q.type) ? (q.d ? 'Get on behind' : q.o.lying ? 'Pick it up and ride' : 'Ride') : q.d ? 'Get in as passenger' : 'Drive' }; } if (d < 3.4 && state.house === null && !this.inside) part = this.traffic.partNear(id, q, me, mine) || part; }
      }
    }
    if (part && part.n === bootOf(part.type) && e?.panel === 'trunk') part = null; // the lid opens with the window of the trunk
    const key = JSON.stringify([e, car, part]); if (key !== this.nearKey) { this.nearKey = key; set({ near: e || car || part ? { e, car, part } : null }); } const place = state.dim ? state.dimName || this.inside?.name : state.house !== null ? state.houseName : signName(roomAt(me.x, me.z)?.sign) || placeName(me.x, me.z), kmh = this.drive ? Math.round(Math.abs(this.drive.v) * 3.6) : null; if (place !== state.place || Math.abs(hour - state.hour) > 0.016 || kmh !== state.kmh) set({ place, hour, kmh });
  }
  tellServer() { if (!this.net || this.down || state.me?.cuffed || state.me?.staff?.watch) return; const d = this.drive, w = this.walk; if (this.ride && !d) return; if (d) this.net.send({ t: 'mv', v: 1, x: +d.x.toFixed(2), y: +d.y.toFixed(2), z: +d.z.toFixed(2), h: +(d.h % 6.28319).toFixed(3), sp: +d.v.toFixed(2), ts: Math.round(this.net.now()), st: +(d.steer / 0.45).toFixed(2), ...(d.skid > 0.45 && { k: 1 }) }); else this.net.send({ t: 'mv', x: +w.x.toFixed(2), y: +(w.y - (this.inside?.y || 0)).toFixed(2), z: +w.z.toFixed(2), h: +(w.h % 6.28319).toFixed(3), a: this.moveName(), sp: +w.sp.toFixed(2), ts: Math.round(this.net.now()) }); }
}
const PAID = new Set(['taxi', 'bus', 'auto', 'courier', 'minitruck', 'lorry', 'school']); // yellow number plates
const LIVERY = { police: '#17191d', police_fast: '#17191d', police_bike: '#f2f3f1', police_van: '#1d2c4a', fib_suv: '#0f1012', fib_car: '#14161a', doctor: '#f2f3f1', heli_police: '#14264a', heli_doctor: '#e9ebea', heli_army: '#4a5233', boat_police: '#e9ebea', taxi: '#e2b21a', utility: '#2f6f8f', gov: '#1e1e22', courier: '#e8e8e4', school: '#e0a51c' };
export { SPAWN };
