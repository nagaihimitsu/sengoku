/*
 * Lets the game open without a connection. It only hands out what the page has downloaded (src/ui/offline.ts) and stores nothing itself,
 * so it hardly ever has to change. Plain JavaScript, because it is served as it is.
 */
const CACHE = 'sengoku-offline', ROOT = new URL('./', self.location).href, PATIENCE = 4000;
const kept = (what) => caches.match(what, { cacheName: CACHE, ignoreVary: true });

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

/** The page itself comes from the network, so that the newest version is played; the downloaded one steps in when that fails or takes too long. */
async function page(request) {
  const mine = await kept(ROOT);
  if (!mine) return fetch(request);
  // Given up means broken off: a request left hanging would hold up the next ones for the same page.
  const stop = new AbortController(), late = setTimeout(() => stop.abort(), PATIENCE);
  try { const r = await fetch(request, { signal: stop.signal }); return r.ok || r.type === 'opaqueredirect' ? r : mine; }
  catch { return mine; }
  finally { clearTimeout(late); }
}
self.addEventListener('fetch', (e) => {
  const r = e.request, url = r.url.split(/[?#]/)[0];
  if (r.method !== 'GET' || !url.startsWith(ROOT)) return;
  if (r.mode === 'navigate') { if (url === ROOT || url === `${ROOT}index.html`) e.respondWith(page(r)); return; }
  if (r.cache === 'no-store' || r.cache === 'reload') return; // the page is looking for a newer version
  // Names in assets/ change with their contents: what is there is right. Everything else is asked for first.
  if (url.startsWith(`${ROOT}assets/`)) e.respondWith(kept(url).then((x) => x ?? fetch(r)));
  else e.respondWith(fetch(r).catch(async () => (await kept(url)) ?? Response.error()));
});
