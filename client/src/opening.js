// What the opening screen says while the city loads, and why it does not open when something is wrong.
// link: 'on' | 'lost' | anything else before the first answer. fails: how often the live connection broke. site: what the site itself answered:
// 'ok' | 'out' (signed out) | 'down' | null while nobody asked. secs: how long this has been going on
export function opening({ link, load = 0, fails = 0, site = null, secs = 0 }) {
  if (link === 'lost' && (fails > 1 || site)) {
    if (site === 'out') return { text: 'You are signed out. Sign in again to enter the city.', act: 'door' };
    if (site === 'ok') return { bad: true, text: 'The city answers, but the live connection does not get through.', more: 'A VPN, a firewall or a browser extension can block it. Try another network or a private window. If you run this city, check that its address passes WebSocket connections on to the game.', act: 'retry' };
    if (site === 'down') return { bad: true, text: 'The city cannot be reached.', more: 'Check your internet connection. If other sites open, the city may be restarting. This page keeps trying by itself.', act: 'retry' };
    return { text: 'The connection failed. Trying again.' };
  }
  if (link === 'lost') return { text: 'Connecting to the city' };
  if (link === 'on' && !load && secs > 12) return { bad: true, text: 'The city is taking longer than usual to answer.', more: 'It may be starting up. You can wait, or try again.', act: 'retry' };
  if (secs > 25) return { text: 'Still building the streets around you. The first visit takes the longest.' };
  return { text: load > 0 ? 'Building the streets around you' : 'Opening the city' };
}
// asks the site itself, apart from the live connection
export async function askSite(get = fetch) { try { const c = new AbortController(), t = setTimeout(() => c.abort(), 6000), r = await get('/api/me', { cache: 'no-store', signal: c.signal }); clearTimeout(t); if (!r.ok) return 'down'; return (await r.json()).me ? 'ok' : 'out'; } catch { return 'down'; } }
