/**
 * Playing without a connection. The player downloads the game once; public/sw.js then hands it out when the network does not answer.
 * The files are those listed in offline.json (written by vite.config.ts). The page itself is stored last, so whatever is stored is always
 * a whole version: a download that breaks off leaves the one before it untouched, and goes on from there the next time.
 */
import { useEffect, useState } from 'preact/hooks';
import { hosted } from './settings';

const CACHE = 'sengoku-offline', ROOT = new URL('./', location.href.split(/[?#]/)[0]).href, STATE = `${ROOT}offline-state`, AT_ONCE = 6;
interface List { version: string; files: [path: string, size: number][] }
export type Trouble = 'network' | 'space' | 'other';
interface Offline { phase: 'unsupported' | 'unknown' | 'none' | 'loading' | 'ready'; done: number; /** bytes, 0 while not known */ total: number; trouble: Trouble | null }

/** The development server has nothing to download, and pages inside claude.ai may not keep anything. */
const able = () => { try { return import.meta.env.PROD && isSecureContext && !hosted() && !!navigator.serviceWorker && !!caches; } catch { return false; } };
export const offline: Offline = { phase: able() ? 'unknown' : 'unsupported', done: 0, total: 0, trouble: null };
const heard = new Set<() => void>();
const now = (x: Partial<Offline>) => { Object.assign(offline, x); heard.forEach((f) => f()); };
export function useOffline() {
  const [, redraw] = useState(0);
  useEffect(() => { const f = () => redraw((n) => n + 1); heard.add(f); f(); /* it may have changed since it was drawn */ return () => { heard.delete(f); }; }, []);
  return offline;
}

class Full extends Error {}
class Unreachable extends Error {}
const sum = (l: List) => l.files.reduce((n, [, size]) => n + size, 0);
/** A signal that follows another one and can also be stopped by itself (AbortSignal.any is missing on older iPhones). */
function follow(stop?: AbortSignal) { const c = new AbortController(); if (stop?.aborted) c.abort(); else stop?.addEventListener('abort', () => c.abort(), { signal: c.signal }); return c; }
async function get(path: string, cache: RequestCache, stop?: AbortSignal) {
  const c = follow(stop), late = setTimeout(() => c.abort(), 120_000);
  try { const r = await fetch(ROOT + path, { cache, signal: c.signal }); if (!r.ok) throw 0; return { type: r.headers.get('content-type') ?? '', body: await r.blob() }; }
  catch { throw new Unreachable(path); }
  finally { clearTimeout(late); }
}
async function put(cache: Cache, url: string, body: Blob | string, type: string) {
  try { await cache.put(url, new Response(body, { headers: { 'content-type': type } })); }
  catch (e) { throw (e as Error)?.name === 'QuotaExceededError' ? new Full() : e; }
}
/** Networks that ask for a login first answer everything with a page of their own. */
async function getList(stop?: AbortSignal): Promise<List> {
  try { const l = JSON.parse(await (await get('offline.json', 'no-store', stop)).body.text()) as List; if (l.version && l.files.length) return l; } catch { /* not the list */ }
  throw new Unreachable('offline.json');
}
const stored = async (): Promise<List | null> => { const r = await caches.match(STATE, { cacheName: CACHE }); return r ? await r.json() as List : null; };

/** Fetches whatever is missing of the present version. */
async function fill(stop: AbortSignal, step: (done: number, total: number) => void) {
  const list = await getList(stop), before = await stored(), cache = await caches.open(CACHE), have = new Set((await cache.keys()).map((r) => r.url)), total = sum(list);
  const fresh = before?.version === list.version, missing = list.files.filter(([f]) => !have.has(ROOT + f) || (!fresh && !f.startsWith('assets/')));
  if (fresh && !missing.length && have.has(ROOT)) return list;
  let done = total - missing.reduce((n, [, size]) => n + size, 0); step(done, total);
  const group = follow(stop), either = group.signal; // one file that fails stops the others
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let x = missing.shift(); x; x = missing.shift()) try {
      const [f, size] = x;
      let r = await get(f, f.startsWith('assets/') ? 'default' : 'no-store', either);
      if (r.body.size !== size) r = await get(f, 'reload', either);
      if (r.body.size !== size) throw new Unreachable(f);
      either.throwIfAborted(); await put(cache, ROOT + f, r.body, r.type); step(done += size, total);
    } catch (e) { group.abort(); throw e; }
  }));
  // While a new version is being put on the server, page and list may not belong together.
  const html = await (await get('', 'no-store', stop)).body.text(), names = new Set(list.files.map(([f]) => f)), wants = html.match(/assets\/[\w.-]+/g) ?? [];
  if (!wants.length || !wants.every((f) => names.has(f))) throw new Unreachable('index.html');
  await put(cache, ROOT, html, 'text/html; charset=utf-8'); await put(cache, STATE, JSON.stringify(list), 'application/json');
  return list;
}
async function worker() {
  await navigator.serviceWorker.register(`${ROOT}sw.js`, { scope: ROOT });
  await Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(no, 20_000, new Unreachable('sw.js')))]);
}

let going: AbortController | null = null;
export async function download() {
  if (going || offline.phase !== 'none') return;
  const mine = going = new AbortController(); now({ phase: 'loading', done: 0, trouble: null });
  void navigator.storage?.persist?.().catch(() => {}); // asks the browser not to clear it away when space runs short
  try {
    await getList(mine.signal); // without a connection this says so, where registering the worker would only fail
    await worker(); const list = await fill(mine.signal, (done, total) => now({ done, total })); now({ phase: 'ready', total: sum(list) });
  } catch (e) { now({ phase: 'none', trouble: mine.signal.aborted ? null : e instanceof Full ? 'space' : e instanceof Unreachable ? 'network' : 'other' }); }
  finally { going = null; }
}
export const cancel = () => going?.abort();
/** Takes the downloaded game away again. Saved campaigns are kept elsewhere and stay; so does the worker, which without files lets everything pass. */
export async function remove() {
  going?.abort();
  await caches.delete(CACHE);
  now({ phase: 'none', trouble: null });
}
/** How much there is to download, for those who are thinking about it. */
export async function measure() { if (offline.phase === 'none' && !offline.total) try { const total = sum(await getList()); if (offline.phase === 'none') now({ total }); } catch { /* it is told without */ } }

/** At the start: whoever has the game downloaded gets a new version of it on the quiet. */
async function begin() {
  const list = await stored(); now(list ? { phase: 'ready', total: sum(list) } : { phase: 'none' });
  if (!list) return;
  void navigator.serviceWorker.register(`${ROOT}sw.js`, { scope: ROOT }).catch(() => {});
  // Leftovers of older versions go once this page is of the stored one: until then they may still be needed.
  const names = new Set(list.files.map(([f]) => ROOT + f));
  if (names.has(import.meta.url)) { const cache = await caches.open(CACHE); for (const r of await cache.keys()) if (r.url !== ROOT && r.url !== STATE && !names.has(r.url)) await cache.delete(r); }
  setTimeout(async () => {
    if (going || offline.phase !== 'ready') return;
    const mine = going = new AbortController();
    try { const l = await fill(mine.signal, () => {}); if (!mine.signal.aborted) now({ total: sum(l) }); } catch { /* the version from before is still whole */ }
    finally { if (going === mine) going = null; }
  }, 3000);
}
if (offline.phase === 'unknown') void begin().catch(() => now({ phase: 'unsupported' }));
