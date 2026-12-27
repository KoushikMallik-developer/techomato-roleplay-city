// City Bank: the account, the card with its PIN, loans, and the cash machines in the streets.
import React, { useEffect, useState } from 'react';
import { BANK } from '../../../shared/goods.js';
import { ATMS, CARD, nearestAtm, pinFault } from '../../../shared/money.js';
import { PLACES } from '../../../shared/city.js';
import { set, useStore } from '../store.js';
import { Panel, Icon, Money, Tabs, money } from './parts.jsx';

const close = () => set({ panel: null, target: null });
const digits = (f, n = 9) => (e) => f(e.target.value.replace(/\D/g, '').slice(0, n));
const time = (t) => new Date(Number(t)).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
// cash, account or both: every line of the statement says where the money moved
export function Statement({ list, n = 30 }) {
  return <ul className="ledger">{(list || []).slice(0, n).map((x, i) => { const d = Number(x.delta), b = Number(x.bank || 0), moved = !d && b; return <li key={i}><span>{x.reason}<small>{time(x.at)}, {moved ? (b > 0 ? 'cash to account' : 'account to cash') : b === d ? 'account' : b ? 'cash and account' : 'cash'}</small></span><b className={moved ? '' : d < 0 ? 'minus' : 'plus'}>{moved ? money(Math.abs(b)) : `${d > 0 ? '+' : ''}${money(d)}`}</b><small>{money(x.balance)}</small></li>; })}</ul>;
}
export const Purse2 = ({ me }) => <div className="purse2"><div><Icon name="coin" size={26} /><p><span>Cash with you</span><Money n={me.money} /></p></div><div><Icon name="bank2" size={26} /><p><span>Bank account</span><Money n={me.savings} /></p></div></div>;
// the digits of a PIN: on the keys, on the screen, or with a controller
function Pad({ label, onDone, wrong, busy }) {
  const [pin, setPin] = useState(''); useEffect(() => { setPin(''); }, [wrong]); const add = (d) => setPin((p) => (p.length < 4 ? p + d : p));
  useEffect(() => { const f = (e) => { if (/^\d$/.test(e.key)) add(e.key); else if (e.key === 'Backspace') setPin((p) => p.slice(0, -1)); else if (e.key === 'Enter') document.querySelector('.pinpad .go')?.click(); else return; e.preventDefault(); e.stopPropagation(); }; window.addEventListener('keydown', f, true); return () => window.removeEventListener('keydown', f, true); }, []);
  return <div className="pinpad"><p>{label}</p><div className="dots" aria-label={`${pin.length} of 4 digits`}>{[0, 1, 2, 3].map((i) => <i key={i} className={i < pin.length ? 'on' : ''} />)}</div><div className="keys">{[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => <button key={d} onClick={() => add(String(d))}>{d}</button>)}<button aria-label="Delete the last digit" onClick={() => setPin((p) => p.slice(0, -1))}><Icon name="back" /></button><button onClick={() => add('0')}>0</button><button className="go" aria-label="Enter" disabled={pin.length < 4 || busy} onClick={() => { onDone(pin); setPin(''); }}><Icon name="check" /></button></div></div>;
}
// both ways side by side, each with its own amounts
function Cash({ g, me }) {
  const go = (x) => { g.net.send({ t: 'save', amount: x }); g.sound.paid?.(); };
  return <div className="bankio"><Way title="Take out" sub="From the account into your pocket" most={me.savings} all="Take out everything" go={(n) => go(-n)} /><Way title="Pay in" sub="From your pocket into the account" most={me.money} all="Pay in all my cash" go={go} /></div>;
}
function Way({ title, sub, most, all, go }) {
  const [a, setA] = useState(''), n = Number(a), send = (x) => { go(x); setA(''); };
  return <section><h3>{title}</h3><p className="note">{sub}</p><div className="cashpick">{[500, 1000, 2000, 5000].map((q) => <button key={q} disabled={q > most} onClick={() => send(q)}><Money n={q} /></button>)}</div><div className="line"><label className="field">Another amount<input inputMode="numeric" value={a} onChange={digits(setA)} /></label><button className="btn" disabled={!n || n > most} onClick={() => send(n)}>{title}</button></div><button className="btn ghost" disabled={!most} onClick={() => send(most)}>{all}</button></section>;
}
export function Send({ g, me, to = '' }) {
  const [f, setF] = useState({ to: String(to || ''), amount: '' }), a = Number(f.amount), ok = Number(f.to) > 0 && a > 0 && a <= me.savings;
  return <><h3>Send money</h3><form className="pay" onSubmit={(e) => { e.preventDefault(); if (ok) { g.net.send({ t: 'pay', to: Number(f.to), amount: a }); setF({ ...f, amount: '' }); } }}><label>Citizen number<input inputMode="numeric" value={f.to} onChange={digits((v) => setF({ ...f, to: v }))} placeholder="12" /></label><label>Amount<input inputMode="numeric" value={f.amount} onChange={digits((v) => setF({ ...f, amount: v }))} placeholder="100" /></label><button className="btn" disabled={!ok}>Send</button></form><p className="note">{a > me.savings ? `There is only ${money(me.savings)} on your account. Pay cash in first.` : 'It goes from your account to theirs. To hand over cash, trade with somebody next to you.'}</p></>;
}
function Dues({ g, me }) {
  return <>{me.bill > 0 && <div className="line spread"><span>Water and power: <Money n={me.bill} /></span><button className="btn small" disabled={me.funds < me.bill} onClick={() => g.net.send({ t: 'payBill' })}>Pay</button></div>}{me.loan > 0 && <div className="line spread"><span>Your loan: <Money n={me.loan} /></span><button className="btn small" disabled={!me.funds} onClick={() => g.net.send({ t: 'repay', amount: Math.min(me.loan, me.funds) })}>Pay back <Money n={Math.min(me.loan, me.funds)} /></button></div>}</>;
}
function Loan({ g, me }) {
  const [l, setL] = useState(''), n = Number(l); if (me.loan > 0) return <><p className="note">You owe <Money n={me.loan} />. A fifth of every wage goes to the bank until it is paid.</p><Dues g={g} me={{ ...me, bill: 0 }} /></>;
  return <><p className="note">You can borrow up to {money(me.loanMax)}. The more you work for the city, the more the bank trusts you. It costs {BANK.loanFee * 100}% once, and there is no deadline.</p><div className="line"><label className="field">Amount<input inputMode="numeric" value={l} onChange={digits(setL)} /></label><button className="btn" disabled={!(n >= 100 && n <= me.loanMax)} onClick={() => { g.net.send({ t: 'loan', amount: n }); setL(''); }}>Borrow, owe {money(Math.round(n * (1 + BANK.loanFee)))}</button></div></>;
}
function Card({ g, me }) {
  const [first, setFirst] = useState(null), [say, setSay] = useState(null), [k, setK] = useState(0), done = (pin) => { if (!first) { const f = pinFault(pin); if (f) { setSay(f); return; } setSay(null); setFirst(pin); return; } if (pin !== first) { setSay('That was a different one. Start again.'); setFirst(null); return; } g.net.send({ t: 'cardPin', pin }); setFirst(null); setSay(null); setK(k + 1); };
  return <><div className={`bankcard ${me.card === CARD.on ? '' : 'off'}`}><b>City Bank</b><i /><span>{me.card === CARD.none ? 'Not yours yet' : me.card === CARD.on ? 'Works at every cash machine' : 'Blocked'}</span></div><p className="note">{me.card === CARD.none ? 'Choose four digits and the card is yours, for free.' : me.card === CARD.on ? 'Here you can choose a new PIN.' : 'A new PIN opens it again.'} Take digits that you use nowhere else, not the PIN of your real card or phone.</p>{say && <p className="note warm" role="alert">{say}</p>}<Pad key={k} label={first ? 'The same four digits once more' : me.card === CARD.none ? 'Choose a PIN' : 'Choose a new PIN'} wrong={say} onDone={done} /></>;
}
export function Bank({ g }) {
  const me = useStore((s) => s.me), aim = useStore((s) => s.target), list = useStore((s) => s.ledger), [tab, setTab] = useState(aim === 'card' ? 'card' : 'cash'); useEffect(() => { if (tab === 'last') g.net.send({ t: 'ledger' }); }, [tab, me.funds, me.savings]);
  return <Panel wide title="City Bank" sub="At the counter" onClose={close}><Purse2 me={me} /><Tabs list={[['cash', 'Cash'], ['card', 'Card and PIN'], ['send', 'Send'], ['loan', 'Loan'], ['last', 'Statement']]} value={tab} onChange={setTab} />
    {tab === 'cash' && <><Cash g={g} me={me} /><p className="note">Money on the account is safe and grows by {BANK.rate * 100}% a day, counted up to {money(BANK.cap)}.</p></>}{tab === 'card' && <Card g={g} me={me} />}{tab === 'send' && <Send g={g} me={me} />}{tab === 'loan' && <Loan g={g} me={me} />}{tab === 'last' && <Statement list={list} />}</Panel>;
}
const toBank = () => { const q = PLACES.bank.door; set({ waypoint: { x: q.x, z: q.z }, panel: null, target: null }); };
export function Atm({ g }) {
  const me = useStore((s) => s.me), i = useStore((s) => s.target) ?? 0, atm = useStore((s) => s.atm), list = useStore((s) => s.ledger), open = atm?.i === i, [tab, setTab] = useState('cash'), A = ATMS[i]; useEffect(() => { if (open && tab === 'last') g.net.send({ t: 'ledger' }); }, [open, tab, me.savings]);
  const out = () => { g.net.send({ t: 'atmEnd' }); close(); };
  return <Panel kind="atmp" title="Cash machine" sub={A?.name} onClose={out}>{me.card !== CARD.on ? <div className="nothing"><Icon name="coin" size={34} /><h3>{me.card === CARD.none ? 'You have no bank card yet' : 'Your card is blocked'}</h3><p>{me.card === CARD.none ? 'City Bank gives you one at the counter. It is free, and you choose the PIN.' : 'Choose a new PIN at the counter of City Bank, and it works again.'}</p><button className="btn" onClick={toBank}>Way to City Bank</button></div>
    : !open ? <Pad label="Enter your PIN" wrong={atm?.k} onDone={(pin) => g.net.send({ t: 'atm', i, pin })} />
    : <><Purse2 me={me} /><Tabs list={[['cash', 'Cash'], ['send', 'Send'], ...(me.bill > 0 || me.loan > 0 ? [['dues', 'To pay']] : []), ['last', 'Statement']]} value={tab} onChange={setTab} />{tab === 'cash' && <Cash g={g} me={me} />}{tab === 'send' && <Send g={g} me={me} />}{tab === 'dues' && <Dues g={g} me={me} />}{tab === 'last' && <Statement list={list} n={10} />}</>}</Panel>;
}
export const wayToAtm = (g) => { const w = g.drive || g.walk, q = nearestAtm(w.x, w.z); set({ waypoint: { x: q.x, z: q.z }, panel: null, target: null }); };
