// The mirror: how a citizen looks. The person stands beside (or above) the choices all the time. At sign-up, in a clothes shop, at City Hall and in one's own room.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { NEW_LOOK } from '../../../shared/life.js';
import { unpackLook, pack, randomLook, OWN, HAIR, HAIR_NAMES, HAIRS, SKINS, EYES, LIPS, LIDS, UNDER, BEARDS, BROWS } from '../../../shared/looks.js';
import { PIECES, START, outfitOf, canWear } from '../../../shared/clothes.js';
import { set, useStore } from '../store.js';
import { Icon, Money, Tabs, Key, thumb } from './parts.jsx';

const SHAPE = {
  'Shape of the face': [['width', 'Width'], ['length', 'Length'], ['round', 'Roundness'], ['shape', 'Heart shape'], ['forehead', 'Forehead'], ['cheekbone', 'Cheekbones'], ['cheek', 'Cheeks'], ['jaw', 'Jaw'], ['jawbone', 'Jaw corners'], ['chin', 'Chin height'], ['chinout', 'Chin forward']],
  Nose: [['nosesize', 'Size'], ['nosewidth', 'Width'], ['noselength', 'Length'], ['nosebridge', 'Bridge'], ['nosetip', 'Tip'], ['nostrils', 'Nostrils']],
  Eyes: [['eyesize', 'Size'], ['eyeopen', 'Openness'], ['eyespace', 'Distance'], ['eyetilt', 'Tilt'], ['eyefold', 'Eyelid fold'], ['browheight', 'Eyebrow height'], ['brow', 'Brow bone']],
  Mouth: [['mouthwidth', 'Width'], ['upperlip', 'Upper lip'], ['lowerlip', 'Lower lip'], ['mouthcorner', 'Corners'], ['mouthheight', 'Height']],
  Ears: [['ears', 'Size'], ['earsout', 'Standing out']],
};
const VIEW = { face: 'face', skin: 'face', hair: 'hair', beard: 'face', eyes: 'face', makeup: 'face', shape: 'face', body: 'body', clothes: 'body' };
const UNDER_NAMES = ['White', 'Black', 'Grey blue', 'Rose', 'Green', 'Sand'], LIP_NAMES = ['Natural', 'Rose', 'Red', 'Pink', 'Wine', 'Coral', 'Brown', 'Soft pink'], LID_NAMES = ['None', 'Brown', 'Bronze', 'Smoke', 'Violet', 'Petrol', 'Gold'], WHERE = { t: 'Top', l: 'Trousers', s: 'Shoes' };
const NONE = 'linear-gradient(135deg, #e9ebef 46%, #c8381f 47% 53%, #e9ebef 54%)';

function Slide({ name, value, max, onChange }) {
  const to = (v) => onChange(Math.max(0, Math.min(max, v)));
  return <div className="nudge"><span>{name}</span><button type="button" aria-label={`${name}: less`} disabled={value <= 0} onClick={() => to(value - 1)}>−</button><input type="range" tabIndex={-1} aria-label={name} min={0} max={max} step={1} value={value} onChange={(e) => to(+e.target.value)} /><button type="button" aria-label={`${name}: more`} disabled={value >= max} onClick={() => to(value + 1)}>+</button></div>;
}
const Colours = ({ name, list, value, onChange }) => <><h3>{name}</h3><div className="swatches" role="group" aria-label={name}>{list.map(([c, t], i) => <button type="button" key={i} style={{ background: c }} title={t} aria-label={t} aria-pressed={i === value} onClick={() => onChange(i)} />)}</div></>;
const Pictures = ({ name, list, value, onChange }) => <div className="heads" role="group" aria-label={name}>{list.map(([k, pic, t]) => <button type="button" key={k} aria-pressed={k === value} aria-label={t} title={t} onClick={() => onChange(k)}><img src={thumb(pic)} alt="" loading="lazy" />{typeof k === 'string' && <span>{t}</span>}</button>)}</div>;

// booth: the studio (engine/booth.js) or null while it starts. look, wear: what they come in with. first: the sign-up, where first clothes are chosen too
export function Mirror({ booth, look, wear, first, foot, title = 'Your look', sub, onChange, onClose }) {
  const [o, setO] = useState(() => unpackLook(look)), [w, setW] = useState(wear || {}), [tab, setTab] = useState('face'), [past, setPast] = useState([]), [turned, setTurned] = useState(false), code = useMemo(() => pack(o), [o]), panel = useRef(null), at = useRef(new Map()), how = useStore((s) => s.how);
  const keep = () => setPast((p) => (p.length && p[p.length - 1].t > Date.now() - 500 ? [...p.slice(0, -1), { ...p[p.length - 1], t: Date.now() }] : [...p.slice(-39), { o, w, t: Date.now() }])), put = (more) => { keep(); setO({ ...o, ...more }); }, put1 = (k) => (v) => put({ [k]: v }), wearIt = (s, k) => { keep(); setW({ ...w, [s]: k }); };
  // a woman's hair or beardless face does not come along to a man, and the other way round
  const other = (g) => { if (g === o.g) return; keep(); setO({ ...o, g, own: o.own % OWN[g].length, beard: 0, lip: 0, lid: 0, blush: 0, line: 0, hair: HAIR[g].includes(o.hair) ? o.hair : 'own' }); setW(Object.fromEntries(Object.entries(w).filter(([, k]) => canWear(k, g)))); };
  const back = () => { const p = past[past.length - 1]; if (p) { setO(p.o); setW(p.w); setPast(past.slice(0, -1)); } };
  const by = () => { keep(); setO(unpackLook(randomLook((Math.random() * 2 ** 32) >>> 0, { g: o.g, under: o.under }))); };
  useEffect(() => { booth?.dress(code, outfitOf({ look: code, wear: w })); }, [booth, code, w]); useEffect(() => { onChange?.(code, w); }, [code, w]); useEffect(() => { booth?.look(VIEW[tab]); }, [booth, tab]);
  // which part of the page is free for the person
  useEffect(() => {
    const el = panel.current; if (!booth || !el) return undefined; const see = () => { const r = el.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight; booth.free(r.width > W * 0.9 && r.height < H * 0.95 ? { x: 0, y: 0, w: W, h: r.top } : { x: 0, y: 0, w: r.left, h: H }); }; see();
    const O = globalThis.ResizeObserver && new ResizeObserver(see); O?.observe(el); window.addEventListener('resize', see); return () => { O?.disconnect(); window.removeEventListener('resize', see); };
  }, [booth]);
  const down = (e) => { if (e.target !== e.currentTarget) return; e.currentTarget.setPointerCapture?.(e.pointerId); at.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
  const move = (e) => { const m = at.current, p = m.get(e.pointerId); if (!p || !booth) return; const far = () => { const [a, b] = [...m.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }, was = m.size === 2 ? far() : 0, dx = e.clientX - p.x; p.x = e.clientX; p.y = e.clientY; if (m.size === 2) { const now = far(); if (was > 10 && now > 10) booth.closer(was / now); } else if (m.size === 1) { booth.spin(dx * 0.011); if (!turned) setTurned(true); } };
  const up = (e) => at.current.delete(e.pointerId), f = o.g === 'f', tabs = [['face', 'Face'], ['skin', 'Skin'], ['hair', 'Hair'], ...(f ? [] : [['beard', 'Beard']]), ['eyes', 'Eyes'], ['shape', 'Features'], ['makeup', 'Make-up'], ['body', 'Body'], ...(first ? [['clothes', 'Clothes']] : [])], now = tabs.some(([k]) => k === tab) ? tab : 'face';
  useEffect(() => { panel.current?.focus(); }, []);
  return <div className="veil mirrorveil" data-off="" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={(e) => { if (e.target === e.currentTarget) booth?.closer(Math.exp(e.deltaY * 0.0012)); }}>
    {!booth && <p className="nothing stagewait" role="status"><i className="spin" />One moment.</p>}{booth && !turned && <p className="turnme"><Icon name="turn" size={16} /> {how === 'pad' ? 'Right stick turns, the triggers go closer' : how === 'touch' ? 'Drag to turn, pinch to go closer' : 'Drag to turn, scroll to go closer'}</p>}
    <section ref={panel} tabIndex={-1} className="panel mirror" role="dialog" aria-label={title}><header><div><h2>{title}</h2>{sub && <p>{sub}</p>}</div>{onClose && <button type="button" className="x" onClick={onClose} aria-label="Close"><Key k="Esc" /><Icon name="close" /></button>}</header>
      <Tabs list={tabs} value={now} onChange={setTab} />
      <div className="body" key={now}>
        {now === 'face' && <><div className="choices"><button type="button" aria-pressed={!f} onClick={() => other('m')}>Man</button><button type="button" aria-pressed={f} onClick={() => other('f')}>Woman</button></div><Pictures name="Face" list={OWN[o.g].map((_, i) => [i, `face_${o.g}${i}`, `Face ${i + 1}`])} value={o.own} onChange={put1('own')} /></>}
        {now === 'skin' && <><Colours name="Skin" list={SKINS.map((c, i) => [c, `Skin ${i + 1}`])} value={o.skin} onChange={put1('skin')} /><h3>Years</h3><Slide name="Older" max={10} value={o.age} onChange={put1('age')} /></>}
        {now === 'hair' && <><Colours name="Colour" list={HAIRS.map(([a, b, t]) => [`linear-gradient(135deg, ${a} 40%, ${b})`, t])} value={o.hc} onChange={(v) => put({ hc: v, ht: o.ht === o.hc ? v : o.ht })} /><h3>Style</h3><Pictures name="Hair" list={HAIR[o.g].map((h) => [h, h === 'own' ? `face_${o.g}${o.own}` : `hair_${o.g}_${h}`, HAIR_NAMES[h]])} value={o.hair} onChange={put1('hair')} /><Colours name="Tips" list={HAIRS.map(([a, b, t]) => [`linear-gradient(135deg, ${a} 40%, ${b})`, t])} value={o.ht} onChange={put1('ht')} /></>}
        {now === 'beard' && <><Pictures name="Beard" list={BEARDS.map((t, i) => [i, `beard_${i}`, t])} value={o.beard} onChange={put1('beard')} /><p className="note">{o.beard ? BEARDS[o.beard] : 'None on top of what the face has itself'}. It takes the colour of your hair.</p></>}
        {now === 'eyes' && <><Colours name="Eyes" list={EYES} value={o.eye} onChange={put1('eye')} /><h3>Eyebrows</h3><div className="choices">{BROWS.map((t, i) => <button type="button" key={t} aria-pressed={i === o.brows} onClick={() => put({ brows: i })}>{t}</button>)}</div></>}
        {now === 'shape' && Object.entries(SHAPE).map(([t, l]) => <section key={t}><h3>{t}</h3>{l.map(([k, n]) => <Slide key={k} name={n} max={20} value={o[k]} onChange={put1(k)} />)}</section>)}
        {now === 'makeup' && <><Colours name="Lips" list={LIPS.map((c, i) => [c || NONE, LIP_NAMES[i]])} value={o.lip} onChange={put1('lip')} /><Colours name="Eyelids" list={LIDS.map((c, i) => [c || NONE, LID_NAMES[i]])} value={o.lid} onChange={put1('lid')} /><h3>How much</h3><Slide name="Eyeliner" max={5} value={o.line} onChange={put1('line')} /><Slide name="Rouge" max={5} value={o.blush} onChange={put1('blush')} /></>}
        {now === 'body' && <><Slide name="Height" max={20} value={o.height} onChange={put1('height')} /><Slide name="Weight" max={20} value={o.weight} onChange={put1('weight')} /><Slide name="Muscles" max={20} value={o.muscle} onChange={put1('muscle')} /><Colours name="Vest and shorts" list={UNDER.map((c, i) => [c, UNDER_NAMES[i]])} value={o.under} onChange={put1('under')} /><p className="note">What you have on below your clothes. Everybody wears it, always.</p></>}
        {now === 'clothes' && <>{Object.entries(START).map(([s, l]) => <section key={s}><h3>{WHERE[s]}</h3><div className="heads wide" role="group" aria-label={WHERE[s]}>{l.filter((k) => canWear(k, o.g)).map((k) => <button type="button" key={k} aria-pressed={w[s] === k} aria-label={PIECES[k].name} onClick={() => wearIt(s, k)}><img src={thumb(`good_${k}`)} alt="" loading="lazy" /><span>{PIECES[k].name}</span></button>)}</div></section>)}<p className="note">These are yours to keep. The clothes shops have many more.</p></>}
      </div>
      <footer><button type="button" className="btn ghost" aria-label="Surprise me" onClick={by}><Icon name="dice" /> <span>Surprise me</span></button><button type="button" className="btn ghost" aria-label="Undo" disabled={!past.length} onClick={back}><Icon name="back" /> <span>Undo</span></button>{foot(code, w)}</footer></section></div>;
}
// in the city: the studio is drawn by the game itself, in place of the street
export function MirrorWindow({ g }) {
  const you = useStore((s) => s.you), cash = useStore((s) => s.me.funds), [booth, setBooth] = useState(null), start = useRef(null), shut = () => set({ panel: null, target: null }); start.current ||= { look: you.look, wear: you.wear || {} };
  useEffect(() => { setBooth(g.mirror(true)); return () => g.mirror(false); }, [g]); useEffect(() => { if (you.look !== start.current.look) shut(); }, [you.look]);
  const same = pack(unpackLook(you.look)); return <Mirror booth={booth} look={you.look} wear={start.current.wear} sub="Clothes that are not cut for your new body go into your bag." onClose={shut} foot={(code) => <button type="button" className="btn" disabled={code === same || cash < NEW_LOOK} onClick={() => g.net.send({ t: 'newLook', look: code })}>Look like this <Money n={NEW_LOOK} /></button>} />;
}
// where one can change: a button that opens the mirror
export function MirrorButton() { return <div className="lookpick"><h3>A new look</h3><p className="note">Face, hair, beard, make-up and body, for <Money n={NEW_LOOK} />.</p><button className="btn" onClick={() => set({ panel: 'mirror', target: null })}><Icon name="user" /> Go to the mirror</button></div>; }
