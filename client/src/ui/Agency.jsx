// The estate agency's screen, the lift of the tower, and a small drawing of any home from above.
import React, { useEffect, useMemo, useState } from 'react';
import { FLAT_FLOORS } from '../../../shared/city.js';
import { ITEM, PAINTS } from '../../../shared/catalog.js';
import { box } from '../../../shared/build.js';
import { FLAT_BASE, WINGS, TOWER, LET, isFlat, flatOf } from '../../../shared/homes.js';
import { set, useStore } from '../store.js';
import { Panel, Icon, Money, Tabs, Wait, money } from './parts.jsx';

const close = () => set({ panel: null, target: null });
const CAT = { living: '#c98a4b', kitchen: '#d9c9a8', bed: '#7f9fc9', bath: '#9fd0d6', light: '#e8c86a', garden: '#5f8f54' };
const BASE = FLAT_BASE.filter((p) => p.l === 0).map((p) => [p.t, p.x, p.z, p.r, p.c]);
// a home from above: floors, walls, and a shape for every piece of furniture
export function Plan({ pieces = [], flat, name }) {
  const d = useMemo(() => {
    const l = [...(flat ? BASE : []), ...pieces].filter(([t]) => ITEM[t]).map(([t, x, z, r, c]) => ({ t, x, z, r, c, l: 0, i: ITEM[t] })), F = l.filter((p) => p.i.kind === 'floor'), W = l.filter((p) => p.i.kind === 'wall'), O = l.filter((p) => p.i.kind === 'prop' && !p.i.hang && !p.i.wall && !p.i.small), all = [...F, ...W, ...O].map(box); if (!all.length) return null;
    const x0 = Math.min(...all.map((b) => b[0])) - 0.6, z0 = Math.min(...all.map((b) => b[1])) - 0.6, w = Math.max(...all.map((b) => b[2])) + 0.6 - x0, h = Math.max(...all.map((b) => b[3])) + 0.6 - z0, s = Math.max(w, h); return { F, W, O, vb: `${x0 - (s - w) / 2} ${z0 - (s - h) / 2} ${s} ${s}` };
  }, [pieces, flat]);
  if (!d) return <span className="where2 none"><Icon name="home" size={30} /></span>;
  return <span className="where2"><svg className="plan" viewBox={d.vb} role="img" aria-label={`${name || 'The home'}, seen from above`}>{d.F.map((p, i) => <rect key={`f${i}`} x={p.x - 1.01} y={p.z - 1.01} width="2.02" height="2.02" fill={p.i.ground ? '#6d6f68' : p.t.includes('tile') || p.t.includes('marble') ? '#cfd6d8' : '#b98d5f'} />)}
    {d.O.map((p, i) => { const b = box(p); return <rect key={`o${i}`} x={b[0]} y={b[1]} width={b[2] - b[0]} height={b[3] - b[1]} rx="0.12" fill={p.i.paint ? PAINTS[p.c || 0] : CAT[p.i.cat] || '#d8d2c4'} stroke="#2b2e33" strokeWidth="0.06" />; })}
    {d.W.map((p, i) => { const b = box(p), open = p.i.open; return <line key={`w${i}`} x1={b[0]} y1={b[1]} x2={b[2]} y2={b[3]} stroke={open === 'window' || open === 'glass' || open === 'strip' ? '#8fd0ee' : '#f4f1ea'} strokeWidth={open === 'door' || open === 'arch' ? 0.1 : 0.24} strokeDasharray={open === 'door' || open === 'arch' ? '0.35 0.25' : undefined} />; })}</svg></span>;
}
const every = (n) => (n === 1 ? 'every day' : `every ${n} days`);
function ToLet({ g, a, me, page, full }) {
  const [say, setSay] = useState(null), [note, setNote] = useState(''), first = a.rent * a.days, own = a.owner === g.you.id, poor = me.funds < first, send = (m) => g.net.send({ plot: a.plot, page, ...m });
  return <article className="lot"><Plan pieces={a.plan} flat={a.flat} name={a.address} /><div><h3>{a.name || a.address}</h3><small>{a.name ? `${a.address}. ` : ''}{a.flat ? 'Flat' : 'House with its own ground'}, {a.pieces ? `${a.pieces} pieces of furniture and walls` : 'empty'}. From {a.ownerName}.</small>
    <dl><div><dt>Rent a day</dt><dd><Money n={a.rent} size={17} /></dd></div><div><dt>Paid ahead</dt><dd>{a.days === 1 ? '1 day' : `${a.days} days`}</dd></div><div><dt>To move in</dt><dd><Money n={first} size={17} /></dd></div></dl>{a.note && <p className="quote">{a.note}</p>}
    {say !== null ? <form className="sellbox" onSubmit={(e) => { e.preventDefault(); send({ t: 'letAsk', note }); setSay(null); }}><p>The owner sees your name and what you write. If they say yes, {money(first)} are paid from your money at once, and then again {every(a.days)}.</p><div className="line"><input aria-label="A few words to the owner" maxLength={LET.note} placeholder="A few words to the owner" value={note} onChange={(e) => setNote(e.target.value)} /><button className="btn small">Ask for it</button><button type="button" className="btn small ghost" onClick={() => setSay(null)}>Not now</button></div></form>
      : <div className="rowbtns"><button className="btn small" onClick={() => { send({ t: 'visit' }); }}>Look at it</button>{own ? <em className="pill blue">Your home</em> : a.asked ? <button className="btn small ghost" onClick={() => send({ t: 'letAsk', on: false })}><Icon name="check" size={15} /> Asked. Take it back</button> : <button className="btn small ghost" disabled={poor || full} onClick={() => setSay('')}>I want to rent it</button>}</div>}
    {!own && !a.asked && poor && <small className="warm">You need {money(first - me.funds)} more for the first payment.</small>}</div></article>;
}
function ForSale({ g, a, me, page, full }) {
  const [sure, setSure] = useState(false); return <article className="lot"><Plan flat name={`Flat ${a.no}`} /><div><h3>Flat {a.no}</h3><small>{TOWER}, floor {a.floor}. Two rooms, kitchen and bathroom built in.</small><dl><div><dt>Price</dt><dd><Money n={a.price} size={17} /></dd></div><div><dt>Size</dt><dd>120 m²</dd></div></dl>
    <div className="rowbtns">{sure ? <><button className="btn small" onClick={() => { g.net.send({ t: 'flatBuy', plot: a.plot, page }); setSure(false); }}>Yes, buy it for {money(a.price)}</button><button className="btn small ghost" onClick={() => setSure(false)}>No</button></> : <><button className="btn small" disabled={full || me.funds < a.price} onClick={() => setSure(true)}>Buy</button><button className="btn small ghost" onClick={() => g.net.send({ t: 'visit', plot: a.plot })}>Look at it</button></>}</div>{me.funds < a.price && <small className="warm">You need {money(a.price - me.funds)} more.</small>}</div></article>;
}
export function Agency({ g }) {
  const d = useStore((s) => s.agency), me = useStore((s) => s.me), aim = useStore((s) => s.target), [kind, setKind] = useState(aim === 'flats' ? 'flats' : 'let'), ask = (page = 0, k = kind) => g.net.send({ t: 'agency', kind: k, page }); useEffect(() => { ask(); }, [kind, me.plots?.length]); const now = d?.kind === kind ? d : null, full = now && now.used >= now.max, C = kind === 'flats' ? ForSale : ToLet;
  return <Panel wide title="Estate Agency" sub={`Homes from citizens to rent, and new flats from the city.${now ? ` You have ${now.used} of ${now.max} homes.` : ''}`} onClose={close} foot={<><button className="btn ghost" onClick={() => set({ panel: 'homes', target: 'lots' })}>Plots at auction</button><button className="btn ghost" onClick={() => set({ panel: 'homes', target: 'mine' })}>Let or sell your home</button></>}>
    <Tabs list={[['let', `To rent${d?.kind === 'let' ? `, ${d.total}` : ''}`], ['flats', `New flats${d?.kind === 'flats' ? `, ${d.total}` : ''}`]]} value={kind} onChange={setKind} />
    {full && <p className="note warm">You have as many homes as a citizen can have. Rented ones and leading bids count too.</p>}
    <div className="lots">{(now?.list || []).map((a) => <C key={a.plot} g={g} a={a} me={me} page={now.page} full={full} />)}</div>
    {!now && <Wait>Opening the list.</Wait>}{now && !now.list.length && <div className="nohome"><Icon name="home" size={34} /><h3>{kind === 'let' ? 'No home is to rent right now' : 'Every flat is sold'}</h3><p>{kind === 'let' ? 'Only owners can let a home. As soon as someone does, you see it here with a drawing, the rent and a visit.' : 'New ones open as soon as the city builds the next wing.'}</p>{kind === 'let' && <button className="btn" onClick={() => setKind('flats')}>See the new flats</button>}</div>}
    {now?.pages > 1 && <nav className="pager" aria-label="Pages"><button className="btn small ghost" disabled={!now.page} onClick={() => ask(now.page - 1)}>Back</button><span>{now.page + 1} of {now.pages}</span><button className="btn small ghost" disabled={now.page + 1 >= now.pages} onClick={() => ask(now.page + 1)}>Next</button></nav>}</Panel>;
}
export function Lift({ g }) {
  const me = useStore((s) => s.me), hall = useStore((s) => s.hall), mine = [...(me.plots || []).filter((q) => isFlat(q.idx)).map((q) => ({ idx: q.idx, own: true })), ...(me.homes || []).filter((q) => isFlat(q.plot)).map((q) => ({ idx: q.plot, own: true, name: q.name })), ...(me.calls || []).filter((q) => isFlat(q.plot)).map((q) => ({ idx: q.plot, name: q.name }))], wings = Math.min(WINGS, me.wings || 1), [wing, setWing] = useState(hall?.wing ?? 0), go = (w, f) => { g.net.send({ t: 'lift', wing: w, floor: f }); close(); };
  return <Panel title={`${TOWER}, lift`} sub={hall ? `You are on floor ${hall.floor} of wing ${String.fromCharCode(65 + hall.wing)}.` : 'Two flats on every floor. The number says the wing, the floor and the door.'} onClose={close} foot={hall ? <><button className="btn" onClick={() => go(0, 0)}><Icon name="logout" /> Down to the lobby</button>{me.cars?.length > 0 && (me.plots || []).some((q) => isFlat(q.idx)) && <button className="btn ghost" onClick={() => { g.net.send({ t: 'garageIn' }); close(); }}><Icon name="car" /> Your garage</button>}</> : null}>
    {mine.length > 0 && <ul className="calls">{mine.map((q) => { const f = flatOf(q.idx); return <li key={q.idx}><div><b>Flat {f.no}</b><small>{q.own ? q.name || 'Your home' : `${q.name} invites you`}, floor {f.floor}</small></div><button className="btn small" disabled={hall?.wing === f.wing && hall?.floor === f.floor} onClick={() => go(f.wing, f.floor)}>Go up</button></li>; })}</ul>}
    {wings > 1 && <Tabs list={Array.from({ length: wings }, (_, k) => [k, `Wing ${String.fromCharCode(65 + k)}`])} value={wing} onChange={setWing} />}
    <div className="liftpad" role="group" aria-label="Floors">{Array.from({ length: FLAT_FLOORS }, (_, k) => FLAT_FLOORS - k).map((f) => <button key={f} aria-label={`Floor ${f}`} disabled={hall?.wing === wing && hall?.floor === f} onClick={() => go(wing, f)}>{f}</button>)}</div></Panel>;
}
