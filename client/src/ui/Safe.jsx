// A fence round one part of the screen. When something inside breaks, only that part goes away: a window closes with a word about it, a part of the play screen comes back after a few seconds.
import React from 'react';
import { set, toast } from '../store.js';
import { oops } from '../oops.js';

export class Safe extends React.Component {
  constructor(p) { super(p); this.state = { bad: false }; this.n = 0; }
  static getDerivedStateFromError() { return { bad: true }; }
  componentDidCatch(e) {
    const { name, window: win } = this.props; oops(name, e);
    if (win) { set({ panel: null, target: null, near: null }); toast('That window had a problem and closed. Everything else goes on.', 'bad'); } else if (++this.n < 6) this.again = setTimeout(() => this.setState({ bad: false }), 1500 * 2 ** this.n);
  }
  componentDidUpdate(was) { if (was.name !== this.props.name && this.state.bad) this.setState({ bad: false }); }
  componentWillUnmount() { clearTimeout(this.again); }
  render() { return this.state.bad ? null : this.props.children; }
}
// every part of a list in a fence of its own
export const safely = (l) => l.map(([name, part]) => <Safe key={name} name={name}>{part}</Safe>);
