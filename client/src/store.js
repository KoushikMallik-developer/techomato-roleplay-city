// One small shared state between the game loop and the screens.
import { useSyncExternalStore } from 'react';
const subs = new Set();
export const state = { steps: 0, coords: localStorage.getItem('tc_coords') === '1', house: null, houseName: null, trunk: null, plea: null, me: null, you: null, city: null, people: {}, calls: {}, chat: [], tab: {}, toasts: [], panel: null, near: null, hold: null, car: null, build: null, place: '', hour: 12, paid: null, desk: null, deskDone: null, notices: [], announce: null, bye: 'You signed in somewhere else, so this window has stopped.', rules: [], account: null, ledger: null, link: 'off', loading: 0, plots: {}, fps: 0, quality: localStorage.getItem('tc_quality') || (globalThis.matchMedia?.('(pointer: coarse)').matches ? 'low' : 'medium'), sound: localStorage.getItem('tc_sound') !== 'off', auto: localStorage.getItem('tc_auto') !== 'off', readout: localStorage.getItem('tc_readout') === 'on', pace: JSON.parse(localStorage.getItem('tc_pace') || '{}'), slowest: 0, step: 0, locked: false, how: 'keys', target: null, events: [], voice: { can: false, on: false, talkers: [] }, help: !localStorage.getItem('tc_seen'), keysShown: localStorage.getItem('tc_keys') !== 'off' };
export function set(p) { Object.assign(state, typeof p === 'function' ? p(state) : p); snap = { ...state }; subs.forEach((f) => f()); }
let snap = { ...state };
export const useStore = (pick) => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => pick(snap));
let n = 0;
export function toast(text, kind = 'info') { const id = ++n; set((s) => ({ toasts: [...s.toasts.slice(-3), { id, text, kind }] })); setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), kind === 'call' ? 7000 : 5200); }
