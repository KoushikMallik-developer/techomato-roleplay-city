// The body: health as one long bar under the map, food and drink below it. Armour lies on the health bar, air shows only under water.
import React, { useEffect, useRef, useState } from 'react';
import { useStore } from '../store.js';
import { Glyph } from './glyphs.jsx';
import { IllSign } from './Health.jsx';

const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
// true for a moment after a value has dropped by a hit
function useHurt(v) { const last = useRef(v), [k, setK] = useState(0); useEffect(() => { if (v < last.current - 2) setK((n) => n + 1); last.current = v; }, [v]); useEffect(() => { if (!k) return; const t = setTimeout(() => setK(0), 600); return () => clearTimeout(t); }, [k]); return k > 0; }
// low values turn red and carry a sign, so the warning never rests on the colour alone. The number of food and drink shows when it starts to matter
function Bar({ icon, v, c, low, warn = low, title, wide, over, hurt }) {
  const n = Math.max(0, Math.min(100, Math.round(v))), red = n <= low;
  return <span className={`barv ${wide ? 'wide' : ''} ${red ? 'low' : ''} ${hurt ? 'hurt' : ''}`} role="img" aria-label={`${title}: ${n} of 100`} title={`${title}: ${n} of 100`}><span className="sign"><Glyph name={icon} />{red && <em><Glyph name="alert" /></em>}</span><i><u style={{ width: `${n}%`, background: red ? '#ff6455' : c }} />{over > 0 && <u className="over" style={{ width: `${Math.min(100, over)}%` }} />}</i>{(wide || n <= warn) && <b>{n}</b>}</span>;
}
export function Vitals({ g }) {
  const me = useStore((s) => s.me), hurt = useHurt(me.hp);
  return <>{me.ill && <IllSign g={g} />}<div className="body0"><Bar icon="heart" v={me.hp} c="#58cf8b" low={34} title={me.armour > 0 ? `Armour ${Math.round(me.armour)}, health` : 'Health'} wide over={me.armour} hurt={hurt} /><Bar icon="food" v={me.food} c="#f5a855" low={15} warn={30} title="Food" /><Bar icon="drink" v={me.drink} c="#5fb6f3" low={15} warn={30} title="Drink" />{me.breath < 100 && <Bar icon="breath" v={me.breath} c="#8fe3ef" low={30} title="Air" wide />}{me.weak > 0 && <span className="weakv"><Glyph name="slow" />Weak for {time(me.weak)}</span>}</div></>;
}
