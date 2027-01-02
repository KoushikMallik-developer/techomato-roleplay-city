// Simple side views, drawn here, for things that have no photographed picture: guns (own shapes, no real maker), ammunition, gear and medicine.
import React from 'react';
const M = '#c3cad6', D = '#7c8596', W = '#8a5a34', K = '#23272f', BOX = { pistol: '10 18 90 64', shotgun: '0 28 142 30', rifle: '0 14 142 44', carbine: '0 18 138 54', ammo: '24 14 100 60', vest: '32 6 76 74', holster: '40 8 60 70', lamp: '14 14 122 56', kit: '22 20 96 56', target: '32 4 76 80', drill: '18 20 110 60', bagcash: '18 10 104 68' };
const ART = {
  pistol: <><path fill={M} d="M18 26h72l6 5v11H52l-4 5H18z" /><path fill={D} d="M20 47h27l-7 30H18z" /><path fill="none" stroke={D} strokeWidth="4" d="M48 47v8q0 5 6 5h7q6 0 6-7v-9" /><path fill={K} d="M24 30h2v9h-2zm5 0h2v9h-2zm5 0h2v9h-2zM60 33h26v4H60z" /></>,
  shotgun: <><path fill={W} d="M2 44l30-8 6 2v12l-12 1-20 9z" /><path fill={D} d="M34 34h26v15H34z" /><path fill={M} d="M56 34h84v6H56z" /><path fill={D} d="M60 42h70v4H60z" /><path fill={W} d="M74 40h30v9H74z" /><path fill="none" stroke={D} strokeWidth="3" d="M40 49v5q0 3 4 3h5q4 0 4-5v-3" /></>,
  rifle: <><path fill={W} d="M2 46l32-10h52l6 4-4 7H40l-14 3-20 9z" /><path fill={M} d="M50 33h90v4H50z" /><path fill={D} d="M46 31h26v7H46z" /><path fill={K} d="M48 20h30v7H48zM54 27h3v5h-3zm16 0h3v5h-3z" /><path fill="none" stroke={D} strokeWidth="3" d="M46 47v4q0 3 4 3h4q4 0 4-4v-3" /></>,
  carbine: <><path fill={K} d="M2 36h24l6-4h50v14H34l-8 4H2z" /><path fill={M} d="M80 35h56v5H80z" /><path fill={D} d="M80 32h34v11H80zM54 46h13l3 20H58zM36 46h11l-4 16H33z" /><path fill={K} d="M50 24h22v7H50zM118 28h4v8h-4z" /></>,
  ammo: <><path fill="#7a2f24" d="M28 32h84v38H28z" /><path fill="#a34637" d="M28 32l8-10h84l-8 10z" /><path fill="#5d2118" d="M112 32l8-10v38l-8 10z" />{[40, 54, 68, 82, 96].map((x) => <g key={x}><path fill="#d9ab4e" d={`M${x} 46h8v16h-8z`} /><path fill="#c77d43" d={`M${x} 46q4-11 8 0z`} /></g>)}</>,
  vest: <><path fill={K} d="M42 12h16q12 12 24 0h16l6 20-6 6v38H42V38l-6-6z" /><path fill={D} d="M48 34h44v14H48zM48 54h12v14H48zm16 0h12v14H64zm16 0h12v14H80z" /></>,
  holster: <><path fill={W} d="M50 14h40l-6 30-8 30H60l-6-30z" /><path fill="#6b431f" d="M44 20h52v10H44z" /><path fill="#d9ab4e" d="M66 22h8v6h-8z" /></>,
  lamp: <><path fill={D} d="M20 34h58v14H20z" /><path fill={M} d="M78 30h20v22H78z" /><path fill="#ffe49a" d="M98 32h4v18h-4z" /><path fill="#ffe49a" opacity=".35" d="M104 32l28-14v46l-28-14z" /></>,
  kit: <><path fill="#3a5a46" d="M26 26h88v46H26z" /><path fill="#2a4434" d="M26 26h88v12H26z" /><path fill={M} d="M60 34h20v8H60zM36 50h68v3H36z" /><path fill="#d9ab4e" d="M36 60h40v4H36z" /></>,
  target: <><path fill="#ece6d8" d="M36 8h68v72H36z" /><g fill="none" stroke={K} strokeWidth="3"><circle cx="70" cy="44" r="26" /><circle cx="70" cy="44" r="17" /></g><circle cx="70" cy="44" r="8" fill="#c22a1c" /></>,
  drill: <><path fill="#c9891a" d="M24 26h54v22H24z" /><path fill={K} d="M34 48h18l-4 28H28z" /><path fill={M} d="M78 30h14v14H78zM92 35h32v4H92z" /></>,
  bagcash: <><path fill="#4d5b45" d="M30 34q40-18 80 0l8 40H22z" /><path fill="none" stroke={K} strokeWidth="4" d="M54 28q16-20 32 0" /><path fill="#c9d3b8" d="M58 22h24v9H58z" /></>,
};
const KIND = [[/shotgun|flinte/, 'shotgun'], [/carbine|service/, 'carbine'], [/rifle/, 'rifle'], [/ammo|shell|round|cartridge/, 'ammo'], [/pistol/, 'pistol'], [/vest|armour/, 'vest'], [/holster/, 'holster'], [/lamp|torch/, 'lamp'], [/clean|kit/, 'kit'], [/target/, 'target'], [/drill|tool/, 'drill'], [/cash|money/, 'bagcash']];
export const artOf = (id) => (/ammo|shell|cartridge/.test(id) ? 'ammo' : KIND.find(([r]) => r.test(id))?.[1]);
export const Art = ({ id }) => { const k = artOf(id || ''), a = ART[k]; return a ? <svg className="art" viewBox={BOX[k]} aria-hidden="true">{a}</svg> : null; };
// a pill packet in its own colour
export const Packet = ({ c = '#2f7a55' }) => <svg className="art" viewBox="0 0 60 60" aria-hidden="true"><path fill={c} d="M8 16h36v34H8z" /><path fill="#fff" opacity=".25" d="M8 16l6-7h36l-6 7z" /><path fill="#000" opacity=".25" d="M44 16l6-7v34l-6 7z" /><path fill="#fff" d="M8 24h36v14H8z" /><path fill={c} d="M23 26h6v3h3v4h-3v3h-6v-3h-3v-4h3z" /></svg>;
