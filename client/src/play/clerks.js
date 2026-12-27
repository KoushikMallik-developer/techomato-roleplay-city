// The receptionists. They live only on this screen: made when you come near, gone when you leave, and never part of what the server knows about people.
import * as THREE from 'three';
import { Person, nameTag } from '../engine/people.js';
import { outfitOf } from '../../../shared/clothes.js';
import { RECEPTIONS } from '../../../shared/reception.js';

const LIST = Object.values(RECEPTIONS), NEAR = 38;
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
export class Clerks {
  constructor(g) { this.g = g; this.here = new Map(); this.at = 0; }
  update(dt, me) {
    const g = this.g, off = !!g.inside || !!g.build;
    if ((this.at -= dt) < 0) { this.at = 0.5; for (const r of LIST) { const d = Math.hypot(r.spot.x - me.x, r.spot.z - me.z), c = this.here.get(r.id); if (!off && d < NEAR && !c) this.come(r); else if (c && (off || d > NEAR + 8)) { c.dispose(); this.here.delete(r.id); } } }
    for (const [id, c] of this.here) {
      const r = RECEPTIONS[id], p = c.root.position, d = Math.hypot(p.x - me.x, p.z - me.z), see = d < 6 && !g.ride; c.root.visible = !off && d < NEAR; // they look up when somebody comes to the desk, and wave once
      const want = see ? r.spot.h + Math.max(-0.9, Math.min(0.9, Math.atan2(Math.sin(Math.atan2(me.x - p.x, me.z - p.z) - r.spot.h), Math.cos(Math.atan2(me.x - p.x, me.z - p.z) - r.spot.h)))) : r.spot.h; c.root.rotation.y = turn(c.root.rotation.y, want, Math.min(1, 4 * dt));
      if (see && !c.met) { c.met = true; c.play('wave'); c.rest = 1.7; } else if (d > 12) c.met = false; if (c.rest > 0 && (c.rest -= dt) <= 0) c.play('idle'); if (c.root.visible) c.watch(g.cam, dt, 0);
    }
  }
  come(r) { const c = new Person(this.g.people3, r.look, outfitOf(r, r.uniform)); c.root.position.set(r.spot.x, r.spot.y ?? 0, r.spot.z); c.root.rotation.y = r.spot.h; const t = nameTag(r.name, '', '#ffffff'), s = nameTag('Reception', '', '#ffd35a'); s.scale.multiplyScalar(0.72); s.position.y = 2.26; c.root.add(t, s); this.g.scene.add(c.root); this.here.set(r.id, c); }
}
