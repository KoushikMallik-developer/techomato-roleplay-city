// The open calls a citizen on duty may take, and the nearest of them.
import { TASKS } from '../../shared/jobs.js';
export const mineToTake = (s) => (s.me?.dept && !s.me.task ? Object.values(s.calls).filter((q) => q.dept === s.me.dept && !q.taken && TASKS[q.kind] && (!TASKS[q.kind].post || TASKS[q.kind].post === s.me.post)) : []);
export const openCalls = (s) => mineToTake(s).length;
export const nearestCall = (s, w) => mineToTake(s).reduce((a, q) => { const d = w ? Math.hypot(q.x - w.x, q.z - w.z) : 0; return !a || d < a.d ? { q, d } : a; }, null);
