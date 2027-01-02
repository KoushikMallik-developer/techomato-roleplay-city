// The lift to the landing place on the roof, for the team on duty. Down goes everybody who is up there, for instance after a flight.
import { PLACES } from '../../shared/city.js';
import { need } from './util.js';

const TOPS = ['medical', 'police', 'fbi'].map((org) => ({ org, ...PLACES[org].roof })), near = (p, q) => Math.hypot(p.x - q.x, p.z - q.z) < 2.6 && Math.abs(p.y - q.y) < 1.5;
export default {
  actions: {
    roof(p) {
      need(!p.dim && !p.car && !p.cuffed && !p.escort && !(p.jail > 0), 'Not right now'); const up = TOPS.find((r) => near(p, r.up)), down = TOPS.find((r) => near(p, r.top)), r = up || down; need(r, 'Go to the lift'); need(down || p.dept === r.org, 'Only for the team on duty');
      if (up) this.put(p, r.top.x, r.top.z, r.top.h, r.top.y); else if (p.dept === r.org) this.put(p, r.up.x, r.up.z, r.up.h, r.up.y); else { const d = PLACES[r.org].door; this.put(p, d.x, d.z, d.h); }
    },
  },
};
