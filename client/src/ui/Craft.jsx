// Instead of the speed dial: what a boat and a helicopter show. craft: { kind: 'boat' | 'air', h: heading in degrees, kn, alt, climb, depth, fuel, cond, warn }
import React from 'react';
import { useStore } from '../store.js';
import { Glyph } from './glyphs.jsx';

const NAMES = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], point = (h) => NAMES[Math.round((((h % 360) + 360) % 360) / 45) % 8];
export function CraftDial() {
  const c = useStore((s) => s.craft); if (!c) return null; const air = c.kind === 'air', h = ((c.h % 360) + 360) % 360, low = c.fuel < 15, hurt = c.cond < 40;
  return <div className={`craft ${air ? 'air' : 'boat'}`}>{c.warn && <p className="cwarn" role="alert"><Glyph name="alert" /> {c.warn}</p>}
    <div className="rose" aria-label={`Heading ${point(h)}`}><i aria-hidden="true">{[-60, -30, 0, 30, 60].map((d) => { const a = Math.round((h + d) / 30) * 30, off = ((a - h + 540) % 360) - 180, t = ((a % 360) + 360) % 360; return Math.abs(off) < 62 && <u key={d} style={{ left: `${50 + off * 0.78}%` }}>{t % 45 === 0 || t % 90 === 0 ? point(t) : t}</u>; })}</i><b>{Math.round(h)}°</b></div>
    <dl><div><dt>{air ? 'km/h' : 'Knots'}</dt><dd>{Math.round(c.kn)}</dd></div>{air ? <><div className={c.alt < 12 ? 'low' : ''}><dt>Height</dt><dd>{Math.round(c.alt)}<small>m</small></dd></div><div><dt>{c.climb < -0.5 ? 'Sinking' : c.climb > 0.5 ? 'Rising' : 'Level'}</dt><dd>{Math.abs(c.climb).toFixed(0)}<small>m/s</small></dd></div></> : <div className={c.depth < 2 ? 'low' : ''}><dt>Water</dt><dd>{c.depth > 20 ? '20+' : c.depth.toFixed(1)}<small>m</small></dd></div>}</dl>
    <div className="clamps"><span className={hurt ? 'bad' : ''} title={`Condition ${Math.round(c.cond)}%`}><Glyph name={hurt ? 'alert' : 'wrench'} /><i><u style={{ width: `${c.cond}%` }} /></i></span><span className={low ? 'bad' : ''} title={`Fuel ${Math.round(c.fuel)}%`}><Glyph name={low ? 'alert' : 'fuel'} /><i><u style={{ width: `${c.fuel}%` }} /></i></span></div></div>;
}
