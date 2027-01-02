// A question from another citizen that waits for a yes or a no.
import { state, set } from './store.js';
export const answer = (g, ok) => { const [q] = state.asked; if (!q) return false; g.net.send({ t: 'askSay', id: q.id, ok }); set({ asked: state.asked.slice(1) }); return true; };
