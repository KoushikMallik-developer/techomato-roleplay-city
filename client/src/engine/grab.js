// Files for the 3D world. One broken download must not leave somebody invisible or a street grey until they load the page again, so every file is asked for a few more times.
export const PAUSE = { ms: 700, most: 8000, tries: 8 };
export const rest = (k) => new Promise((r) => setTimeout(r, Math.min(PAUSE.most, PAUSE.ms * 2 ** k)));
export async function again(f) { for (let k = 0; ; k++) try { return await f(); } catch (e) { if (e?.final || k + 1 >= PAUSE.tries) throw e; await rest(k); } }
// a file that is not there stays away; a city that is just restarting, or a line that broke, is worth another try
export const grab = (u) => again(async () => { const r = await fetch(u); if (!r.ok) throw Object.assign(new Error(`${u}: ${r.status}`), { final: r.status < 500 && r.status !== 429 }); return r.arrayBuffer(); });
