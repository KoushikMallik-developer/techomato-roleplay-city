// Keeps the picture smooth: watches how long frames take, and turns the costly things down a step when they take too long.
export const STEPS = [
  { ratio: 1, shadow: 1 }, // as chosen in the settings
  { ratio: 0.85, shadow: 1 },
  { ratio: 0.72, shadow: 2 }, // shadows are drawn every second frame
  { ratio: 0.6, shadow: 3 },
  { ratio: 0.5, shadow: 0 }, // no shadows
];
export class Pace {
  constructor({ step = 0, goal = 50, on = true } = {}) { Object.assign(this, { step: Math.max(0, Math.min(STEPS.length - 1, step)), goal, on, n: 0, sum: 0, slow: 0, max: 0, good: 0, wait: 30, recent: [], last: 0, idle: 0 }); }
  // ms: the time since the last frame. Returns true when the step has changed
  frame(ms) {
    if (ms > 1000) { this.n = this.sum = this.slow = 0; return false; } // the tab was in the background
    this.n++; this.sum += ms; if (ms > this.max) this.max = ms; if (ms > 34) this.slow++; if (this.sum < 1000) return false;
    const fps = (this.n * 1000) / this.sum; this.last = fps; this.recent.push(this.max); if (this.recent.length > 10) this.recent.shift(); const bad = fps < this.goal; this.n = this.sum = this.slow = this.max = 0;
    if (!this.on) return false;
    this.low = bad ? (this.low || 0) + 1 : 0; this.good = fps > this.goal + 5 ? this.good + 1 : 0;
    if (this.low >= 3 && this.step < STEPS.length - 1) { this.low = 0; this.good = 0; if (this.tried) { this.wait = Math.min(600, this.wait * 3); this.tried = false; } this.step++; return true; }
    if (this.good >= this.wait && this.step > 0) { this.good = 0; this.tried = true; this.step--; return true; } // try better again, and wait longer if that was too much
    return false;
  }
  get worst() { return Math.max(0, this.max, ...this.recent); } // the slowest frame of the last ten seconds
}
