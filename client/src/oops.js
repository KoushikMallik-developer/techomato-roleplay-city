// When something in the page breaks: say it once in the console, tell the city's log in a few words, and carry on.
const told = new Set(); let out = null;
export const tellTo = (f) => { out = f; };
export function oops(where, e) {
  const text = String(e?.message || e).slice(0, 200), key = `${where} ${text}`; if (told.has(key)) return; told.add(key); console.error(`${where}:`, e);
  if (told.size <= 6) try { out?.({ t: 'oops', where: String(where).slice(0, 40), text, at: String(e?.stack || '').split('\n').slice(1, 4).join(' ').replace(/https?:\/\/[^/\s]+/g, '').slice(0, 300) }); } catch { /* no connection, nobody to tell */ }
}
